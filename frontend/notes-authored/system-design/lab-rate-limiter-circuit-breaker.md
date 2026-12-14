---
title: "Lab: Rate Limiter and Circuit Breaker"
description: Build a Redis token-bucket rate limiter with an atomic Lua script and HTTP 429 responses, then make a slow pricing dependency take down an unrelated endpoint — and fix it step by step with timeouts, a circuit breaker and a cached fallback, measuring each stage under load.
---

## What you will build

A small course API with two endpoints and one fragile dependency:

```text
                      ┌─────────────── Course API (FastAPI, 40 worker threads) ───────────────┐
 load.py ──X-User-Id─►│ rate limiter (Redis token bucket) ─► GET /courses            (local data) │
 ratelimit.py         │                                   └─► GET /courses/{id}/price ──────────┼──► Pricing provider
                      └──────────────────────────────┬──────────────────────────────────────────┘    (slowness and errors
                                                     ▼                                                on demand via /chaos)
                                                   Redis  (rate-limit buckets, last known prices)
```

You will:

1. Add a **distributed rate limiter** and watch it allow bursts, return `429` with `Retry-After`, and refill.
2. Make the pricing provider **slow** and watch it break the **unrelated** catalogue endpoint too — a cascading failure.
3. Fix it in three stages — **timeouts**, then a **circuit breaker**, then a **fallback** — measuring each stage.
4. Watch the breaker **recover** through half-open when the provider is healthy again.

This lab puts [rate limiting](/notes/system-design/rate-limiting/) and the [circuit breaker](/notes/system-design/circuit-breaker/) into practice.

## What you need

- Docker with Compose v2 and Python 3.10+ (the load scripts use only the standard library).
- About 75 minutes.

## Project layout

```text
reliability-lab/
├── docker-compose.yml
├── load.py
├── ratelimit.py
├── provider/
│   ├── Dockerfile
│   └── app.py
└── api/
    ├── Dockerfile
    ├── app.py
    └── breaker.py
```

## Step 1 — The fragile pricing provider

`provider/app.py` returns prices, and lets you inject latency and errors at runtime through `/chaos`. It also counts how many calls it receives, so you can see how much load your API puts on it:

```python
import asyncio
import random

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI()
chaos = {"delay_ms": 20, "error_rate": 0.0}
stats = {"calls": 0}


class Chaos(BaseModel):
    delay_ms: int = 20
    error_rate: float = 0.0


@app.post("/chaos")
async def set_chaos(settings: Chaos):
    chaos.update(settings.model_dump())
    return chaos


@app.get("/stats")
async def get_stats():
    return stats


@app.post("/stats/reset")
async def reset_stats():
    stats["calls"] = 0
    return stats


@app.get("/quote")
async def quote(course_id: int):
    stats["calls"] += 1
    await asyncio.sleep(chaos["delay_ms"] / 1000)
    if random.random() < chaos["error_rate"]:
        raise HTTPException(503, "pricing engine overloaded")
    return {"course_id": course_id, "price_paise": 2499900 if course_id == 1 else 1499900}
```

`provider/Dockerfile`:

```dockerfile
FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir fastapi "uvicorn[standard]"
COPY . .
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "9000"]
```

## Step 2 — The course API

`api/breaker.py`: copy the `CircuitOpenError` class, the `CircuitBreaker` class and the `is_failure` function **exactly** from the [circuit breaker note](/notes/system-design/circuit-breaker/) (the section "A working implementation in Python").

`api/app.py`. Its behaviour is controlled by environment variables, so you can move through the stages without editing code:

