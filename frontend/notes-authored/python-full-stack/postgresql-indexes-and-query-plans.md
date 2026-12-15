---
title: PostgreSQL Indexes and Query Plans
description: A B-tree orders keys so suitable searches can avoid visiting every row. A dashboard repeatedly asks for one learner's latest ten attempts.
---
## The idea in one sentence

**A B-tree orders keys so suitable searches can avoid visiting every row.**

## A practical example

A dashboard repeatedly asks for one learner's latest ten attempts.

**Study focus** — Indexes: B-tree, composite indexes, EXPLAIN ANALYZE

Use disposable practice data when running the database examples.

```sql
CREATE INDEX attempts_recent ON attempts(student_id, submitted_at DESC);
EXPLAIN ANALYZE SELECT * FROM attempts WHERE student_id=7 ORDER BY submitted_at DESC LIMIT 10;
```

## How it works

On a practice dataset the leading equality key selects one learner and the timestamp order can supply recent rows directly. Compare estimates with actual rows and look for a separate sort.

### A closer look

A sequential scan can be faster when nearly every record qualifies. To evaluate an index, use representative data distributions, refresh statistics and inspect actual row counts. An underestimated filter can lead the planner toward an expensive join strategy. Compare several runs because previously read pages may already reside in memory during the second measurement.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **PostgreSQL Indexes and Query Plans** | An index remains unused | Check selectivity, leading keys and planner estimates |
| [Subqueries and SQL CTEs](/notes/python-full-stack/subqueries-and-sql-ctes/) | One baseline is applied to all classes | Group and correlate by the correct classroom |
| [Transactions and Isolation Levels](/notes/python-full-stack/transactions-and-isolation-levels/) | Two requests confirm the final seat | Condition the allocation and verify affected rows |

## Interview question

**Why might PostgreSQL still scan?**

Small tables or low-selectivity predicates can make sequential access cheaper. Indexes also add write cost.

## Practice exercise

Compare plans for a single learner and a global date range. Remember EXPLAIN ANALYZE executes the statement.

### Check your solution

A student-specific lookup supplies the first index key. A global date range leaves it unconstrained. Actual plans depend on data size, distribution and statistics.

## Key takeaways

- Check selectivity, leading keys and planner estimates.
- A B-tree orders keys so suitable searches can avoid visiting every row.

## Module revision

From [SQL Window Functions](/notes/python-full-stack/sql-window-functions/)

**How can neighbouring attempts be compared?**

LAG reads a preceding row and LEAD a following row within a chosen window order.

**Next:** [Transactions and Isolation Levels](/notes/python-full-stack/transactions-and-isolation-levels/).
