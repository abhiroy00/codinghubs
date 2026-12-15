---
title: Google and GitHub Sign In
description: Social sign-in maps an identity verified by an external provider to a local user. A developer has the same display name on two unrelated provider accounts.
---
## The idea in one sentence

**Social sign-in maps an identity verified by an external provider to a local user.**

## A practical example

A developer has the same display name on two unrelated provider accounts.

**Study focus** — Social login: Google OAuth, GitHub OAuth with Python

Use fictional accounts and local test fixtures for the following review.

```text
Provider identity key = (provider, verified provider subject)
Local mapping = identity key -> internal account ID
```

## How it works

A Python OAuth library manages the redirect and code exchange. Verify the provider response using its supported identity flow. For Google check the intended client and issuer. For GitHub use the authenticated account's stable identifier.

### A closer look

A returning provider identity may refer to a locally suspended account. Completing the provider flow proves control over the external identity under that provider's rules. The application must still enforce its own account status and course membership. Keep a safe support path for users who lose provider access and avoid disclosing another account's details during recovery.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Google and GitHub Sign In** | One provider creates duplicate accounts | Use a durable provider and subject mapping |
| [OAuth Authorization Flows](/notes/python-full-stack/oauth-authorization-flows/) | An interactive grant lacks the required scope | Review the consent and requested permissions |
| [Role Based Access Control](/notes/python-full-stack/role-based-access-control/) | Course roles apply globally | Resolve membership within the active course |

## Interview question

**Why avoid automatic linking by email?**

Addresses may be private, unverified or change. Require a verified, explicit account-linking process.

## Practice exercise

Model a first sign-in, a returning identity and a request to link another provider while already signed in.

### Check your solution

A known provider subject maps to its existing local account. A first-time identity follows onboarding. Linking another provider requires confirmation from the already authenticated account.

## Key takeaways

- Use a durable provider and subject mapping.
- Social sign-in maps an identity verified by an external provider to a local user.

Further reading: [OWASP guidance on Google and GitHub Sign In](https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html).

## Module revision

From [Same Origin Policy and CORS](/notes/python-full-stack/same-origin-policy-and-cors/)

**Is CORS an API access policy?**

Nonbrowser clients do not depend on browser response-sharing rules. Authorise each API operation separately.

**Next:** [Role Based Access Control](/notes/python-full-stack/role-based-access-control/).
