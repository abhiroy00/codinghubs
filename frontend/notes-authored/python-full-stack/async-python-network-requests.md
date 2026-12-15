---
title: Async Python Network Requests
description: An async function yields control at suspension points so other tasks can progress during I/O. A dashboard fetches two independent metrics under one response deadline.
---
## The idea in one sentence

**An async function yields control at suspension points so other tasks can progress during I/O.**

## A practical example

A dashboard fetches two independent metrics under one response deadline.

**Study focus** — async/await in Python: aiohttp, httpx, databases library

Use local services and synthetic records when measuring the example.

```python
import asyncio, httpx
async def metrics(urls):
    async with httpx.AsyncClient(timeout=2) as client:
        async with asyncio.timeout(3):
            replies = await asyncio.gather(*(client.get(u) for u in urls))
        return [r.status_code for r in replies]
```

## How it works

Use Python 3.11 or later and trusted local endpoints. The client shares connections within the batch. aiohttp offers a similar session approach and async database clients such as databases can yield during queries.

### A closer look

Use a semaphore or a bounded worker queue when a list of URLs can grow large. Distinguish a connection timeout from a response that returns HTTP 503. One means the client did not obtain the expected network result in time, the other is a valid HTTP message describing temporary service unavailability. Choose retry behaviour accordingly.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Async Python Network Requests** | Other requests stall during one coroutine | Locate blocking calls inside the event loop |
| [Python Concurrency Models](/notes/python-full-stack/python-concurrency-models/) | Queued work consumes excessive memory | Bound pending tasks as well as running workers |
| [FastAPI Request Models](/notes/python-full-stack/fastapi-request-models/) | A private field appears in output | Declare a narrow response representation |

## Interview question

**What if a blocking library runs inside the coroutine?**

Other tasks sharing that event loop may stall until the call returns.

## Practice exercise

Mock a fast response, a timeout and a 503. Decide whether partial results are acceptable before handling exceptions.

### Check your solution

The successful panel shows its value. A timeout and 503 each need a distinct diagnostic classification. A partial dashboard should explicitly identify every unavailable component.

## Key takeaways

- Locate blocking calls inside the event loop.
- An async function yields control at suspension points so other tasks can progress during I/O.

## Module revision

From [Python Design Patterns](/notes/python-full-stack/python-design-patterns/)

**When is a plain function enough?**

If behaviour has no persistent state and a simple contract, a callable may express the entire strategy.

**Next:** [FastAPI Request Models](/notes/python-full-stack/fastapi-request-models/).
