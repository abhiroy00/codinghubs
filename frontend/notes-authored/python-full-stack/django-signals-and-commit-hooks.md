---
title: Django Signals and Commit Hooks
description: Signals notify receivers of framework events while commit hooks wait for a successful transaction. An email about a newly created story must never announce a rolled-back row.
---
## The idea in one sentence

**Signals notify receivers of framework events while commit hooks wait for a successful transaction.**

## A practical example

An email about a newly created story must never announce a rolled-back row.

**Study focus** — Signals: pre_save, post_save, custom signals

Django snippets assume a configured project with the referenced models and imports.

```python
from django.db import transaction
from django.db.models.signals import post_save
from django.dispatch import receiver
@receiver(post_save, sender=Story)
def created_story(sender, instance, created, **kwargs):
    if created:
        transaction.on_commit(lambda pk=instance.pk: enqueue(pk))
```

## How it works

Assume enqueue submits a job and the receiver module is loaded. Post-save runs after persistence but can precede commit. A rollback discards pending callbacks. Pre-save runs before persistence.

### A closer look

Ordinary queryset updates can bypass model save methods and associated save signals. A critical action that must run for every publication should be expressed through a controlled service and backed by database constraints where possible. If a notification is essential, record durable intent in the same transaction so a worker can retry after a crash.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Signals and Commit Hooks** | A rolled-back story triggers a message | Defer delivery until the transaction commits |
| [Django Sessions and Cookies](/notes/python-full-stack/django-sessions-and-cookies/) | A nested preference is lost | Replace its top-level session value |
| [Django Caching with Redis](/notes/python-full-stack/django-caching-with-redis/) | An old count survives publication | Invalidate the appropriate cache key after commit |

## Interview question

**When prefer a custom signal?**

Independent observers can subscribe to a domain event. Keep required business steps explicit in the calling service.

## Practice exercise

Test creation, later editing and rollback. Confirm the new-story notification runs only for committed creation.

### Check your solution

One committed creation schedules one notification. An edit has created false. A rolled-back creation must not enqueue a notification about an absent record.

## Key takeaways

- Defer delivery until the transaction commits.
- Signals notify receivers of framework events while commit hooks wait for a successful transaction.

## Module revision

From [Django Security Defaults](/notes/python-full-stack/django-security-defaults/)

**Can one control replace the other two?**

Each addresses a separate boundary. A valid request can still contain unsafe output or malformed data.

**Next:** [Django Caching with Redis](/notes/python-full-stack/django-caching-with-redis/).
