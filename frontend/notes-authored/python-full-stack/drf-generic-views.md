---
title: DRF Generic Views
description: Generic views combine a queryset, serializer and common request actions into a reusable endpoint. A public catalogue needs listing while staff maintain a separate editing endpoint.
---
## The idea in one sentence

**Generic views combine a queryset, serializer and common request actions into a reusable endpoint.**

## A practical example

A public catalogue needs listing while staff maintain a separate editing endpoint.

**Study focus** — Generic views: ListCreateAPIView, RetrieveUpdateDestroyAPIView

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
class CourseList(ListAPIView):
    serializer_class = CourseSerializer
    queryset = Course.objects.filter(public=True).order_by("pk")
```

## How it works

ListAPIView exposes retrieval of the collection. ListCreateAPIView adds creation. RetrieveUpdateDestroyAPIView handles a single resource selected by lookup parameters. Choose permissions independently for write access.

### A closer look

The default detail lookup expects a primary key. A public course may instead use a unique slug. Align the lookup field with the named URL parameter and enforce uniqueness at the appropriate scope. If slugs repeat across organisations, restrict the queryset to the current organisation before resolving the slug.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF Generic Views** | A slug opens the wrong organisation | Constrain the queryset before the detail lookup |
| [DRF ViewSets and Routers](/notes/python-full-stack/drf-viewsets-and-routers/) | Router registration lacks a model name | Provide basename for a dynamic queryset |
| [DRF Sessions, Tokens and JWT](/notes/python-full-stack/drf-sessions-tokens-and-jwt/) | Tokens remain usable after logout | Review the actual credential revocation policy |

## Interview question

**When override get_queryset?**

Use it when visible records depend on the current user, organisation or request parameters.

## Practice exercise

Create a permissions matrix for anonymous readers and editors. Confirm the public endpoint refuses creation even with valid fields.

### Check your solution

Visitors may read approved courses. Staff writes should require explicit permissions at the editing endpoint. A valid body cannot turn a read-only collection into a create endpoint.

## Key takeaways

- Constrain the queryset before the detail lookup.
- Generic views combine a queryset, serializer and common request actions into a reusable endpoint.

## Module revision

From [DRF Throttling and Rate Limits](/notes/python-full-stack/drf-throttling-and-rate-limits/)

**Can this enforce a precise billing quota?**

Cache-based throttles can race under concurrency. Exact usage accounting needs an atomic durable operation.

**Next:** [DRF Sessions, Tokens and JWT](/notes/python-full-stack/drf-sessions-tokens-and-jwt/).
