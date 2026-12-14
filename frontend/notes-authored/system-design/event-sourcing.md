---
title: Event Sourcing
description: Storing every change as an immutable event and rebuilding state from them — aggregates, the event store, optimistic concurrency, projections, snapshots, replay, schema upcasting, deleting personal data, and when event sourcing is worth its considerable cost.
---

## The idea in one sentence

**Event sourcing stores every change to your data as an immutable event in an append-only log — "₹500 deposited", "₹200 withdrawn" — and works out the current state by replaying those events, instead of storing only the latest state and overwriting it.**

A normal database row says *what is true now*. An event-sourced system remembers *everything that ever happened*, and "what is true now" is computed from that history.

## A real-life picture: the bank passbook

Your bank does not keep just one number called "balance" and overwrite it with every transaction. Your passbook lists every entry:

```text
 01 Dec   Opening deposit          + 10,000    balance 10,000
 03 Dec   UPI to grocery shop      −    850    balance  9,150
 07 Dec   Salary credit            + 45,000    balance 54,150
 08 Dec   ATM withdrawal           −  5,000    balance 49,150
```

The balance is just the sum of the entries. If a dispute arises, the bank can show exactly how the balance came to be. Entries are never erased: a mistake is fixed with a new **correcting** entry ("reversal of duplicate charge"). Accountants have worked this way for centuries — event sourcing applies the same idea to software.

## State-oriented vs event-sourced storage

A course enrolment, stored the usual way (only the latest state):

```text
 enrolments
 id     student  course  status     batch   updated_at
 88123  5012     17      completed  204     2026-12-10
```

The same enrolment, event-sourced:

```text
 events for stream "enrolment-88123"
 seq  type                    data                                     at
 1    StudentEnrolled         {student 5012, course 17, batch 201}     2026-09-01
 2    PaymentReceived         {amount 24999}                           2026-09-01
 3    BatchChanged            {from 201, to 204, reason "timing"}      2026-09-20
 4    ModuleCompleted         {module 1}                               2026-10-05
 ...
 15   CourseCompleted         {final score 86}                         2026-12-10
```

The first table cannot answer "which batch was this student in during September?" or "why did they change batch?". The event stream can — and the current row can always be rebuilt from it.

## The building blocks

### Events

- Named in the **past tense** in business language: `BatchChanged`, not `UpdateEnrolmentRow`.
- **Immutable** — never updated or deleted in normal operation.
- Carry enough data to apply the change, plus metadata (event ID, version, time, who caused it, correlation ID).

### Streams and aggregates

Events are grouped into **streams**, usually one per **aggregate** — a consistency boundary from domain-driven design, such as one enrolment, one bank account or one order ([monoliths and microservices](/notes/system-design/monoliths-and-microservices/)). Business rules are checked inside one aggregate at a time.

### The event store

An append-only database for events. It must:

1. **Append** events to a stream atomically.
2. **Read** a stream in order.
3. Enforce **optimistic concurrency**: "append these events only if the stream is still at version N".
4. Let subscribers **read all events in order** to build projections.

You can use a purpose-built store (EventStoreDB/Kurrent), or a relational table in PostgreSQL — very common and perfectly good at moderate scale:

```sql
CREATE TABLE events (
    global_position BIGSERIAL PRIMARY KEY,         -- order across all streams
    stream_id       TEXT        NOT NULL,
    stream_version  INT         NOT NULL,          -- 1, 2, 3 … within one stream
    event_type      TEXT        NOT NULL,
    event_version   INT         NOT NULL DEFAULT 1,
    data            JSONB       NOT NULL,
    metadata        JSONB       NOT NULL DEFAULT '{}',
    occurred_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (stream_id, stream_version)             -- the optimistic concurrency guard
);
```

Kafka is often suggested as an event store; it is excellent for *distributing* events, but it is awkward as the source of truth for aggregates because it does not easily support "read one entity's stream" or "append only if the version is still N".

## How a command is handled

```text
 Command "ChangeBatch(enrolment 88123, to 207)"
     │
     ▼
 1. Load all events of stream enrolment-88123 (version 15)
 2. Replay them to rebuild the current state in memory
 3. Check business rules (is batch 207 open? course not yet completed?)
 4. Decide new event(s): BatchChanged{from 204, to 207}
 5. Append with expected version 15  ──► succeeds → version 16
                                     └─► fails (someone else appended) → reload and retry, or reject
```

In Python:

