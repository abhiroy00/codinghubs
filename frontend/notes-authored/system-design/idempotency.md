---
title: Idempotency
description: Making operations safe to repeat — why duplicates happen in distributed systems, naturally idempotent operations, idempotency keys with a complete database-backed implementation, handling concurrent duplicates, idempotent consumers, payment gateway webhooks, and how idempotency gives exactly-once effects.
---

## The idea in one sentence

**An operation is idempotent if performing it once or many times has the same effect — so when a network glitch makes you unsure whether a request worked, you can safely send it again without charging a student twice, creating two enrolments, or sending ten identical emails.**

## A real-life picture: the lift button

Pressing the lift button once calls the lift. Pressing it ten more times does not call ten lifts — the button is already lit. That is idempotent.

A vending machine coin slot is **not**: insert a coin twice and you have paid twice.

In distributed systems, many operations naturally behave like the coin slot. Idempotency is the design work that makes them behave like the lift button.

## Why duplicates happen

You might think "the user only clicked once". But between the click and the database, there are many places where a request can be sent more than once:

```text
 Student taps "Pay ₹24,999"
    │
    ├─ the button is tapped twice (slow network, impatient user)
    ├─ the mobile app retries after a timeout — but the first request DID reach the server
    ├─ the load balancer or gateway retries on a dropped connection
    ├─ the service retries its call to the payment gateway after a timeout
    ├─ a message queue redelivers the "payment completed" message (at-least-once delivery)
    └─ the payment gateway sends the same webhook three times
```

The core problem is the **ambiguous failure**: when a request times out, the client cannot tell whether

1. the request never arrived,
2. it arrived and failed, or
3. it **succeeded**, but the response was lost.

```text
 Client ──── POST /payments ────► Server ── charges the card ✔
 Client ◄──── (response lost) ─── Server
 Client: "Timeout… did it work? Retry?"
```

Without idempotency, retrying in case 3 charges twice, and not retrying in cases 1 and 2 loses the payment. Idempotency makes "just retry" always safe — which is why it appears in [message queues](/notes/system-design/message-queues/), [distributed transactions](/notes/system-design/distributed-transactions/) and the [circuit breaker](/notes/system-design/circuit-breaker/) retry rules.

## Naturally idempotent operations

Some operations are idempotent by their nature:

| Operation | Idempotent? | Why |
| --- | --- | --- |
| `GET /courses/17` | Yes | Reading changes nothing |
| `PUT /profile {"city": "Pune"}` | Yes | Setting a value to X twice leaves X |
| `DELETE /enrolments/88123` | Yes (in effect) | Already deleted stays deleted (the second call may return 404, but the state is the same) |
| `UPDATE users SET email = 'a@x.in' WHERE id = 5` | Yes | Absolute assignment |
| `UPDATE wallets SET balance = balance - 500` | **No** | Relative change — repeat and it subtracts again |
| `INSERT INTO enrolments (...)` | **No** (unless constrained) | A second row each time |
| `POST /payments` | **No** | A new charge each time |
| Sending an email or SMS | **No** | Another message each time |

Design tip: **prefer absolute operations to relative ones** where you can. "Set progress to 62%" is idempotent; "add 2% progress" is not. "Mark lesson 14 complete" is idempotent; "increment lessons completed" is not.

## Technique 1 — Unique constraints on natural keys

Often the business already defines what "the same thing" means: a student can be enrolled in a batch only once.

```sql
ALTER TABLE enrolments ADD CONSTRAINT one_enrolment_per_batch UNIQUE (student_id, batch_id);

INSERT INTO enrolments (student_id, batch_id, status)
VALUES (5012, 204, 'active')
ON CONFLICT (student_id, batch_id) DO NOTHING
RETURNING id;
```

The database guarantees that duplicates cannot exist, even when two requests race. This is the simplest and strongest form of idempotency — use it whenever there is a natural key.

## Technique 2 — Idempotency keys

Some operations have no natural key: two genuine ₹500 wallet top-ups by the same student are both valid. To tell a **retry** from a **new request**, the client generates a unique **idempotency key** (a UUID) for each *intended* operation and sends it with every attempt:

```http
POST /v1/payments HTTP/1.1
Idempotency-Key: 3f1e0c5a-9a4b-4b8e-8b8f-2f6c7d1e9a10
Content-Type: application/json

{"enrolment_id": 88123, "amount_paise": 2499900}
```

The server stores the key with the outcome:

