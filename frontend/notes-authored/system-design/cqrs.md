---
title: CQRS
description: Command Query Responsibility Segregation explained from the ground up — separate write and read models, levels from code separation to separate databases, keeping read models in sync, handling eventual consistency in the UI, CQRS with and without event sourcing, and when it is overkill.
---

## The idea in one sentence

**CQRS (Command Query Responsibility Segregation) uses one model to change data (commands) and a different model — often a different, denormalised store — to read data (queries), because the shape that is best for enforcing business rules is rarely the shape that is best for fast, varied screens.**

## A real-life picture: the restaurant kitchen and the menu board

In a restaurant, the **kitchen** works with orders, recipes, stock and rules — "we cannot serve paneer tikka, paneer is finished". That is the **write side**: careful, rule-checking, one order at a time.

The **menu board** outside shows "Today's specials, prices, what's available" — a simple summary that hundreds of people glance at. It is updated *from* the kitchen's state, perhaps a minute later. Nobody reads the kitchen's stock register to decide what to eat, and nobody cooks by looking at the menu board.

Two models of the same reality, each shaped for its job. That is CQRS.

## The problem CQRS solves

In a typical application, one model (one set of tables and ORM classes) serves everything:

- **Writes** need normalised data, validation, invariants and transactions ([indexes and normalisation](/notes/system-design/indexes-and-normalization/)).
- **Reads** need joined, aggregated, filtered, sorted, paginated data in many different shapes — a student dashboard, an educator's batch report, an admin search, a mobile summary.

Serving both from one model leads to:

- **Huge, slow join queries** for screens ("student dashboard" joining enrolments, courses, modules, progress, attendance, certificates, payments).
- **Bloated domain classes** with fields and methods that exist only for display.
- **Read traffic competing with writes** on the same tables and indexes, even though reads are usually 10–100× more frequent.
- **Conflicting index needs** — every index that speeds up a screen slows down writes.

## The core separation

```text
                       ┌──────── Command side (write model) ────────┐
 "Enrol student" ────► │ validate → business rules → save            │──► Write store (normalised)
 "Mark attendance" ──► │ returns success/failure, little data        │        │
                       └─────────────────────────────────────────────┘        │ changes / events
                                                                               ▼
                                                                       Projector / sync
                                                                               │
                       ┌──────── Query side (read models) ───────────┐        ▼
 "My dashboard" ─────► │ no business rules, just fetch ready data     │◄── Read store(s) (denormalised)
 "Batch report" ─────► │ one table or document per screen             │
                       └──────────────────────────────────────────────┘
```

- **Commands** express intent (`EnrolStudent`, `MarkAttendance`, `IssueCertificate`). They change state and return little more than success, failure or an ID.
- **Queries** return data and **never change state**.

This builds on an older principle, **CQS (command–query separation)**: a method should either change state or return data, not both. CQRS applies it at the level of architecture.

## CQRS is a spectrum, not one design

| Level | What is separated | Example | Complexity |
| --- | --- | --- | --- |
| **1. Separate code paths** | Command handlers and query handlers in the same app, same database | Queries use raw, optimised SQL; commands use the rich domain model | Low |
| **2. Separate read tables or views** | Same database, extra denormalised tables or materialised views for reads | `student_dashboard` table refreshed on writes | Medium |
| **3. Separate read database** | Reads from replicas or a different technology (search engine, document store, cache) | PostgreSQL for writes; Elasticsearch for course search; Redis for leaderboards | Higher |
| **4. CQRS with event sourcing** | Write side is an event store; read models are projections | Wallet ledger with several projections | Highest |

Start at the lowest level that solves your actual problem. Level 1 alone often removes most of the pain.

### Level 1 in practice

