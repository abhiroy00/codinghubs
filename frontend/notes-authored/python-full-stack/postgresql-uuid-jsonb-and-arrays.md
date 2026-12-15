---
title: PostgreSQL UUID, JSONB and Arrays
description: PostgreSQL supports specialised types for identifiers, flexible attributes and homogeneous collections. A course import carries an external identifier, optional settings and a list of tags.
---
## The idea in one sentence

**PostgreSQL supports specialised types for identifiers, flexible attributes and homogeneous collections.**

## A practical example

A course import carries an external identifier, optional settings and a list of tags.

**Study focus** — PostgreSQL data types: UUID, JSONB, Arrays

Use disposable practice data when running the database examples.

```sql
SELECT '00000000-0000-0000-0000-000000000007'::uuid,
 '{"level":"beginner"}'::jsonb ->> 'level',
 (ARRAY['sql','python'])[1];
```

## How it works

The UUID parses into a typed value. The JSONB operator extracts beginner as text. The first array element is sql because ordinary PostgreSQL arrays start at one.

### A closer look

A JSON attribute used in every report may deserve a normal typed column with a constraint and index. JSONB remains useful for provider-specific metadata that varies across records. A UUID can reduce coordination between separate ID generators but knowing an identifier never proves that a caller should have access to that record.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **PostgreSQL UUID, JSONB and Arrays** | A JSON property is missing | Check type, key spelling and null semantics |
| [SQL Window Functions](/notes/python-full-stack/sql-window-functions/) | Tied scores get different ranks | Keep display tie breakers out of the ranking expression |
| [Normalization and ER Diagrams](/notes/python-full-stack/normalization-and-er-diagrams/) | Dropping a registration loses a course | Separate course facts from enrolment records |

## Interview question

**When should tags become a table?**

Shared tag metadata, foreign keys and independent editing favour normalised relations.

## Practice exercise

Compare a missing JSON key with an empty string. Explain how a report should handle each case.

### Check your solution

A missing attribute yields SQL null for the extraction shown. An explicitly empty string remains a present text value. Decide whether either belongs in an incomplete-data report.

## Key takeaways

- Check type, key spelling and null semantics.
- PostgreSQL supports specialised types for identifiers, flexible attributes and homogeneous collections.

## Module revision

From [MongoDB Documents and BSON](/notes/python-full-stack/mongodb-documents-and-bson/)

**When does embedding become awkward?**

Unbounded activity histories grow independently and often need separate pagination and retention.

**Next:** [Normalization and ER Diagrams](/notes/python-full-stack/normalization-and-er-diagrams/).
