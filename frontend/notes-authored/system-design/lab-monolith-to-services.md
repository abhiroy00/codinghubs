---
title: "Lab: From Monolith to Services"
description: Extract a notification service from a small enrolment monolith with the strangler fig pattern — measure the cost of a slow call inside a transaction, add a transactional outbox and Redis Streams, build an idempotent consumer with its own database, migrate data, switch routing at an Nginx proxy, and test failures and duplicates.
---

## What you will build

You start with a small **enrolment monolith**: students enrol in a course, and the same request sends a welcome email. The email provider is slow and unreliable — and it is called **inside the database transaction**. You will feel exactly why that hurts, then fix it by extracting a **notification service** step by step, without ever stopping the system.

```text
 Before:   client ─► Nginx ─► Monolith ─(sends email inline)─► PostgreSQL "monolith"

 After:    client ─► Nginx ─┬─► Monolith ──writes──► PostgreSQL "monolith" (enrolments + outbox)
                            │                              │
                            │                     Relay ───┘──XADD──► Redis Stream "enrolment-events"
                            │                                                   │
                            └─► Notification API ◄── PostgreSQL "notifications" ◄── Notification worker
                                (/notifications/*)                                  (sends email, idempotent)
```

Along the way you will use ideas from the whole module: [monoliths and microservices](/notes/system-design/monoliths-and-microservices/) (the strangler fig), [event-driven architecture](/notes/system-design/event-driven-architecture/) (events, idempotent consumers, dead letters) and the transactional outbox from [transactions](/notes/system-design/transactions/).

## What you need

- Docker with Compose v2 and Python 3.10+ on your machine (only for the small load script).
- About 90 minutes.

## Project layout

```text
monolith-lab/
├── docker-compose.yml
├── init.sql
├── nginx.conf
├── measure.py
├── monolith/
│   ├── Dockerfile
│   ├── app.py
│   └── relay.py
└── notifications/
    ├── Dockerfile
    ├── app.py
    ├── consumer.py
    └── migrate.py
```

## Step 1 — The databases

`init.sql` creates **two separate databases** on one PostgreSQL server: the monolith's and the future notification service's. (In production they would usually be separate servers with separate credentials; separate databases are enough to enforce "no shared tables" here.)

```sql
-- runs inside the default database "monolith"
CREATE TABLE courses (
    id    INT PRIMARY KEY,
    title TEXT NOT NULL,
    seats INT  NOT NULL
);

CREATE TABLE enrolments (
    id         BIGSERIAL PRIMARY KEY,
    student_id INT NOT NULL,
    course_id  INT NOT NULL REFERENCES courses (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (student_id, course_id)
);

CREATE TABLE notifications (
    id         BIGSERIAL PRIMARY KEY,
    student_id INT  NOT NULL,
    message    TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE outbox (
    id           BIGSERIAL PRIMARY KEY,
    event_id     UUID  NOT NULL UNIQUE,
    event_type   TEXT  NOT NULL,
    payload      JSONB NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at TIMESTAMPTZ
);

INSERT INTO courses VALUES (1, 'System Design with AI', 1000), (2, 'Python for Data Science', 1000);

-- the notification service's own database
CREATE DATABASE notifications;
\connect notifications

CREATE TABLE notifications (
    id         BIGSERIAL PRIMARY KEY,
    student_id INT  NOT NULL,
    message    TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    legacy_id  BIGINT UNIQUE              -- id in the monolith, for rows copied during migration
);

CREATE TABLE processed_events (
    event_id     UUID PRIMARY KEY,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## Step 2 — The monolith

`monolith/Dockerfile` (copy the same file to `notifications/Dockerfile`):

```dockerfile
FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir fastapi "uvicorn[standard]" "psycopg[binary]" redis
COPY . .
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
```

`monolith/app.py`. Read it carefully — the `NOTIFY_MODE` switch is how you will move from the old behaviour to the new one without changing code:

```python
import json
import os
import random
import time
import uuid

import psycopg
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

DATABASE_URL = os.environ["DATABASE_URL"]
NOTIFY_MODE = os.environ.get("NOTIFY_MODE", "sync")      # "sync" (old) or "outbox" (new)

app = FastAPI()


class EnrolRequest(BaseModel):
    student_id: int
    course_id: int


def send_email(student_id: int, text: str) -> None:
    """A slow, unreliable email provider (simulated)."""
    time.sleep(1.5)
    if random.random() < 0.2:
        raise RuntimeError("email provider timed out")


