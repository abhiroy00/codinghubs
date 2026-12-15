---
title: Celery Jobs and Redis
description: A task queue separates accepting an HTTP request from executing slow work in a worker. A report job must see the committed report record before generating a file.
---
## The idea in one sentence

**A task queue separates accepting an HTTP request from executing slow work in a worker.**

## A practical example

A report job must see the committed report record before generating a file.

**Study focus** — Celery for async tasks and background jobs with Redis

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
from django.db import transaction
with transaction.atomic():
    report = Report.objects.create(owner=request.user)
    transaction.on_commit(lambda pk=report.pk: build_report.delay(pk))
```

## How it works

After commit Celery publishes the ID through the configured Redis broker. A worker reloads the record. Return a job identifier and expose an owner-scoped status endpoint while work continues.

### A closer look

Queue acceptance and job completion are distinct events. Store a timestamp and failure reason for each stage so an operator can distinguish an unpublished job from a worker failure. A timeout while checking status should not create another report automatically. Offer a retry only after the service identifies a failed or abandoned job.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Celery Jobs and Redis** | A worker cannot find the referenced row | Enqueue the task after the write commits |
| [Django Channels WebSockets](/notes/python-full-stack/django-channels-websockets/) | The client misses an event during reconnect | Recover events from a durable sequence |
| [Django CORS Configuration](/notes/python-full-stack/django-cors-configuration/) | A preflight succeeds but a write fails | Inspect credentials, CSRF and endpoint permission |

## Interview question

**Can publication still fail after commit?**

Yes. A durable outbox or reconciliation process can recover committed jobs missing a queue message.

## Practice exercise

Model queued, running, complete and failed states. Process one job ID twice and verify only one final artefact is visible.

### Check your solution

A repeated delivery should either resume incomplete work or return the already completed result. The private status endpoint must reject access from unrelated accounts.

## Key takeaways

- Enqueue the task after the write commits.
- A task queue separates accepting an HTTP request from executing slow work in a worker.

## Module revision

From [DRF Serializers and Validation](/notes/python-full-stack/drf-serializers-and-validation/)

**Why use validated_data?**

It contains converted, accepted inputs. Raw initial data may still contain invalid values or unrelated fields.

**Next:** [Flask CRUD APIs and Microservices](/notes/python-full-stack/flask-crud-microservices/).
