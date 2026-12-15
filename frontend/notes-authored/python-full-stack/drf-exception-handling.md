---
title: DRF Exception Handling
description: A shared exception handler converts recognised API errors into a predictable response contract. Mobile clients need one place to find validation details while keeping HTTP status codes intact.
---
## The idea in one sentence

**A shared exception handler converts recognised API errors into a predictable response contract.**

## A practical example

Mobile clients need one place to find validation details while keeping HTTP status codes intact.

**Study focus** — Handling exceptions and custom error responses

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
from rest_framework.views import exception_handler
def errors(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        response.data = {"errors": response.data, "status": response.status_code}
    return response
```

## How it works

Register the dotted function in DRF settings as EXCEPTION_HANDLER. Known exceptions retain status and headers. Returning None for unknown failures leaves server error handling in control.

### A closer look

Preserve a machine-readable error code separately from a translated display message. A mobile client should respond to a stable code such as course_closed even after the wording changes. Field errors may be arrays or nested dictionaries. Keep that structure so a nested lesson form can associate an error with the appropriate row.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF Exception Handling** | A custom error drops an important header | Preserve the framework response while adapting its body |
| [DRF OpenAPI and Swagger UI](/notes/python-full-stack/drf-openapi-and-swagger-ui/) | Swagger omits a custom response | Declare the operation's response serializer |
| [DRF APIClient Testing](/notes/python-full-stack/drf-apiclient-testing/) | An anonymous test acts authenticated | Start with a fresh unauthenticated test client |

## Interview question

**Why exclude tracebacks?**

Internal paths and implementation details belong in protected logs. Clients need a safe message and request reference.

## Practice exercise

Test validation, permission denial and a missing object. Verify direct error responses follow the same contract when they bypass the handler.

### Check your solution

The client should find the same outer error envelope across recognised exceptions. The HTTP status and any authentication or throttling headers should remain meaningful.

## Key takeaways

- Preserve the framework response while adapting its body.
- A shared exception handler converts recognised API errors into a predictable response contract.

## Module revision

From [Django Channels WebSockets](/notes/python-full-stack/django-channels-websockets/)

**What if a message is missed?**

A WebSocket cannot recover disconnected history automatically. Store durable events and resume from a sequence number.

**Next:** [DRF APIClient Testing](/notes/python-full-stack/drf-apiclient-testing/).
