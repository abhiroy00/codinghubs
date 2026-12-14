---
title: Publish–Subscribe
description: The publish–subscribe pattern in depth — topics and subscriptions, fan-out, push vs pull delivery, topic design and filtering, the topic-plus-queue pattern, durable vs ephemeral subscribers, Redis Pub/Sub vs Kafka vs SNS/SQS vs Google Pub/Sub, ordering, slow subscribers and real-world use cases.
---

## The idea in one sentence

**In publish–subscribe (pub/sub), a publisher sends a message to a named topic without knowing who will receive it, and every subscriber to that topic gets its own copy — so one event can trigger any number of independent reactions.**

A [message queue](/notes/system-design/message-queues/) gives each message to **one** worker. Pub/sub gives each message to **every** subscriber. Most event-driven systems are built on pub/sub ([event-driven architecture](/notes/system-design/event-driven-architecture/)).

## A real-life picture: a WhatsApp broadcast channel and a newspaper

A newspaper publisher prints the morning edition once. It does not know every reader personally; anyone who **subscribes** receives a copy at home. A new subscriber starts receiving papers tomorrow without the newspaper changing how it prints. Readers who cancel stop receiving it. Each reader does something different with the same paper — one reads sports, another the share prices.

- The **edition** is the message.
- The **newspaper title** ("Times of India", "Business Standard") is the topic.
- **Readers** are subscribers; each gets **their own copy**.

## How it works

```text
                                     ┌──► Subscription "search-indexer"    ──► updates the search index
 Course service ──publish──► Topic   ├──► Subscription "notifications"     ──► emails interested students
 "CoursePublished"           "courses"├──► Subscription "analytics"         ──► records the event
                                     └──► Subscription "sitemap-builder"   ──► adds the URL to the sitemap
```

- A **topic** is a named channel for a category of messages.
- A **subscription** is a named attachment of one consumer (or one group of workers) to a topic. Each subscription receives every message published after it was created (or, with log-based systems, from any chosen position).
- Within one subscription, several worker instances can share the load — they **compete** for messages, like a queue. Across subscriptions, every subscription gets everything.

That last point is the most important to understand:

```text
 Topic "enrolments"
   ├── subscription "notifications"  ── worker A, worker B, worker C   (share the messages)
   └── subscription "analytics"      ── worker X                       (gets all messages too)
```

## Why use pub/sub

1. **Loose coupling** — the publisher does not know or call subscribers. Adding the sitemap builder needed no change to the course service.
2. **Fan-out** — one event, many independent reactions, each at its own pace.
3. **Independent failure** — if analytics is down, notifications still work; analytics catches up later (with durable subscriptions).
4. **Team independence** — teams subscribe to the facts they need without asking the publishing team to add API calls.

The costs: eventual consistency, flows that are harder to see, and the need for event contracts and versioning.

## Push vs pull delivery

| | Push | Pull |
| --- | --- | --- |
| How | The broker sends messages to the subscriber (often an HTTPS endpoint or open connection) | The subscriber asks the broker for messages when ready |
| Flow control | Broker must avoid overwhelming the subscriber (rate limits, retries with backoff) | Subscriber controls its own rate naturally |
| Good for | Serverless functions, webhooks, low volume | High throughput, batch processing, back-pressure |
| Examples | SNS → HTTP/Lambda, Google Pub/Sub push, webhooks | Kafka consumers, SQS, Google Pub/Sub pull |

## Durable vs ephemeral subscriptions

- **Ephemeral (fire-and-forget)**: only subscribers connected **right now** receive the message. If nobody is listening, it is gone. **Redis Pub/Sub** works like this — perfect for live signals such as "refresh the dashboard" or chat typing indicators, wrong for anything that must not be lost.
- **Durable**: the broker stores messages for each subscription until they are acknowledged (SNS + SQS, Google Pub/Sub, RabbitMQ queues bound to an exchange) or retains the log for all groups (Kafka). A subscriber that was offline catches up.

Ask in every design: **"what happens if this subscriber is down for an hour?"** If the answer must be "it catches up", you need a durable subscription.