```python
# ---------- command side: rules and invariants ----------
class MarkAttendanceHandler:
    def __init__(self, sessions, attendance):
        self.sessions = sessions
        self.attendance = attendance

    def handle(self, educator_id: int, session_id: int, student_id: int, present: bool) -> None:
        session = self.sessions.get(session_id)
        if session.educator_id != educator_id:
            raise PermissionError("not your session")
        if session.is_locked():
            raise ValueError("attendance is locked 48 hours after the session")
        self.attendance.record(session_id, student_id, present)


# ---------- query side: no rules, just one efficient query shaped for the screen ----------
BATCH_ATTENDANCE_REPORT = """
SELECT s.id AS student_id, s.name,
       count(*) FILTER (WHERE a.present)           AS attended,
       count(*)                                    AS total,
       round(100.0 * count(*) FILTER (WHERE a.present) / count(*), 1) AS percentage
FROM attendance a
JOIN students s ON s.id = a.student_id
JOIN sessions se ON se.id = a.session_id
WHERE se.batch_id = %s
GROUP BY s.id, s.name
ORDER BY percentage
"""

def batch_attendance_report(db, batch_id: int) -> list[dict]:
    return db.execute(BATCH_ATTENDANCE_REPORT, (batch_id,)).fetchall()
```

The command handler enforces permissions and the 48-hour lock; the query is free to be one hand-tuned SQL statement returning exactly what the screen shows.

### Level 2–3: a denormalised read model

When a screen is hit constantly and its query is expensive, precompute it:

```sql
CREATE TABLE student_dashboard (
    student_id         BIGINT PRIMARY KEY,
    active_courses     JSONB  NOT NULL,      -- [{course_id, title, progress, next_session_at}]
    attendance_percent NUMERIC(5,1),
    certificates       JSONB  NOT NULL DEFAULT '[]',
    updated_at         TIMESTAMPTZ NOT NULL
);
```

Now "My dashboard" is a single primary-key lookup — easy to cache, and fast at any scale.

## Keeping read models in sync

The read side must learn about every change on the write side. Options, from simplest to most decoupled:

| Method | How | Consistency | Trade-offs |
| --- | --- | --- | --- |
| **Same transaction** | Update the read table in the same database transaction as the write | Immediate | Simple; but couples write and read code, and slows writes |
| **Materialised views** | The database recomputes a stored query (`REFRESH MATERIALIZED VIEW`) | Stale until refresh | Zero code; refresh can be heavy |
| **Domain events in-process** | After commit, publish events handled by projector code in the same app | Near-immediate | Lost events on crash unless you use an outbox |
| **Outbox + broker** | Events written to an outbox, relayed to a broker, consumed by projectors | Eventual (milliseconds to seconds) | Reliable and decoupled; more infrastructure |
| **Change data capture** | Read the database's write-ahead log (Debezium) and turn row changes into updates | Eventual | No application changes; row-level, not business-level, events |
| **Event sourcing projections** | Projectors read the event store in order | Eventual | Read models are fully rebuildable from history |

Rules for projectors (whatever the method):

1. **Idempotent** — handling the same change twice must not double-count ([event-driven architecture](/notes/system-design/event-driven-architecture/)).
2. **Ordered per entity** — apply changes for one student in order.
3. **Tracked** — store the last processed position so they resume after restarts.
4. **Rebuildable** — you can drop a read model and rebuild it from the source of truth.

## Living with eventual consistency

With asynchronous sync, a student marks a lesson complete, the dashboard reloads 100 ms later — and still shows the lesson as incomplete. Ways to handle it:

- **Return the result from the command.** The command responds with the updated progress, and the UI shows it immediately without re-querying.
- **Optimistic UI.** The client updates the screen right away, assuming success, and corrects it if the command fails.
- **Read-your-writes for the author.** For a short time after a write, read that user's data from the write side (or wait until the projection has reached the write's position, using a version number returned by the command).
- **Show freshness.** "Report updated 2 minutes ago" is honest and usually fine for reports.
- **Keep critical checks on the write side.** Never enforce a business rule (seat availability, balance) using a possibly stale read model.

