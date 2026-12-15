---
title: Password Hashing in Django
description: Password hashing stores a salted verification result using a deliberately expensive algorithm. Two practice accounts choose the same sample password but their stored values differ.
---
## The idea in one sentence

**Password hashing stores a salted verification result using a deliberately expensive algorithm.**

## A practical example

Two practice accounts choose the same sample password but their stored values differ.

**Study focus** — Password hashing: bcrypt, Argon2, Django's built-in hashers

Use fictional accounts and local test fixtures for the following review.

```python
from django.contrib.auth.hashers import make_password, check_password
encoded = make_password("example-only")
print(check_password("example-only", encoded))
```

## How it works

Under configured Django settings the comparison returns True. A fresh salt changes the encoded result for another account. Use supported hashers and tune Argon2 or legacy bcrypt configurations with measured resource costs.

### A closer look

The encoded password normally carries the parameters needed for verification, including the algorithm and work setting. This lets a framework recognise records produced under an older policy and upgrade them after successful verification. Keep required legacy verifiers available during a controlled migration. Verify performance on realistic hardware so login remains usable while password checking retains an appropriate computational cost.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Password Hashing in Django** | A valid login slows down unexpectedly | Measure password verification cost on target hardware |
| [Authentication and Authorization](/notes/python-full-stack/authentication-and-authorization/) | A colleague can see an unrelated receipt | Constrain both tenant and object ownership |
| [Session Cookies and Logout](/notes/python-full-stack/session-cookies-and-logout/) | A private page is visible after logout | Distinguish cached content from a fresh authorised request |

## Interview question

**Why avoid encrypting passwords for later recovery?**

A login only needs verification. Recovery should establish a new secret after a separate identity check.

## Practice exercise

Compare two separately generated hashes without printing them. Verify the correct input succeeds and a different sample fails.

### Check your solution

Independently encoded values should normally differ because of fresh salts while verification accepts the original sample for each. A different value must fail both checks.

## Key takeaways

- Measure password verification cost on target hardware.
- Password hashing stores a salted verification result using a deliberately expensive algorithm.

Further reading: [OWASP guidance on Password Hashing in Django](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Module revision

From [Access and Refresh Tokens](/notes/python-full-stack/access-and-refresh-tokens/)

**Why limit retries?**

Repeated rejection may mean revocation or an invalid account. An endless retry loop hides the need to sign in.

**Next:** [Session Cookies and Logout](/notes/python-full-stack/session-cookies-and-logout/).
