---
title: "Lab: Live Notifications with Kafka and WebSockets"
description: Build a real-time notification system — a FastAPI producer publishing keyed events to a Kafka-compatible broker (Redpanda), a history consumer group in Redis, two WebSocket gateways behind Nginx fanning out to browsers, reconnect with backoff and replay of missed messages, and experiments with partitions, consumer groups and lag.
---

## What you will build

A live notification system like the one a learning platform uses for "Your class starts in 5 minutes" or "Assignment graded":

```text
                                               ┌──► history worker(s) ── group "history" ──► Redis (last 100 per student)
 curl / load script ──► Notify API ──► Kafka topic "notifications" (3 partitions, key = student_id)
                         (FastAPI)             ├──► gateway-1 ──WS──┐
                                               └──► gateway-2 ──WS──┤◄── Nginx :8080 ◄── browser tabs
                                                 (each reads ALL     │      (round robin)
                                                  partitions)        └── replay from Redis on reconnect
```

You will practise everything from this module: a [message broker](/notes/system-design/message-brokers/) with partitions and consumer groups, [publish–subscribe](/notes/system-design/publish-subscribe/) fan-out across servers, [WebSockets](/notes/system-design/long-polling-websockets-sse/) with reconnection and resume, and a load balancer in front of stateful connections.

We use **Redpanda**, a Kafka-compatible broker that runs as a single small container — the client code is ordinary Kafka code and would work unchanged against Apache Kafka.

## What you need

- Docker with Compose v2, Python 3.10+ (for the load script), and a browser.
- About 90 minutes.

## Project layout

```text
notify-lab/
├── docker-compose.yml
├── nginx.conf
├── load.py
└── app/
    ├── Dockerfile
    ├── api.py
    ├── history.py
    ├── gateway.py
    └── client.html
```

## Step 1 — Infrastructure

`docker-compose.yml`:

```yaml
x-app: &app
  build: ./app
  environment: &env
    KAFKA_BROKERS: redpanda:9092
    REDIS_URL: redis://redis:6379/0
  depends_on: [redpanda, redis]

services:
  redpanda:
    image: redpandadata/redpanda:v24.2.7
    command:
      - redpanda start
      - --mode dev-container
      - --smp 1
      - --kafka-addr internal://0.0.0.0:9092,external://0.0.0.0:19092
      - --advertise-kafka-addr internal://redpanda:9092,external://localhost:19092
    ports: ["19092:19092"]

  redis:
    image: redis:7

  api:
    <<: *app
    command: ["uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8000"]
    ports: ["8000:8000"]

  history:
    <<: *app
    command: ["python", "-u", "history.py"]

  gateway-1:
    <<: *app
    command: ["uvicorn", "gateway:app", "--host", "0.0.0.0", "--port", "8000"]
    environment: { <<: *env, INSTANCE: gateway-1 }

  gateway-2:
    <<: *app
    command: ["uvicorn", "gateway:app", "--host", "0.0.0.0", "--port", "8000"]
    environment: { <<: *env, INSTANCE: gateway-2 }

  nginx:
    image: nginx:1.27
    volumes: ["./nginx.conf:/etc/nginx/nginx.conf:ro"]
    ports: ["8080:80"]
    depends_on: [gateway-1, gateway-2]
```

`app/Dockerfile`:

```dockerfile
FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir fastapi "uvicorn[standard]" aiokafka "redis>=5"
COPY . .
```

`nginx.conf` — a WebSocket-aware load balancer:

```nginx
events {}

http {
    upstream gateways {
        server gateway-1:8000 max_fails=1 fail_timeout=5s;
        server gateway-2:8000 max_fails=1 fail_timeout=5s;
    }

    map $http_upgrade $connection_upgrade {
        default upgrade;
        ''      close;
    }

    server {
        listen 80;

        location / {
            proxy_pass http://gateways;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;              # pass the WebSocket upgrade through
            proxy_set_header Connection $connection_upgrade;
            proxy_read_timeout 3600s;                            # do not cut idle connections after 60 s
        }
    }
}
```

## Step 2 — The producer API

`app/api.py` gives every notification a **per-student sequence number** (from Redis `INCR`) and publishes it with the **student ID as the key**, so all of one student's notifications land in the same partition, in order:

