---
title: Transactions
description: Database transactions in depth — the life of a transaction, commit and rollback, savepoints, locking vs MVCC, deadlocks, optimistic vs pessimistic concurrency, idempotent retries, and practical patterns like transfers, bookings and the outbox.
---

## The idea in one sentence

**A transaction is a group of database operations that are treated as a single unit: either all of them take effect (commit) or none of them do (rollback), and while it runs it is protected from interference by other transactions.**

The [ACID and BASE](/notes/system-design/acid-and-base/) note explained the guarantees. This note is practical: how transactions actually run, how databases handle many of them at once, what goes wrong (deadlocks, conflicts, long transactions), and the patterns you will use in real code.

## A real-life picture: booking a train ticket

Booking a seat involves several steps: check the seat is free, mark it taken, create the booking, charge the passenger. If the payment fails, the seat must become free again. If two passengers try to book the same seat at the same moment, exactly one must win. A transaction makes this whole sequence behave like **one indivisible action**.

## The life of a transaction

```sql
BEGIN;                                                -- 1. start
SELECT status FROM seats WHERE id = '12A' FOR UPDATE; -- 2. read (and lock) what you depend on
UPDATE seats SET status = 'booked' WHERE id = '12A';  -- 3. change things
INSERT INTO bookings (seat_id, passenger_id) VALUES ('12A', 981);
COMMIT;                                               -- 4. make it permanent and visible
-- or ROLLBACK;                                       -- 4'. undo everything
```

1. **Begin.** The database starts tracking the transaction's changes.
2. **Reads and writes.** Changes are visible to this transaction but (depending on isolation) not yet to others.
3. **Commit.** The changes are written to the write-ahead log and become durable and visible to others, all at once.
4. **Rollback.** Triggered explicitly, by an error, by a constraint violation, or by a crash — every change is undone.

### Savepoints: partial rollback

Inside a long transaction you can mark points and roll back to them without abandoning everything:

```sql
BEGIN;
INSERT INTO orders (...) VALUES (...);
SAVEPOINT before_coupon;
UPDATE coupons SET used = true WHERE code = 'NEW50' AND used = false;
-- coupon turned out to be invalid for this order:
ROLLBACK TO SAVEPOINT before_coupon;
COMMIT;                     -- the order is kept, the coupon change is not
```

## How databases run many transactions at once

### Locking (pessimistic)

Transactions take **locks** on the rows they read or modify:

- **Shared (read) locks** — many transactions can read.
- **Exclusive (write) locks** — only one transaction can modify a row; others wait.

Locks are held until commit or rollback. This guarantees isolation but means transactions **wait** for each other.

### MVCC — multi-version concurrency control

PostgreSQL, MySQL InnoDB and Oracle use **MVCC**: when a row is updated, the database keeps the old version alongside the new one. Each transaction reads from a **snapshot** — the versions that were committed when it (or its statement) started.

The big benefit: **readers never block writers, and writers never block readers.** A long report can read a consistent snapshot while checkout keeps updating rows. Writers still lock rows against **other writers** of the same rows.

