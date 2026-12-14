---
title: "Lab: Load Balancer and Redis Cache"
description: A hands-on lab with Docker Compose — put Nginx in front of three API replicas, add a Redis cache-aside layer over PostgreSQL, load-test each step with k6, and watch failover and a cold cache happen.
---

## What you will build

A small product API that reads from PostgreSQL, and you will make it faster and more resilient **one building block at a time**, measuring each step:

```text
                 ┌──► app replica 1 ──┐
 k6 load ──► Nginx ─┼──► app replica 2 ──┼──► Redis (cache)
 test        (LB) └──► app replica 3 ──┘        │ miss
                                               ▼
                                          PostgreSQL
```

| Experiment | What changes | What you will measure |
| --- | --- | --- |
| A | 1 app instance, no cache | Baseline throughput and latency |
| B | 3 instances behind Nginx | Effect of horizontal scaling |
| C | 3 instances + Redis cache | Effect of caching on latency and database load |
| D | Kill an instance during the test | Failover behaviour of the load balancer |
| E | Flush Redis during the test | A cold cache hitting the database |

This lab exercises [load balancing](/notes/system-design/load-balancing/), [caching](/notes/system-design/caching/) and [availability and scalability](/notes/system-design/availability-and-scalability/).

## What you need

- **Docker** with Docker Compose v2 (`docker compose version`).
- **k6** for load testing (install from the k6 website, or run it through Docker as shown below).
- About 2 GB of free memory.

## Step 1 — Create the project

Create a folder `lb-cache-lab` with these files.

### `init.sql` — a products table with 10,000 rows

```sql
CREATE TABLE products (
    id    SERIAL PRIMARY KEY,
    name  TEXT NOT NULL,
    price NUMERIC(10, 2) NOT NULL
);

INSERT INTO products (name, price)
SELECT 'Product ' || n, round((random() * 5000 + 100)::numeric, 2)
FROM generate_series(1, 10000) AS n;
```

### `app.py` — the API with an optional cache

The query includes `pg_sleep(0.05)` to make every database read cost **50 ms**, like a realistic heavier query. That makes the effect of each improvement easy to see.

```python
import json
import os
import socket
from contextlib import asynccontextmanager

import redis.asyncio as redis
from fastapi import FastAPI, HTTPException
from psycopg_pool import AsyncConnectionPool

CACHE_ON = os.environ.get("CACHE", "off") == "on"
HOST = socket.gethostname()                       # shows which replica answered
pool = AsyncConnectionPool(os.environ["DATABASE_URL"], min_size=2, max_size=10, open=False)
cache = redis.from_url(os.environ["REDIS_URL"], decode_responses=True)


@asynccontextmanager
async def lifespan(app):
    await pool.open()
    yield
    await pool.close()


app = FastAPI(lifespan=lifespan)


@app.get("/health")
async def health():
    return {"ok": True, "host": HOST}


@app.get("/products/{product_id}")
async def get_product(product_id: int):
    key = f"product:{product_id}"
    if CACHE_ON:
        cached = await cache.get(key)
        if cached:
            return {"source": "cache", "host": HOST, **json.loads(cached)}

    async with pool.connection() as conn:
        cursor = await conn.execute(
            "SELECT id, name, price, pg_sleep(0.05) FROM products WHERE id = %s", (product_id,)
        )
        row = await cursor.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Product not found")

    product = {"id": row[0], "name": row[1], "price": float(row[2])}
    if CACHE_ON:
        await cache.set(key, json.dumps(product), ex=60)     # cache-aside with a 60 s TTL
    return {"source": "database", "host": HOST, **product}
```

### `requirements.txt`

```text
fastapi
uvicorn[standard]
psycopg[binary]
psycopg-pool
redis
```

### `Dockerfile`

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py .
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
```

### `nginx.conf` — the load balancer

```nginx
events {}

