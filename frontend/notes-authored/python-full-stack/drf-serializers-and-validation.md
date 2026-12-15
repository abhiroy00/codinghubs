---
title: DRF Serializers and Validation
description: Serializers translate objects into representations and validate incoming data before persistence. An API accepts a score and returns a computed pass decision.
---
## The idea in one sentence

**Serializers translate objects into representations and validate incoming data before persistence.**

## A practical example

An API accepts a score and returns a computed pass decision.

**Study focus** — Serializers: ModelSerializer, Serializer, SerializerMethodField

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
from rest_framework import serializers
class Result(serializers.Serializer):
    score = serializers.IntegerField(min_value=0, max_value=100)
    passed = serializers.SerializerMethodField()
    def get_passed(self, obj):
        return obj["score"] >= 50
```

## How it works

Pass a dictionary with score 50 through data, call is_valid and read data. The output includes passed true. The computed field is read-only. ModelSerializer can derive common fields from a model.

### A closer look

A serializer method runs for every represented object. Looking up the latest result separately in each call can create a query per row. Prepare related values in the view queryset using annotation or prefetching and keep the method focused on representation. Count queries for one row and twenty rows to confirm the output remains affordable.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF Serializers and Validation** | A client sets a calculated field | Mark derived data read-only and compute it server-side |
| [Installing DRF and Authentication](/notes/python-full-stack/installing-drf-and-authentication/) | An anonymous request succeeds | Check permission classes and view-level overrides |
| [Writable Nested Serializers](/notes/python-full-stack/writable-nested-serializers/) | A child failure leaves a parent row | Keep the transaction around the complete nested write |

## Interview question

**Why use validated_data?**

It contains converted, accepted inputs. Raw initial data may still contain invalid values or unrelated fields.

## Practice exercise

Test 49, 50 and 101. Check that a submitted passed flag cannot override the server calculation.

### Check your solution

A score of 49 gives false and 50 gives true. The score 101 should yield a validation error before the computed field can be used.

## Key takeaways

- Mark derived data read-only and compute it server-side.
- Serializers translate objects into representations and validate incoming data before persistence.

## Module revision

From [DRF ViewSets and Routers](/notes/python-full-stack/drf-viewsets-and-routers/)

**Why scope get_queryset?**

Detail retrieval and collection listing must both respect ownership. A detail-only permission cannot filter the list.

**Next:** [Writable Nested Serializers](/notes/python-full-stack/writable-nested-serializers/).