@app.post("/enrolments")
def enrol(req: EnrolRequest):
    with psycopg.connect(DATABASE_URL) as conn:      # commits on success, rolls back on any exception
        course = conn.execute(
            "SELECT title, seats FROM courses WHERE id = %s FOR UPDATE", (req.course_id,)
        ).fetchone()
        if course is None:
            raise HTTPException(404, "no such course")
        title, seats = course
        taken = conn.execute(
            "SELECT count(*) FROM enrolments WHERE course_id = %s", (req.course_id,)
        ).fetchone()[0]
        if taken >= seats:
            raise HTTPException(409, "course is full")
        try:
            enrolment_id = conn.execute(
                "INSERT INTO enrolments (student_id, course_id) VALUES (%s, %s) RETURNING id",
                (req.student_id, req.course_id),
            ).fetchone()[0]
        except psycopg.errors.UniqueViolation:
            raise HTTPException(409, "already enrolled")

        text = f"Welcome to {title}! Your enrolment number is {enrolment_id}."
        if NOTIFY_MODE == "sync":
            try:
                send_email(req.student_id, text)      # slow and flaky, while holding the course row lock
            except RuntimeError as error:
                raise HTTPException(502, str(error))  # ...and a failed email cancels the enrolment
            conn.execute(
                "INSERT INTO notifications (student_id, message) VALUES (%s, %s)",
                (req.student_id, text),
            )
        else:
            event = {
                "event_id": str(uuid.uuid4()),
                "event_type": "StudentEnrolled",
                "data": {
                    "enrolment_id": enrolment_id,
                    "student_id": req.student_id,
                    "course_id": req.course_id,
                    "course_title": title,
                },
            }
            conn.execute(                              # same transaction as the enrolment
                "INSERT INTO outbox (event_id, event_type, payload) VALUES (%s, %s, %s)",
                (event["event_id"], event["event_type"], json.dumps(event)),
            )
    return {"enrolment_id": enrolment_id, "served_by": "monolith"}


@app.get("/notifications/{student_id}")
def notifications(student_id: int):
    with psycopg.connect(DATABASE_URL) as conn:
        rows = conn.execute(
            "SELECT message, created_at FROM notifications WHERE student_id = %s ORDER BY id",
            (student_id,),
        ).fetchall()
    return {"served_by": "monolith",
            "notifications": [{"message": m, "at": str(at)} for m, at in rows]}
```

`nginx.conf` — the proxy that will let you strangle the monolith later. For now everything goes to the monolith:

```nginx
events {}

http {
    server {
        listen 80;
        resolver 127.0.0.11 valid=10s;            # Docker's internal DNS

        location / {
            set $monolith http://monolith:8000;
            proxy_pass $monolith;
        }
    }
}
```

(Using a variable in `proxy_pass` makes Nginx look up the name when requests arrive, so it starts even before every container exists.)

`docker-compose.yml`:

```yaml
x-notification-env: &notification-env
  DATABASE_URL: postgresql://lab:lab@db:5432/notifications
  MONOLITH_DATABASE_URL: postgresql://lab:lab@db:5432/monolith
  REDIS_URL: redis://redis:6379/0
  CONSUMER_NAME: worker-1

