---
title: DRF Sessions, Tokens and JWT
description: DRF authentication classes interpret credentials and attach an identity to the request. A browser and native app share an API but send different credentials.
---
## The idea in one sentence

**DRF authentication classes interpret credentials and attach an identity to the request.**

## A practical example

A browser and native app share an API but send different credentials.

**Study focus** — Authentication: Token Auth, Session Auth, JWT (SimpleJWT)

View fragments assume configured DRF settings and the named serializers, models and imports.

```text
Browser session -> cookie + CSRF on unsafe methods
TokenAuthentication -> Authorization: Token <opaque-value>
SimpleJWT -> Authorization: Bearer <access-token>
```

## How it works

Session authentication reuses Django login. A database token requires a server lookup. JWT authentication verifies the signed claims under the configured policy. Use encrypted transport and explicit lifetimes.

### A closer look

A single endpoint may support both a session and a token. Test how it behaves if a browser automatically supplies an existing session alongside another credential. Avoid surprising identity selection by defining appropriate authentication classes for each client flow. Keep all credential strings out of exception reports and analytics events.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF Sessions, Tokens and JWT** | Tokens remain usable after logout | Review the actual credential revocation policy |
| [DRF Generic Views](/notes/python-full-stack/drf-generic-views/) | A slug opens the wrong organisation | Constrain the queryset before the detail lookup |
| [DRF Object Permissions](/notes/python-full-stack/drf-object-permissions/) | Private items appear in a list | Apply visibility rules to the collection queryset |

## Interview question

**Why does logout behaviour vary?**

Server sessions and stored tokens can be removed centrally. A signed access token can remain usable until expiry unless revocation is checked.

## Practice exercise

Map login, expiry and device loss for each client. Use fake values and document which credential must be revoked.

### Check your solution

A browser session can be invalidated in the session store. Stored tokens require revocation, while signed access credentials need a documented expiry and invalidation strategy.

## Key takeaways

- Review the actual credential revocation policy.
- DRF authentication classes interpret credentials and attach an identity to the request.

## Module revision

From [DRF Filtering and Search](/notes/python-full-stack/drf-filtering-and-search/)

**Why allowlist ordering?**

Arbitrary field selection can expose implementation details and force costly sorts.

**Next:** [DRF Object Permissions](/notes/python-full-stack/drf-object-permissions/).