## The topic-plus-queue pattern

A very common production pattern combines both models: publish to a **topic**, and give each subscribing service its **own queue**:

```text
                          ┌──► SQS queue "notifications" ──► notification workers (compete)
 Publisher ──► SNS topic ─┼──► SQS queue "search"        ──► search workers (compete)
                          └──► SQS queue "analytics"     ──► analytics workers
```

Each service gets durability, its own retry policy and DLQ, its own scaling and its own pace — and the publisher still knows nothing about them. In RabbitMQ the same shape is a **fanout or topic exchange** with one bound queue per service; in Kafka, it is one topic with one **consumer group** per service.

## Designing topics

**How many topics?** Common approaches:

| Approach | Example | Trade-off |
| --- | --- | --- |
| One topic per event type | `student-enrolled`, `payment-completed` | Precise subscriptions; many topics to manage |
| One topic per entity / aggregate | `enrolments` (with `event_type` inside) | Ordering across all events of one enrolment; subscribers filter types |
| One topic per bounded context | `learning-events` | Few topics; subscribers receive much they ignore |

A useful rule: **events that must stay in order relative to each other belong in the same topic (and partition key).** `StudentEnrolled` and `StudentUnenrolled` for the same enrolment should not travel on two topics that might be processed out of order.

**Naming**: be consistent, e.g. `<domain>.<entity>.<event>.v<version>` — `learning.enrolment.created.v1`.

## Filtering

Subscribers often want only part of a topic:

- **Topic hierarchies and wildcards** — MQTT `school/+/attendance`, RabbitMQ topic exchanges `payment.*.failed`.
- **Attribute filters at the broker** — SNS subscription filter policies, Google Pub/Sub filters: deliver only messages where `country = "IN"` and `amount > 10000`.
- **Consumer-side filtering** — receive everything, ignore what is not needed. Simple, but wastes bandwidth and processing at high volume.

Broker-side filtering saves work; keep filter attributes in message **headers/attributes** so the broker need not parse the body.

## Ordering and duplicates

Pub/sub inherits the delivery properties of the underlying system:

- Most systems give **at-least-once** delivery → **idempotent subscribers** (store processed event IDs).
- Ordering is usually **per partition or ordering key** (Kafka partitions, Google Pub/Sub ordering keys, SNS/SQS FIFO with message group IDs), not global.
- Different subscribers see events at **different times**. The notification service may process `CoursePublished` before the search index has the course. Design so that each subscriber's work stands on its own, or include the data it needs in the event.

## The slow subscriber problem

One subscriber falling behind must not hurt others:

- With **durable per-subscriber queues or consumer groups**, a slow subscriber just builds up its own backlog. Monitor each subscription's lag separately.
- With **ephemeral pub/sub** (Redis Pub/Sub, WebSocket fan-out), the server must buffer messages for slow clients. Redis disconnects clients whose output buffer exceeds a limit; your WebSocket servers need similar limits and a strategy (drop, disconnect, or send a "please refresh" message).
- **Retention** must outlast realistic outages: a subscriber down for 3 days needs 3+ days of retention to recover without data loss.

## Comparing common pub/sub systems

| System | Delivery | Durable | Replay | Ordering | Notes |
| --- | --- | --- | --- | --- | --- |
| **Redis Pub/Sub** | Push to connected clients | No | No | Per channel while connected | Very fast, simple; messages lost if nobody listens |
| **Redis Streams** | Pull with consumer groups | Yes (memory + persistence) | Yes | Per stream | Good small-to-medium option if you already run Redis |
| **RabbitMQ exchanges** | Push to queues | Yes (durable queues) | No (streams feature aside) | Per queue | Flexible routing |
| **Kafka** | Pull, consumer groups | Yes (replicated log) | Yes | Per partition | High throughput, replay, stream processing |
| **AWS SNS (+ SQS)** | Push to queues, HTTP, Lambda, SMS, email | Via SQS | No | FIFO topics per group | Fully managed fan-out |
| **Google Cloud Pub/Sub** | Push or pull | Yes | Seek to time (within retention) | Ordering keys | Fully managed, global |
| **MQTT brokers** (Mosquitto, EMQX) | Push to devices | Optional (QoS, persistent sessions) | Retained last message | Per topic | IoT and mobile devices on poor networks |