http {
    upstream app {
        server app:8000 max_fails=2 fail_timeout=10s;  # Docker DNS returns every replica
        keepalive 32;
    }

    server {
        listen 80;
        location / {
            proxy_pass http://app;
            proxy_http_version 1.1;
            proxy_set_header Connection "";
            proxy_next_upstream error timeout;          # retry another replica if one is down
            proxy_connect_timeout 2s;
            proxy_read_timeout 10s;
            add_header X-Upstream $upstream_addr always; # shows which replica served the request
        }
    }
}
```

`proxy_next_upstream error timeout` is safe here because these are read-only `GET` requests. Never blindly retry requests that change data.

### `docker-compose.yml`

```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: lab
      POSTGRES_PASSWORD: lab
      POSTGRES_DB: lab
    volumes:
      - ./init.sql:/docker-entrypoint-initdb.d/init.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U lab"]
      interval: 2s
      retries: 20

  redis:
    image: redis:7
    command: ["redis-server", "--maxmemory", "100mb", "--maxmemory-policy", "allkeys-lru"]

  app:
    build: .
    environment:
      DATABASE_URL: postgresql://lab:lab@db:5432/lab
      REDIS_URL: redis://redis:6379/0
      CACHE: ${CACHE:-off}
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_started

  lb:
    image: nginx:1.27
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
    ports:
      - "8080:80"
    depends_on:
      - app
```

### `load.js` — the k6 load test

Most real traffic goes to popular items, so 90% of requests ask for one of the first 500 products (a "hot set"), and 10% ask for any of the 10,000:

```javascript
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  vus: 50,             // 50 virtual users sending requests in a loop
  duration: '30s',
};

