---
title: Session Cookies and Logout
description: A server-backed session associates a browser cookie with authenticated state retained by the application. A learner signs out from a shared computer before the next class.
---
## The idea in one sentence

**A server-backed session associates a browser cookie with authenticated state retained by the application.**

## A practical example

A learner signs out from a shared computer before the next class.

**Study focus** — Session-based authentication: cookies, session management

Use fictional accounts and local test fixtures for the following review.

```python
SESSION_COOKIE_SECURE = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
```

## How it works

For a Django HTTPS deployment these settings restrict transmission, script access and some cross-site delivery. Login should rotate session identity and logout should invalidate the server session. Review expiry on shared devices.

### A closer look

An idle timeout measures time since activity, while an absolute timeout limits the lifetime of a session even with continuous use. Define both according to the sensitivity of the application. A browser displaying a cached page after logout does not necessarily have an active session. Verify a fresh private request and use suitable cache controls for sensitive responses.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Session Cookies and Logout** | A private page is visible after logout | Distinguish cached content from a fresh authorised request |
| [Password Hashing in Django](/notes/python-full-stack/password-hashing-in-django/) | A valid login slows down unexpectedly | Measure password verification cost on target hardware |
| [JWT Claims and Signatures](/notes/python-full-stack/jwt-claims-and-signatures/) | A token for another service is accepted | Enforce expected audience and token purpose |

## Interview question

**Does HttpOnly prevent every unwanted request?**

Browsers can still attach cookies to requests. State-changing actions need independent CSRF protections.

## Practice exercise

Trace login, one private request and logout in a test client. Confirm the old session can no longer open the report.

### Check your solution

A request made with the former session after logout must require authentication again. Confirm this with an actual request rather than relying on browser history.

## Key takeaways

- Distinguish cached content from a fresh authorised request.
- A server-backed session associates a browser cookie with authenticated state retained by the application.

Further reading: [OWASP guidance on Session Cookies and Logout](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

## Module revision

From [OAuth Authorization Flows](/notes/python-full-stack/oauth-authorization-flows/)

**Does an OAuth access token establish a login identity?**

Use an appropriate identity protocol such as OpenID Connect and validate the identity claims.

**Next:** [JWT Claims and Signatures](/notes/python-full-stack/jwt-claims-and-signatures/).
