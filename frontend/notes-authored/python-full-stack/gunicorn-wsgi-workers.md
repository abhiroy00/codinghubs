---
title: Gunicorn WSGI Workers
description: Gunicorn manages worker processes that invoke a Python WSGI callable. A Django site and a Flask application each need a production-style local server on Linux.
---
## The idea in one sentence

**Gunicorn manages worker processes that invoke a Python WSGI callable.**

## A practical example

A Django site and a Flask application each need a production-style local server on Linux.

**Study focus** — Gunicorn: WSGI server configuration for Django/Flask

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```bash
gunicorn config.wsgi:application --workers 2 --bind 127.0.0.1:8000
gunicorn app:app --workers 2 --bind 127.0.0.1:8001
```

## How it works

Run each example from its own project. The text before the colon is an importable module. The suffix names the callable. Two workers increase process memory and may each open database connections.

### A closer look

Each process may initialise its own connections and in-memory caches. A value saved in a worker global may appear to disappear on the next request because another worker handles it. Move shared mutable state to a suitable database or cache. For long-lived WebSocket connections choose a server and worker configuration supporting the required asynchronous protocol.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Gunicorn WSGI Workers** | Workers disagree about recent changes | Use durable shared application state |
| [Docker Compose Networking](/notes/python-full-stack/docker-compose-networking/) | The database hostname points to localhost | Use the configured Compose service name |
| [Nginx Reverse Proxy](/notes/python-full-stack/nginx-reverse-proxy/) | Static requests reach Python unexpectedly | Inspect location matching and root mapping |

## Interview question

**Why avoid guessing the worker count?**

CPU load, memory, blocking I/O and database limits determine useful concurrency.

## Practice exercise

Record worker memory and local request latency for one and two workers. Include a database connection budget.

### Check your solution

The two-worker configuration may serve overlapping requests but generally consumes more process memory. Reserve database connections for each process and measure before recommending the larger configuration.

## Key takeaways

- Use durable shared application state.
- Gunicorn manages worker processes that invoke a Python WSGI callable.

## Module revision

From [AWS EC2 Deployment Planning](/notes/python-full-stack/aws-ec2-deployment-planning/)

**What survives replacing an instance?**

Data survives only under the configured storage and retention policy. Keep deployments reproducible and persistent state separate.

**Next:** [Nginx Reverse Proxy](/notes/python-full-stack/nginx-reverse-proxy/).
