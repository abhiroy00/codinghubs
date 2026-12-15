---
title: HTTPS and TLS Certificates
description: TLS authenticates a server to its client and protects the connection against reading and modification in transit. A course site uses separate public and API hostnames.
---
## The idea in one sentence

**TLS authenticates a server to its client and protects the connection against reading and modification in transit.**

## A practical example

A course site uses separate public and API hostnames.

**Study focus** — HTTPS, SSL/TLS certificates with Let's Encrypt

Use fictional accounts and local test fixtures for the following review.

```text
Browser -> TLS handshake -> certificate and hostname validation
Verified connection -> encrypted HTTP request -> encrypted response
```

## How it works

Each hostname needs valid coverage and a trusted certificate chain. A certificate authority such as Let's Encrypt validates control before issuing certificates. Monitor renewal and ensure the serving endpoint loads the new certificate.

### A closer look

A certificate covers specified names. A wildcard for one level below a domain will not automatically cover every deeper nested hostname or the root name. Document names explicitly and test both normal navigation and API calls. When a proxy terminates TLS, decide how the next network segment is protected and how the application learns the original scheme safely.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **HTTPS and TLS Certificates** | The API certificate works only for the website | Check the exact names on the served certificate |
| [Role Based Access Control](/notes/python-full-stack/role-based-access-control/) | Course roles apply globally | Resolve membership within the active course |
| [Same Origin Policy and CORS](/notes/python-full-stack/same-origin-policy-and-cors/) | A credentialed browser request fails | Check explicit origin and credential settings |

## Interview question

**Does HTTPS prove application content is trustworthy?**

It protects transport to the authenticated host. The application must still validate requests and control access.

## Practice exercise

List every hostname in a sample deployment and assign responsibility for issuance, renewal and expiry alerts.

### Check your solution

Each hostname needs a named owner, valid certificate coverage and a monitored renewal process. The API and website can have separate termination points and expiry dates.

## Key takeaways

- Check the exact names on the served certificate.
- TLS authenticates a server to its client and protects the connection against reading and modification in transit.

Further reading: [OWASP guidance on HTTPS and TLS Certificates](https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html).

## Module revision

From [SQL Parameters and Safe Queries](/notes/python-full-stack/sql-parameters-and-safe-queries/)

**Can a parameter select a column name?**

Identifiers are part of the statement structure. Map approved sort choices to known field names.

**Next:** [Same Origin Policy and CORS](/notes/python-full-stack/same-origin-policy-and-cors/).
