---
title: GraphQL with Strawberry
description: GraphQL gives clients a typed schema and lets them select fields for a specific view. A mobile card needs only the course title while a desktop page also requests duration.
---
## The idea in one sentence

**GraphQL gives clients a typed schema and lets them select fields for a specific view.**

## A practical example

A mobile card needs only the course title while a desktop page also requests duration.

**Study focus** — GraphQL with Strawberry / Graphene Django

Use local services and synthetic records when measuring the example.

```python
import strawberry
@strawberry.type
class Query:
    @strawberry.field
    def title(self) -> str:
        return "Python"
schema = strawberry.Schema(query=Query)
print(schema.execute_sync("{ title }").data)
```

## How it works

With Strawberry installed the query returns a mapping containing Python. Graphene Django offers another integration approach. Resolvers need explicit permissions for private data and batching for related records.

### A closer look

A GraphQL response may contain both partial data and errors. A client should distinguish an unavailable optional field from an entirely missing course. Decide which fields can be nullable and ensure private information is checked within nested resolvers as well as at the root. Use bounded pagination when a field can return many related records.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **GraphQL with Strawberry** | One query triggers many database reads | Batch nested relationship lookups |
| [Django Channels Live Events](/notes/python-full-stack/django-channels-live-events/) | Devices connected to different workers disagree | Check the shared channel layer and durable state |
| [Nginx API Gateway Patterns](/notes/python-full-stack/nginx-api-gateway-patterns/) | A proxy strips an unexpected prefix | Compare the location and replacement URI |

## Interview question

**Why can one GraphQL request still be expensive?**

A nested selection may trigger many underlying database calls when resolvers fetch records independently.

## Practice exercise

Draw the query count for ten courses with one mentor lookup each. Replace individual lookups with a batched fetch.

### Check your solution

One course-list query plus ten separate mentor lookups means eleven requests to storage. A batched mentor fetch can reduce that pattern to two under the stated assumptions.

## Key takeaways

- Batch nested relationship lookups.
- GraphQL gives clients a typed schema and lets them select fields for a specific view.

## Module revision

From [Database Connection Pooling](/notes/python-full-stack/database-connection-pooling/)

**Why can increasing pool size hurt?**

More concurrent database work may increase lock contention, CPU pressure and queueing instead of improving latency.

**Next:** [Nginx API Gateway Patterns](/notes/python-full-stack/nginx-api-gateway-patterns/).
