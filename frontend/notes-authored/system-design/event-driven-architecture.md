---
title: Event-Driven Architecture
description: Building systems where services react to events instead of calling each other — events vs commands, event notification vs event-carried state transfer, brokers and delivery guarantees, ordering, idempotent consumers, schema evolution, and how to debug and operate event flows.
---

## The idea in one sentence

**In an event-driven architecture, a service announces that something has happened ("an order was placed") by publishing an event, and any number of other services react to it on their own — so the producer does not need to know who is listening or wait for them.**

In [monoliths and microservices](/notes/system-design/monoliths-and-microservices/) we saw that long chains of synchronous calls make systems slow and fragile. Events are the main tool for breaking those chains.

## A real-life picture: the school notice board

A school office used to phone each teacher personally to say "Exams start on Monday". If a teacher was in class, the office had to wait or try again; if a new teacher joined, the office had to remember to call them too.

Now the office **pins a notice on the board** and goes back to work. Teachers, the canteen and the transport team each read the board and act: teachers plan revision, the canteen opens early, the buses change timings. The office does not know or care who reads the notice. A new department can start reading the board tomorrow without the office changing anything.

The notice is an **event**. The board is the **event broker**. The office is the **producer**; the readers are **consumers**.

## Request-driven vs event-driven

Placing an order, request-driven:

```text
 Order service ──call──► Payment service       (wait)
               ──call──► Inventory service     (wait)
               ──call──► Email service         (wait)
               ──call──► Analytics service     (wait)
               ──call──► Loyalty-points service (wait)
 Response to user only after all five answer. If email is down, the order fails.
```

Event-driven:

```text
 Order service ──publishes "OrderPlaced"──► Event broker
                                               ├──► Inventory service reserves stock
                                               ├──► Email service sends confirmation
                                               ├──► Analytics service records the sale
                                               └──► Loyalty service adds points
 Order service responds immediately. Email being down only delays emails.
```

| | Request-driven | Event-driven |
| --- | --- | --- |
| Coupling | Caller knows each callee and its API | Producer knows only the event; consumers are unknown to it |
| Timing | Caller waits | Producer continues; consumers process when they can |
| Failure | Callee failure fails the caller | Consumer failure delays only that consumer; events wait in the broker |
| Adding a new reaction | Change the caller's code | Add a new consumer; producer untouched |
| Consistency | Immediate | Eventual |
| Following the flow | Read one function | Need tracing and documentation; logic is spread out |

## Events, commands and queries

Three kinds of message are often confused:

| Kind | Meaning | Naming | Receivers | Example |
| --- | --- | --- | --- | --- |
| **Event** | A fact: something **has happened** | Past tense | Zero, one or many; the sender does not care | `PaymentCompleted`, `StudentEnrolled` |
| **Command** | A request: **please do** this | Imperative | Exactly one handler, which may refuse | `GenerateCertificate`, `SendEmail` |
| **Query** | A question: **tell me** | Question | One | `GetCourseDetails` |

An event cannot be rejected — it already happened. A command can fail. Getting this distinction right shapes your design: "`OrderPlaced`" lets many services react independently; "`ReserveStock`" asks the inventory service specifically to do something and expects a reply.

## What an event looks like

```json
{
  "event_id": "b6f1c2e4-7f0a-4b4e-9a65-1d7c3f2a9e10",
  "event_type": "StudentEnrolled",
  "event_version": 2,
  "occurred_at": "2026-12-14T09:30:12Z",
  "producer": "enrolment-service",
  "correlation_id": "req-7f3a91",
  "data": {
    "enrolment_id": 88123,
    "student_id": 5012,
    "course_id": 17,
    "batch_id": 204,
    "mode": "online"
  }
}
```

- **`event_id`** — unique, so consumers can detect duplicates.
- **`event_type` and `event_version`** — what happened and which schema version.
- **`occurred_at`** — when it happened (not when it was processed).
- **`correlation_id`** — links all work caused by one original request, for tracing.
- **`data`** — the payload.

## Two styles of event payload

### 1. Event notification (thin events)

The event says only what happened and the IDs: `{"type": "StudentEnrolled", "enrolment_id": 88123}`. Consumers that need details call the producer's API.