- **First time** it sees the key: process the request and store the result.
- **Key seen and completed**: do not process again; **return the stored response**.
- **Key seen but still in progress**: return `409 Conflict` (or wait), so two concurrent attempts never both run.
- **Same key with a different request body**: return `422`. That is a client bug, not a retry.

Rules for clients: create the key **once per user intention** (when the user taps "Pay"), reuse it for every retry of that intention, and create a new one for a new intention.

### A complete server-side implementation

```sql
CREATE TABLE idempotency_keys (
    key            TEXT        NOT NULL,
    user_id        BIGINT      NOT NULL,          -- keys are scoped per user
    request_hash   TEXT        NOT NULL,          -- detect the same key with a different body
    status         TEXT        NOT NULL,          -- 'in_progress' | 'completed'
    response_code  INT,
    response_body  JSONB,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, key)
);
```

```python
import hashlib
import json



class IdempotencyConflict(Exception):
    """The same key is being processed right now by another request."""


class IdempotencyMismatch(Exception):
    """The key was reused with a different request body."""


def request_fingerprint(body: dict) -> str:
    return hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()


def run_idempotent(db, user_id: int, key: str, body: dict, operation):
    """Run operation(body) at most once per (user, key); replay the stored result on retries."""
    fingerprint = request_fingerprint(body)

    # 1. Claim the key. The primary key makes concurrent claims safe: only one INSERT wins.
    with db.transaction():
        claimed = db.execute(
            "INSERT INTO idempotency_keys (key, user_id, request_hash, status) "
            "VALUES (%s, %s, %s, 'in_progress') ON CONFLICT DO NOTHING RETURNING key",
            (key, user_id, fingerprint),
        ).fetchone()

    if claimed is None:
        status, stored_hash, code, response = db.execute(
            "SELECT status, request_hash, response_code, response_body "
            "FROM idempotency_keys WHERE user_id = %s AND key = %s",
            (user_id, key),
        ).fetchone()
        if stored_hash != fingerprint:
            raise IdempotencyMismatch(key)
        if status == "in_progress":
            raise IdempotencyConflict(key)
        return code, response                      # a retry: replay the original result

    # 2. Do the work and record the result.
    try:
        code, response = operation(body)
    except Exception:
        # Release the key so the client can retry. Only safe if the operation made no lasting
        # change; for external side effects, see "keys all the way down" below.
        db.execute("DELETE FROM idempotency_keys WHERE user_id = %s AND key = %s", (user_id, key))
        raise

    db.execute(
        "UPDATE idempotency_keys SET status = 'completed', response_code = %s, response_body = %s "
        "WHERE user_id = %s AND key = %s",
        (code, json.dumps(response), user_id, key),
    )
    return code, response
```

When the operation only writes to the **same database**, do even better: do the work and the `UPDATE … completed` in **one transaction**, so the result and the key can never disagree after a crash.

Housekeeping:

- **Scope keys** per user or API client, so one client cannot see another's stored responses.
- **Expire old keys** (commonly after 24 hours to a few days) with a cleanup job; retries never come days later.
- **Store only what you need** in the response body; it may contain personal data.
- Recover keys stuck `in_progress` after crashes (for example, treat them as abandoned after a timeout and reconcile).

## Keys all the way down

Your idempotency only goes as far as the systems you call. If your service calls a payment gateway and times out, you face the same ambiguity one level down. Solutions:

- **Pass an idempotency key to the provider.** Stripe, Razorpay (via a unique `receipt` per order), PayPal and most payment APIs support this. Derive it from your own key or record ID: `payment-for-order-9134`.
- **Query before retrying.** "Is there already a payment for order 9134?" — then decide.
- **Reconcile.** A periodic job compares your records with the provider's (Module 13 covers payment reconciliation).

The pattern: **every hop that changes state carries a stable identifier for the operation**, from the user's tap to the bank.

## Technique 3 — Idempotent consumers

Message brokers deliver at least once, so consumers see duplicates ([event-driven architecture](/notes/system-design/event-driven-architecture/)). Record processed message IDs **in the same transaction** as the effect:

```python
def handle_payment_completed(db, event: dict) -> None:
    with db.transaction():
        first_time = db.execute(
            "INSERT INTO processed_events (event_id) VALUES (%s) ON CONFLICT DO NOTHING RETURNING 1",
            (event["event_id"],),
        ).fetchone()
        if not first_time:
            return                                          # duplicate delivery
        db.execute(
            "UPDATE enrolments SET status = 'active' WHERE id = %s AND status = 'pending_payment'",
            (event["data"]["enrolment_id"],),
        )
```