services:
  db:
    image: postgres:16
    environment: { POSTGRES_USER: lab, POSTGRES_PASSWORD: lab, POSTGRES_DB: monolith }
    volumes: ["./init.sql:/docker-entrypoint-initdb.d/init.sql:ro"]
    ports: ["5450:5432"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U lab -d monolith"]
      interval: 2s
      retries: 20

  redis:
    image: redis:7

  monolith:
    build: ./monolith
    environment:
      DATABASE_URL: postgresql://lab:lab@db:5432/monolith
      NOTIFY_MODE: ${NOTIFY_MODE:-sync}
    depends_on: { db: { condition: service_healthy } }

  relay:
    build: ./monolith
    command: ["python", "-u", "relay.py"]
    environment:
      DATABASE_URL: postgresql://lab:lab@db:5432/monolith
      REDIS_URL: redis://redis:6379/0
    depends_on: { db: { condition: service_healthy }, redis: { condition: service_started } }

  notifications-api:
    build: ./notifications
    environment: *notification-env
    depends_on: { db: { condition: service_healthy } }

  notifications-worker:
    build: ./notifications
    command: ["python", "-u", "consumer.py"]
    environment: *notification-env
    depends_on: { db: { condition: service_healthy }, redis: { condition: service_started } }

  proxy:
    image: nginx:1.27
    volumes: ["./nginx.conf:/etc/nginx/nginx.conf:ro"]
    ports: ["8080:80"]
```

Start **only the monolith world**:

```bash
$ docker compose up -d --build db redis monolith proxy
$ curl -s -X POST localhost:8080/enrolments -H 'Content-Type: application/json' \
       -d '{"student_id": 1, "course_id": 1}'
$ curl -s localhost:8080/notifications/1
```

The first call takes about 1.5 seconds (the email). Run it for a few different student IDs: roughly one in five fails with `502 email provider timed out` — and that student **is not enrolled**, because the failed email rolled back the transaction.

## Step 3 — Measure the baseline

`measure.py` enrols a batch of students concurrently and reports success and latency:

```python
import json
import statistics
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

BASE = "http://localhost:8080"
first, count = int(sys.argv[1]), int(sys.argv[2])


def enrol(student_id: int):
    body = json.dumps({"student_id": student_id, "course_id": 1}).encode()
    request = urllib.request.Request(f"{BASE}/enrolments", data=body, method="POST",
                                     headers={"Content-Type": "application/json"})
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            ok = response.status == 200
    except (urllib.error.URLError, TimeoutError):
        ok = False
    return ok, time.perf_counter() - start


with ThreadPoolExecutor(max_workers=10) as pool:
    results = list(pool.map(enrol, range(first, first + count)))

latencies = sorted(seconds for _, seconds in results)
succeeded = sum(ok for ok, _ in results)
print(f"succeeded {succeeded}/{count}   "
      f"p50 {statistics.median(latencies) * 1000:.0f} ms   "
      f"max {latencies[-1] * 1000:.0f} ms")
```

```bash
$ python measure.py 100 20
```

Record the numbers. You should see about 80% success, and latencies that **climb to 20–30 seconds** even though each request does only 1.5 s of work. Why? `SELECT … FOR UPDATE` locks the course row, and the lock is held **while waiting for the email**, so all enrolments in the same course run one after another. A slow external call inside a transaction turns into a queue for everyone.

## Step 4 — Find the seam

Before writing a new service, look at the monolith and list everything the "notifications" capability touches:

| Concern | Where in the monolith |
| --- | --- |
| Data | `notifications` table |
| Behaviour | `send_email`, building the welcome text |
| Trigger | Inline at the end of `enrol` |
| Read API | `GET /notifications/{student_id}` |

The trigger is the coupling to break: instead of *calling* the email code, the monolith should *announce* `StudentEnrolled` and let someone else react. Notice the event must carry `course_title`, so the new service will never need to read the monolith's `courses` table.

## Step 5 — Publish events with the outbox

In `outbox` mode, the monolith only writes an event row in the **same transaction** as the enrolment. A separate relay publishes outbox rows to a Redis Stream.

`monolith/relay.py`:

```python
import json
import os
import time

import psycopg
import redis

STREAM = "enrolment-events"
db = psycopg.connect(os.environ["DATABASE_URL"], autocommit=True)
broker = redis.Redis.from_url(os.environ["REDIS_URL"])

while True:
    with db.transaction():
        rows = db.execute(
            "SELECT id, payload FROM outbox WHERE published_at IS NULL "
            "ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED"
        ).fetchall()
        for row_id, payload in rows:
            broker.xadd(STREAM, {"event": json.dumps(payload)})
            db.execute("UPDATE outbox SET published_at = now() WHERE id = %s", (row_id,))
    if rows:
        print(f"published {len(rows)} events", flush=True)
    else:
        time.sleep(0.5)
```

If the relay crashes after `XADD` but before its transaction commits, those rows are published again on restart — **at-least-once** delivery. The consumer will have to cope with duplicates.

Switch the monolith to outbox mode and start the relay:

```bash
$ NOTIFY_MODE=outbox docker compose up -d monolith relay
$ python measure.py 200 20
$ docker compose exec redis redis-cli XLEN enrolment-events
```

Every enrolment now succeeds in milliseconds, and the events wait safely in the stream — even though **no notification service exists yet**. That is the broker buffering for you.

## Step 6 — Build the notification service

`notifications/app.py` — the read API, using only the service's own database:

```python
import os

import psycopg
from fastapi import FastAPI

DATABASE_URL = os.environ["DATABASE_URL"]
app = FastAPI()


@app.get("/notifications/{student_id}")
def notifications(student_id: int):
    with psycopg.connect(DATABASE_URL) as conn:
        rows = conn.execute(
            "SELECT message, created_at FROM notifications WHERE student_id = %s ORDER BY created_at, id",
            (student_id,),
        ).fetchall()
    return {"served_by": "notification-service",
            "notifications": [{"message": m, "at": str(at)} for m, at in rows]}
```

`notifications/consumer.py` — the worker. It reads with a **consumer group**, retries the email, dead-letters events that keep failing, and skips duplicates:

```python
import json
import os
import random
import time

import psycopg
import redis

STREAM, GROUP, DLQ = "enrolment-events", "notification-service", "enrolment-events-dlq"
CONSUMER = os.environ.get("CONSUMER_NAME", "worker-1")

db = psycopg.connect(os.environ["DATABASE_URL"], autocommit=True)
broker = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)