```python
import os

import redis
import requests
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from breaker import CircuitBreaker, CircuitOpenError

store = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)
PROVIDER_URL = os.environ["PROVIDER_URL"]
TIMEOUT_SECONDS = float(os.environ.get("TIMEOUT_SECONDS", "10"))
USE_BREAKER = os.environ.get("BREAKER", "off") == "on"
RATE_PER_SECOND = float(os.environ.get("RATE_PER_SECOND", "5"))
BURST = int(os.environ.get("BURST", "10"))

breaker = CircuitBreaker("pricing", failure_threshold=0.5, window=20, minimum_calls=10,
                         open_seconds=10, half_open_trials=3)

TOKEN_BUCKET = store.register_script("""
local key      = KEYS[1]
local rate     = tonumber(ARGV[1])
local capacity = tonumber(ARGV[2])
local cost     = tonumber(ARGV[3])
local clock    = redis.call('TIME')                          -- Redis's clock, the same for every API server
local now      = tonumber(clock[1]) + tonumber(clock[2]) / 1000000

local state   = redis.call('HMGET', key, 'tokens', 'updated')
local tokens  = tonumber(state[1]) or capacity
local updated = tonumber(state[2]) or now
tokens = math.min(capacity, tokens + math.max(0, now - updated) * rate)

local allowed, retry_after = 0, 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
else
  retry_after = math.ceil((cost - tokens) / rate)
end

redis.call('HSET', key, 'tokens', tokens, 'updated', now)
redis.call('EXPIRE', key, math.ceil(capacity / rate) * 2)
return {allowed, math.floor(tokens), retry_after}
""")

app = FastAPI()


@app.middleware("http")
async def rate_limit(request: Request, call_next):
    user_id = request.headers.get("X-User-Id")
    if user_id is None:                                       # demo: unauthenticated paths are not limited
        return await call_next(request)
    allowed, remaining, retry_after = TOKEN_BUCKET(keys=[f"rl:{user_id}"],
                                                   args=[RATE_PER_SECOND, BURST, 1])
    if not allowed:
        return JSONResponse(
            {"error": "rate_limited", "detail": f"Too many requests. Try again in {retry_after} s."},
            status_code=429,
            headers={"Retry-After": str(retry_after), "RateLimit-Remaining": "0"},
        )
    response = await call_next(request)
    response.headers["RateLimit-Remaining"] = str(remaining)
    return response


@app.get("/courses")
def catalogue():
    """An endpoint that does not use the pricing provider at all."""
    return {"courses": [{"id": 1, "title": "System Design with AI"},
                        {"id": 2, "title": "Python for Data Science"}]}


def fetch_price(course_id: int) -> dict:
    response = requests.get(f"{PROVIDER_URL}/quote", params={"course_id": course_id},
                            timeout=TIMEOUT_SECONDS)
    response.raise_for_status()
    return response.json()


@app.get("/courses/{course_id}/price")
def price(course_id: int):
    try:
        quote = breaker.call(fetch_price, course_id) if USE_BREAKER else fetch_price(course_id)
    except (CircuitOpenError, requests.RequestException):
        cached = store.get(f"last-price:{course_id}") if USE_BREAKER else None
        if cached is None:
            return JSONResponse({"error": "pricing temporarily unavailable"}, status_code=503)
        return {"course_id": course_id, "price_paise": int(cached), "source": "cached fallback"}
    store.set(f"last-price:{course_id}", quote["price_paise"])
    return {**quote, "source": "provider"}


@app.get("/breaker")
def breaker_state():
    return {"enabled": USE_BREAKER, "state": breaker.state, "timeout_seconds": TIMEOUT_SECONDS}
```

Both endpoints are plain `def` functions, so FastAPI runs them in a pool of about **40 worker threads**. Remember that number.

`api/Dockerfile`:

```dockerfile
FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir fastapi "uvicorn[standard]" requests "redis>=5"
COPY . .
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
```

`docker-compose.yml`:

```yaml
services:
  redis:
    image: redis:7

  provider:
    build: ./provider
    ports: ["9000:9000"]

  api:
    build: ./api
    ports: ["8000:8000"]
    environment:
      REDIS_URL: redis://redis:6379/0
      PROVIDER_URL: http://provider:9000
      TIMEOUT_SECONDS: ${TIMEOUT_SECONDS:-10}
      BREAKER: ${BREAKER:-off}
      RATE_PER_SECOND: "5"
      BURST: "10"
    depends_on: [redis, provider]
```

```bash
$ docker compose up -d --build
$ curl -s -H 'X-User-Id: 1' localhost:8000/courses/1/price
```

## Step 3 — The load scripts

`ratelimit.py` fires requests as one user as fast as it can:

```python
import time
import urllib.error
import urllib.request


def burst(count: int, user: str = "42") -> None:
    statuses = []
    for _ in range(count):
        request = urllib.request.Request("http://localhost:8000/courses", headers={"X-User-Id": user})
        try:
            with urllib.request.urlopen(request) as response:
                statuses.append(f"{response.status}(left {response.headers['RateLimit-Remaining']})")
        except urllib.error.HTTPError as error:
            statuses.append(f"{error.code}(retry {error.headers['Retry-After']}s)")
    print(" ".join(statuses))


burst(15)
print("waiting 2 seconds…")
time.sleep(2)
burst(15)
```

