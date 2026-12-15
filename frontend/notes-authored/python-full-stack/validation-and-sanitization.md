---
title: Validation and Sanitization
description: Validation checks acceptability while sanitization transforms content under a defined safety policy. A profile accepts a short display name and a course code from a controlled catalogue.
---
## The idea in one sentence

**Validation checks acceptability while sanitization transforms content under a defined safety policy.**

## A practical example

A profile accepts a short display name and a course code from a controlled catalogue.

**Study focus** — Input validation and sanitization

Use fictional accounts and local test fixtures for the following review.

```python
def course_code(value):
    if not isinstance(value, str):
        raise ValueError("Expected text")
    code = value.strip().upper()
    if code not in {"PY", "SQL"}:
        raise ValueError("Unknown course")
    return code
```

## How it works

An input with spaces around py becomes PY. Unknown values fail clearly. The allowlist checks syntax and membership in the supported set. A separate permission check decides whether enrolment is allowed.

### A closer look

Validation can have several layers. First ensure a value has the expected type and length. Then check its allowed format and whether it refers to a real active course. Finally evaluate whether the signed-in person may select it. A string can pass the first two stages and still identify an archived or unavailable class.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Validation and Sanitization** | A field is valid but enrolment should fail | Validate current course status and permission |
| [Environment Secrets in Python](/notes/python-full-stack/environment-secrets-in-python/) | A secret appears in a build | Revoke the exposed credential and remove client references |
| [Login Rate Limiting](/notes/python-full-stack/login-rate-limiting/) | Legitimate users share a cooldown | Separate account and network signals |

## Interview question

**Should every text field strip punctuation?**

Legitimate names and code examples need punctuation. Define rules per field and encode at the output boundary.

## Practice exercise

Classify blank, mixed case, unsupported and nontext values. Keep display names independent of course-code rules.

### Check your solution

Blank and unsupported values fail the catalogue rule. A recognised mixed-case name normalises successfully. A nontext value must fail before string operations.

## Key takeaways

- Validate current course status and permission.
- Validation checks acceptability while sanitization transforms content under a defined safety policy.

Further reading: [OWASP guidance on Validation and Sanitization](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html).

## Module revision

From [Python Dependency Audits](/notes/python-full-stack/python-dependency-audits/)

**Does a clean audit certify safety?**

Advisory matching only covers known findings and identified versions. Application permissions and configuration require separate review.

**Next:** [Login Rate Limiting](/notes/python-full-stack/login-rate-limiting/).
