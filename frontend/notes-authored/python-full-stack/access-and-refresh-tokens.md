---
title: Access and Refresh Tokens
description: An access token authorises API requests while a refresh credential requests a new access token. Several mobile requests encounter access expiry at the same time.
---
## The idea in one sentence

**An access token authorises API requests while a refresh credential requests a new access token.**

## A practical example

Several mobile requests encounter access expiry at the same time.

**Study focus** — JWT access tokens and refresh tokens

Use fictional accounts and local test fixtures for the following review.

```text
Active -> access expires -> one refresh in progress
Success -> install replacement -> resume pending reads
Failure -> clear session -> request sign-in
```

## How it works

Coordinate renewal so simultaneous requests do not compete to rotate the same credential. Replace credentials together, use protected device storage and revoke sessions when required. Avoid replaying writes without an idempotency policy.

### A closer look

A mobile app can be suspended while a renewal request is in flight. Associate the result with the original session identity before saving it. If logout or an account switch happened during that interval, discard the late result. Apply the same rule to cached learner responses so one user's information cannot appear inside the next user's session.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Access and Refresh Tokens** | A late refresh restores a previous account | Bind renewal results to the initiating session |
| [JWT Claims and Signatures](/notes/python-full-stack/jwt-claims-and-signatures/) | A token for another service is accepted | Enforce expected audience and token purpose |
| [OAuth Authorization Flows](/notes/python-full-stack/oauth-authorization-flows/) | An interactive grant lacks the required scope | Review the consent and requested permissions |

## Interview question

**Why limit retries?**

Repeated rejection may mean revocation or an invalid account. An endless retry loop hides the need to sign in.

## Practice exercise

Draw a timeline with three reads and one renewal. Include a logout event while the renewal is pending.

### Check your solution

Only one renewal should run. If logout completes before that renewal returns, no credentials should be saved and none of the old private requests should be resumed.

## Key takeaways

- Bind renewal results to the initiating session.
- An access token authorises API requests while a refresh credential requests a new access token.

Further reading: [OWASP guidance on Access and Refresh Tokens](https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html).

## Module revision

From [Role Based Access Control](/notes/python-full-stack/role-based-access-control/)

**Why avoid one global mentor flag?**

A global role can accidentally grant authority across unrelated classes or organisations.

**Next:** [OAuth Authorization Flows](/notes/python-full-stack/oauth-authorization-flows/).
