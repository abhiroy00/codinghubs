---
title: DRF APIView Handlers
description: APIView dispatches HTTP methods to Python handlers after framework policy checks. A preview endpoint needs validation and calculation without a database model.
---
## The idea in one sentence

**APIView dispatches HTTP methods to Python handlers after framework policy checks.**

## A practical example

A preview endpoint needs validation and calculation without a database model.

**Study focus** — APIView: GET, POST, PUT, PATCH, DELETE

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
from rest_framework.views import APIView
from rest_framework.response import Response
class Preview(APIView):
    def post(self, request):
        form = Result(data=request.data)
        form.is_valid(raise_exception=True)
        return Response(form.data)
```

## How it works

Use the Result serializer from the validation lesson. Valid input returns a calculated representation with status 200. Invalid input yields field errors. An unimplemented method receives 405.

### A closer look

The serializer context may need the current request to build links or validate user-specific rules. Generic views usually supply that context through their serializer helpers. In a manually constructed APIView, pass it deliberately when needed. Keep the request handler responsible for HTTP translation and move reusable business decisions into a separate service.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF APIView Handlers** | An unsupported verb reaches custom logic | Review the method handlers and dispatch policy |
| [Writable Nested Serializers](/notes/python-full-stack/writable-nested-serializers/) | A child failure leaves a parent row | Keep the transaction around the complete nested write |
| [DRF ViewSets and Routers](/notes/python-full-stack/drf-viewsets-and-routers/) | Router registration lacks a model name | Provide basename for a dynamic queryset |

## Interview question

**When should POST return 201?**

Return it for successful creation. A calculation may use POST and return 200 without creating a resource.

## Practice exercise

Sketch get, put, patch and delete handlers for a stored result. Identify which handlers require object lookup and ownership checks.

### Check your solution

A collection POST validates creation authority. Item GET, replacement, partial change and deletion each resolve the object within scope before returning or changing its data.

## Key takeaways

- Review the method handlers and dispatch policy.
- APIView dispatches HTTP methods to Python handlers after framework policy checks.

## Module revision

From [DRF Sessions, Tokens and JWT](/notes/python-full-stack/drf-sessions-tokens-and-jwt/)

**Why does logout behaviour vary?**

Server sessions and stored tokens can be removed centrally. A signed access token can remain usable until expiry unless revocation is checked.

**Next:** [DRF ViewSets and Routers](/notes/python-full-stack/drf-viewsets-and-routers/).