`load.py` simulates 60 users for a number of seconds. Each user alternates between the price endpoint and the catalogue, about 4 requests per second (below the rate limit):

```python
import json
import statistics
import sys
import threading
import time
import urllib.error
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

DURATION = float(sys.argv[1]) if len(sys.argv) > 1 else 20
USERS = 60
results = {"price": [], "catalogue": []}
lock = threading.Lock()


def hit(path: str, kind: str, user: int) -> None:
    request = urllib.request.Request(f"http://localhost:8000{path}", headers={"X-User-Id": str(user)})
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            outcome = f"{response.status} {json.loads(response.read()).get('source', '')}".strip()
    except urllib.error.HTTPError as error:
        outcome = str(error.code)
    except Exception:
        outcome = "client timeout"
    with lock:
        results[kind].append((outcome, time.perf_counter() - start))


def user(user_id: int) -> None:
    end, turn = time.time() + DURATION, 0
    while time.time() < end:
        if turn % 2 == 0:
            hit("/courses/1/price", "price", user_id)
        else:
            hit("/courses", "catalogue", user_id)
        turn += 1
        time.sleep(0.25)


with ThreadPoolExecutor(max_workers=USERS) as pool:
    list(pool.map(user, range(1, USERS + 1)))

for kind, rows in results.items():
    times = sorted(seconds for _, seconds in rows)
    p95 = times[int(len(times) * 0.95) - 1]
    print(f"{kind:9}  requests {len(rows):5}  p50 {statistics.median(times) * 1000:7.0f} ms  "
          f"p95 {p95 * 1000:7.0f} ms  outcomes {dict(Counter(outcome for outcome, _ in rows))}")
```

Two helper commands you will use often:

```bash
$ curl -s -X POST localhost:9000/stats/reset              # reset the provider's call counter
$ curl -s localhost:9000/stats                            # how many calls reached the provider
```

## Step 4 — Rate limiting

```bash
$ python ratelimit.py
$ docker compose exec redis redis-cli HGETALL rl:42
```

Expect about **10** successes (the burst capacity), then `429` responses with `Retry-After: 1`. After waiting 2 seconds, about **10** more succeed: 2 s × 5 tokens/s refilled. The bucket's state is just two numbers in Redis, and it would be shared correctly by any number of API servers, because the Lua script runs atomically and uses Redis's own clock.

## Step 5 — Baseline under load

```bash
$ curl -s -X POST localhost:9000/stats/reset
$ python load.py 20
$ curl -s localhost:9000/stats
```

Everything should return `200` with p95 latencies of a few tens of milliseconds. Note the provider call count.

## Step 6 — The provider gets slow: a cascading failure