## Scaling with CQRS

Because reads and writes are separate, each side scales on its own:

- The read side can have many replicas, caches and specialised stores: a search engine for course search, a key-value store for dashboards, a column store for analytics.
- The write side stays small, consistent and focused — often a single primary database.
- Read models can be **shaped per client**: a lightweight one for the mobile app, a detailed one for the admin panel.

This is why CQRS appears in high-traffic systems: a social feed (write: post created; read: precomputed timelines), an e-commerce site (write: inventory and orders; read: product listings in a search index), a leaderboard (write: scores; read: a sorted set in Redis).

## CQRS with and without event sourcing

They are often mentioned together, but they are independent:

- **CQRS without event sourcing** — the write side uses normal tables; read models are updated by events, CDC or the same transaction. This is the most common form.
- **Event sourcing almost always uses CQRS** — the event store is terrible for queries, so projections (read models) are required ([event sourcing](/notes/system-design/event-sourcing/)).
- **Event sourcing + CQRS together** give you the ability to create **new read models from all past history** at any time — for example, adding a "dropout risk" report computed from every attendance and progress event since launch.

## When CQRS is overkill

CQRS adds moving parts: more tables or stores, sync code, eventual consistency and more to monitor. Avoid the heavier levels when:

- the application is mostly simple CRUD where reads match the write model,
- read and write loads are small,
- the team is small and the domain simple,
- users require every read to be perfectly up to date.

A good approach: separate commands and queries **in code** from the start (it costs almost nothing), and introduce separate read stores **only for specific screens** that measurably need them.

## Common mistakes

- **Applying full CQRS (separate databases, broker, event sourcing) to the whole system** when one or two screens needed it.
- **Business rules on the read side** or validating commands against stale read models.
- **Non-idempotent projectors** that double-count on redelivery.
- **Ignoring eventual consistency in the UI**, confusing users who do not see their own changes.
- **Commands that return large query results**, blurring the separation again.
- **No way to rebuild read models**, so a projector bug permanently corrupts a view.

## Interview questions to practise

**1. What is CQRS and what problem does it solve?**
It separates the model that handles commands (writes with business rules and transactions) from the models that handle queries (reads shaped for screens). It solves the conflict between normalised, rule-heavy write models and the many denormalised, high-traffic read shapes, and lets each side scale and be optimised separately.

**2. Does CQRS require separate databases?**
No. It ranges from separate code paths over the same database, to separate read tables or materialised views, to separate read databases or technologies, to full event sourcing. Choose the lightest level that solves the problem.

**3. How are read models kept up to date, and what are the trade-offs?**
By updating them in the same transaction (consistent but coupled), with materialised views (simple but stale until refresh), through events via an outbox and broker or through CDC (decoupled but eventually consistent), or through event-store projections (fully rebuildable). Projectors must be idempotent, ordered per entity and resumable.

**4. A user updates their profile, refreshes, and sees the old data. How do you fix this in a CQRS system?**
Return the updated data in the command response, use optimistic UI, provide read-your-writes for the author (read from the write side, or wait until the projection reaches the version returned by the command), or show freshness indicators.

**5. When would you not use CQRS?**
For simple CRUD applications where reads match the write model, low traffic, small teams and simple domains, or where every read must be strongly consistent — the extra components and eventual consistency would add cost without benefit.

## Key takeaways

- CQRS separates commands (change state, enforce rules) from queries (return data, no side effects).
- It is a spectrum: from separate code paths to separate stores to event-sourced projections.
- Read models are denormalised per screen, kept in sync by transactions, views, events, CDC or projections.
- Design the UI for eventual consistency; never enforce rules from stale read models.
- Use the lightest level that fixes a measured problem.

**Next:** an older way of integrating many systems through a central hub — the [enterprise service bus](/notes/system-design/enterprise-service-bus/).
