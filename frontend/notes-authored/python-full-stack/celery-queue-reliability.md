---
title: Celery Queue Reliability
description: A message broker carries tasks between producers and workers with delivery behaviour determined by configuration. A report finishes writing but its worker stops before recording completion.
---
## The idea in one sentence

**A message broker carries tasks between producers and workers with delivery behaviour determined by configuration.**

## A practical example

A report finishes writing but its worker stops before recording completion.

**Study focus** — Message queues: Celery, Redis, RabbitMQ patterns

Use local services and synthetic records when measuring the example.

```text
Producer -> job ID -> Redis or RabbitMQ
Worker -> claim job -> write result -> mark complete
Redelivery -> inspect durable result -> resume or skip
```

## How it works

Celery coordinates task execution. Use a durable unique job key and atomic state changes. A retry after partial work should reuse the same target or reconcile an existing result. Configure acknowledgements deliberately.

### A closer look

A unique job row prevents duplicate creation, but it does not automatically protect every external effect. A worker might send a notification and fail before marking the job finished. Give each effect an idempotency identifier where supported or keep a reconciliation record. Distinguish temporary broker problems from permanently invalid input to avoid repeated useless work.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Celery Queue Reliability** | A retry repeats an external effect | Use a stable effect identifier and reconciliation |
| [Monoliths and Microservices](/notes/python-full-stack/monoliths-and-microservices/) | A service split adds fragile remote calls | Review ownership and synchronous dependencies |
| [Django Channels Live Events](/notes/python-full-stack/django-channels-live-events/) | Devices connected to different workers disagree | Check the shared channel layer and durable state |

## Interview question

**Why avoid promising exactly-once execution?**

A lost acknowledgement and a failed operation can look similar to the sender. Design effects to tolerate duplicates.

## Practice exercise

Simulate a crash before writing and another after writing. Explain where each retry resumes and how duplicate notification is prevented.

### Check your solution

Before a write the retry may start the operation again. After the durable write it must recognise the existing result, reconcile completion and avoid a duplicate external effect.

## Key takeaways

- Use a stable effect identifier and reconciliation.
- A message broker carries tasks between producers and workers with delivery behaviour determined by configuration.

## Module revision

From [Nginx API Gateway Patterns](/notes/python-full-stack/nginx-api-gateway-patterns/)

**Should the gateway own all permissions?**

It can enforce broad policies but services still need domain-specific ownership checks.

**Next:** [Django Channels Live Events](/notes/python-full-stack/django-channels-live-events/).
