---
title: Writable Nested Serializers
description: Nested serializers express related data but writes need an explicit ownership and update policy. A course editor submits a course and a list of lessons in one request.
---
## The idea in one sentence

**Nested serializers express related data but writes need an explicit ownership and update policy.**

## A practical example

A course editor submits a course and a list of lessons in one request.

**Study focus** — Nested serializers and writable nested fields

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
@transaction.atomic
def create(self, validated_data):
    rows = validated_data.pop("lessons")
    course = Course.objects.create(**validated_data)
    for row in rows:
        Lesson.objects.create(course=course, **row)
    return course
```

## How it works

Inside a parent serializer declare the child serializer with many=True. Validate all permitted fields first. The transaction rolls back the parent if a child insert fails.

### A closer look

For an update, identify existing children using stable IDs scoped to the parent. Accepting arbitrary IDs can connect an unrelated lesson to the current course. Decide whether a supplied array replaces the collection or merges named items. Validate duplicates and maximum collection length before allocating resources, and return errors against the relevant input position.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Writable Nested Serializers** | A child failure leaves a parent row | Keep the transaction around the complete nested write |
| [DRF Serializers and Validation](/notes/python-full-stack/drf-serializers-and-validation/) | A client sets a calculated field | Mark derived data read-only and compute it server-side |
| [DRF APIView Handlers](/notes/python-full-stack/drf-apiview-handlers/) | An unsupported verb reaches custom logic | Review the method handlers and dispatch policy |

## Interview question

**Does an omitted list mean delete everything?**

Define omission, an empty array and explicit deletion separately, especially for partial updates.

## Practice exercise

Write a table for create, replace and patch. Include a child ID that belongs to a different course and reject reassignment.

### Check your solution

An omitted list on PATCH should follow the documented preservation policy. A child owned elsewhere must be rejected without any changes to either parent's existing rows.

## Key takeaways

- Keep the transaction around the complete nested write.
- Nested serializers express related data but writes need an explicit ownership and update policy.

## Module revision

From [DRF Generic Views](/notes/python-full-stack/drf-generic-views/)

**When override get_queryset?**

Use it when visible records depend on the current user, organisation or request parameters.

**Next:** [DRF APIView Handlers](/notes/python-full-stack/drf-apiview-handlers/).