```python
from dataclasses import dataclass, field


@dataclass
class Wallet:
    """A student wallet rebuilt entirely from its events."""
    wallet_id: str
    balance: int = 0                    # in paise
    version: int = 0
    pending: list = field(default_factory=list)

    # --- applying events: pure state changes, no rules, never fails ---
    def apply(self, event: dict) -> None:
        if event["type"] == "MoneyAdded":
            self.balance += event["amount"]
        elif event["type"] == "MoneySpent":
            self.balance -= event["amount"]
        self.version += 1

    @classmethod
    def load(cls, wallet_id: str, events: list) -> "Wallet":
        wallet = cls(wallet_id)
        for event in events:
            wallet.apply(event)
        return wallet

    # --- commands: check rules, then record new events ---
    def spend(self, amount: int, reason: str) -> None:
        if amount <= 0:
            raise ValueError("amount must be positive")
        if amount > self.balance:
            raise ValueError("insufficient balance")
        event = {"type": "MoneySpent", "amount": amount, "reason": reason}
        self.apply(event)
        self.pending.append(event)


def spend_from_wallet(store, wallet_id: str, amount: int, reason: str) -> None:
    events = store.read_stream(f"wallet-{wallet_id}")
    wallet = Wallet.load(wallet_id, events)
    expected = wallet.version
    wallet.spend(amount, reason)
    # raises ConcurrencyError if another request appended after we read
    store.append(f"wallet-{wallet_id}", wallet.pending, expected_version=expected)
```

Note the split: **`apply`** only changes state and must never fail (an event already happened), while **command methods** check rules and produce events.

The append, using the table above:

```python
import json

from psycopg.errors import UniqueViolation


class ConcurrencyError(Exception):
    pass


def append(db, stream_id: str, events: list, expected_version: int) -> None:
    with db.transaction():
        for offset, event in enumerate(events, start=1):
            try:
                db.execute(
                    "INSERT INTO events (stream_id, stream_version, event_type, data) "
                    "VALUES (%s, %s, %s, %s)",
                    (stream_id, expected_version + offset, event["type"], json.dumps(event)),
                )
            except UniqueViolation:
                raise ConcurrencyError(f"{stream_id} changed since version {expected_version}")
```

If two requests both read version 15 and try to write version 16, the unique constraint lets only one succeed — no locks held while the user thinks.

## Projections: making the data queryable

Replaying events is fine for one aggregate, but you cannot answer "all students in batch 204 with a score above 80" by replaying millions of streams per request. So you build **projections** (read models): subscribers that read events in order and maintain query-friendly tables.

```text
 Event store ──(all events, in global order)──► Projector ──► batch_roster table      (for the educator dashboard)
                                                  ├──────────► student_progress table (for "My Learning")
                                                  └──────────► search index           (for admin search)
```

```python
def project(event: dict, db) -> None:
    if event["type"] == "StudentEnrolled":
        db.execute(
            "INSERT INTO batch_roster (enrolment_id, student_id, batch_id) VALUES (%s, %s, %s) "
            "ON CONFLICT (enrolment_id) DO NOTHING",
            (event["enrolment_id"], event["student_id"], event["batch_id"]),
        )
    elif event["type"] == "BatchChanged":
        db.execute(
            "UPDATE batch_roster SET batch_id = %s WHERE enrolment_id = %s",
            (event["to"], event["enrolment_id"]),
        )
```

Projections are:

- **Disposable** — delete the table and replay all events to rebuild it (perfect for fixing a bug or adding a new view).
- **Eventually consistent** — they lag slightly behind the event store, so a user may not see their change for a moment.
- **Tracked by position** — each projector stores the last `global_position` it processed, so it resumes correctly after restarts (and must be idempotent for the at-least-once case).

This separation of the write side (events) and read side (projections) is exactly [CQRS](/notes/system-design/cqrs/).

## Snapshots: keeping loads fast

A bank account with 50,000 events would be slow to replay on every command. A **snapshot** saves the aggregate's state at some version (say every 500 events). Loading then means: read the latest snapshot, then replay only the events after it.

Snapshots are an **optimisation, not the truth** — they can be deleted and regenerated at any time. Many aggregates (an order, an enrolment) have so few events that snapshots are unnecessary; if a stream grows endlessly, consider whether the aggregate boundary is right (for example, one stream per account **per year**, "closing the books" with a summary event).

## Evolving events over time