try:
    broker.xgroup_create(STREAM, GROUP, id="0", mkstream=True)   # start from the oldest event
except redis.ResponseError as error:
    if "BUSYGROUP" not in str(error):                            # group already exists: fine
        raise


def send_email(student_id: int, text: str) -> None:
    time.sleep(1.5)
    if random.random() < 0.2:
        raise RuntimeError("email provider timed out")


def handle(event: dict) -> str:
    event_id = event["event_id"]
    if db.execute("SELECT 1 FROM processed_events WHERE event_id = %s", (event_id,)).fetchone():
        return "duplicate, skipped"
    data = event["data"]
    text = f"Welcome to {data['course_title']}! Your enrolment number is {data['enrolment_id']}."
    for attempt in range(3):                                     # retry with backoff: 1 s, 2 s
        try:
            send_email(data["student_id"], text)
            break
        except RuntimeError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)
    with db.transaction():                                       # record the result and the event id together
        db.execute("INSERT INTO notifications (student_id, message) VALUES (%s, %s)",
                   (data["student_id"], text))
        db.execute("INSERT INTO processed_events (event_id) VALUES (%s)", (event_id,))
    return "sent"


def process(batch) -> None:
    for _stream, entries in batch or []:
        for message_id, fields in entries:
            event = json.loads(fields["event"])
            try:
                result = handle(event)
            except Exception as error:                           # gave up: park it, do not block the stream
                broker.xadd(DLQ, {"event": fields["event"], "error": str(error)})
                result = "dead-lettered"
            broker.xack(STREAM, GROUP, message_id)
            print(message_id, event["event_id"], result, flush=True)


process(broker.xreadgroup(GROUP, CONSUMER, {STREAM: "0"}))           # first: our unacknowledged messages
while True:
    process(broker.xreadgroup(GROUP, CONSUMER, {STREAM: ">"}, count=10, block=5000))
```

`notifications/migrate.py` — copies existing notifications from the monolith, safely re-runnable thanks to `legacy_id`:

```python
import os

import psycopg

with psycopg.connect(os.environ["MONOLITH_DATABASE_URL"]) as old, \
        psycopg.connect(os.environ["DATABASE_URL"]) as new:
    rows = old.execute(
        "SELECT id, student_id, message, created_at FROM notifications ORDER BY id"
    ).fetchall()
    with new.cursor() as cur:
        cur.executemany(
            "INSERT INTO notifications (legacy_id, student_id, message, created_at) "
            "VALUES (%s, %s, %s, %s) ON CONFLICT (legacy_id) DO NOTHING",
            rows,
        )
    print(f"copied {len(rows)} notifications from the monolith")
```

Start the service, copy the history, and watch the worker drain the backlog from Step 5:

```bash
$ docker compose up -d --build notifications-api notifications-worker
$ docker compose run --rm notifications-worker python migrate.py
$ docker compose logs -f notifications-worker        # Ctrl+C to stop watching
```

The migration is safe to run now because, in outbox mode, the monolith no longer writes to its own `notifications` table — that table is frozen.

## Step 7 — Strangle: move the route

So far clients still read notifications from the monolith (which no longer receives new ones). Move the route in `nginx.conf`:

```nginx
events {}

