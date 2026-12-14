---
title: Distributed Transactions
description: Keeping a business operation correct when it spans several services or databases — two-phase commit and its blocking problem, sagas with compensating actions (orchestration vs choreography), TCC, the outbox, idempotency, and how to design boundaries that need fewer of them.
---

## The idea in one sentence

**A distributed transaction tries to make one business operation that touches several databases or services behave as if it were a single all-or-nothing transaction — using either a coordinated commit protocol (two-phase commit) or a sequence of local steps with "undo" actions (a saga).**

Inside one database, `BEGIN … COMMIT` gives you atomicity for free ([transactions](/notes/system-design/transactions/)). In a microservices system, placing an order may need the **order service**, **payment service** and **inventory service**, each with its own database. No single `COMMIT` covers all three. If payment succeeds but reserving stock fails, what now?

## A real-life picture: planning a trip

You book a flight, a hotel and a taxi from three different companies.

- **Two-phase commit is a travel agent who asks everyone to hold.** "Can you each hold this booking?" — flight: yes, hotel: yes, taxi: yes. "Great, everyone confirm." If any says no, the agent tells everyone to release. Clean, but while the agent is deciding, all three must keep the booking on hold — and if the agent disappears mid-way, they are stuck holding.
- **A saga is booking step by step, with cancellations.** Book the flight. Book the hotel. The taxi company is full — so cancel the hotel and cancel the flight (perhaps with a fee). At every moment some bookings are real, and failures are fixed by **compensating** actions rather than an all-at-once commit.

## The running example

Placing an order:

1. **Order service:** create the order (status `pending`).
2. **Inventory service:** reserve the items.
3. **Payment service:** charge the customer.
4. **Order service:** mark the order `confirmed`.

Failure cases we must handle: inventory has no stock; the payment is declined; a service crashes halfway; a message is delivered twice; the network times out and we do not know whether the payment went through.

---

## Approach 1 — Two-phase commit (2PC)

A **coordinator** drives all **participants** (databases or resource managers) through two phases.

```text
Phase 1 — PREPARE (voting)
  Coordinator ──"prepare"──► Orders DB    ──"yes, ready"──►
              ──"prepare"──► Inventory DB ──"yes, ready"──►
              ──"prepare"──► Payments DB  ──"yes, ready"──►
  (each participant writes its changes durably and locks them, but does not commit yet)

Phase 2 — COMMIT (decision)
  All voted yes → Coordinator ──"commit"──► every participant → done
  Any voted no / timeout → Coordinator ──"abort"──► every participant → roll back
```

**Strengths:**
- True atomicity across participants: all commit or all abort.
- Applications see ordinary transactions; standards like **XA** let databases and message brokers take part.

**Weaknesses:**
- **Blocking.** After voting "yes", a participant must hold its locks until it hears the decision. If the coordinator crashes at that moment, participants are stuck, holding locks, possibly for a long time. (Three-phase commit tries to reduce this but does not tolerate network partitions well, and is rarely used.)
- **Latency.** At least two network round trips plus durable writes at every step; the slowest participant sets the pace.
- **Availability.** Every participant must be up for any transaction to commit — availabilities multiply down (see [availability](/notes/system-design/availability-and-scalability/)).
- **Poor fit for microservices.** Services expose APIs, not database transactions; many modern stores and message brokers do not support XA; holding locks across services couples them tightly.

**Where 2PC is used well:** inside a single distributed database (Spanner, CockroachDB, YugabyteDB and others use 2PC internally across their shards, combined with consensus replication so the coordinator itself is fault-tolerant), and in some enterprise systems that coordinate a database with a message queue.

---

## Approach 2 — Sagas

A **saga** is a sequence of **local transactions**, one per service. Each step commits immediately in its own database and triggers the next. If a step fails, the saga runs **compensating transactions** to semantically undo the steps that already completed.

| Step | Action | Compensation |
| --- | --- | --- |
| 1 | Create order (`pending`) | Cancel order |
| 2 | Reserve inventory | Release reservation |
| 3 | Charge payment | Refund payment |
| 4 | Confirm order | — (final step) |

