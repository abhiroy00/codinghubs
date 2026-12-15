---
title: PostgreSQL and pgAdmin Setup
description: PostgreSQL runs a database service and pgAdmin connects to it as a client. Two students create tables with identical names but cannot see each other's records.
---
## The idea in one sentence

**PostgreSQL runs a database service and pgAdmin connects to it as a client.**

## A practical example

Two students create tables with identical names but cannot see each other's records.

**Study focus** — PostgreSQL installation and pgAdmin setup

Use disposable practice data when running the database examples.

```sql
SELECT current_database(), current_user, current_schema();
SHOW search_path;
```

## How it works

Install a local PostgreSQL server, register its host and port in pgAdmin and open Query Tool on a practice database. The results identify the database, role and default schema used by this session.

### A closer look

A pgAdmin server registration is a saved connection definition. Removing or changing the registration is different from changing the server itself. When opening two query windows, print the database and role at the start of each exercise. A successful connection followed by a permission error means the connection works but the role lacks the required privilege.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **PostgreSQL and pgAdmin Setup** | A table appears missing | Compare server, role, database and schema |
| [Relational Databases and ACID](/notes/python-full-stack/relational-databases-and-acid/) | A checkout changes only one record | Commit the loan and allocation in one transaction |
| [SQL Data Definition Language](/notes/python-full-stack/sql-data-definition-language/) | New required columns block deployment | Stage nullable additions and backfill before enforcing |

## Interview question

**Why can a table disappear between tools?**

Different server ports, databases or schema search paths can resolve the same name differently.

## Practice exercise

Create a practice schema in a disposable database. Compare a qualified table reference with the unqualified name.

### Check your solution

The qualified reference should resolve the chosen table independently of which schema comes first in the search path. An unqualified name may resolve elsewhere or fail entirely.

## Key takeaways

- Compare server, role, database and schema.
- PostgreSQL runs a database service and pgAdmin connects to it as a client.

## Module revision

From [SQL Filtering and Pagination](/notes/python-full-stack/sql-filtering-and-pagination/)

**Can a later page repeat a row?**

Offset positions shift when concurrent inserts change the sorted results.

**Next:** [SQL Data Definition Language](/notes/python-full-stack/sql-data-definition-language/).
