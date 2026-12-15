---
title: Browser Security Headers
description: Security headers direct browsers to apply specific restrictions when handling a response. A student portal should resist unintended framing and incorrect MIME interpretation.
---
## The idea in one sentence

**Security headers direct browsers to apply specific restrictions when handling a response.**

## A practical example

A student portal should resist unintended framing and incorrect MIME interpretation.

**Study focus** — Security headers: X-Frame-Options, HSTS, X-Content-Type-Options

Use fictional accounts and local test fixtures for the following review.

```text
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Content-Security-Policy: frame-ancestors 'none'
```

## How it works

These response headers restrict framing and MIME guessing. Serve correct content types. Strict-Transport-Security tells browsers to prefer HTTPS for a configured lifetime after a trusted HTTPS response. Plan coverage and renewal before enabling long periods.

### A closer look

A security header set at the application layer may be absent on a static object or on a proxy-generated error. Check the final response users actually receive. For HSTS, review every affected subdomain before expanding coverage. A restrictive setting can persist in browsers after a configuration rollback, so work through the operational readiness checks first.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Browser Security Headers** | A proxy response lacks a required header | Inspect the response at every termination layer |
| [OWASP Top 10 Web Risk Review](/notes/python-full-stack/owasp-top-10-web-risk-review/) | Export access survives reassignment | Recheck permissions at delivery and download |
| [Python Dependency Audits](/notes/python-full-stack/python-dependency-audits/) | An indirect package remains outdated | Check the parent constraint and final dependency tree |

## Interview question

**When can a strict framing policy break a feature?**

Legitimate embedded lessons may require a carefully scoped frame-ancestors policy.

## Practice exercise

Review headers on local HTML, static resources and error pages. Document which responses need a framing policy and which require explicit content types.

### Check your solution

A page prohibited from framing should deliver the intended policy even through the proxy. Stylesheets and scripts should have accurate MIME types alongside the nosniff response header.

## Key takeaways

- Inspect the response at every termination layer.
- Security headers direct browsers to apply specific restrictions when handling a response.

Further reading: [OWASP guidance on Browser Security Headers](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html).

## Module revision

From [Session Cookies and Logout](/notes/python-full-stack/session-cookies-and-logout/)

**Does HttpOnly prevent every unwanted request?**

Browsers can still attach cookies to requests. State-changing actions need independent CSRF protections.

**Next:** [Docker, AWS and CI/CD for Python](/notes/python-full-stack/docker-aws-deployment/).