If payment (step 3) is declined:

```text
Create order ✔ → Reserve stock ✔ → Charge payment ✘
                 Release stock ◄── Cancel order ◄── (compensations run in reverse)
```

Important properties:

- **Compensation is not rollback.** The reservation really existed for a while; other users might have seen lower stock. A refund is a new transaction, not erasing the charge. Some actions cannot be compensated at all (an email that was sent) — so put them **last**, after the risky steps.
- **No isolation between sagas.** Other operations can see intermediate states. Countermeasures: **semantic locks** (status fields like `pending`/`reserved` that other operations respect), and ordering steps so that the riskiest or least reversible happen at the right point.
- **Eventual consistency.** Mid-saga, the services disagree; they converge when the saga completes or compensates.

### Orchestration vs choreography

**Orchestration — a central coordinator tells each service what to do:**

```text
            ┌──────────── Order saga orchestrator ────────────┐
            │ 1. reserve  │ 2. charge   │ 3. confirm / compensate│
            ▼             ▼             ▼
      Inventory svc   Payment svc   Order svc
```

**Choreography — services react to each other's events, with no central controller:**

```text
OrderCreated ──► Inventory reserves ──► StockReserved ──► Payment charges ──► PaymentCompleted ──► Order confirms
                                   └─► StockUnavailable ──► Order cancels
                                                       PaymentFailed ──► Inventory releases + Order cancels
```

| | Orchestration | Choreography |
| --- | --- | --- |
| Flow defined in | One place (the orchestrator) | Spread across services' event handlers |
| Easy to understand and change | Yes — the whole flow is readable in one place | Harder as steps grow; flow is implicit |
| Coupling | Orchestrator knows all participants | Services only know events |
| Single point of failure | Orchestrator must be durable and highly available | None central |
| Good for | Complex flows with many steps and branches | Simple flows with few steps |

Workflow engines such as **Temporal**, **AWS Step Functions** or **Camunda** are popular orchestrators: they persist each step's state, so a crashed orchestrator resumes exactly where it stopped.

### A minimal orchestrator sketch

```python
class OrderSaga:
    def __init__(self, orders, inventory, payments):
        self.orders, self.inventory, self.payments = orders, inventory, payments

    def run(self, order_id: str, items: list, amount_paise: int):
        done = []                                   # compensations for completed steps
        try:
            self.orders.create(order_id, items, status="pending")
            done.append(lambda: self.orders.cancel(order_id))

            self.inventory.reserve(order_id, items)            # idempotent on order_id
            done.append(lambda: self.inventory.release(order_id))

            self.payments.charge(order_id, amount_paise)       # idempotency key = order_id
            done.append(lambda: self.payments.refund(order_id))

            self.orders.confirm(order_id)
        except Exception:
            for compensate in reversed(done):
                compensate()                        # each compensation is idempotent and retried until it succeeds
            raise
```

A real orchestrator also **persists the saga state** after each step (so it can resume after a crash) and **retries** failed steps and compensations with backoff. A production system would use a workflow engine rather than in-memory lists.

---

## Approach 3 — TCC (Try–Confirm–Cancel)

A refinement often used in payments and bookings. Each service exposes three operations:

1. **Try** — reserve resources without finalising (hold stock, place an authorisation hold on a card).
2. **Confirm** — make the reservation final.
3. **Cancel** — release the reservation.

The coordinator calls **Try** on all services; if all succeed, it calls **Confirm** on all; otherwise **Cancel**. Unlike 2PC, nothing holds database locks while waiting — reservations are ordinary business records with **timeouts**, so a vanished coordinator does not block forever (holds simply expire). Card payment authorisation followed by capture is a real-world TCC.

---

## The two tools that make all of this work

### 1. Idempotency everywhere

Messages and retries mean **every step will sometimes run more than once**. Each operation must produce the same result when repeated:

- Use the **order ID (or a dedicated idempotency key)** in every call: "reserve stock for order 9134" twice reserves once.
- Store processed request IDs with a **unique constraint**.
- Make compensations idempotent too: refunding order 9134 twice must refund once.

