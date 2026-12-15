---
title: Async Python, FastAPI and System Design
description: Use asyncio and FastAPI to design a live dashboard. Calculate pool capacity, compare caching strategies and test failure recovery under load.
---
A dashboard waits for three independent services that take 80, 120 and 200 milliseconds. Sequential calls need roughly 400 milliseconds before rendering. Starting them together can approach 200 milliseconds plus overhead, provided there is enough connection capacity. One slow dependency still determines when the full answer arrives.

## Choose a concurrency model

Threads can overlap blocking I/O in a synchronous client. Multiprocessing can spread CPU-intensive Python work across cores at the cost of startup and data transfer. asyncio schedules cooperative tasks. A blocking function inside an async handler can still stall unrelated requests.

```python
import asyncio

async def read_metric(name, delay):
    await asyncio.sleep(delay)
    return name, round(delay * 1000)

async def dashboard():
    async with asyncio.timeout(0.5):
        pairs = await asyncio.gather(
            read_metric("jobs", 0.08),
            read_metric("students", 0.12),
            read_metric("applications", 0.20),
        )
    return dict(pairs)

print(asyncio.run(dashboard()))
```

Use Python 3.11 or newer. The values represent simulated delays. gather returns results in input order. Change 0.20 to 0.60 and observe TimeoutError. Decide whether a partial response with an unavailable marker is acceptable. Zero would misleadingly claim there were no applications.

Use a shared httpx AsyncClient or aiohttp session with bounded connections. An async SQL library such as databases can yield control while waiting for a query. It cannot make an inefficient query cheaper.

## Define an API boundary

```python
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI()

class Window(BaseModel):
    minutes: int = Field(ge=1, le=60)

@app.post("/metrics/preview")
async def preview(window: Window):
    return {"seconds": window.minutes * 60}
```

Save as metrics.py and serve locally with `uvicorn metrics:app`. Explore the generated Swagger UI at `/docs`. Five minutes returns 300 seconds. A value of 61 fails validation before the handler runs. Separate request models from environment configuration using a settings class. Authenticate callers before exposing private metrics.

## Keep domain decisions testable

A Strategy selects an aggregation method. A Factory creates a suitable storage adapter. An Observer reacts when a reading arrives. A Singleton shares one instance within a process, which gives no guarantee across workers. Prefer explicit dependency injection for clients that tests must replace.

Apply SOLID by giving the calculation one responsibility, adding strategies without editing callers, keeping implementations substitutable, exposing small interfaces and depending on abstractions. In Clean Architecture a use case accepts a repository contract. A PostgreSQL adapter and an in-memory fake satisfy it. A pytest test can therefore check an empty time window without a network.

## Estimate capacity before splitting services

A pool of ten connections held for 50 milliseconds each has an ideal upper bound near 200 such operations per second. At two operations per request that is roughly 100 requests per second before overhead. Check query plans, repeated queries and pool wait time. Multiplying workers also multiplies independent pools.

Cache frequently requested summaries in Redis or Memcached. Include scope and time window in the key. Invalidate after a committed update and bound staleness with an expiry. For costly exports use Celery with Redis or RabbitMQ. A retry can deliver work twice, so persist a unique job ID and make completion idempotent.

Start with a modular monolith. Split a service when its scaling, failure or ownership requirements justify a network boundary. Nginx can route through a gateway. Django Channels supports live WebSocket updates. Strawberry or Graphene Django can expose GraphQL fields for different clients. Batch related lookups to prevent one query per result.

## Measure reliability

During a network partition, CAP describes the conflict between strong consistency and availability for affected operations. A dashboard may display a labelled stale count. A final-seat reservation may need to wait or reject a request to preserve uniqueness.

**Performance lab** Write a failing pytest case for an empty window, implement the rule and refactor. Run Black, isort and flake8 through pre-commit. Use Locust against your local test app with synthetic data, increasing concurrency gradually. Compare p95 latency, failures and pool waits before and after caching. Profile CPU with cProfile or sample with py-spy. Emit structured request IDs, status and duration. In an ELK setup Logstash processes events, Elasticsearch indexes them and Kibana visualises trends. Explain whether the evidence points to CPU, database contention or an upstream delay.

## Lessons in this module

1. [Python Concurrency Models](/notes/python-full-stack/python-concurrency-models/)
2. [Async Python Network Requests](/notes/python-full-stack/async-python-network-requests/)
3. [FastAPI Request Models](/notes/python-full-stack/fastapi-request-models/)
4. [Pydantic Validation and Settings](/notes/python-full-stack/pydantic-validation-and-settings/)
5. [Python Design Patterns](/notes/python-full-stack/python-design-patterns/)
6. [SOLID Principles in Python](/notes/python-full-stack/solid-principles-in-python/)
7. [Clean Architecture in Python](/notes/python-full-stack/clean-architecture-in-python/)
8. [Monoliths and Microservices](/notes/python-full-stack/monoliths-and-microservices/)
9. [Celery Queue Reliability](/notes/python-full-stack/celery-queue-reliability/)
10. [Django Channels Live Events](/notes/python-full-stack/django-channels-live-events/)
11. [GraphQL with Strawberry](/notes/python-full-stack/graphql-with-strawberry/)
12. [Nginx API Gateway Patterns](/notes/python-full-stack/nginx-api-gateway-patterns/)
13. [Redis and Memcached Caching](/notes/python-full-stack/redis-and-memcached-caching/)
14. [Database Connection Pooling](/notes/python-full-stack/database-connection-pooling/)
15. [Locust Load Testing](/notes/python-full-stack/locust-load-testing/)
16. [Python Profiling with cProfile](/notes/python-full-stack/python-profiling-with-cprofile/)
17. [Structured Logging and ELK](/notes/python-full-stack/structured-logging-and-elk/)
18. [Test Driven Python with pytest](/notes/python-full-stack/test-driven-python-with-pytest/)
19. [Black, isort and flake8](/notes/python-full-stack/black-isort-and-flake8/)
20. [Scalability, Availability and CAP](/notes/python-full-stack/scalability-availability-and-cap/)

**Next:** [Python Concurrency Models](/notes/python-full-stack/python-concurrency-models/).
