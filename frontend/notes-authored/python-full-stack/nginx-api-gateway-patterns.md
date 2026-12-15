---
title: Nginx API Gateway Patterns
description: A gateway supplies a common entry point and forwards requests according to routing policy. One client calls a course service and a separate reports service under the same origin.
---
## The idea in one sentence

**A gateway supplies a common entry point and forwards requests according to routing policy.**

## A practical example

One client calls a course service and a separate reports service under the same origin.

**Study focus** — API Gateway patterns with Nginx

Use local services and synthetic records when measuring the example.

```nginx
location /api/courses/ {
 proxy_pass http://catalogue/;
}
location /api/reports/ {
 proxy_pass http://reports/;
}
```

## How it works

In a server block with named upstreams, the trailing slash URI replaces the matching prefix. A request for /api/courses/7 reaches /7 on catalogue. Confirm upstream expectations before changing slash placement.

### A closer look

Distinguish routing failures from service failures. If a gateway has no matching route, it may reject the request without contacting an upstream. If the upstream accepted the request and then timed out, the write might already have completed. Use a correlation identifier and an operation-specific retry policy rather than retrying every failed response at the proxy.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Nginx API Gateway Patterns** | A proxy strips an unexpected prefix | Compare the location and replacement URI |
| [GraphQL with Strawberry](/notes/python-full-stack/graphql-with-strawberry/) | One query triggers many database reads | Batch nested relationship lookups |
| [Redis and Memcached Caching](/notes/python-full-stack/redis-and-memcached-caching/) | Expired entries cause simultaneous reloads | Coordinate refreshes and distribute expiration times |

## Interview question

**Should the gateway own all permissions?**

It can enforce broad policies but services still need domain-specific ownership checks.

## Practice exercise

Trace both routes using a table of external and upstream paths. Add consistent request IDs and timeout expectations.

### Check your solution

The two sample prefixes should both be removed under the illustrated replacement rule. Confirm the chosen request ID propagates and each upstream has a bounded waiting policy.

## Key takeaways

- Compare the location and replacement URI.
- A gateway supplies a common entry point and forwards requests according to routing policy.

## Module revision

From [Locust Load Testing](/notes/python-full-stack/locust-load-testing/)

**Why add think time?**

Learners pause between actions. A tight loop measures a different workload from an interactive reading session.

**Next:** [Redis and Memcached Caching](/notes/python-full-stack/redis-and-memcached-caching/).
