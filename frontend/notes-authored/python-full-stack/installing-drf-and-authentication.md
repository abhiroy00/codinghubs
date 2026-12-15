---
title: Installing DRF and Authentication
description: DRF turns a Django request into an API request with configured authentication and parsing policies. An existing Django site needs a same-origin API for its signed-in React client.
---
## The idea in one sentence

**DRF turns a Django request into an API request with configured authentication and parsing policies.**

## A practical example

An existing Django site needs a same-origin API for its signed-in React client.

**Study focus** — DRF installation and setup: DEFAULT_AUTHENTICATION_CLASSES

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication"
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated"
    ],
}
```

## How it works

Install djangorestframework and register rest_framework in INSTALLED_APPS. These settings use the session identity and require authentication. Unsafe browser requests still need CSRF protection.

### A closer look

A view declaring its own authentication classes replaces the configured defaults for that view. Check sensitive endpoints individually during review. With multiple authentication schemes the first applicable identity and the handling of authentication failures matter. Depending on the configured challenge mechanism a denied unauthenticated request may yield 401 or 403, so test the actual policy.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Installing DRF and Authentication** | An anonymous request succeeds | Check permission classes and view-level overrides |
| [REST Methods and Status Codes](/notes/python-full-stack/rest-methods-and-status-codes/) | A retry creates another draft | Define a scoped idempotency policy |
| [DRF Serializers and Validation](/notes/python-full-stack/drf-serializers-and-validation/) | A client sets a calculated field | Mark derived data read-only and compute it server-side |

## Interview question

**Why configure permissions too?**

Authentication identifies the caller. A permission policy decides whether that caller can continue.

## Practice exercise

Create a read-only test view and compare an anonymous request with a logged-in test client.

### Check your solution

The anonymous call should not expose protected content. The authenticated session should receive the allowed representation. Check the configured authenticator before asserting a specific denial code.

## Key takeaways

- Check permission classes and view-level overrides.
- DRF turns a Django request into an API request with configured authentication and parsing policies.

## Module revision

From [DRF APIView Handlers](/notes/python-full-stack/drf-apiview-handlers/)

**When should POST return 201?**

Return it for successful creation. A calculation may use POST and return 200 without creating a resource.

**Next:** [DRF Serializers and Validation](/notes/python-full-stack/drf-serializers-and-validation/).
