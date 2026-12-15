---
title: CSRF Protection in Django
description: CSRF defences help distinguish an intended browser action from an unwanted request carrying ambient credentials. A signed-in learner changes their mailing preferences through a form.
---
## The idea in one sentence

**CSRF defences help distinguish an intended browser action from an unwanted request carrying ambient credentials.**

## A practical example

A signed-in learner changes their mailing preferences through a form.

**Study focus** — CSRF protection: understanding and implementing

Use fictional accounts and local test fixtures for the following review.

```html
<form method="post" action="/preferences/">
 {% csrf_token %}
 <button>Save preferences</button>
</form>
```

## How it works

With Django CSRF middleware the template supplies a token checked on submission. Keep GET free of changes. For same-origin JavaScript writes send the framework's expected CSRF header using a trusted token source.

### A closer look

After a login, an earlier page can retain a token associated with the previous state. Refresh the form or fetch the current token through the framework-supported mechanism rather than disabling protection to avoid the error. Keep tokens out of query strings and avoid forwarding a token to another domain through a shared HTTP helper.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **CSRF Protection in Django** | A form breaks after login | Refresh the current CSRF context |
| [Same Origin Policy and CORS](/notes/python-full-stack/same-origin-policy-and-cors/) | A credentialed browser request fails | Check explicit origin and credential settings |
| [SQL Parameters and Safe Queries](/notes/python-full-stack/sql-parameters-and-safe-queries/) | Names containing punctuation break lookup | Pass the name through a database parameter |

## Interview question

**Why is a session cookie insufficient?**

A browser can attach it automatically without the user deliberately choosing the action.

## Practice exercise

Use Django's enforcing test client for a valid form and a missing-token request. Confirm denied requests leave settings unchanged.

### Check your solution

The protected request uses the current token and stores the intended preference. Omitting it should return a denial with no database change under enforced middleware.

## Key takeaways

- Refresh the current CSRF context.
- CSRF defences help distinguish an intended browser action from an unwanted request carrying ambient credentials.

Further reading: [OWASP guidance on CSRF Protection in Django](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

## Module revision

From [Environment Secrets in Python](/notes/python-full-stack/environment-secrets-in-python/)

**Why avoid frontend environment variables for secrets?**

Browser builds can expose bundled values to every visitor. Call the protected service from the backend.

**Next:** [SQL Parameters and Safe Queries](/notes/python-full-stack/sql-parameters-and-safe-queries/).