Make every pricing call take **8 seconds** (the API's timeout is still a generous 10 s):

```bash
$ curl -s -X POST localhost:9000/chaos -H 'Content-Type: application/json' -d '{"delay_ms": 8000}'
$ python load.py 20
```

Look at the **catalogue** line. The catalogue never calls the provider, yet its latency explodes too. All ~40 worker threads are stuck waiting 8 seconds on pricing calls, so catalogue requests queue behind them. A slow, non-essential dependency has made the whole API unusable — exactly the cascading failure described in the circuit breaker note.

## Step 7 — Fix 1: timeouts

Restart the API with a 300 ms timeout on the provider call:

```bash
$ TIMEOUT_SECONDS=0.3 docker compose up -d api
$ curl -s -X POST localhost:9000/stats/reset
$ python load.py 20
$ curl -s localhost:9000/stats
```

The catalogue recovers, because threads are now released after 300 ms. Price requests fail with `503`, each after waiting 300 ms. But look at the provider's call count: you are **still sending it every request**, piling more work onto a service that is already struggling.

## Step 8 — Fix 2 and 3: circuit breaker and fallback

```bash
$ TIMEOUT_SECONDS=0.3 BREAKER=on docker compose up -d api
$ curl -s -H 'X-User-Id: 1' localhost:8000/courses/1/price     # with chaos still on, this is a 503: no cached price yet
```

The fallback needs a last known price. Turn the provider back to normal for a moment and make one successful call to fill the cache, then break it again:

```bash
$ curl -s -X POST localhost:9000/chaos -H 'Content-Type: application/json' -d '{"delay_ms": 20}'
$ curl -s -H 'X-User-Id: 1' localhost:8000/courses/1/price
$ curl -s -X POST localhost:9000/chaos -H 'Content-Type: application/json' -d '{"delay_ms": 8000}'
$ curl -s -X POST localhost:9000/stats/reset
$ python load.py 20
$ curl -s localhost:9000/stats
$ curl -s localhost:8000/breaker
```

Now:

- After about 10 failed calls, the breaker **opens**. Price requests return the **cached fallback** in a few milliseconds, with no waiting at all.
- The provider receives only a **handful** of calls: the first failures, then a few half-open trials every 10 seconds.
- The catalogue stays fast throughout.
- `docker compose logs api` shows the breaker moving between `OPEN` and half-open trials.

## Step 9 — Recovery

Heal the provider while the load runs, and watch the breaker close:

```bash
$ python load.py 30 &
$ sleep 5
$ curl -s -X POST localhost:9000/chaos -H 'Content-Type: application/json' -d '{"delay_ms": 20}'
$ sleep 15
$ curl -s localhost:8000/breaker          # back to "closed"
$ wait
```

In the load summary you should see a mix of `cached fallback` (before recovery) and `provider` (after the breaker closed) outcomes for prices.

## Step 10 — Errors instead of slowness

Try a provider that answers quickly but fails 70% of the time:

```bash
$ curl -s -X POST localhost:9000/chaos -H 'Content-Type: application/json' -d '{"delay_ms": 20, "error_rate": 0.7}'
$ python load.py 20
```

Does the breaker open? How long does each failure take compared with Step 8? Fast failures do not exhaust threads, but the breaker still protects the provider from load while it is unhealthy.

## Record your results

| Stage | Catalogue p95 | Price p95 | Price outcomes | Provider calls in 20 s |
| --- | --- | --- | --- | --- |
| Baseline | | | | |
| Slow provider, 10 s timeout, no breaker | | | | |
| 300 ms timeout | | | | |
| Timeout + breaker + fallback | | | | |
| 70% errors + breaker | | | | |

### Questions for your report

1. Why did a slow pricing provider make `/courses` slow, even though `/courses` never calls it? What resource ran out?
2. Timeouts alone fixed the catalogue. What problem did the circuit breaker solve that timeouts did not?
3. Is showing a cached price acceptable for a **price**? When would a stale value be dangerous, and what should the page do instead (for example at checkout)?
4. The rate limiter fails if Redis is down — what does the current code do then? Change it to **fail open** for this API, and explain when you would **fail closed** instead.
5. Each API instance has its own breaker. With 20 API instances, what changes? Would you share breaker state between them?
6. Which limits would you add for a real login endpoint, and what key would you use for each?

## Clean up

```bash
$ docker compose down -v
```

## Extension challenges

1. **Bulkhead:** limit concurrent provider calls to 10 with a `BoundedSemaphore`, rejecting immediately when full, and repeat Step 6 with a 10 s timeout. Does the catalogue survive without a breaker?
2. **Two API instances:** run a second API on another port sharing the same Redis, split `ratelimit.py` requests between them, and confirm the limit still holds across both.
3. **Sliding window:** implement the sliding window counter as a second Lua script and compare its behaviour at window boundaries with the token bucket.
4. **Retries with backoff:** add one retry with jitter to `fetch_price`, and measure how it changes provider calls in Step 7. Should the retry happen when the breaker is open?
5. **Metrics:** expose breaker state and rate-limit rejections as Prometheus metrics, and write an alert rule for "breaker open for more than 1 minute".

## Key takeaways

- A distributed rate limiter needs a shared store and an atomic check-and-update; the token bucket allows bursts and refills steadily.
- A slow dependency can exhaust a service's threads and take down unrelated features.
- Timeouts release resources; circuit breakers stop the calls and protect the dependency; fallbacks keep the feature useful.
- Breakers recover on their own through half-open trials.
- Measure every reliability change under load. Intuition is not enough.

**Next module:** Module 8 covers infrastructure and security — [virtual machines and containers](/notes/system-design/vms-and-containers/), OAuth 2.0 and OpenID Connect, single sign-on, TLS and mTLS, geospatial indexing, and securing service-to-service communication.
