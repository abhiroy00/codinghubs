---
title: Transactions and Isolation Levels
description: Isolation determines what a transaction can observe as other sessions commit. Two learners request the last seat at almost the same instant.
---
## The idea in one sentence

**Isolation determines what a transaction can observe as other sessions commit.**

## A practical example

Two learners request the last seat at almost the same instant.

**Study focus** — Transactions and isolation levels

Use disposable practice data when running the database examples.

```sql
BEGIN;
UPDATE batches SET remaining=remaining-1
WHERE id=8 AND remaining>0 RETURNING remaining;
COMMIT;
```

## How it works

Under PostgreSQL Read Committed one successful writer can return zero remaining. A waiting update rechecks its condition and affects no rows. Check that outcome before issuing confirmation.

### A closer look

Keep transactions short. A transaction holding a seat while it waits for a user to finish a payment form can block unrelated reservations. A common alternative is a time-limited reservation with a durable status and an explicit expiration rule. Coordinate payment callbacks with that status and prevent the same callback from confirming a booking twice.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Transactions and Isolation Levels** | Two requests confirm the final seat | Condition the allocation and verify affected rows |
| [PostgreSQL Indexes and Query Plans](/notes/python-full-stack/postgresql-indexes-and-query-plans/) | An index remains unused | Check selectivity, leading keys and planner estimates |
| [Views, Procedures and Triggers](/notes/python-full-stack/views-procedures-and-triggers/) | Old summary data remains visible | Check materialized view refresh timing |

## Interview question

**What changes at stronger isolation?**

Repeatable Read uses a stable snapshot and Serializable also rejects incompatible histories. Applications must handle retries.

## Practice exercise

Use two local practice sessions and start with one seat. Record which statement waits and how rollback changes the outcome.

### Check your solution

If the first reservation rolls back, the waiting update can allocate the restored seat. If it commits, the second request must observe that no capacity remains.

## Key takeaways

- Condition the allocation and verify affected rows.
- Isolation determines what a transaction can observe as other sessions commit.

## Module revision

From [PostgreSQL UUID, JSONB and Arrays](/notes/python-full-stack/postgresql-uuid-jsonb-and-arrays/)

**When should tags become a table?**

Shared tag metadata, foreign keys and independent editing favour normalised relations.

**Next:** [Views, Procedures and Triggers](/notes/python-full-stack/views-procedures-and-triggers/).
