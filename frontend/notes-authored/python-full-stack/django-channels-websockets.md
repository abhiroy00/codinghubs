---
title: Django Channels WebSockets
description: A WebSocket keeps a connection open for events flowing in both directions. Learners should receive updates only for a classroom they can access.
---
## The idea in one sentence

**A WebSocket keeps a connection open for events flowing in both directions.**

## A practical example

Learners should receive updates only for a classroom they can access.

**Study focus** — Websockets with Django Channels (real-time features)

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
async def connect(self):
    if not await self.allowed():
        await self.close()
        return
    await self.accept()
```

## How it works

Inside an async consumer implement allowed with authenticated membership lookup. Route the ASGI connection to the consumer, join authorised channel groups and discard memberships on disconnect.

### A closer look

A room name supplied in the connection path is an identifier, not proof of membership. Check permissions when a socket joins and consider how revocation reaches existing connections. Use server-selected event types and validate message size and shape. An asynchronous consumer must also avoid synchronous database work that blocks unrelated sockets.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Channels WebSockets** | The client misses an event during reconnect | Recover events from a durable sequence |
| [Django CORS Configuration](/notes/python-full-stack/django-cors-configuration/) | A preflight succeeds but a write fails | Inspect credentials, CSRF and endpoint permission |
| [Celery Jobs and Redis](/notes/python-full-stack/celery-jobs-and-redis/) | A worker cannot find the referenced row | Enqueue the task after the write commits |

## Interview question

**What if a message is missed?**

A WebSocket cannot recover disconnected history automatically. Store durable events and resume from a sequence number.

## Practice exercise

Simulate a disconnect between events four and six. Recover number five using the history endpoint and deduplicate repeats.

### Check your solution

After recovery the sequence should contain four, five and six exactly once. Receiving a duplicated live event must not append another copy to the learner's history.

## Key takeaways

- Recover events from a durable sequence.
- A WebSocket keeps a connection open for events flowing in both directions.

## Module revision

From [Installing DRF and Authentication](/notes/python-full-stack/installing-drf-and-authentication/)

**Why configure permissions too?**

Authentication identifies the caller. A permission policy decides whether that caller can continue.

**Next:** [Celery Jobs and Redis](/notes/python-full-stack/celery-jobs-and-redis/).
