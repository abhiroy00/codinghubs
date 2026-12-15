---
title: Django Middleware Order
description: Middleware wraps request handling in layers that see incoming and outgoing work in opposite order. A support team wants every application response to carry a request identifier.
---
## The idea in one sentence

**Middleware wraps request handling in layers that see incoming and outgoing work in opposite order.**

## A practical example

A support team wants every application response to carry a request identifier.

**Study focus** — Middleware: custom middleware, CORS, security middleware

Django snippets assume a configured project with the referenced models and imports.

```python
from uuid import uuid4
def request_id(get_response):
    def middleware(request):
        request.trace_id = uuid4().hex
        response = get_response(request)
        response["X-Request-ID"] = request.trace_id
        return response
    return middleware
```

## How it works

Register the dotted middleware path in settings. A view can log the same identifier that a user sees on the response. An outer layer can return early before inner layers run.

### A closer look

An exception or redirect can prevent an inner view from running. To measure end-to-end duration, place timing around the call to the next layer and consider streaming responses separately. The function can return a streaming response long before the final byte is sent. Record what the timing actually measures so operators can interpret it.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Middleware Order** | An early redirect lacks required headers | Check middleware order around the returning layer |
| [Django Static Files and WhiteNoise](/notes/python-full-stack/django-static-files-and-whitenoise/) | CSS works only in development | Compare collected paths with production URLs |
| [Django Sessions and Cookies](/notes/python-full-stack/django-sessions-and-cookies/) | A nested preference is lost | Replace its top-level session value |

## Interview question

**Why does placement matter for CORS?**

A layer must wrap the responses it needs to modify, including relevant redirects or errors. Keep SecurityMiddleware appropriately early.

## Practice exercise

Trace the order of two wrappers during a successful request and an early response.

### Check your solution

On a normal request the wrappers enter outer then inner and return inner then outer. If the outer layer returns early the inner layer is never reached.

## Key takeaways

- Check middleware order around the returning layer.
- Middleware wraps request handling in layers that see incoming and outgoing work in opposite order.

## Module revision

From [Django Caching with Redis](/notes/python-full-stack/django-caching-with-redis/)

**Why invalidate after commit?**

Removing an entry before commit can let another reader refill it from old committed data.

**Next:** [Django Sessions and Cookies](/notes/python-full-stack/django-sessions-and-cookies/).