```python
import json
import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone

import redis.asyncio as redis
from aiokafka import AIOKafkaProducer
from fastapi import FastAPI
from pydantic import BaseModel

store = redis.from_url(os.environ["REDIS_URL"], decode_responses=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.producer = AIOKafkaProducer(
        bootstrap_servers=os.environ["KAFKA_BROKERS"],
        acks="all",                       # wait until the broker has stored the message
        enable_idempotence=True,          # producer retries cannot create duplicates in the log
    )
    await app.state.producer.start()
    yield
    await app.state.producer.stop()


app = FastAPI(lifespan=lifespan)


class Notification(BaseModel):
    student_id: int
    title: str
    body: str = ""


@app.post("/notify")
async def notify(notification: Notification):
    seq = await store.incr(f"seq:{notification.student_id}")
    message = {
        "student_id": notification.student_id,
        "seq": seq,
        "title": notification.title,
        "body": notification.body,
        "at": datetime.now(timezone.utc).isoformat(),
    }
    metadata = await app.state.producer.send_and_wait(
        "notifications",
        json.dumps(message).encode(),
        key=str(notification.student_id).encode(),
    )
    return {"seq": seq, "partition": metadata.partition, "offset": metadata.offset}
```

## Step 3 — The history consumer group

`app/history.py` keeps the last 100 notifications per student in a Redis sorted set, scored by `seq`. It belongs to the consumer group **`history`**: if you run several copies, they **share** the partitions.

```python
import asyncio
import json
import os

import redis.asyncio as redis
from aiokafka import AIOKafkaConsumer


async def main() -> None:
    store = redis.from_url(os.environ["REDIS_URL"], decode_responses=True)
    consumer = AIOKafkaConsumer(
        "notifications",
        bootstrap_servers=os.environ["KAFKA_BROKERS"],
        group_id="history",
        auto_offset_reset="earliest",
        enable_auto_commit=False,
    )
    await consumer.start()
    try:
        async for record in consumer:
            message = json.loads(record.value)
            key = f"history:{message['student_id']}"
            await store.zadd(key, {record.value.decode(): message["seq"]})   # same member again = no duplicate
            await store.zremrangebyrank(key, 0, -101)                        # keep only the newest 100
            await consumer.commit()                                          # commit after storing
            print(f"partition {record.partition} offset {record.offset} "
                  f"student {message['student_id']} seq {message['seq']}", flush=True)
    finally:
        await consumer.stop()


asyncio.run(main())
```

## Step 4 — The WebSocket gateways

`app/gateway.py`. Each gateway instance:

1. accepts WebSocket connections and remembers which student is connected **to this instance**,
2. replays missed notifications from Redis when a client connects with `last_seq`,
3. reads **every** partition of the topic (no consumer group — each gateway must see all messages, because any student may be connected to it) and pushes messages to its local connections.

```python
import asyncio
import json
import os
from contextlib import asynccontextmanager
from pathlib import Path

import redis.asyncio as redis
from aiokafka import AIOKafkaConsumer
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse

INSTANCE = os.environ["INSTANCE"]
store = redis.from_url(os.environ["REDIS_URL"], decode_responses=True)
connections: dict[int, set[WebSocket]] = {}          # student_id -> sockets on THIS instance


async def push_from_kafka() -> None:
    consumer = AIOKafkaConsumer(
        "notifications",
        bootstrap_servers=os.environ["KAFKA_BROKERS"],
        group_id=None,                 # no group: this instance reads all partitions by itself
        auto_offset_reset="latest",    # live delivery only; history covers the past
    )
    await consumer.start()
    try:
        async for record in consumer:
            message = json.loads(record.value)
            for socket in list(connections.get(message["student_id"], ())):
                try:
                    await socket.send_json({**message, "via": INSTANCE})
                except Exception:
                    connections[message["student_id"]].discard(socket)
    finally:
        await consumer.stop()


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(push_from_kafka())
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan)


@app.get("/")
async def page() -> HTMLResponse:
    return HTMLResponse(Path("client.html").read_text())


@app.websocket("/ws")
async def websocket(socket: WebSocket, student_id: int, last_seq: int = 0):
    # Demo only: a real system authenticates with a cookie or short-lived ticket, never a bare id.
    await socket.accept()
    connections.setdefault(student_id, set()).add(socket)       # register first, then replay
    try:
        missed = await store.zrangebyscore(f"history:{student_id}", f"({last_seq}", "+inf")
        for item in missed:
            await socket.send_json({**json.loads(item), "via": f"{INSTANCE} (replay)"})
        while True:
            await socket.receive_text()                         # keep the connection open
    except WebSocketDisconnect:
        pass
    finally:
        connections[student_id].discard(socket)
```