Note the `AND status = 'pending_payment'` guard: even without the `processed_events` table, activating an already-active enrolment does nothing. **State-machine guards** like this make many handlers naturally idempotent.

## Technique 4 — Conditional updates (optimistic concurrency)

Make an update apply only if the state is what you expect:

```sql
UPDATE enrolments
SET    status = 'cancelled', version = version + 1
WHERE  id = 88123 AND version = 7;          -- 0 rows updated → someone else changed it, or it already ran
```

HTTP has the same idea with ETags: `If-Match: "v7"` returns `412 Precondition Failed` if the resource changed ([REST, GraphQL and gRPC](/notes/system-design/rest-graphql-grpc/)).

## Webhooks: receiving duplicates from providers

Payment gateways send webhooks ("payment.captured") at least once and sometimes out of order. A safe webhook handler:

1. **Verify the signature** (HMAC with the provider's secret) — never trust an unsigned webhook.
2. **Deduplicate** by the provider's event ID.
3. **Apply state transitions with guards** (`pending → paid` only), so out-of-order events cannot move state backwards.
4. **Respond 2xx quickly**, and do slow work in a queue.
5. **Do not trust the webhook body alone for money**: confirm the payment status with the provider's API, or check the amount and order ID against your records.

## Side effects you cannot undo: emails, SMS, push

You cannot "unsend" an email, and most email APIs do not deduplicate for you. Options:

- Record "welcome email sent for enrolment 88123" in a table with a unique constraint **before** calling the provider. A crash in between may then *skip* an email rather than send two; choose which failure you prefer.
- Use the provider's idempotency or deduplication feature if it has one.
- Accept rare duplicates for low-stakes messages, but never for money.

## Exactly-once effects = at-least-once + idempotency

True exactly-once *delivery* is impossible across unreliable networks. What systems actually achieve is:

```text
 at-least-once delivery  (retry until acknowledged — nothing is lost)
          +
 idempotent processing   (repeats have no extra effect — nothing is doubled)
          =
 exactly-once EFFECT
```

This is the most important reliability equation in distributed systems.

## Common mistakes

- **Generating a new idempotency key on each retry**, which defeats the purpose.
- **Check-then-insert without a unique constraint**: two concurrent requests both see "not processed" and both run.
- **Storing the key after doing the work**, so a crash in between leads to a second execution.
- **Global keys not scoped per user**, letting clients collide with or read others' results.
- **Ignoring request-body mismatch** for a reused key.
- **Idempotent API, non-idempotent provider call**: forgetting to pass a key to the payment gateway.
- **Relative updates in consumers** (`balance = balance + x`) without deduplication.
- **Trusting webhooks without signature verification.**

## Interview questions to practise

**1. What is idempotency and why does it matter in distributed systems?**
An operation is idempotent if repeating it has the same effect as doing it once. Networks cause ambiguous failures (timeouts after success), and clients, gateways and brokers retry, so operations will run more than once. Idempotency makes those retries safe.

**2. How do idempotency keys work?**
The client generates a unique key per intended operation and sends it on every retry. The server atomically records the key (unique constraint), processes the first request, stores the response, and replays the stored response for later requests with the same key. It rejects concurrent in-progress duplicates and the same key reused with a different body. Keys are scoped per client and expire.

**3. Two identical requests with the same key arrive at the same moment on different servers. What happens?**
Both try to insert the key; the unique constraint lets only one succeed. That one processes the request; the other sees the key in progress and returns 409 (or waits and then returns the stored result).

**4. How do you make a message consumer idempotent?**
Record each processed message ID in the same database transaction as the side effect, skipping already-recorded IDs; or design operations as absolute updates with state-machine guards so repeats have no effect.

**5. How do you avoid double-charging when the call to the payment gateway times out?**
Send the gateway an idempotency key derived from the order, and retry with the same key; or query the payment status for that order before retrying; and run reconciliation against the gateway's records.

## Key takeaways

- Duplicates are inevitable: double taps, retries, redeliveries and repeated webhooks.
- Prefer naturally idempotent designs: absolute updates, unique natural keys, state-machine guards.
- Use idempotency keys for operations with no natural key: claim atomically, store results, replay on retry.
- Carry operation identifiers to every downstream system, especially payment providers.
- At-least-once delivery plus idempotent processing gives exactly-once effects.

**Next:** how services find each other when instances come and go — [service discovery](/notes/system-design/service-discovery/).