Events are kept forever, but your code changes. Strategies:

- **Add optional fields** with sensible defaults when older events lack them.
- **Upcasting** — when reading an old event version, transform it into the current shape in code (`v1 PaymentReceived` without `currency` → `v2` with `currency: "INR"`).
- **New event types** for genuinely new meanings; keep handling the old types.
- **Copy-and-transform the store** — a heavy last resort.

Never edit historical events in place to "fix" them; record a correcting event instead.

## The awkward problems

### Deleting personal data (GDPR and India's DPDP Act)

Immutability clashes with the right to erasure. Common solutions:

- **Keep personal data out of events** — store it in a separate deletable table and reference it by ID.
- **Crypto-shredding** — encrypt personal fields in events with a per-person key; delete the key to make the data unreadable forever.

### Eventual consistency of reads

After a command, the projection may not be updated yet. Solutions: return the new state directly from the command response, let the UI update optimistically, or have the client wait until the projection reaches the event's position.

### Complexity and skills

Event sourcing changes how the whole team thinks about data. Simple features ("change a user's email") become events, handlers, projections and tests. Debugging requires tooling to inspect streams. Getting event design wrong early is costly because events are permanent.

### Reporting across aggregates

Queries spanning many aggregates must use projections — there are no ad-hoc SQL joins over the event store in production paths.

## When event sourcing is worth it

| Good fit | Poor fit |
| --- | --- |
| Audit and history are core requirements: finance, payments, ledgers, healthcare records, compliance | Simple CRUD screens (user profile, settings) |
| The business thinks in events: orders, shipments, bookings, workflows | Teams new to the pattern under deadline pressure |
| You need to answer "what was the state at time T?" | Data that must be truly deleted often |
| Many different read views are needed from the same changes | Systems where nobody needs history |
| Debugging by replaying exactly what happened is valuable | Extremely simple domains |

It does not have to be all or nothing: event-source **only the parts** of the system that benefit (the wallet and payments ledger), and use ordinary tables elsewhere.

**Event sourcing vs event-driven architecture:** they are different things. Event-driven architecture uses events to **communicate between services**. Event sourcing uses events as **the storage of one service**. You can do either without the other — and the events you store internally are often more detailed than the "public" integration events you publish to other services.

## Common mistakes

- **CRUD events** like `EnrolmentUpdated {all fields}` that record no business meaning.
- **Business rules or side effects inside `apply`** — replaying would then re-send emails or fail on old data.
- **Editing or deleting past events** to fix bugs.
- **Exposing internal events as the public contract** to other services, freezing your internal model.
- **Huge aggregates** whose streams grow forever.
- **Querying the event store directly for screens** instead of projections.
- **Ignoring personal-data deletion** until a legal request arrives.
- **Applying event sourcing to the whole system** when only one part needs it.

## Interview questions to practise

**1. What is event sourcing?**
Instead of storing current state and overwriting it, every change is stored as an immutable event in an append-only stream per aggregate; current state is derived by replaying the events. It gives a complete audit trail, time travel and the ability to build new read models from history.

**2. How do you prevent two concurrent commands from corrupting an aggregate?**
Optimistic concurrency: each command reads the stream version, then appends with an expected version; the store (for example a unique constraint on stream ID plus version) rejects the append if another writer got there first, and the command reloads and retries or fails.

**3. How do you query an event-sourced system efficiently?**
With projections — subscribers that consume events in order and maintain denormalised read tables or indexes for each query need. They are eventually consistent and can be rebuilt by replaying events.

**4. Replaying 100,000 events per load is slow. What do you do?**
Use snapshots of aggregate state every N events and replay only events after the snapshot; also reconsider the aggregate boundary so streams stay short (for example closing a period with a summary event).

**5. How do you handle a user's request to delete their personal data?**
Keep personal data outside events and reference it by ID so it can be deleted, or encrypt personal fields with a per-user key and destroy the key (crypto-shredding), leaving the event history intact but unreadable for that person.

## Key takeaways

- Event sourcing stores immutable events; current state is a fold (replay) over them.
- Commands check rules and emit events; `apply` only changes state and never fails.
- Optimistic concurrency with stream versions keeps aggregates consistent without locks.
- Projections serve queries; snapshots speed loads; upcasting evolves schemas.
- Use it where history and audit truly matter — not as a default for every table.

**Next:** separating the write model from read models, with or without event sourcing — [CQRS](/notes/system-design/cqrs/).
