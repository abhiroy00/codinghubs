---
title: Environment Secrets in Python
description: Secret management keeps credentials outside committed source and limits which workloads can retrieve them. A reporting service needs different credentials in development and production.
---
## The idea in one sentence

**Secret management keeps credentials outside committed source and limits which workloads can retrieve them.**

## A practical example

A reporting service needs different credentials in development and production.

**Study focus** — Secrets management:.env files, python-decouple, AWS Secrets Manager

Use fictional accounts and local test fixtures for the following review.

```python
from decouple import config
REPORT_KEY = config("REPORT_KEY")
DEBUG = config("DEBUG", default=False, cast=bool)
```

## How it works

python-decouple reads configuration and converts the debug flag explicitly. Missing required credentials should stop startup safely. Keep local .env files untracked. AWS Secrets Manager can support controlled retrieval with service costs.

### A closer look

A secret accidentally committed to history needs replacement even if the latest file no longer contains it. Revoke the exposed value, inspect authorised usage records and distribute the replacement through the chosen configuration mechanism. Review log filters and build artefacts as additional exposure points. Never include actual secret material in an incident ticket.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Environment Secrets in Python** | A secret appears in a build | Revoke the exposed credential and remove client references |
| [XSS Prevention and Output Encoding](/notes/python-full-stack/xss-prevention-and-output-encoding/) | A code lesson is interpreted as markup | Render plain learner content with text APIs |
| [Validation and Sanitization](/notes/python-full-stack/validation-and-sanitization/) | A field is valid but enrolment should fail | Validate current course status and permission |

## Interview question

**Why avoid frontend environment variables for secrets?**

Browser builds can expose bundled values to every visitor. Call the protected service from the backend.

## Practice exercise

Prepare an example settings file with placeholders. Describe how to replace and revoke a credential without logging either value.

### Check your solution

The example file contains names and dummy values only. Rotation should update authorised consumers, verify successful use and retire the previous credential under the incident plan.

## Key takeaways

- Revoke the exposed credential and remove client references.
- Secret management keeps credentials outside committed source and limits which workloads can retrieve them.

Further reading: [OWASP guidance on Environment Secrets in Python](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html).

## Module revision

From [Secure Upload Handling](/notes/python-full-stack/secure-upload-handling/)

**Why generate a storage name?**

Original names can collide or contain unexpected characters. Preserve a cleaned display label separately.

**Next:** [Validation and Sanitization](/notes/python-full-stack/validation-and-sanitization/).
