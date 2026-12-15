---
title: Same Origin Policy and CORS
description: A browser origin consists of scheme, hostname and port, and CORS controls approved cross-origin response sharing. A React page at https://learn.example requests data from https://api.example.
---
## The idea in one sentence

**A browser origin consists of scheme, hostname and port, and CORS controls approved cross-origin response sharing.**

## A practical example

A React page at https://learn.example requests data from https://api.example.

**Study focus** — CORS: same-origin policy, configuring allowed origins

Use fictional accounts and local test fixtures for the following review.

```text
Origin: https://learn.example
Access-Control-Allow-Origin: https://learn.example
Vary: Origin
```

## How it works

The first line is a request header and the others belong to a response that varies by approved origin. Some requests trigger a preflight to check methods and headers. Credentialed requests need explicit configuration.

### A closer look

A simple cross-origin request may reach a server even if the browser refuses to expose the result to the calling script. This is why CORS cannot provide a substitute for protection against unwanted state changes. When cookies participate, configure credentials deliberately on both the client and the server and review SameSite behaviour separately from origin checks.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Same Origin Policy and CORS** | A credentialed browser request fails | Check explicit origin and credential settings |
| [HTTPS and TLS Certificates](/notes/python-full-stack/https-and-tls-certificates/) | The API certificate works only for the website | Check the exact names on the served certificate |
| [CSRF Protection in Django](/notes/python-full-stack/csrf-protection-in-django/) | A form breaks after login | Refresh the current CSRF context |

## Interview question

**Is CORS an API access policy?**

Nonbrowser clients do not depend on browser response-sharing rules. Authorise each API operation separately.

## Practice exercise

Compare two subdomains and two ports. Determine which calls are same-origin and which need a cross-origin response policy.

### Check your solution

Changing a subdomain or explicit port changes the origin. Identical scheme, hostname and effective port allow ordinary same-origin access regardless of the path.

## Key takeaways

- Check explicit origin and credential settings.
- A browser origin consists of scheme, hostname and port, and CORS controls approved cross-origin response sharing.

Further reading: [OWASP guidance on Same Origin Policy and CORS](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html).

## Module revision

From [XSS Prevention and Output Encoding](/notes/python-full-stack/xss-prevention-and-output-encoding/)

**What does Content Security Policy add?**

It can limit permitted script sources and reduce the effect of an output mistake. It complements context-aware encoding.

**Next:** [CSRF Protection in Django](/notes/python-full-stack/csrf-protection-in-django/).
