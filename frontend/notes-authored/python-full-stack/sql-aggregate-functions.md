---
title: SQL Aggregate Functions
description: Aggregate functions summarise multiple rows into a single result per group. An absent learner has a null score while another learner genuinely scored zero.
---
## The idea in one sentence

**Aggregate functions summarise multiple rows into a single result per group.**

## A practical example

An absent learner has a null score while another learner genuinely scored zero.

**Study focus** — Aggregate functions: COUNT, SUM, AVG, MIN, MAX

Use disposable practice data when running the database examples.

```sql
WITH marks(n) AS (VALUES (0),(80),(100),(NULL))
SELECT count(*), count(n), sum(n), avg(n), min(n), max(n) FROM marks;
```

## How it works

Four rows contain three measured scores. Their sum is 180, average 60, minimum zero and maximum 100. Substituting zero for the missing mark would change the denominator.

### A closer look

Averaging averages can introduce a serious reporting error. Suppose one class has one learner scoring 100 and another has nine learners averaging 60. The simple mean of the class averages is 80. The mean across learners is 640 divided by ten, or 64. Carry sums and nonmissing counts forward when combining reports.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **SQL Aggregate Functions** | A combined average looks too high | Carry counts and totals across groups |
| [SQL Filtering and Pagination](/notes/python-full-stack/sql-filtering-and-pagination/) | Adjacent pages repeat a row | Check tie breakers and changes between fetches |
| [SQL Joins Explained](/notes/python-full-stack/sql-joins-explained/) | Session totals multiply after joining | Aggregate independent child sets before joining them |

## Interview question

**What happens with no input rows?**

Without grouping count returns zero while sum and average normally yield null.

## Practice exercise

Calculate attendance and academic average separately. Explain why an absent learner should affect only one denominator.

### Check your solution

Attendance counts every scheduled learner in its denominator. The measured average excludes absent scores unless policy explicitly records an absence as a real zero.

## Key takeaways

- Carry counts and totals across groups.
- Aggregate functions summarise multiple rows into a single result per group.

## Module revision

From [PostgreSQL Indexes and Query Plans](/notes/python-full-stack/postgresql-indexes-and-query-plans/)

**Why might PostgreSQL still scan?**

Small tables or low-selectivity predicates can make sequential access cheaper. Indexes also add write cost.

**Next:** [SQL Joins Explained](/notes/python-full-stack/sql-joins-explained/).
