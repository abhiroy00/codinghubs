---
title: SQL Window Functions
description: Window functions compute values over related rows while preserving each original record. A competition needs shared ranks and a deterministic display order.
---
## The idea in one sentence

**Window functions compute values over related rows while preserving each original record.**

## A practical example

A competition needs shared ranks and a deterministic display order.

**Study focus** — Window functions: ROW_NUMBER, RANK, LAG, LEAD, PARTITION BY

Use disposable practice data when running the database examples.

```sql
WITH scores(id,n) AS (VALUES (1,90),(2,90),(3,70))
SELECT id, rank() OVER (ORDER BY n DESC),
row_number() OVER (ORDER BY n DESC,id)
FROM scores ORDER BY id;
```

## How it works

Rank produces one, one, three. Row number gives one, two, three because ID resolves ties. Add PARTITION BY campus to restart the calculation per location.

### A closer look

For scores 90, 90 and 70, dense rank gives one, one and two. Ordinary rank leaves a gap because two people occupy first place. Adding a unique identifier to the ranking order removes the tie entirely. Use a separate final display order if equal scores should share a rank while still appearing consistently.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **SQL Window Functions** | Tied scores get different ranks | Keep display tie breakers out of the ranking expression |
| [Views, Procedures and Triggers](/notes/python-full-stack/views-procedures-and-triggers/) | Old summary data remains visible | Check materialized view refresh timing |
| [PostgreSQL UUID, JSONB and Arrays](/notes/python-full-stack/postgresql-uuid-jsonb-and-arrays/) | A JSON property is missing | Check type, key spelling and null semantics |

## Interview question

**How can neighbouring attempts be compared?**

LAG reads a preceding row and LEAD a following row within a chosen window order.

## Practice exercise

Add a previous-score column with LAG. Explain why the first row has no previous value.

### Check your solution

The first visible row has a null predecessor unless a default is supplied. The other values depend on the precise ordering inside the window, independently of final display order.

## Key takeaways

- Keep display tie breakers out of the ranking expression.
- Window functions compute values over related rows while preserving each original record.

## Module revision

From [Relational Schema Design](/notes/python-full-stack/relational-schema-design/)

**Why store a price twice?**

The current listing and the agreed transaction price describe different moments and may legitimately differ.

**Next:** [PostgreSQL UUID, JSONB and Arrays](/notes/python-full-stack/postgresql-uuid-jsonb-and-arrays/).
