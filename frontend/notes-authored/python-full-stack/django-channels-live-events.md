---
title: Django Channels Live Events
description: Channels consumers coordinate long-lived connections while channel groups distribute events to subscribed clients. A learner opens a dashboard on two devices and expects the same attendance update.
---
## The idea in one sentence

**Channels consumers coordinate long-lived connections while channel groups distribute events to subscribed clients.**

## A practical example

A learner opens a dashboard on two devices and expects the same attendance update.

**Study focus** — WebSockets: real-time communication in Django Channels

Use local services and synthetic records when measuring the example.

```python
await self.channel_layer.group_add(group, self.channel_name)
await self.channel_layer.group_send(group, {
    "type": "score.changed", "value": 88
})
```

## How it works

Inside an authorised async consumer a group event named score.changed dispatches to score_changed. That handler sends JSON to the connected client. Remove group membership on disconnect and check classroom access before joining.

### A closer look

A WebSocket broadcast is an update signal rather than the durable record of what happened. Keep the current attendance state in a database and attach a monotonically increasing revision to changes. A reconnecting browser can request the latest snapshot and ignore any delayed message whose revision precedes the state it already displays.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Channels Live Events** | Devices connected to different workers disagree | Check the shared channel layer and durable state |
| [Celery Queue Reliability](/notes/python-full-stack/celery-queue-reliability/) | A retry repeats an external effect | Use a stable effect identifier and reconciliation |
| [GraphQL with Strawberry](/notes/python-full-stack/graphql-with-strawberry/) | One query triggers many database reads | Batch nested relationship lookups |

## Interview question

**Why is a shared channel layer useful?**

Different workers can host different sockets. Process-local groups cannot reach all of them.

## Practice exercise

Use two authorised test connections and one unrelated account. Verify delivery scope and recovery after reconnect.

### Check your solution

Both authorised clients should receive the relevant event. The unrelated account receives none. On reconnect the learner can obtain a current snapshot without relying on replay of every broadcast.

## Key takeaways

- Check the shared channel layer and durable state.
- Channels consumers coordinate long-lived connections while channel groups distribute events to subscribed clients.

## Module revision

From [Redis and Memcached Caching](/notes/python-full-stack/redis-and-memcached-caching/)

**Why can a short expiry still cause trouble?**

Many simultaneous misses can trigger a burst of identical reads. Coordinate refreshes for hot keys.

**Next:** [GraphQL with Strawberry](/notes/python-full-stack/graphql-with-strawberry/).
