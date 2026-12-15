---
title: Python Concurrency Models
description: Concurrency allows work to overlap while parallelism runs operations simultaneously on different execution resources. A report downloads several files and then performs a costly numerical transformation.
---
## The idea in one sentence

**Concurrency allows work to overlap while parallelism runs operations simultaneously on different execution resources.**

## A practical example

A report downloads several files and then performs a costly numerical transformation.

**Study focus** — Concurrency: threading, multiprocessing, asyncio

Use local services and synthetic records when measuring the example.

```python
from concurrent.futures import ThreadPoolExecutor
from time import sleep
def wait(value):
    sleep(0.01)
    return value * 2
with ThreadPoolExecutor(max_workers=2) as pool:
    print(list(pool.map(wait, [1,2,3])))
```

## How it works

The result is two, four, six in input order even when waits overlap. Threads suit blocking I/O. Processes can distribute CPU-heavy Python work. Asyncio cooperatively schedules awaitable operations.

### A closer look

Submitting thousands of tasks at the same time can create a large backlog even when only two workers run. Bound the amount of pending work as well as the number of active workers. For process-based execution include serialization and startup time in the comparison. A small calculation may finish before a second process has even started.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Concurrency Models** | Queued work consumes excessive memory | Bound pending tasks as well as running workers |
| [FastAPI Request Models](/notes/python-full-stack/fastapi-request-models/) | A private field appears in output | Declare a narrow response representation |
| [Async Python Network Requests](/notes/python-full-stack/async-python-network-requests/) | Other requests stall during one coroutine | Locate blocking calls inside the event loop |

## Interview question

**Why bound worker count?**

Every additional task consumes resources and may overwhelm an upstream service or connection pool.

## Practice exercise

Draw a timeline for three equal waits with two workers. Compare the result with sequential execution.

### Check your solution

Two equal waits can overlap and the last one starts when a worker becomes free. The ideal total is two wait periods plus overhead rather than three sequential periods.

## Key takeaways

- Bound pending tasks as well as running workers.
- Concurrency allows work to overlap while parallelism runs operations simultaneously on different execution resources.

## Module revision

From [Pydantic Validation and Settings](/notes/python-full-stack/pydantic-validation-and-settings/)

**Why validate settings at startup?**

Misconfiguration is easier to diagnose before workers begin accepting jobs.

**Next:** [Async Python Network Requests](/notes/python-full-stack/async-python-network-requests/).
