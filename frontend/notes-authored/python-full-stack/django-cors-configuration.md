---
title: Django CORS Configuration
description: CORS response headers tell a browser which frontend origins may read API responses. A local Vite app and Django API use different ports on the same host.
---
## The idea in one sentence

**CORS response headers tell a browser which frontend origins may read API responses.**

## A practical example

A local Vite app and Django API use different ports on the same host.

**Study focus** — CORS configuration for frontend integration

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
CORS_ALLOWED_ORIGINS = [
    "http://localhost:5173",
]
```

## How it works

With django-cors-headers registered and CorsMiddleware appropriately placed, this allows the named development origin. Scheme, host and port all matter. Configure production origins separately.

### A closer look

A browser preflight asks whether the actual method and non-simple headers are acceptable. Check the requested method, allowed headers and response origin separately. If responses vary by Origin, shared caches must preserve that distinction. A development wildcard can conceal mistakes that only surface when credentials are introduced later.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django CORS Configuration** | A preflight succeeds but a write fails | Inspect credentials, CSRF and endpoint permission |
| [DRF APIClient Testing](/notes/python-full-stack/drf-apiclient-testing/) | An anonymous test acts authenticated | Start with a fresh unauthenticated test client |
| [Django Channels WebSockets](/notes/python-full-stack/django-channels-websockets/) | The client misses an event during reconnect | Recover events from a durable sequence |

## Interview question

**Why can POST still fail?**

Cookie credentials and CSRF checks have independent configuration. An allowed read origin grants no application permissions.

## Practice exercise

Inspect a local preflight and actual response in Network. Compare an allowed frontend with a different local port.

### Check your solution

The approved origin should receive its matching response header. A different port is a different origin and should not automatically inherit permission from the first.

## Key takeaways

- Inspect credentials, CSRF and endpoint permission.
- CORS response headers tell a browser which frontend origins may read API responses.

## Module revision

From [REST Methods and Status Codes](/notes/python-full-stack/rest-methods-and-status-codes/)

**What makes an operation idempotent?**

Repeating it has the same intended server effect. Response status can differ on later calls.

**Next:** [Django Channels WebSockets](/notes/python-full-stack/django-channels-websockets/).
