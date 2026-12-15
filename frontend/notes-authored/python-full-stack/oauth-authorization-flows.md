---
title: OAuth Authorization Flows
description: OAuth delegates limited access to a client using permissions granted by a user or the service itself. A timetable app requests calendar access while a scheduled report acts under its own service identity.
---
## The idea in one sentence

**OAuth delegates limited access to a client using permissions granted by a user or the service itself.**

## A practical example

A timetable app requests calendar access while a scheduled report acts under its own service identity.

**Study focus** — OAuth 2.0 flow: authorization code, client credentials

Use fictional accounts and local test fixtures for the following review.

```text
User flow -> authorisation request -> callback code -> token exchange
Service flow -> authenticated confidential client -> scoped token
```

## How it works

Use authorization code with PKCE for the interactive case. Validate redirect addresses and bind the callback to the initiating session. Client credentials fit trusted server workloads with no delegated human identity.

### A closer look

A browser application cannot reliably safeguard a secret embedded in downloaded JavaScript. Use an appropriate public-client flow or put confidential operations behind a backend. Limit requested scopes to the actual integration and store a record of what was granted. A disconnected integration should stop background jobs and revoke or discard its credentials according to provider support.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **OAuth Authorization Flows** | An interactive grant lacks the required scope | Review the consent and requested permissions |
| [Access and Refresh Tokens](/notes/python-full-stack/access-and-refresh-tokens/) | A late refresh restores a previous account | Bind renewal results to the initiating session |
| [Google and GitHub Sign In](/notes/python-full-stack/google-and-github-sign-in/) | One provider creates duplicate accounts | Use a durable provider and subject mapping |

## Interview question

**Does an OAuth access token establish a login identity?**

Use an appropriate identity protocol such as OpenID Connect and validate the identity claims.

## Practice exercise

Choose scopes for calendar reading and report publishing. Remove every permission that neither workflow needs.

### Check your solution

A calendar reader needs the narrow read permission supported by the provider. The reporting service should have an independent grant limited to its approved publication target.

## Key takeaways

- Review the consent and requested permissions.
- OAuth delegates limited access to a client using permissions granted by a user or the service itself.

Further reading: [OWASP guidance on OAuth Authorization Flows](https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html).

## Module revision

From [HTTPS and TLS Certificates](/notes/python-full-stack/https-and-tls-certificates/)

**Does HTTPS prove application content is trustworthy?**

It protects transport to the authenticated host. The application must still validate requests and control access.

**Next:** [Google and GitHub Sign In](/notes/python-full-stack/google-and-github-sign-in/).
