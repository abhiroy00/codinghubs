---
title: SQL Joins Explained
description: A join pairs rows using a matching rule and its type determines which unmatched rows survive. One batch has no learners but must still appear on a roster.
---
## The idea in one sentence

**A join pairs rows using a matching rule and its type determines which unmatched rows survive.**

## A practical example

One batch has no learners but must still appear on a roster.

**Study focus** — Joins: INNER, LEFT, RIGHT, FULL OUTER, SELF, CROSS

Use disposable practice data when running the database examples.

```sql
WITH batches(id) AS (VALUES (1),(2)),
members(batch) AS (VALUES (1),(1))
SELECT b.id, count(m.batch) FROM batches b
LEFT JOIN members m ON b.id=m.batch
GROUP BY b.id ORDER BY b.id;
```

## How it works

The counts are two and zero. An inner join loses batch two. A right join preserves the right input and a full outer join preserves unmatched rows on either side.

### A closer look

If a course has two sessions and three resources, joining both child tables independently to the course produces six combinations. Summing session duration across those rows triples the actual duration. Aggregate sessions and resources separately at the course level first. Confirm the row count after each join rather than relying on DISTINCT to hide unexpected multiplicity.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **SQL Joins Explained** | Session totals multiply after joining | Aggregate independent child sets before joining them |
| [SQL Aggregate Functions](/notes/python-full-stack/sql-aggregate-functions/) | A combined average looks too high | Carry counts and totals across groups |
| [Subqueries and SQL CTEs](/notes/python-full-stack/subqueries-and-sql-ctes/) | One baseline is applied to all classes | Group and correlate by the correct classroom |

## Interview question

**How are self and cross joins used?**

A self join relates rows in one table through aliases. A cross join produces every possible pair.

## Practice exercise

Replace count of the member column with count star. Explain the surprising one for the empty batch.

### Check your solution

Counting all joined rows changes the empty batch from zero to one because its preserved placeholder row exists. Counting a non-null child identifier avoids that extra result.

## Key takeaways

- Aggregate independent child sets before joining them.
- A join pairs rows using a matching rule and its type determines which unmatched rows survive.

## Module revision

From [Transactions and Isolation Levels](/notes/python-full-stack/transactions-and-isolation-levels/)

**What changes at stronger isolation?**

Repeatable Read uses a stable snapshot and Serializable also rejects incompatible histories. Applications must handle retries.

**Next:** [Subqueries and SQL CTEs](/notes/python-full-stack/subqueries-and-sql-ctes/).
