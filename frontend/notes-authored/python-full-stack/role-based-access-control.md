---
title: Role Based Access Control
description: RBAC grants permissions through roles assigned within a defined scope. A mentor teaches Python but attends SQL as a learner.
---
## The idea in one sentence

**RBAC grants permissions through roles assigned within a defined scope.**

## A practical example

A mentor teaches Python but attends SQL as a learner.

**Study focus** — Role-based access control (RBAC) implementation

Use fictional accounts and local test fixtures for the following review.

```python
def may_grade(memberships, course):
    role = memberships.get(course)
    return role in {"mentor", "reviewer"}
print(may_grade({"python":"mentor", "sql":"learner"}, "sql"))
```

## How it works

The answer is False because the requested course determines the relevant role. Missing membership also fails. Resolve memberships from trusted server records and enforce assignment-specific checks for grading.

### A closer look

A role matrix can describe read, edit, publish and export separately. A reviewer may need comment access only during an assigned review window. Role checks establish the broad capability, then object assignment and time constraints narrow it. Use a deny-by-default policy for a newly added action until a reviewer has assigned the intended permissions.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Role Based Access Control** | Course roles apply globally | Resolve membership within the active course |
| [Google and GitHub Sign In](/notes/python-full-stack/google-and-github-sign-in/) | One provider creates duplicate accounts | Use a durable provider and subject mapping |
| [HTTPS and TLS Certificates](/notes/python-full-stack/https-and-tls-certificates/) | The API certificate works only for the website | Check the exact names on the served certificate |

## Interview question

**Why avoid one global mentor flag?**

A global role can accidentally grant authority across unrelated classes or organisations.

## Practice exercise

Add a suspended membership state with priority over all roles. Test an unknown course and a recently revoked assignment.

### Check your solution

A suspended assignment must fail even if the recorded role was mentor. Unknown courses should also fail without revealing details about their enrolled learners.

## Key takeaways

- Resolve membership within the active course.
- RBAC grants permissions through roles assigned within a defined scope.

Further reading: [OWASP guidance on Role Based Access Control](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## Module revision

From [CSRF Protection in Django](/notes/python-full-stack/csrf-protection-in-django/)

**Why is a session cookie insufficient?**

A browser can attach it automatically without the user deliberately choosing the action.

**Next:** [HTTPS and TLS Certificates](/notes/python-full-stack/https-and-tls-certificates/).
