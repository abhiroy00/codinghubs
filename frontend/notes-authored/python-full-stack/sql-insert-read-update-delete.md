---
title: SQL Insert, Read, Update, Delete
description: Data manipulation statements read or modify rows within an existing schema. A training coordinator reschedules one practice appointment without changing other bookings.
---
## The idea in one sentence

**Data manipulation statements read or modify rows within an existing schema.**

## A practical example

A training coordinator reschedules one practice appointment without changing other bookings.

**Study focus** — DML: INSERT, UPDATE, DELETE, SELECT

Use disposable practice data when running the database examples.

```sql
CREATE TEMP TABLE visits(id int PRIMARY KEY, room text);
INSERT INTO visits VALUES (1,'A'),(2,'B');
UPDATE visits SET room='C' WHERE id=2 RETURNING *;
SELECT * FROM visits ORDER BY id;
```

## How it works

The update returns only row two. The final query lists A and C. Always preview the predicate and check affected rows before committing changes.

### A closer look

An update affecting zero rows may be a legitimate outcome. A booking might already have moved or been cancelled. Include the expected previous state in the predicate when overwriting a concurrent change would be unsafe. Return the changed record and show a conflict message if no record still matches the original state.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **SQL Insert, Read, Update, Delete** | An edit overwrites a recent change | Include the expected earlier state in the update |
| [SQL Data Definition Language](/notes/python-full-stack/sql-data-definition-language/) | New required columns block deployment | Stage nullable additions and backfill before enforcing |
| [SQL Filtering and Pagination](/notes/python-full-stack/sql-filtering-and-pagination/) | Adjacent pages repeat a row | Check tie breakers and changes between fetches |

## Interview question

**Why filter by the primary key?**

A repeated label can match several records. DELETE with an omitted predicate would affect every row.

## Practice exercise

In this temporary table remove only the cancelled visit using DELETE with RETURNING. Confirm the other row remains.

### Check your solution

Deleting the selected ID should return exactly one removed row. Repeating the same operation should affect zero rows and leave the surviving appointment unchanged.

## Key takeaways

- Include the expected earlier state in the update.
- Data manipulation statements read or modify rows within an existing schema.

## Module revision

From [SQL Joins Explained](/notes/python-full-stack/sql-joins-explained/)

**How are self and cross joins used?**

A self join relates rows in one table through aliases. A cross join produces every possible pair.

**Next:** [SQL Filtering and Pagination](/notes/python-full-stack/sql-filtering-and-pagination/).
