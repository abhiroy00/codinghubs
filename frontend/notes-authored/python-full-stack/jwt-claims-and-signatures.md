---
title: JWT Claims and Signatures
description: A signed compact JWT contains an encoded header, a claims payload and a signature. A service receives a token claiming membership in a classroom.
---
## The idea in one sentence

**A signed compact JWT contains an encoded header, a claims payload and a signature.**

## A practical example

A service receives a token claiming membership in a classroom.

**Study focus** — Token-based authentication: JWT structure (header.payload.signature)

Use fictional accounts and local test fixtures for the following review.

```text
header    -> token type and algorithm metadata
payload   -> issuer, audience, subject and expiry
signature -> integrity check against trusted key material
```

## How it works

Use a maintained verifier with a configured algorithm allowlist and trusted keys. Check issuer, intended audience and validity period before using the subject. Re-evaluate current enrolment separately.

### A closer look

Two services can trust the same issuer and still require different audiences. A token intended for a public course catalogue should not automatically authorise a grading API. Validate token purpose as well as issuer and audience. During key rotation support the intended overlap period through a trusted key source and handle unknown keys as verification failures.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **JWT Claims and Signatures** | A token for another service is accepted | Enforce expected audience and token purpose |
| [Session Cookies and Logout](/notes/python-full-stack/session-cookies-and-logout/) | A private page is visible after logout | Distinguish cached content from a fresh authorised request |
| [Access and Refresh Tokens](/notes/python-full-stack/access-and-refresh-tokens/) | A late refresh restores a previous account | Bind renewal results to the initiating session |

## Interview question

**Can a signed payload hold confidential data?**

Ordinary signed JWT claims are readable. Keep sensitive details outside the token.

## Practice exercise

Classify a correct token, wrong audience, expired token and revoked membership by the stage that must reject each.

### Check your solution

A wrong audience or expired token fails credential validation. A still-valid token associated with revoked membership fails current authorisation at the resource boundary.

## Key takeaways

- Enforce expected audience and token purpose.
- A signed compact JWT contains an encoded header, a claims payload and a signature.

Further reading: [OWASP guidance on JWT Claims and Signatures](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html).

## Module revision

From [Google and GitHub Sign In](/notes/python-full-stack/google-and-github-sign-in/)

**Why avoid automatic linking by email?**

Addresses may be private, unverified or change. Require a verified, explicit account-linking process.

**Next:** [Access and Refresh Tokens](/notes/python-full-stack/access-and-refresh-tokens/).