http {
    server {
        listen 80;
        resolver 127.0.0.11 valid=10s;

        location /notifications/ {
            set $notifications http://notifications-api:8000;
            proxy_pass $notifications;
        }

        location / {
            set $monolith http://monolith:8000;
            proxy_pass $monolith;
        }
    }
}
```

```bash
$ docker compose exec proxy nginx -s reload
$ curl -s localhost:8080/notifications/1           # a Step 2 notification, now from the new service
$ curl -s localhost:8080/notifications/205         # one created through the event flow
```

Check `served_by` in each response. Clients did not change anything — the proxy moved the traffic. To roll back, restore the old `nginx.conf` and reload.

## Step 8 — Measure again

```bash
$ python measure.py 300 20
```

Compare with Step 3: enrolment success should now be 100% and latency in the tens of milliseconds, because the slow, flaky work moved out of the request and out of the transaction.

## Step 9 — Break things on purpose

**A. The notification service is down.**

```bash
$ docker compose stop notifications-worker
$ python measure.py 400 10                                     # enrolments still succeed
$ docker compose exec redis redis-cli XINFO GROUPS enrolment-events   # look at "lag"
$ docker compose start notifications-worker                    # it catches up on its own
```

**B. A duplicate event.** Pretend the relay crashed after publishing but before marking a row as sent:

```bash
$ docker compose exec db psql -U lab -d monolith \
    -c "UPDATE outbox SET published_at = NULL WHERE id = (SELECT min(id) FROM outbox)"
$ docker compose logs --tail 5 notifications-worker            # "duplicate, skipped"
```

**C. Dead letters.** With a 20% failure rate and three attempts, about 1 in 125 events ends up in the DLQ. Check:

```bash
$ docker compose exec redis redis-cli XRANGE enrolment-events-dlq - +
```

How would you replay these once the email provider is healthy? (Write a tiny script that re-adds each DLQ entry to `enrolment-events` and deletes it from the DLQ.)

## Step 10 — Remove the old code

The last strangler step is deletion. In the monolith:

1. Delete the `sync` branch and `send_email` from `enrol`, making outbox mode the only mode.
2. Delete the `GET /notifications/{student_id}` endpoint.
3. After a safe period with backups, drop the monolith's `notifications` table.

The monolith is now smaller, and notifications can be deployed, scaled (run more workers with different `CONSUMER_NAME`s) and changed independently.

## Record your results

| Measurement | Monolith (sync) | Extracted service (outbox) |
| --- | --- | --- |
| Enrolments succeeded (out of 20) | | |
| p50 enrolment latency | | |
| Max enrolment latency | | |
| Enrolments possible while the email system is down? | | |
| Events in the DLQ after your runs | | |

### Questions for your report

1. Why did latency in Step 3 grow far beyond 1.5 seconds? Which line caused it?
2. In sync mode, a failed email cancelled the enrolment. Was that the right business behaviour? Who should decide?
3. The consumer sends the email **before** recording `processed_events`. What happens if it crashes between the two? Could a student get two emails? How would you reduce this (hint: idempotency keys at the email provider)?
4. Why does the event carry `course_title` instead of letting the service read the `courses` table?
5. Students now see their notification a little after enrolling. Where else in a real product would this eventual consistency be visible, and is it acceptable?
6. Which part of the monolith would you extract next, and why? Which would you never extract?

## Clean up

```bash
$ docker compose down -v
```

## Extension challenges

1. **Scale the worker:** run two workers with different `CONSUMER_NAME`s and confirm each event is processed once. Use `XAUTOCLAIM` so a dead worker's pending messages are taken over by the other.
2. **Choreography:** add a "certificate" service that listens to a new `CourseCompleted` event.
3. **Tracing:** add a `correlation_id` from the HTTP request to the event and log it in every service.
4. **Kafka instead of Redis Streams:** replace the relay's `XADD` with a Kafka producer keyed by `student_id`, and compare ordering guarantees.
5. **Debezium:** replace the polling relay with change data capture reading the outbox table from PostgreSQL's write-ahead log.

## Key takeaways

- Never hold a database transaction (or lock) open while calling a slow external service.
- The strangler fig extracts a capability step by step: find the seam, publish events, build the service with its own data, migrate, reroute, then delete the old code.
- The outbox makes "save and publish" atomic; consumers must then be idempotent.
- A broker lets producers keep working while consumers are down, and consumer lag tells you how far behind they are.
- Dead-letter queues stop one bad event from blocking all the others.

**Next module:** Module 6 goes deeper into the plumbing used here — [message brokers](/notes/system-design/message-brokers/), queues, publish–subscribe, API gateways, REST, GraphQL and gRPC, and real-time connections.
