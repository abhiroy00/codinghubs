---
title: Relational Databases and ACID
description: A relational database enforces relationships across tables while document databases can store related fields together. A library checkout must record a loan and reduce available copies together.
---
## The idea in one sentence

**A relational database enforces relationships across tables while document databases can store related fields together.**

## A practical example

A library checkout must record a loan and reduce available copies together.

**Study focus** — Database fundamentals: RDBMS vs NoSQL, ACID properties

Use disposable practice data when running the database examples.

```text
BEGIN;
UPDATE books SET available = available - 1 WHERE id = 7 AND available > 0 RETURNING id;
ROLLBACK;
```

## How it works

The rehearsal returns the book ID only when a copy exists. Rollback reverses the update. A real checkout would insert the loan only after a successful allocation and commit both writes.

### A closer look

A document database can also provide transactions. Choose the data model by examining which records must change together and which questions are expensive to answer. A book's publication details may fit one document, while outstanding loans need indexes across borrowers and due dates. Model returns, renewals and damaged copies before committing to a schema.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Relational Databases and ACID** | A checkout changes only one record | Commit the loan and allocation in one transaction |
| [SQL Data Definition Language](/notes/python-full-stack/sql-data-definition-language/) | New required columns block deployment | Stage nullable additions and backfill before enforcing |
| [PostgreSQL and pgAdmin Setup](/notes/python-full-stack/postgresql-and-pgadmin-setup/) | A table appears missing | Compare server, role, database and schema |

## Interview question

**What does ACID guarantee?**

Atomicity groups writes, consistency preserves declared invariants, isolation regulates concurrent visibility and durability protects committed changes.

## Practice exercise

Compare a book with embedded reviews against a separate loans table. Identify which records need independent updates.

### Check your solution

Reviews can be bounded previews on a book page, but a loan must also be searchable by borrower and due date. The loan and availability change share one consistency requirement.

## Key takeaways

- Commit the loan and allocation in one transaction.
- A relational database enforces relationships across tables while document databases can store related fields together.

## Module revision

From [SQL Insert, Read, Update, Delete](/notes/python-full-stack/sql-insert-read-update-delete/)

**Why filter by the primary key?**

A repeated label can match several records. DELETE with an omitted predicate would affect every row.

**Next:** [PostgreSQL and pgAdmin Setup](/notes/python-full-stack/postgresql-and-pgadmin-setup/).