Registering **before** replaying means no message can fall into the gap between "read history" and "start live delivery" — at worst a message arrives twice, and the client removes duplicates by `seq`.

## Step 5 — The browser client

`app/client.html` — reconnects with exponential backoff and jitter, resumes from the last `seq`, removes duplicates, and shows end-to-end latency:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Live notifications</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 2rem; }
    li { margin: 0.3rem 0; }
    .replay { color: #6b7280; }
  </style>
</head>
<body>
  <h1>Notifications for student <span id="student"></span></h1>
  <p id="status">connecting…</p>
  <ul id="list"></ul>
  <script>
    const studentId = new URLSearchParams(location.search).get('student') || '5012'
    document.getElementById('student').textContent = studentId
    const seen = new Set()
    let lastSeq = 0
    let attempt = 0

    function setStatus(text) { document.getElementById('status').textContent = text }

    function connect() {
      const socket = new WebSocket(`ws://${location.host}/ws?student_id=${studentId}&last_seq=${lastSeq}`)
      socket.onopen = () => { attempt = 0; setStatus('connected') }
      socket.onmessage = event => {
        const message = JSON.parse(event.data)
        if (seen.has(message.seq)) return                      // duplicate (replay + live overlap)
        seen.add(message.seq)
        lastSeq = Math.max(lastSeq, message.seq)
        const latency = Date.now() - Date.parse(message.at)
        const item = document.createElement('li')
        item.textContent = `#${message.seq} ${message.title} — via ${message.via}, ${latency} ms`
        if (message.via.includes('replay')) item.className = 'replay'
        document.getElementById('list').prepend(item)
      }
      socket.onclose = () => {
        const delay = Math.min(30000, 500 * 2 ** attempt++) * (0.5 + Math.random() / 2)
        setStatus(`disconnected — retrying in ${Math.round(delay)} ms`)
        setTimeout(connect, delay)
      }
    }

    connect()
  </script>
</body>
</html>
```

## Step 6 — Start it and send notifications

```bash
$ docker compose up -d redpanda redis
$ docker compose exec redpanda rpk topic create notifications -p 3   # create it before any client auto-creates it with 1 partition
$ docker compose up -d --build
```

Open **http://localhost:8080/?student=5012** in two or three tabs and **http://localhost:8080/?student=6001** in another. Then:

```bash
$ curl -s -X POST localhost:8000/notify -H 'Content-Type: application/json' \
       -d '{"student_id": 5012, "title": "Your System Design class starts in 5 minutes"}'
$ curl -s -X POST localhost:8000/notify -H 'Content-Type: application/json' \
       -d '{"student_id": 6001, "title": "Assignment 3 graded: 18/20"}'
```

Observe:

- Every tab for student 5012 shows the message — even tabs connected to **different gateways** (look at `via`). That is cross-server fan-out.
- Student 6001's tab only shows its own message.
- The API response shows the **partition** each message went to. Send several for 5012: always the same partition.
- Latency is typically a few milliseconds to tens of milliseconds.

## Step 7 — Look inside the broker

```bash
$ docker compose exec redpanda rpk topic describe notifications -p     # partitions and offsets
$ docker compose exec redpanda rpk topic consume notifications -n 3     # read three messages
$ docker compose exec redpanda rpk group describe history               # offsets and LAG per partition
```

The `history` group shows one committed offset per partition and a lag of 0. The gateways do not appear as groups — they read without one.

## Step 8 — Disconnect and resume

1. Stop both gateways — every tab shows "disconnected — retrying…" with growing delays:

   ```bash
   $ docker compose stop gateway-1 gateway-2
   ```

2. While they are down, send three notifications to student 5012 (with the curl command above). They are safely stored in Kafka, and the history worker writes them to Redis.
3. Start the gateways again:

   ```bash
   $ docker compose start gateway-1 gateway-2
   ```

The tabs reconnect and the three missed notifications appear in grey, marked **replay**. Nothing was lost, and nothing appears twice.

Now stop **only** `gateway-1`. Tabs connected to it reconnect through Nginx to `gateway-2`. Send a notification: all tabs still receive it.

## Step 9 — Consumer groups and partitions

Scale the history worker and watch the group rebalance:

```bash
$ docker compose up -d --scale history=2
$ docker compose exec redpanda rpk group describe history
$ docker compose up -d --scale history=4
$ docker compose exec redpanda rpk group describe history
```

With 2 workers, the 3 partitions are split between them (2 + 1). With 4 workers, **one worker gets no partition** and sits idle — the number of partitions caps a group's parallelism.

## Step 10 — Load and lag

`load.py` sends many notifications concurrently to random students:

```python
import json
import random
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

total = int(sys.argv[1]) if len(sys.argv) > 1 else 2000


def send(i: int) -> None:
    body = json.dumps({"student_id": random.randint(1, 500), "title": f"Load test {i}"}).encode()
    request = urllib.request.Request("http://localhost:8000/notify", data=body, method="POST",
                                     headers={"Content-Type": "application/json"})
    urllib.request.urlopen(request, timeout=10).read()


start = time.perf_counter()
with ThreadPoolExecutor(max_workers=20) as pool:
    list(pool.map(send, range(total)))
elapsed = time.perf_counter() - start
print(f"sent {total} notifications in {elapsed:.1f} s ({total / elapsed:.0f}/s)")
```

```bash
$ python load.py 2000
$ docker compose exec redpanda rpk group describe history      # run it a few times while the load runs
```

Watch the history group's **lag** rise during the load and fall back to zero afterwards. Then stop the history workers, run the load again, and start them: they catch up from their committed offsets — the log kept every message.

## Record your results

| Measurement | Your result |
| --- | --- |
| Typical end-to-end latency in the browser | |
| Partition used for student 5012 (same every time?) | |
| Messages replayed after both gateways were down | |
| Duplicates shown in the browser | |
| History workers that got a partition with `--scale history=4` | |
| Load test throughput (notifications/s) | |
| Maximum history lag during the load test | |

### Questions for your report

1. Why do gateways read **without** a consumer group, while the history workers **share** one? What would break if both gateways used the same group?
2. Why is the student ID used as the message key? What would happen to ordering without a key?
3. The API calls Redis `INCR` and then publishes. What if the publish fails after `INCR`? What would the client see, and does it matter?
4. If a gateway has 50,000 connected students, it still reads **every** message for every student. When does this design stop scaling, and what would you change? (Hints: route by student to specific gateways, or use Redis Pub/Sub channels per student.)
5. How would you authenticate the WebSocket properly, instead of trusting `student_id` in the URL?
6. When the app is closed on a phone, this system cannot reach the student. What would you add?

## Clean up

```bash
$ docker compose down -v
```

## Extension challenges

1. **SSE version:** add a `/stream` endpoint to the gateway that sends the same notifications as Server-Sent Events, with `id:` set to `seq`, and use `EventSource` (which sends `Last-Event-ID` automatically).
2. **Read receipts:** let the client send `{"type": "read", "seq": 7}` over the socket and store the last read sequence in Redis.
3. **Targeted fan-out:** replace "every gateway reads everything" with Redis Pub/Sub channels per student: each gateway subscribes only to channels of students connected to it.
4. **Dead letters:** make the history worker fail on a malformed message, and send such messages to a `notifications-dlq` topic instead of blocking the partition.
5. **Batch notifications:** add `POST /notify-batch` for "class starting" messages to 300 students at once, and measure how long until the last tab receives it.

## Key takeaways

- Keyed messages keep each student's notifications ordered in one partition.
- Consumer groups share partitions for parallel work; independent consumers each see everything — choose deliberately.
- WebSocket gateways are stateful: fan out across them, and expect clients to reconnect.
- Sequence numbers, a history store and client-side de-duplication make reconnects lossless.
- Lag is the health signal of every consumer; the log lets slow or stopped consumers catch up.

**Next module:** Module 7 is about keeping systems up under failure and overload — circuit breakers, rate limiting, idempotency, service discovery, SLOs and disaster recovery.