## Real-world uses

- **Domain events between services** — `OrderPlaced` fans out to inventory, email, analytics, loyalty.
- **Cache invalidation** — "course 17 changed" tells every app server to drop its local cached copy.
- **Real-time features** — live class chat, "the educator started the session", live quiz leaderboards: app servers subscribe to channels and push to WebSocket clients ([long polling, WebSockets and SSE](/notes/system-design/long-polling-websockets-sse/)).
- **Notifications** — one event drives email, SMS, push and in-app notification channels.
- **IoT** — devices publish sensor readings to MQTT topics; dashboards and alerting subscribe.
- **Data pipelines** — every event also flows into the data warehouse via a subscriber.

## A small example: cache invalidation with Redis Pub/Sub

Every API server keeps a small in-memory cache of course details. When a course changes, all servers must forget their copy:

```python
import json
import threading

import redis

r = redis.Redis(decode_responses=True)
local_cache: dict[int, dict] = {}


def publish_course_changed(course_id: int) -> None:
    r.publish("course-changed", json.dumps({"course_id": course_id}))


def listen_for_invalidations() -> None:
    pubsub = r.pubsub()
    pubsub.subscribe("course-changed")
    for message in pubsub.listen():
        if message["type"] == "message":
            course_id = json.loads(message["data"])["course_id"]
            local_cache.pop(course_id, None)


threading.Thread(target=listen_for_invalidations, daemon=True).start()
```

Redis Pub/Sub is acceptable here because a missed message only means a stale cache — so also give each cached entry a short TTL as a safety net. For something that must not be lost (an enrolment event), use a durable system.

## Common mistakes

- **Using ephemeral pub/sub for important events** and losing them when a subscriber restarts.
- **Thinking adding a worker to a subscription creates a new copy of the stream** — it shares the work; a new copy needs a new subscription or consumer group.
- **Splitting related events across topics**, breaking their relative order.
- **Non-idempotent subscribers.**
- **Publishing commands disguised as events** that only one subscriber is meant to act on.
- **No per-subscription monitoring**, so one subscriber silently falls days behind.
- **Retention shorter than realistic outages.**

## Interview questions to practise

**1. What is the difference between a message queue and publish–subscribe?**
A queue delivers each message to one consumer among competing workers — used for distributing tasks. Pub/sub delivers each message to every subscription — used for broadcasting events to many independent consumers. Within one subscription, workers can still compete.

**2. How do you make sure a subscriber that was down for an hour does not miss events?**
Use a durable subscription: a per-subscriber queue (SNS → SQS, RabbitMQ exchange → queue), a consumer group on a retained log (Kafka) or a managed pub/sub with retention; make retention longer than realistic outages and monitor lag.

**3. Why would you use Redis Pub/Sub, and when not?**
For fast, ephemeral signals where missing a message is acceptable — cache invalidation with TTL backup, live UI updates, typing indicators. Not for business events that must not be lost, because messages are dropped when no subscriber is connected.

**4. How do you design topics for an order system?**
Group events whose relative order matters (all events of one order) in one topic, keyed by order ID; use consistent, versioned names; carry filterable attributes in headers; give each consuming service its own subscription or consumer group.

**5. One subscriber is very slow. How do you keep it from affecting the others?**
Give each subscriber its own durable queue or consumer group so its backlog is isolated, monitor lag per subscription, scale that subscriber's workers, and for in-memory fan-out set per-client buffer limits.

## Key takeaways

- Pub/sub delivers each message to every subscription; queues deliver each message to one worker.
- Durable subscriptions let subscribers catch up; ephemeral ones lose messages when nobody listens.
- Topic + per-service queue (or consumer group) is the standard production shape.
- Keep related events in one topic and key, filter at the broker where possible, and make subscribers idempotent.
- Monitor lag per subscription and set retention longer than your worst outage.

**Next:** the front door for all clients into your services — the [API gateway](/notes/system-design/api-gateway/).
