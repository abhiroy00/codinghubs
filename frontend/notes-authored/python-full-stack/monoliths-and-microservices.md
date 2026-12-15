---
title: Monoliths and Microservices
description: A service boundary creates independent deployment and data ownership at the cost of remote coordination. A single Django application serves courses and also performs slow media conversion.
---
## The idea in one sentence

**A service boundary creates independent deployment and data ownership at the cost of remote coordination.**

## A practical example

A single Django application serves courses and also performs slow media conversion.

**Study focus** — Microservices architecture: when to break the monolith

Use local services and synthetic records when measuring the example.

```text
Web request -> store media job -> queue -> worker
Worker -> durable result -> status endpoint
```

## How it works

A separate worker can isolate the heavy workload while retaining one repository. Consider a separate service when independent scaling, ownership or release requirements outweigh extra operational work.

### A closer look

A network boundary brings versioning, deployment coordination and recovery work. Before extracting a service, identify the owner of each record and the behaviour during unavailability. If every user request still requires a synchronous call back to the original monolith, the new design may add latency without isolating failures. Measure that dependency explicitly.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Monoliths and Microservices** | A service split adds fragile remote calls | Review ownership and synchronous dependencies |
| [Clean Architecture in Python](/notes/python-full-stack/clean-architecture-in-python/) | Tests require a running web server | Inject a domain-level lookup into the use case |
| [Celery Queue Reliability](/notes/python-full-stack/celery-queue-reliability/) | A retry repeats an external effect | Use a stable effect identifier and reconciliation |

## Interview question

**What becomes harder after extraction?**

Transactions spanning services need explicit coordination, retries, tracing and reconciliation when only one side succeeds.

## Practice exercise

Compare an in-process module, a background worker and a separate service for video processing. State the measurable reason for each move.

### Check your solution

A worker can isolate slow conversion without distributing every database operation. An independent service needs a specific ownership or scaling benefit sufficient to justify remote coordination.

## Key takeaways

- Review ownership and synchronous dependencies.
- A service boundary creates independent deployment and data ownership at the cost of remote coordination.

## Module revision

From [GraphQL with Strawberry](/notes/python-full-stack/graphql-with-strawberry/)

**Why can one GraphQL request still be expensive?**

A nested selection may trigger many underlying database calls when resolvers fetch records independently.

**Next:** [Celery Queue Reliability](/notes/python-full-stack/celery-queue-reliability/).