### 2. The transactional outbox

When a service changes its database **and** must publish an event (`StockReserved`), write the event to an **outbox table in the same local transaction**, and let a relay publish it (see [transactions](/notes/system-design/transactions/)). Otherwise a crash between "commit" and "publish" leaves the saga stuck or inconsistent. Consumers must deduplicate, because the relay delivers at least once.

## Comparing the approaches

| | 2PC | Saga | TCC |
| --- | --- | --- | --- |
| Atomicity | Strict, all-or-nothing | Eventual, via compensation | Eventual, via cancel |
| Isolation | Yes (locks held) | No — intermediate states visible | Partial (reservations) |
| Blocking on coordinator failure | Yes | No | No (holds expire) |
| Latency | High (coordination) | Low per step | Medium |
| Coupling | Tight | Loose | Medium (each service implements try/confirm/cancel) |
| Typical use | Inside distributed databases, XA in enterprise systems | Microservice workflows: orders, travel bookings | Payments, reservations, ticketing |

## The best distributed transaction is the one you avoid

Before reaching for sagas, check your **service boundaries**:

- If two pieces of data must **always** change together atomically, they probably belong to **the same service and database**.
- Split services along boundaries where **eventual consistency is acceptable** between them.
- Many "distributed transactions" disappear when data is modelled so that one service owns the invariant (for example, the inventory service owns both stock and reservations).

Splitting a system into services that constantly need cross-service atomic updates creates a "distributed monolith" — all the pain of microservices with none of the independence (Module 5).

## Common mistakes

- **Non-idempotent steps and compensations**, so retries double-charge or double-refund.
- **Publishing events outside the database transaction** (lost or phantom events) — use the outbox.
- **Irreversible steps early in a saga** (sending an email or shipping before payment succeeds).
- **Ignoring intermediate states** — other features reading a `pending` order as if it were confirmed.
- **No timeouts on reservations**, leaving stock held forever when a saga stalls.
- **Using 2PC across microservices**, coupling their availability and holding locks across the network.
- **No way to see a saga's state** — always make saga progress observable for support teams.

## Interview questions to practise

**1. Explain two-phase commit and its main weakness.**
A coordinator asks all participants to prepare (persist and lock their changes, then vote). If all vote yes, it tells them to commit; otherwise to abort. Its main weakness is blocking: if the coordinator fails after participants voted yes, they must hold locks until it recovers; it also adds latency and couples participants' availability.

**2. What is a saga, and what is a compensating transaction?**
A saga is a sequence of local transactions across services, each committing on its own. If a later step fails, compensating transactions semantically undo earlier steps (cancel order, release stock, refund payment), reaching a consistent end state eventually.

**3. Orchestration vs choreography — which would you pick for an order flow with 6 steps and several failure branches?**
Orchestration: the flow and its compensations live in one readable, testable place, and a durable workflow engine can track state and retries. Choreography suits short, simple flows where loose coupling matters more than central visibility.

**4. How do you handle a payment call that times out — you do not know if it succeeded?**
Use an idempotency key (e.g. the order ID) with the payment provider and retry with the same key — the provider returns the original result instead of charging twice; or query the payment status by that key before deciding to compensate.

**5. How would you avoid needing a distributed transaction at all?**
Redraw service boundaries so data that must change atomically lives in one service and database; accept eventual consistency between services; and use reservations with expiry instead of cross-service locks.

## Key takeaways

- Operations spanning several services cannot use a single local `COMMIT`.
- 2PC gives strict atomicity but blocks and couples participants — great inside distributed databases, poor across microservices.
- Sagas chain local transactions with compensations; orchestration centralises the flow, choreography spreads it across events.
- TCC uses reservations with timeouts — natural for payments and bookings.
- Idempotency and the transactional outbox are essential; and good service boundaries remove most distributed transactions.

**Next:** when one database can no longer hold all the data or writes, you split it — [sharding and consistent hashing](/notes/system-design/sharding-and-consistent-hashing/).
