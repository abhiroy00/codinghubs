---
title: Redis and Memcached Caching
description: Cache-aside reads fast storage first and loads the authoritative record on a miss. A course title changes while many visitors read a cached landing page.
---
## The idea in one sentence

**Cache-aside reads fast storage first and loads the authoritative record on a miss.**

## A practical example

A course title changes while many visitors read a cached landing page.

**Study focus** — Caching strategies: Redis, Memcached, cache invalidation

Use local services and synthetic records when measuring the example.

```python
def title(key, cache, load):
    value = cache.get(key)
    if value is None:
        value = load(key)
        cache[key] = value
    return value
```

## How it works

With a dictionary as a teaching cache the first call loads the title and the second reuses it. Real Redis or Memcached adapters need expiration and explicit invalidation. Include tenant and language in relevant keys.

### A closer look

A cached missing result can reduce repeated lookups for an unavailable item. Give negative entries a short lifetime and represent them separately from a cache miss. Otherwise the service may repeatedly load an absent value or keep announcing that a newly published course is missing. Invalidate both positive and negative variants after a successful publication.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Redis and Memcached Caching** | Expired entries cause simultaneous reloads | Coordinate refreshes and distribute expiration times |
| [Nginx API Gateway Patterns](/notes/python-full-stack/nginx-api-gateway-patterns/) | A proxy strips an unexpected prefix | Compare the location and replacement URI |
| [Database Connection Pooling](/notes/python-full-stack/database-connection-pooling/) | More replicas exhaust database slots | Count every process and potential overflow |

## Interview question

**Why can a short expiry still cause trouble?**

Many simultaneous misses can trigger a burst of identical reads. Coordinate refreshes for hot keys.

## Practice exercise

Change the source after one read and demonstrate stale output. Remove the key after a confirmed write and measure the next load.

### Check your solution

The first request reads from the source. An unchanged key can retain the prior result until invalidation. The first read after deletion should load the updated title.

## Key takeaways

- Coordinate refreshes and distribute expiration times.
- Cache-aside reads fast storage first and loads the authoritative record on a miss.

## Module revision

From [Python Profiling with cProfile](/notes/python-full-stack/python-profiling-with-cprofile/)

**Why profile again after a change?**

Removing one cost can expose another bottleneck and a faster implementation still needs equivalent output.

**Next:** [Database Connection Pooling](/notes/python-full-stack/database-connection-pooling/).
