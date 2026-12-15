---
title: REST API Versioning
description: Versioning allows incompatible representations to coexist during a client migration. A mobile release expects a name string while a new client needs separate given and family names.
---
## The idea in one sentence

**Versioning allows incompatible representations to coexist during a client migration.**

## A practical example

A mobile release expects a name string while a new client needs separate given and family names.

**Study focus** — API versioning strategies

View fragments assume configured DRF settings and the named serializers, models and imports.

```text
GET /api/v1/profile/
{"name":"Asha Roy"}

GET /api/v2/profile/
{"given":"Asha","family":"Roy"}
```

## How it works

Keep one domain model where possible and adapt serializers at the boundary. URL path versioning makes the contract visible. Header versioning requires caches to distinguish representations.

### A closer look

A compatibility window involves more than keeping two serializers. Track the number of clients still requesting the old version, publish a clear transition guide and test authentication on both paths. When a name cannot be reliably split into separate parts, preserve the original display value and ask the user to confirm structured fields.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **REST API Versioning** | An older client loses its display name | Maintain a compatibility representation during migration |
| [DRF Pagination Strategies](/notes/python-full-stack/drf-pagination-strategies/) | Changing filters skips results | Restart pagination with the new query |
| [DRF Multipart Uploads](/notes/python-full-stack/drf-multipart-uploads/) | An uploaded file fails parsing | Let FormData supply the multipart boundary |

## Interview question

**Does adding a field always need a new version?**

Tolerant readers can accept optional additions. Removing or changing the type of a required field is riskier.

## Practice exercise

Write compatibility tests for both shapes. Define a migration notice and a usage signal before retiring the older version.

### Check your solution

An older client should continue receiving a complete display value. Record version-specific traffic and confirm supported clients have migrated before scheduling removal.

## Key takeaways

- Maintain a compatibility representation during migration.
- Versioning allows incompatible representations to coexist during a client migration.

## Module revision

From [DRF Exception Handling](/notes/python-full-stack/drf-exception-handling/)

**Why exclude tracebacks?**

Internal paths and implementation details belong in protected logs. Clients need a safe message and request reference.

**Next:** [DRF Multipart Uploads](/notes/python-full-stack/drf-multipart-uploads/).
