---
title: DRF Object Permissions
description: Permission classes decide access to a view or a particular retrieved object. A teaching assistant may edit feedback only for assigned submissions.
---
## The idea in one sentence

**Permission classes decide access to a view or a particular retrieved object.**

## A practical example

A teaching assistant may edit feedback only for assigned submissions.

**Study focus** — Permissions: IsAuthenticated, IsAdminUser, custom permissions

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
class Assigned(BasePermission):
    def has_object_permission(self, request, view, obj):
        return obj.reviewer_id == request.user.pk
```

## How it works

Combine Assigned with IsAuthenticated. Filter the list to assigned rows and call object checks in custom retrieval code. IsAdminUser checks staff status and does not prove assignment.

### A closer look

A view overriding get_object can inadvertently bypass permission checks provided by the generic implementation. After fetching a permitted candidate, explicitly invoke the framework's object-permission check when needed. For bulk operations validate the complete target set. A successful check on the first object says nothing about the remaining objects in the submitted list.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF Object Permissions** | Private items appear in a list | Apply visibility rules to the collection queryset |
| [DRF Sessions, Tokens and JWT](/notes/python-full-stack/drf-sessions-tokens-and-jwt/) | Tokens remain usable after logout | Review the actual credential revocation policy |
| [DRF Throttling and Rate Limits](/notes/python-full-stack/drf-throttling-and-rate-limits/) | Requests exceed an exact quota | Use atomic accounting for hard usage limits |

## Interview question

**Why handle creation separately?**

No saved object exists for a normal object check yet. Validate assignment and ownership before saving.

## Practice exercise

Test an assigned reviewer, another reviewer and an anonymous caller for list, detail and create operations.

### Check your solution

The assigned reviewer sees only the intended rows. Other reviewers cannot access the same object through a direct path. Creation must independently enforce the assignment rule.

## Key takeaways

- Apply visibility rules to the collection queryset.
- Permission classes decide access to a view or a particular retrieved object.

## Module revision

From [DRF Pagination Strategies](/notes/python-full-stack/drf-pagination-strategies/)

**When choose LimitOffsetPagination?**

An administrative table may need direct jumps. Inserts before the offset can shift previously seen rows.

**Next:** [DRF Throttling and Rate Limits](/notes/python-full-stack/drf-throttling-and-rate-limits/).