export default function () {
  const id = Math.random() < 0.9
    ? 1 + Math.floor(Math.random() * 500)
    : 1 + Math.floor(Math.random() * 10000);
  const res = http.get(`http://localhost:8080/products/${id}`);
  check(res, { 'status is 200': (r) => r.status === 200 });
}
```

If you run k6 through Docker on Linux, use `docker run --rm -i --network host grafana/k6 run - < load.js`. On macOS or Windows, replace `localhost` in the script with `host.docker.internal`.

## Step 2 — Experiment A: one instance, no cache

```bash
$ CACHE=off docker compose up -d --build --scale app=1
$ curl -s localhost:8080/products/42
$ k6 run load.js
```

The `curl` reply shows `"source": "database"` and which container (`host`) answered. In the k6 summary, note:

- `http_reqs` — requests per second (throughput),
- `http_req_duration` — `med` (p50) and `p(95)`,
- `checks` — the share of successful responses.

**Predict before you look.** One instance has a pool of 10 database connections, and every query takes at least 50 ms. So it can complete at most 10 ÷ 0.05 = **about 200 requests per second**, no matter how many users arrive. With 50 users queuing for 10 connections, latency rises well above 50 ms. Compare your measurement with this prediction.

## Step 3 — Experiment B: three instances behind the load balancer

```bash
$ CACHE=off docker compose up -d --scale app=3
$ docker compose restart lb          # Nginx resolves the replica addresses at start-up
$ for i in 1 2 3 4 5 6; do curl -s -o /dev/null -D - localhost:8080/products/7 | grep -i x-upstream; done
$ k6 run load.js
```

The `X-Upstream` header should rotate across three different addresses — round-robin load balancing at work.

**Prediction:** three instances × 10 connections → about **600 requests per second**, and lower latency, because requests wait less for a connection. Check whether you got close. Then think: PostgreSQL now has 30 connections running sleeping queries. What happens with 30 instances? (The database would face 300 connections — a reminder that scaling the app tier pushes the bottleneck onto the database.)

## Step 4 — Experiment C: add the Redis cache

```bash
$ CACHE=on docker compose up -d --scale app=3
$ docker compose restart lb
$ curl -s localhost:8080/products/42     # "source": "database"  (miss)
$ curl -s localhost:8080/products/42     # "source": "cache"     (hit)
$ k6 run load.js
```

Throughput should jump far beyond 600 requests per second and p50 latency should drop to a few milliseconds, because most requests for the 500 hot products never touch PostgreSQL. Look at the cache statistics:

```bash
$ docker compose exec redis redis-cli info stats | grep -E "keyspace_hits|keyspace_misses"
```

Calculate the **hit ratio** = hits ÷ (hits + misses). With a 90% hot-set workload and a 60-second TTL it should be high. Check the database load too:

```bash
$ docker compose exec db psql -U lab -c "SELECT count(*) FROM pg_stat_activity WHERE state = 'active';"
```

Run it during the test with and without the cache, and compare.

## Step 5 — Experiment D: kill a replica during the test

Start a load test, and **while it runs**, stop one replica:

```bash
$ k6 run --duration 60s load.js &
$ sleep 15
$ docker stop $(docker compose ps -q app | head -n 1)
```

Watch the k6 result:

- With `proxy_next_upstream error timeout`, Nginx retries failed requests on another replica, so you may see **no errors**, or only a handful while Nginx learns the replica is down (`max_fails=2 fail_timeout=10s`).
- Throughput continues on two replicas.

Now repeat with `proxy_next_upstream off;` in `nginx.conf` (restart `lb`) and compare the number of failed checks. This is the difference between passive health checking with and without retries.

Restart the stopped container afterwards (`docker compose up -d --scale app=3`, then restart `lb`).

## Step 6 — Experiment E: a cold cache

Start a load test and, in the middle of it, empty Redis:

```bash
$ k6 run --duration 60s load.js &
$ sleep 20
$ docker compose exec redis redis-cli flushall
```

Watch latency spike and database activity climb for a few seconds, then recover as the cache refills. You have just reproduced a (small) **cache avalanche**. Discuss: what would happen if the database could not cope with the sudden load? Which fixes from the caching note would help — TTL jitter, request coalescing, warming the cache, limiting database connections?

## Record your results

| Experiment | Requests/second | p50 latency | p95 latency | Errors | Cache hit ratio |
| --- | --- | --- | --- | --- | --- |
| A — 1 instance, no cache | | | | | — |
| B — 3 instances, no cache | | | | | — |
| C — 3 instances + Redis | | | | | |
| D — replica killed (with retries) | | | | | |
| D′ — replica killed (no retries) | | | | | |
| E — cache flushed mid-test | | | | | |

### Questions to answer in your report

1. How close were experiments A and B to the predicted 200 and 600 requests per second? What limited them?
2. By how much did the cache reduce p50 and p95 latency? Why did p95 improve less than p50 (hint: the misses)?
3. What hit ratio did you reach, and how would it change with a 5-second TTL or with uniformly random product IDs?
4. In experiment D, why did retries hide the failure, and why would retrying a `POST /orders` be dangerous?
5. In experiment E, how long did recovery take? Which mitigation would you implement first?
6. If you had 30 app replicas, what would break first, and what would you add (connection pooling such as PgBouncer, read replicas, larger cache)?

## Clean up

```bash
$ docker compose down -v
```

## Extension challenges

1. **Least connections:** add `least_conn;` to the `upstream` block and compare with round robin when some requests are slower (for example, make product IDs above 9,000 sleep 500 ms).
2. **Cache stampede protection:** when a key is missing, take a short Redis lock (`SET lock:<key> 1 NX EX 5`) so only one request queries the database; others wait briefly and retry the cache. Measure the database load during experiment E again.
3. **TTL jitter:** use `ex=60 + random.randint(0, 15)` and explain why it helps with avalanches.
4. **Invalidation:** add a `PUT /products/{id}` endpoint that updates the price and deletes the cache key; verify readers never see the old price for longer than expected.
5. **Active health checks:** add a `/health` check that reports "not ready" for 20 seconds after start-up, and use HAProxy (which supports active checks in its free version) instead of Nginx.

## Key takeaways

- Horizontal scaling multiplies throughput only until the shared bottleneck (here, database connections) is reached.
- A cache in front of a slow source cuts latency to milliseconds and database load to a fraction — as long as the hit ratio stays high.
- A load balancer with health awareness and safe retries hides the loss of a replica from users.
- Cold caches are dangerous: plan for them before they happen.
- Always predict, then measure — the habit that separates engineering from guessing.

**Next module:** Module 3 goes underneath the cache, into databases and data modelling.
