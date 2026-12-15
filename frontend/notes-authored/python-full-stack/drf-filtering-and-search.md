---
title: DRF Filtering and Search
description: Filtering narrows by explicit fields, search matches text and ordering chooses result sequence. A jobs endpoint supports location filters and a title keyword without exposing internal fields.
---
## The idea in one sentence

**Filtering narrows by explicit fields, search matches text and ordering chooses result sequence.**

## A practical example

A jobs endpoint supports location filters and a title keyword without exposing internal fields.

**Study focus** — Filtering, searching, and ordering: DjangoFilterBackend

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
filterset_fields = ["city", "remote"]
search_fields = ["title"]
ordering_fields = ["created_at", "title"]
ordering = ["-created_at", "pk"]
```

## How it works

Install django-filter and place these attributes on the view with appropriate imports. A city query first limits the set and search applies to the remaining titles. Start from an authorised queryset.

### A closer look

Sort stability matters as soon as results are paginated. Two vacancies can share an identical creation timestamp. If the selected order lacks a unique secondary key, equal rows may move between requests. Define a deterministic tie breaker for every supported sort and make the client reset pagination after a filter changes.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF Filtering and Search** | Equal timestamps reorder unpredictably | Add a stable unique secondary ordering key |
| [DRF Throttling and Rate Limits](/notes/python-full-stack/drf-throttling-and-rate-limits/) | Requests exceed an exact quota | Use atomic accounting for hard usage limits |
| [DRF Pagination Strategies](/notes/python-full-stack/drf-pagination-strategies/) | Changing filters skips results | Restart pagination with the new query |

## Interview question

**Why allowlist ordering?**

Arbitrary field selection can expose implementation details and force costly sorts.

## Practice exercise

Combine city, search and ordering in one request. Compare case handling and inspect the query plan on a practice dataset.

### Check your solution

Only matching city and title records should be returned. A stable order must be preserved when several records share the same timestamp or salary.

## Key takeaways

- Add a stable unique secondary ordering key.
- Filtering narrows by explicit fields, search matches text and ordering chooses result sequence.

## Module revision

From [DRF Multipart Uploads](/notes/python-full-stack/drf-multipart-uploads/)

**Why avoid manually setting the browser Content-Type?**

A missing boundary can make valid parts impossible to parse.

**Next:** [DRF Pagination Strategies](/notes/python-full-stack/drf-pagination-strategies/).