The cost: old versions accumulate and must be cleaned up (PostgreSQL's `VACUUM`). Very long-running transactions keep old versions alive, causing **table bloat** — one of several reasons to keep transactions short.

## Deadlocks

Two transactions each hold a lock the other needs:

```text
Transaction 1: locks row A ──► wants row B (held by T2) ──► waits
Transaction 2: locks row B ──► wants row A (held by T1) ──► waits
                       ↻ neither can ever proceed
```

Databases detect deadlocks and **abort one of the transactions** with an error. Your application must be ready to **retry** it.

Prevent deadlocks by:
- **Always locking rows in the same order** (e.g. in a transfer, lock the account with the smaller ID first).
- **Keeping transactions short** and doing no slow work (network calls, user input) while holding locks.
- **Touching fewer rows** per transaction.

```sql
-- Transfer between accounts 42 and 17: always lock the lower id first
BEGIN;
SELECT id FROM accounts WHERE id IN (17, 42) ORDER BY id FOR UPDATE;
UPDATE accounts SET balance = balance - 500 WHERE id = 42 AND balance >= 500;
UPDATE accounts SET balance = balance + 500 WHERE id = 17;
COMMIT;
```

## Pessimistic vs optimistic concurrency control

| | Pessimistic | Optimistic |
| --- | --- | --- |
| Assumption | Conflicts are likely | Conflicts are rare |
| How | Lock rows before changing them (`SELECT … FOR UPDATE`) | Read freely; when writing, check nothing changed (version column or compare-and-set); retry if it did |
| Cost | Waiting on locks; deadlock risk | Wasted work and retries when conflicts happen |
| Good for | Hot rows with frequent conflicts: ticket inventory, wallet balances | Most web edits: profiles, documents, settings |

Optimistic concurrency with a version column:

```sql
-- read
SELECT id, title, body, version FROM articles WHERE id = 7;        -- version = 12

-- write, only if nobody else changed it since
UPDATE articles
SET title = 'New title', body = '...', version = version + 1
WHERE id = 7 AND version = 12;
-- 1 row updated → success; 0 rows updated → someone else saved first: reload, merge or ask the user
```

This pattern also protects web forms from silently overwriting another person's changes.

## Retrying transactions safely

Transactions can fail for reasons that are not bugs: deadlocks, serialization failures (under serializable isolation), failover of the database, or a network timeout. Robust code **retries** — but carefully:

1. **Retry the whole transaction**, from `BEGIN`, not just the failed statement.
2. **Use backoff with jitter** (wait 50 ms, 100 ms, 200 ms… plus randomness) so retries do not stampede.
3. **Beware the ambiguous timeout:** if the connection dropped during `COMMIT`, you do not know whether it committed. Retrying might apply the change twice. Protect operations with **idempotency keys** — a unique ID per logical request, stored with a unique constraint, so a repeated attempt is recognised and ignored (Module 7 covers idempotency fully).

```python
import random
import time

import psycopg
from psycopg import errors

RETRYABLE = (errors.SerializationFailure, errors.DeadlockDetected)

def run_in_transaction(conn, work, attempts=5):
    for attempt in range(attempts):
        try:
            with conn.transaction():          # BEGIN ... COMMIT, or ROLLBACK on exception
                return work(conn)
        except RETRYABLE:
            if attempt == attempts - 1:
                raise
            time.sleep((2 ** attempt) * 0.05 + random.uniform(0, 0.05))
```

## Keep transactions short

Long transactions cause most transaction-related outages:

- They **hold locks**, blocking other users.
- They **keep old row versions alive** (MVCC bloat).
- They **hold a database connection**, exhausting the pool under load.
- They **increase deadlock and conflict chances**.

Rules:
- **Never call external services** (payment gateways, email, other microservices) inside a database transaction. A slow network call can hold locks for seconds or minutes.
- **Never wait for user input** inside a transaction.
- Do expensive computation **before** `BEGIN`; inside, only read what you depend on and write.
- Set timeouts: in PostgreSQL, `statement_timeout`, `lock_timeout` and `idle_in_transaction_session_timeout`.

## Practical patterns

### 1. Atomic counters and inventory

```sql
UPDATE products SET stock = stock - 1 WHERE id = 7 AND stock > 0;   -- check affected rows = 1
```

One statement, no read-modify-write race, no overselling.

### 2. Uniqueness as a concurrency tool

To prevent double-booking, let a **unique constraint** decide the winner:

```sql
CREATE UNIQUE INDEX one_booking_per_seat ON bookings (show_id, seat_id) WHERE status <> 'cancelled';
```

If two requests insert a booking for the same seat at the same instant, the database guarantees only one succeeds; the other gets a unique-violation error that the app turns into "seat no longer available".

### 3. Reserve, then confirm (with expiry)

For checkout flows involving payment: reserve stock in a short transaction (status `held`, with `expires_at`), call the payment provider **outside** the transaction, then confirm or release in another short transaction. A background job releases expired holds.

### 4. The transactional outbox

You need to update the database **and** publish an event (e.g. "order placed" to Kafka). Doing both separately risks one succeeding without the other. The **outbox pattern**:

```sql
BEGIN;
INSERT INTO orders (...) VALUES (...);
INSERT INTO outbox (topic, payload) VALUES ('order.placed', '{"order_id": 9134, ...}');
COMMIT;
```

A separate relay process reads the `outbox` table and publishes the events, marking them sent. The order and the record of the event are committed **atomically**; publishing happens reliably afterwards (at least once — so consumers must handle duplicates). This pattern reappears in distributed transactions and event-driven architecture.

## Transactions beyond one database

Everything above works inside **one database**. Once a single business operation spans **several databases or services** — order service, payment service, inventory service — a normal transaction no longer covers it. That is the subject of the next note, [distributed transactions](/notes/system-design/distributed-transactions/).

## Common mistakes

- **Calling external APIs inside a transaction.**
- **Read-modify-write without locks or atomic updates** (lost updates, overselling).
- **Not retrying** deadlocks and serialization failures — or retrying non-idempotent operations blindly.
- **Locking rows in inconsistent order**, creating deadlocks.
- **Huge transactions** that update millions of rows at once — batch them.
- **Forgetting to commit** in code paths, leaving connections "idle in transaction" and holding locks.
- **Relying on ORMs' implicit transactions** without knowing where they begin and end.

## Interview questions to practise

**1. What is MVCC and why is it useful?**
Multi-version concurrency control keeps several versions of rows so each transaction reads a consistent snapshot. Readers do not block writers and vice versa, giving high concurrency; the cost is cleaning up old versions.

**2. What causes deadlocks and how do you prevent and handle them?**
Two or more transactions each holding locks the others need. Prevent with consistent lock ordering, short transactions and fewer locked rows. The database detects deadlocks and aborts one transaction, which the application must retry.

**3. Optimistic vs pessimistic locking — when would you use each?**
Pessimistic (lock first) for hot rows with frequent conflicts, like seat inventory or wallet balances. Optimistic (version check on write, retry on conflict) for data where conflicts are rare, like editing profiles or documents.

**4. Why should you not call a payment gateway inside a database transaction?**
The external call can be slow or hang, holding locks and a connection for its whole duration, blocking other users and exhausting the pool. Also, if the transaction later rolls back, the external charge is not rolled back. Use a reserve → pay → confirm flow with short transactions and idempotency.

**5. How do you reliably update the database and publish an event?**
With the transactional outbox: write the business change and an outbox record in the same transaction; a relay publishes outbox records to the message broker afterwards (at least once), and consumers deduplicate.

## Key takeaways

- A transaction is all-or-nothing and isolated; commit makes it durable, rollback undoes it.
- Databases use locks and MVCC to run many transactions concurrently; MVCC lets reads and writes proceed together.
- Handle deadlocks and serialization failures with consistent lock order and safe retries with backoff.
- Choose pessimistic locking for hot contention, optimistic versioning for rare conflicts.
- Keep transactions short — never wrap network calls or user input — and use patterns like atomic updates, unique constraints, reservations and the outbox.

**Next:** when one operation spans several services, you need [distributed transactions](/notes/system-design/distributed-transactions/) — two-phase commit and sagas.
