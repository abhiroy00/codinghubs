---
title: SQL Filtering and Pagination
description: WHERE filters source rows while HAVING filters completed groups. An employer wants the two busiest campuses with at least three confirmed applicants.
---
## The idea in one sentence

**WHERE filters source rows while HAVING filters completed groups.**

## A practical example

An employer wants the two busiest campuses with at least three confirmed applicants.

**Study focus** — WHERE, ORDER BY, GROUP BY, HAVING, LIMIT, OFFSET

Use disposable practice data when running the database examples.

```sql
SELECT campus, count(*) AS total
FROM applications WHERE confirmed
GROUP BY campus HAVING count(*) >= 3
ORDER BY total DESC, campus ASC
LIMIT 2 OFFSET 0;
```

## How it works

Assume campus totals of five, three and two after confirmation. The last campus disappears before ordering. The secondary alphabetical key resolves equal counts.

### A closer look

To count only confirmed applications while also showing every campus, preserve campuses in a left join and put the confirmation condition inside the join predicate. A WHERE condition applied afterwards removes rows with no application. Grouping cannot recreate campuses that have already disappeared from its input.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **SQL Filtering and Pagination** | Adjacent pages repeat a row | Check tie breakers and changes between fetches |
| [SQL Insert, Read, Update, Delete](/notes/python-full-stack/sql-insert-read-update-delete/) | An edit overwrites a recent change | Include the expected earlier state in the update |
| [SQL Aggregate Functions](/notes/python-full-stack/sql-aggregate-functions/) | A combined average looks too high | Carry counts and totals across groups |

## Interview question

**Can a later page repeat a row?**

Offset positions shift when concurrent inserts change the sorted results.

## Practice exercise

Add two tied campuses. Compare the first and second pages using offsets zero and two inside one consistent snapshot.

### Check your solution

A deterministic campus tie breaker gives each row a stable position while the snapshot is unchanged. Offset two starts after the first two qualifying groups.

## Key takeaways

- Check tie breakers and changes between fetches.
- WHERE filters source rows while HAVING filters completed groups.

## Module revision

From [Subqueries and SQL CTEs](/notes/python-full-stack/subqueries-and-sql-ctes/)

**Does a CTE guarantee faster execution?**

The planner can choose different strategies. Inspect the plan before claiming a performance gain.

**Next:** [SQL Aggregate Functions](/notes/python-full-stack/sql-aggregate-functions/).
