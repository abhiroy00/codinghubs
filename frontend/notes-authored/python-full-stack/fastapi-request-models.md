---
title: FastAPI Request Models
description: FastAPI uses annotated request models to validate input and describe API operations. A timetable calculator converts a bounded number of sessions into teaching minutes.
---
## The idea in one sentence

**FastAPI uses annotated request models to validate input and describe API operations.**

## A practical example

A timetable calculator converts a bounded number of sessions into teaching minutes.

**Study focus** — FastAPI: async REST APIs, automatic Swagger docs, Pydantic models

Use local services and synthetic records when measuring the example.

```python
from fastapi import FastAPI
from pydantic import BaseModel, Field
app = FastAPI()
class Plan(BaseModel):
    sessions: int = Field(ge=1, le=12)
@app.post("/minutes")
async def minutes(plan: Plan):
    return {"minutes": plan.sessions * 45}
```

## How it works

Run locally using an ASGI server. Three sessions return 135 minutes. A value above twelve fails request validation. Swagger UI at the default docs route reflects the field constraints.

### A closer look

Declaring a response model can prevent internal fields from appearing unexpectedly in the public representation. A database row might carry a staff note alongside the teaching time. Expose only the intended API fields and write a regression test asserting that private fields are absent. Use dependency injection for the authenticated identity and service clients.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **FastAPI Request Models** | A private field appears in output | Declare a narrow response representation |
| [Async Python Network Requests](/notes/python-full-stack/async-python-network-requests/) | Other requests stall during one coroutine | Locate blocking calls inside the event loop |
| [Pydantic Validation and Settings](/notes/python-full-stack/pydantic-validation-and-settings/) | An invalid combination survives individual bounds | Validate relationships across configuration fields |

## Interview question

**Does async accelerate multiplication?**

The calculation is tiny. Async handlers help when awaiting compatible I/O rather than speeding up CPU arithmetic.

## Practice exercise

Compare the OpenAPI request schema with successful and invalid JSON bodies. Test both inclusive boundaries.

### Check your solution

One session returns 45 minutes and twelve sessions return 540. Zero and thirteen should fail validation before the handler calculates a duration.

## Key takeaways

- Declare a narrow response representation.
- FastAPI uses annotated request models to validate input and describe API operations.

## Module revision

From [SOLID Principles in Python](/notes/python-full-stack/solid-principles-in-python/)

**Can a replacement violate substitution despite matching the signature?**

Yes, returning bytes when callers require text changes the behavioural contract.

**Next:** [Pydantic Validation and Settings](/notes/python-full-stack/pydantic-validation-and-settings/).
