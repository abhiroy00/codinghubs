---
title: SQL Data Definition Language
description: DDL defines database structures and changes their lifecycle. A prototype needs a compulsory title and an optional room assignment.
---
## The idea in one sentence

**DDL defines database structures and changes their lifecycle.**

## A practical example

A prototype needs a compulsory title and an optional room assignment.

**Study focus** — DDL: CREATE, ALTER, DROP, TRUNCATE

Use disposable practice data when running the database examples.

```sql
CREATE TEMP TABLE workshops (id integer PRIMARY KEY, title text NOT NULL);
ALTER TABLE workshops ADD COLUMN room text;
SELECT * FROM workshops;
```

## How it works

The empty result has three columns. Existing rows would initially receive null for room. A temporary table isolates this experiment to the session.

### A closer look

A new required field on a table containing existing data needs a value for those existing records. One migration strategy adds a nullable column, fills it in manageable batches, verifies that no missing values remain and only then enforces the requirement. Review locks and rollback steps on representative data before applying a structural change.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **SQL Data Definition Language** | New required columns block deployment | Stage nullable additions and backfill before enforcing |
| [PostgreSQL and pgAdmin Setup](/notes/python-full-stack/postgresql-and-pgadmin-setup/) | A table appears missing | Compare server, role, database and schema |
| [SQL Insert, Read, Update, Delete](/notes/python-full-stack/sql-insert-read-update-delete/) | An edit overwrites a recent change | Include the expected earlier state in the update |

## Interview question

**How do TRUNCATE and DROP differ?**

Truncation clears records while retaining the structure. Dropping removes the table definition itself.

## Practice exercise

Add a positive capacity constraint. Try an invalid value in the temporary table and explain the rejection.

### Check your solution

A positive-capacity check rejects zero and negative numbers. Add NOT NULL separately if missing capacity is forbidden, since a check alone can allow an unknown result.

## Key takeaways

- Stage nullable additions and backfill before enforcing.
- DDL defines database structures and changes their lifecycle.

## Module revision

From [SQL Aggregate Functions](/notes/python-full-stack/sql-aggregate-functions/)

**What happens with no input rows?**

Without grouping count returns zero while sum and average normally yield null.

**Next:** [SQL Insert, Read, Update, Delete](/notes/python-full-stack/sql-insert-read-update-delete/).
