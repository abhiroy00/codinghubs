---
title: Pydantic Validation and Settings
description: Pydantic builds typed values from external input under declared constraints. A worker needs a positive retry limit and an optional environment-specific timeout.
---
## The idea in one sentence

**Pydantic builds typed values from external input under declared constraints.**

## A practical example

A worker needs a positive retry limit and an optional environment-specific timeout.

**Study focus** — Pydantic: data validation, settings management

Use local services and synthetic records when measuring the example.

```python
from pydantic import BaseModel, Field
class Limits(BaseModel):
    retries: int = Field(ge=0, le=5)
    timeout: float = Field(default=2.0, gt=0)
print(Limits(retries="3").model_dump())
```

## How it works

Under normal Pydantic v2 coercion the numeric string becomes integer three. The timeout defaults to two. Use strict fields when conversion would hide a caller error. BaseSettings from pydantic-settings can load environment values.

### A closer look

Field bounds can validate a single setting but some policies involve several values. A minimum pool size larger than its maximum requires a model-level check. Distinguish configuration defaults that are safe in every environment from credentials that must be supplied explicitly. Error reporting should identify the failed setting without printing sensitive values.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Pydantic Validation and Settings** | An invalid combination survives individual bounds | Validate relationships across configuration fields |
| [FastAPI Request Models](/notes/python-full-stack/fastapi-request-models/) | A private field appears in output | Declare a narrow response representation |
| [Python Design Patterns](/notes/python-full-stack/python-design-patterns/) | A formatter silently chooses the wrong policy | Use a validated strategy registry |

## Interview question

**Why validate settings at startup?**

Misconfiguration is easier to diagnose before workers begin accepting jobs.

## Practice exercise

Test a negative timeout, six retries and an omitted retry value. Compare the error locations in each case.

### Check your solution

Invalid settings should identify the relevant field. A missing required retry count differs from supplying zero, which is valid under the declared constraints.

## Key takeaways

- Validate relationships across configuration fields.
- Pydantic builds typed values from external input under declared constraints.

## Module revision

From [Clean Architecture in Python](/notes/python-full-stack/clean-architecture-in-python/)

**Which layer owns the threshold?**

The domain rule owns eligibility. Database code should retrieve facts and leave the decision to that rule.

**Next:** [Python Design Patterns](/notes/python-full-stack/python-design-patterns/).
