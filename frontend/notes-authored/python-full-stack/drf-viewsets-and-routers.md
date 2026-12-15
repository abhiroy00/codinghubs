---
title: DRF ViewSets and Routers
description: A viewset groups resource actions and a router derives the corresponding collection and detail paths. A writer needs list, creation and editing routes for owned drafts.
---
## The idea in one sentence

**A viewset groups resource actions and a router derives the corresponding collection and detail paths.**

## A practical example

A writer needs list, creation and editing routes for owned drafts.

**Study focus** — ViewSets and Routers: ModelViewSet, SimpleRouter, DefaultRouter

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
class Drafts(ModelViewSet):
    serializer_class = DraftSerializer
    permission_classes = [IsAuthenticated]
    def get_queryset(self):
        return Draft.objects.filter(owner=self.request.user)
    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)
```

## How it works

Register Drafts on SimpleRouter with a basename when no class queryset is available. DefaultRouter additionally exposes an API root. Keep owner read-only in the serializer.

### A closer look

A custom action such as publish can use a dedicated serializer and permission policy. Decide whether it belongs to one resource or the collection before selecting the router detail setting. A second publish request should return a documented result without repeating notifications. Reverse generated route names in tests to avoid coupling every test to a literal prefix.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF ViewSets and Routers** | Router registration lacks a model name | Provide basename for a dynamic queryset |
| [DRF APIView Handlers](/notes/python-full-stack/drf-apiview-handlers/) | An unsupported verb reaches custom logic | Review the method handlers and dispatch policy |
| [DRF Generic Views](/notes/python-full-stack/drf-generic-views/) | A slug opens the wrong organisation | Constrain the queryset before the detail lookup |

## Interview question

**Why scope get_queryset?**

Detail retrieval and collection listing must both respect ownership. A detail-only permission cannot filter the list.

## Practice exercise

Compare routes for list and retrieve. Remove deletion by composing only the mixins required by the product.

### Check your solution

The collection path maps GET to list and a recognised detail path maps GET to retrieve. An omitted destroy mixin should leave DELETE unavailable.

## Key takeaways

- Provide basename for a dynamic queryset.
- A viewset groups resource actions and a router derives the corresponding collection and detail paths.

## Module revision

From [DRF Object Permissions](/notes/python-full-stack/drf-object-permissions/)

**Why handle creation separately?**

No saved object exists for a normal object check yet. Validate assignment and ownership before saving.

**Next:** [DRF Generic Views](/notes/python-full-stack/drf-generic-views/).