- ✔ Small events; no data duplicated; consumers always get the latest details.
- ✘ Every consumer calls back to the producer, recreating runtime coupling and load ("callback storm").

### 2. Event-carried state transfer (fat events)

The event carries the data consumers need: student, course, batch, mode, price. Consumers keep their own local copy.

- ✔ Consumers work even when the producer is down; no callbacks.
- ✘ Bigger events; data duplicated in many places; schema changes affect more consumers; sensitive data spreads.

Most systems use a mix: include the fields that most consumers need and that rarely change, and keep large or sensitive data behind an API.

## The broker: queues vs logs

Events travel through a **broker**. Two broad designs exist (Module 6 covers them in depth):

| | Message queue (RabbitMQ, SQS) | Event log / stream (Kafka, Redpanda, Pulsar, Redis Streams) |
| --- | --- | --- |
| After a message is processed | Removed | Kept for a retention period (days, forever) |
| Multiple consumer groups | Each needs its own queue (fan-out exchange or topic) | Each group reads the same log at its own position (offset) |
| Replay old events | No | Yes — rewind the offset |
| Ordering | Per queue, weakened by parallel consumers | Per partition |
| Typical use | Task distribution, commands | Event streams, many independent consumers, replay, analytics |

## Delivery guarantees

What happens when a consumer crashes halfway or a network message is lost?

| Guarantee | Meaning | Risk |
| --- | --- | --- |
| **At most once** | Each event is delivered zero or one time | Events can be lost |
| **At least once** | Each event is delivered one or more times | Duplicates |
| **Exactly once** | Each event affects the result exactly once | Only possible within limited boundaries (e.g. Kafka transactions inside Kafka); end-to-end requires the consumer's help |

In practice, almost every system uses **at-least-once delivery plus idempotent consumers**, which gives the *effect* of exactly once.

### The idempotent consumer

```python
def handle_student_enrolled(event, db):
    with db.transaction():
        already = db.execute(
            "INSERT INTO processed_events (event_id) VALUES (%s) ON CONFLICT DO NOTHING RETURNING 1",
            (event["event_id"],),
        ).fetchone()
        if already is None:
            return                      # duplicate delivery: we have seen this event before
        db.execute(
            "INSERT INTO welcome_tasks (student_id, course_id) VALUES (%s, %s)",
            (event["data"]["student_id"], event["data"]["course_id"]),
        )
    # the broker is acknowledged only after this transaction commits
```

Recording the event ID **in the same transaction** as the side effect means a crash either leaves both undone (the event will be redelivered and processed) or both done (the redelivery is skipped).

### The other end: publishing reliably

The producer has the mirror-image problem: if it saves the order and then crashes before publishing `OrderPlaced`, the event is lost; if it publishes first and the database commit fails, a "phantom" event announces an order that does not exist. The fix is the **transactional outbox**: write the event into an `outbox` table in the same transaction as the business change, and let a relay process publish rows from the outbox to the broker ([transactions](/notes/system-design/transactions/)). Change data capture (CDC) tools such as Debezium can read the outbox from the database log.

## Ordering

Events about the **same thing** often must be processed in order: `StudentEnrolled` before `StudentUnenrolled`. Global ordering across everything is expensive and rarely needed. Instead:

- **Partition by entity key.** Send all events for one enrolment (or one student) to the same partition; brokers like Kafka keep order within a partition, and one consumer processes a partition at a time.
- **Include a version or sequence number** in each event; consumers ignore anything older than what they have already applied.
- **Design for out-of-order arrival** where possible — for example, a "last updated at" timestamp so a stale update cannot overwrite a newer one.

## Error handling: retries and dead letters

A consumer cannot process an event (a bug, bad data, a dependency down). Options:

1. **Retry with backoff** for temporary errors (the database is restarting).
2. After N failures, move the event to a **dead-letter queue (DLQ)** so it does not block the events behind it ("poison message").
3. **Alert** on DLQ growth, fix the cause, then **replay** the DLQ events.

Never silently drop events, and never retry forever in a way that blocks a whole partition.

## Schema evolution

Events live a long time (especially in logs that are replayed), and producers and consumers are deployed separately. Rules for changing event schemas safely:

- **Add** optional fields freely; consumers must ignore fields they do not know.
- **Never remove or rename** a field that consumers use, and never change a field's meaning or type in place.
- For breaking changes, publish a **new version** (`event_version: 3` or a new event type) alongside the old one until all consumers migrate.
- Use a **schema registry** with Avro, Protobuf or JSON Schema to check compatibility automatically when a producer deploys.

## Patterns built on events

- **Choreography sagas** — services react to each other's events to complete a multi-step business process ([distributed transactions](/notes/system-design/distributed-transactions/)).
- **Event sourcing** — storing events as the source of truth instead of current state ([event sourcing](/notes/system-design/event-sourcing/)).
- **CQRS** — building separate read models from events ([CQRS](/notes/system-design/cqrs/)).
- **Change data capture** — turning database changes into events without changing application code.
- **Event streaming and stream processing** — computing live results (counts, fraud scores, recommendations) over a stream of events.

## Observability: following an event-driven flow

Because no single function shows the whole flow, you need:

- **Correlation IDs** carried in every event and log line.
- **Distributed tracing** (OpenTelemetry) with trace context propagated through message headers.
- **Consumer lag** metrics — how far behind each consumer group is. Rising lag is the earliest warning that a consumer is failing or too slow.
- **An event catalogue** — a documented list of event types, schemas, producers and consumers (AsyncAPI is a standard format for this).

## When event-driven architecture fits — and when it does not

**Good fit:**

- one action triggers many independent reactions (notifications, analytics, search indexing, loyalty points),
- work can happen after the user gets a response (sending emails, generating certificates, transcoding video),
- you need to absorb traffic spikes (the broker buffers events),
- many teams need the same facts without coupling to each other,
- you need an audit trail or the ability to replay history.

**Poor fit:**

- the user needs an immediate, consistent answer ("is this seat still available?") — use a synchronous call or a transaction,
- simple CRUD applications with few interactions — events add infrastructure and complexity for nothing,
- a small team without the tooling to trace and debug asynchronous flows.

## Common mistakes

- **Using events as disguised commands** ("`PleaseSendEmailEvent`") that only one consumer may handle, coupling producer and consumer anyway.
- **Assuming exactly-once delivery** and writing non-idempotent consumers.
- **Publishing outside the database transaction** — lost or phantom events.
- **Ignoring ordering** for events about the same entity.
- **Breaking event schemas** without versioning.
- **No dead-letter handling**, so one bad event blocks a partition forever.
- **No correlation IDs or tracing**, making production issues nearly impossible to follow.
- **Event spaghetti** — long, undocumented chains where an event triggers an event that triggers an event.

## Interview questions to practise

**1. What is the difference between an event and a command?**
An event is a fact that something already happened (past tense, may have many consumers, cannot be rejected). A command asks a specific handler to do something (imperative, one receiver, may fail or be refused).

**2. How do you make sure an event is published if and only if the database change commits?**
Use the transactional outbox: insert the event into an outbox table in the same local transaction as the business change, then a relay (polling or CDC) publishes outbox rows to the broker and marks them sent. Delivery becomes at least once, so consumers must be idempotent.

**3. Your consumer may receive the same event twice. How do you handle it?**
Make the consumer idempotent: record processed event IDs with a unique constraint in the same transaction as the side effect, skip events already recorded, or design operations to be naturally idempotent (set a value instead of incrementing it).

**4. How do you preserve ordering of events for the same order?**
Partition events by order ID so they go to the same partition, which the broker keeps in order and which one consumer instance processes sequentially; also include version numbers so consumers can ignore stale events.

**5. When would you not use event-driven architecture?**
When the user needs an immediate, strongly consistent answer, for simple CRUD systems, or when the team lacks tooling to trace and operate asynchronous flows — the added infrastructure, eventual consistency and debugging difficulty would outweigh the decoupling.

## Key takeaways

- Events announce facts; producers do not know or wait for consumers.
- Events decouple services in time, availability and knowledge, at the price of eventual consistency and harder debugging.
- Choose thin or fat events deliberately; version schemas and never break consumers.
- Use at-least-once delivery, idempotent consumers, the outbox pattern, ordering by entity key and dead-letter queues.
- Invest in correlation IDs, tracing and consumer-lag monitoring before you depend on events.

**Next:** what if events were not just notifications, but the database itself? — [event sourcing](/notes/system-design/event-sourcing/).
