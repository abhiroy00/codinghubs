---
title: Subqueries and SQL CTEs
description: A subquery embeds a result inside another statement while a common table expression gives an intermediate result a name. A teacher wants scores above the class average without hard-coding a cutoff.
---
## The idea in one sentence

**A subquery embeds a result inside another statement while a common table expression gives an intermediate result a name.**

## A practical example

A teacher wants scores above the class average without hard-coding a cutoff.

**Study focus** — Subqueries, CTEs (WITH clause)

Use disposable practice data when running the database examples.

```sql
WITH scores(n) AS (VALUES (40),(60),(80)),
baseline AS (SELECT avg(n) AS mean FROM scores)
SELECT n FROM scores WHERE n > (SELECT mean FROM baseline);
```

## How it works

The mean is 60. Only 80 survives strict comparison. The scalar subquery supplies one value to the outer predicate.

### A closer look

A correlated subquery can reference a row in the outer query. For example, compare the current score with the average of records sharing that learner's class. A grouped CTE joined on class ID can express the same comparison explicitly. Check how missing class IDs should behave before claiming that two formulations are equivalent.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Subqueries and SQL CTEs** | One baseline is applied to all classes | Group and correlate by the correct classroom |
| [SQL Joins Explained](/notes/python-full-stack/sql-joins-explained/) | Session totals multiply after joining | Aggregate independent child sets before joining them |
| [PostgreSQL Indexes and Query Plans](/notes/python-full-stack/postgresql-indexes-and-query-plans/) | An index remains unused | Check selectivity, leading keys and planner estimates |

## Interview question

**Does a CTE guarantee faster execution?**

The planner can choose different strategies. Inspect the plan before claiming a performance gain.

## Practice exercise

Add a second class and compute per-class averages. Join each learner to the correct baseline before filtering.

### Check your solution

Each learner must be compared with the mean for their own class. A learner can exceed the global average but still fall below a particularly strong class average.

## Key takeaways

- Group and correlate by the correct classroom.
- A subquery embeds a result inside another statement while a common table expression gives an intermediate result a name.

## Module revision

From [Views, Procedures and Triggers](/notes/python-full-stack/views-procedures-and-triggers/)

**What is the cost of automatic triggers?**

Hidden work increases write latency and makes transaction behaviour harder to follow.

**Next:** [PostgreSQL Indexes and Query Plans](/notes/python-full-stack/postgresql-indexes-and-query-plans/).
