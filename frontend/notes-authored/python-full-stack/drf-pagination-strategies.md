---
title: DRF Pagination Strategies
description: Pagination bounds response size and gives clients a way to request the next segment. A busy activity feed receives new events while a learner scrolls.
---
## The idea in one sentence

**Pagination bounds response size and gives clients a way to request the next segment.**

## A practical example

A busy activity feed receives new events while a learner scrolls.

**Study focus** — Pagination: LimitOffsetPagination, CursorPagination

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
class ActivityPages(CursorPagination):
    page_size = 25
    ordering = "-id"
```

## How it works

Assign pagination_class on a generic list view. Follow the returned next URL unchanged. An immutable ordered key keeps the cursor meaningful even when newer rows arrive.

### A closer look

Treat a cursor as an opaque continuation for the current query. When a learner switches from all activity to one course, discard the previous cursor and request the start of the filtered feed. For large lists avoid promising an exact total if calculating it would dominate the cost of retrieving a small page.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF Pagination Strategies** | Changing filters skips results | Restart pagination with the new query |
| [DRF Filtering and Search](/notes/python-full-stack/drf-filtering-and-search/) | Equal timestamps reorder unpredictably | Add a stable unique secondary ordering key |
| [REST API Versioning](/notes/python-full-stack/rest-api-versioning/) | An older client loses its display name | Maintain a compatibility representation during migration |

## Interview question

**When choose LimitOffsetPagination?**

An administrative table may need direct jumps. Inserts before the offset can shift previously seen rows.

## Practice exercise

Create 30 events and read the first page. Insert another row and compare the second page under both policies.

### Check your solution

In a descending sequence the cursor should continue after the previous last ID. A new head item may move an offset boundary and repeat a previously displayed item.

## Key takeaways

- Restart pagination with the new query.
- Pagination bounds response size and gives clients a way to request the next segment.

## Module revision

From [DRF OpenAPI and Swagger UI](/notes/python-full-stack/drf-openapi-and-swagger-ui/)

**Why can generated docs miss a response?**

Custom handlers may hide types from introspection. Declare request and response serializers explicitly where needed.

**Next:** [REST API Versioning](/notes/python-full-stack/rest-api-versioning/).
