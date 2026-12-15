---
title: Authentication and Authorization
description: Authentication establishes who is calling and authorization decides what that identity may do. A signed-in student opens a receipt belonging to a classmate.
---
## The idea in one sentence

**Authentication establishes who is calling and authorization decides what that identity may do.**

## A practical example

A signed-in student opens a receipt belonging to a classmate.

**Study focus** — Authentication vs Authorization — concepts and difference

Use fictional accounts and local test fixtures for the following review.

```python
def can_read(user, receipt):
    return user.is_authenticated and receipt.owner_id == user.pk
```

## How it works

A verified owner passes both checks. Another signed-in learner fails the second. A guest fails before the identifier comparison. Apply this rule on the server to downloads as well as previews.

### A closer look

Consider an account that belongs to two organisations. A query restricted only by user identity can still return invoices from the wrong organisation. Resolve the active organisation through trusted membership data and constrain both the list and the individual object lookup. For a refused request, log the decision with a reference that an authorised reviewer can investigate.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Authentication and Authorization** | A colleague can see an unrelated receipt | Constrain both tenant and object ownership |
| [Session Cookies and Logout](/notes/python-full-stack/session-cookies-and-logout/) | A private page is visible after logout | Distinguish cached content from a fresh authorised request |
| [Password Hashing in Django](/notes/python-full-stack/password-hashing-in-django/) | A valid login slows down unexpectedly | Measure password verification cost on target hardware |

## Interview question

**Why hide an unavailable button?**

It helps navigation but cannot replace checking the requested object in the backend.

## Practice exercise

Make a table for a guest, owner and unrelated learner. Add a narrowly defined finance reviewer permission.

### Check your solution

A guest cannot open the receipt. The owner can. Another learner cannot. A finance reviewer needs a separate, auditable grant limited to the appropriate organisation.

## Key takeaways

- Constrain both tenant and object ownership.
- Authentication establishes who is calling and authorization decides what that identity may do.

Further reading: [OWASP guidance on Authentication and Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).

## Module revision

From [JWT Claims and Signatures](/notes/python-full-stack/jwt-claims-and-signatures/)

**Can a signed payload hold confidential data?**

Ordinary signed JWT claims are readable. Keep sensitive details outside the token.

**Next:** [Password Hashing in Django](/notes/python-full-stack/password-hashing-in-django/).
