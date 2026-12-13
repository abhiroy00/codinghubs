---
title: Caching
description: Keeping frequently used data in fast memory — where caches live, hit ratios, cache-aside and write strategies, invalidation, eviction, stampedes and hot keys, Redis vs Memcached, and HTTP caching.
---

## The idea in one sentence

**A cache keeps a copy of frequently used data somewhere faster than its original source, so repeated requests can be answered without doing the slow work again.**

Caching is the single most effective performance tool in system design. Remember the numbers from the first note: reading from memory takes about 100 nanoseconds, a database query takes milliseconds, and a call to another continent takes hundreds of milliseconds. Serving a request from memory instead of recomputing it can be **thousands of times faster** and takes load off everything behind the cache.

## A real-life picture: the kitchen shelf

A cook keeps salt, oil and spices on the shelf next to the stove — not in the storeroom downstairs. The shelf is small, so only the things used most often live there. When something on the shelf runs out or goes stale, the cook fetches a fresh supply from the storeroom. Occasionally the shelf holds an old jar after the storeroom got a new brand — that is **stale data**, the central problem of caching.

| Kitchen | System |
| --- | --- |
| Shelf by the stove | Cache (memory) |
| Storeroom | Database / slow service |
| Shelf is small | Cache size is limited → eviction |
| Old jar on the shelf | Stale cache entry |
| Throwing out old jars | Invalidation / expiry |

## Where caches live

A single request can pass through many caches:

```text
Browser cache ─► CDN edge ─► Reverse proxy cache ─► App in-memory cache ─► Distributed cache (Redis) ─► Database buffer cache ─► Disk
   (closest to user, fastest)                                                                   (source of truth, slowest)
```

| Layer | What it holds | Example |
| --- | --- | --- |
| Browser / mobile app | Static files, API responses allowed by HTTP headers | `Cache-Control: max-age=86400` on a logo |
| CDN | Images, videos, JS/CSS, cacheable pages, near users | Cloudflare, CloudFront, Akamai (next note) |
| Reverse proxy | Whole responses for popular URLs | Nginx `proxy_cache`, Varnish |
| In-process (local) cache | Small, very hot data in each server's memory | A dictionary of feature flags; Caffeine, `functools.lru_cache` |
| Distributed cache | Shared data for all app servers | Redis, Memcached |
| Database | Recently read pages and query plans | PostgreSQL shared buffers, MySQL buffer pool |

The closer a cache is to the user, the faster it is — and the harder it is to invalidate.

## Hit ratio: the number that matters

- A **cache hit** — the data was in the cache.
- A **cache miss** — it was not; we go to the source, and usually store the result.
- **Hit ratio** = hits ÷ (hits + misses).

### Worked example

A database query takes 20 ms; a Redis lookup takes 1 ms.

| Hit ratio | Average latency | Queries reaching the database (of 10,000/s) |
| --- | --- | --- |
| 0% | 20 ms | 10,000/s |
| 80% | 0.8 × 1 + 0.2 × (1 + 20) = 5 ms | 2,000/s |
| 95% | 0.95 × 1 + 0.05 × 21 = 2 ms | 500/s |
| 99% | 0.99 × 1 + 0.01 × 21 ≈ 1.2 ms | 100/s |

Going from 80% to 99% cuts database traffic **twentyfold**. Small changes in hit ratio have huge effects on the system behind the cache — which also means a sudden drop in hit ratio (say, after a cache restart) can overwhelm the database. Plan for that.

## Reading patterns

### Cache-aside (lazy loading) — the most common pattern

The application talks to both the cache and the database:

```text
1. App asks cache for key.
2. Hit  → return it.
3. Miss → read from database, put the result in the cache with a TTL, return it.
```

```python
import json
import redis

cache = redis.Redis(host="localhost", port=6379, decode_responses=True)

def get_product(product_id: int) -> dict:
    key = f"product:{product_id}"
    cached = cache.get(key)
    if cached is not None:
        return json.loads(cached)                       # cache hit

    product = db_fetch_product(product_id)              # cache miss: go to the source
    cache.set(key, json.dumps(product), ex=300)         # keep it for 5 minutes
    return product

def update_product(product_id: int, changes: dict) -> None:
    db_update_product(product_id, changes)              # write the source of truth first
    cache.delete(f"product:{product_id}")               # then invalidate the cached copy
```

**Pros:** only data that is actually requested gets cached; if the cache fails, the app still works (more slowly). **Cons:** the first request for each key is slow; the app code must handle the cache logic.

### Read-through

The cache library or service itself loads from the database on a miss. The app only talks to the cache. Same behaviour as cache-aside, with the logic moved into the cache layer.

## Writing patterns

| Pattern | How it works | Pros | Cons |
| --- | --- | --- | --- |
| **Write-through** | Write to cache and database together, synchronously | Cache is always fresh after a write | Every write is slower; cache fills with data that may never be read |
| **Write-behind (write-back)** | Write to cache; it writes to the database later, in batches | Very fast writes; absorbs write bursts | Data loss if the cache dies before flushing; complex |
| **Write-around** | Write only to the database; the cache fills on later reads | Avoids filling the cache with rarely-read data | The first read after a write is a miss |
| **Cache-aside + invalidate** | Write to the database, then delete the cache key | Simple, widely used | Short windows of staleness (see races below) |

For most web applications, **cache-aside reads with "update the database, then delete the key"** is the default choice. Deleting is safer than updating the cached value, because two concurrent updates writing to the cache can leave the older value in place.

## Invalidation: the hard part

A famous saying in computing: *"There are only two hard things: cache invalidation and naming things."* The problem is keeping the copy in the cache from contradicting the truth in the database.

Tools you have:

1. **TTL (time to live)** — every entry expires after a set time. Simple and self-healing: even if you forget to invalidate, data is never staler than the TTL. Choose the TTL by asking **"how stale may this data be?"** — a product description can be minutes old; a bank balance cannot be stale at all (so do not cache it, or cache it only very briefly).
2. **Explicit invalidation** — delete the key whenever the data changes (in the write path, or by listening to database change events).
3. **Versioned keys** — include a version in the key (`user:42:v7`). Changing data bumps the version, so readers simply stop asking for the old key, which expires on its own. Great for content like rendered pages or static assets (`app.3f9a2c.js`).

Use **both** TTLs and explicit invalidation: invalidation keeps data fresh; TTL is the safety net when an invalidation is missed.

### A race to know about

1. Request A reads the user from the cache: miss.
2. A reads the user from the database (old value).
3. Request B updates the user in the database and deletes the cache key.
4. A writes its **old** value into the cache.

Now the cache holds stale data until the TTL expires. Mitigations: keep TTLs reasonable; delete the key again a short moment after writes ("delayed double delete"); use versioned values or compare-and-set; or update the cache from a single ordered stream of database changes (change data capture).

## Eviction: when the cache is full

Memory is limited. When the cache is full, it must throw something out:

| Policy | Evicts | Good when |
| --- | --- | --- |
| **LRU** — least recently used | The item untouched for the longest time | Recent use predicts future use (most web workloads) |
| **LFU** — least frequently used | The item used the fewest times | Some items are popular for a long time |
| **FIFO** | The oldest inserted item | Simple, rarely the best |
| **TTL-based** | Items closest to expiry | Data with natural freshness limits |
| **Random** | Any item | Very cheap; surprisingly decent |

Redis lets you choose with `maxmemory-policy`, for example `allkeys-lru` or `allkeys-lfu`. A common production mistake is leaving the default `noeviction` on a cache, which makes Redis **reject writes** once memory is full.

## Failure modes every designer must know

### Cache stampede (thundering herd)

A very popular key expires. In the same instant, a thousand requests miss and all hit the database to rebuild it — possibly knocking the database over.

Fixes:
- **Request coalescing / locking:** only one request rebuilds the value (it takes a short lock, e.g. `SET lock:key 1 NX EX 10`); others wait briefly or serve the stale value.
- **Early refresh:** refresh popular keys in the background *before* they expire.
- **Serve stale while revalidating:** keep serving the old value while one worker fetches the new one.

### Cache avalanche

Many keys expire at the same time (for example, all were loaded together with the same TTL after a deploy), or the whole cache restarts empty. The database suddenly receives all the traffic the cache was absorbing.

Fixes: **add random jitter to TTLs** (300 s ± 10%), warm the cache gradually before sending full traffic, keep cache nodes replicated, and protect the database with connection limits and rate limits.

### Cache penetration

Requests ask for keys that **do not exist** (e.g. random product IDs from a bot). Every one misses the cache and hits the database.

Fixes: **cache "not found" results** too (with a short TTL), validate input early, and use a **Bloom filter** — a compact structure that can say "definitely not present" — in front of the database.

### Hot keys

One key is requested far more than all others (a celebrity's profile, a flash-sale product). In a distributed cache, that key lives on one node, which becomes overloaded.

Fixes: a small **local in-process cache** in each app server for that key, **replicate** the hot key under several names (`product:9:copy1..copy4`) and read a random copy, or put it behind a CDN.

## What to cache — and what not to

**Good candidates:**
- Data read much more often than it changes (product catalogue, user profiles, configuration).
- Expensive computations (rendered pages, aggregated statistics, search results, ML model outputs).
- Responses from slow or rate-limited external APIs.
- Sessions and short-lived tokens.

**Think twice before caching:**
- Data that must always be exactly correct (account balances, stock counts during checkout) — if you cache it, the database must still make the final decision.
- Highly personalised data that is rarely re-read (little benefit).
- Data that changes on almost every read.
- Anything where serving one user's data to another would be a security incident — **check that the cache key includes everything that makes the response different** (user ID, language, permissions).

## Sizing a cache

You do not need to cache everything — only the **working set**, the data that is actively in use. Many workloads follow a power law: roughly 20% of items receive 80% of requests.

Example: 10 million products, 2 KB each = 20 GB in total. If 20% of products get 80% of the views, caching 2 million products (≈ 4 GB, plus overhead) should give a hit ratio around 80% or better. A single Redis node with 8–16 GB of memory may be enough; measure the real hit ratio and adjust.

## Redis vs Memcached

| | Redis | Memcached |
| --- | --- | --- |
| Data types | Strings, hashes, lists, sets, sorted sets, streams, bitmaps, geospatial and more | Strings (blobs) only |
| Persistence | Optional (snapshots and append-only file) | None — pure memory |
| Replication and failover | Yes (replicas, Sentinel, Redis Cluster) | Not built in |
| Threading | Commands run on a mostly single-threaded core (very fast per node) | Multi-threaded |
| Extra uses | Rate limiters, leaderboards, queues, pub/sub, distributed locks, sessions | Plain caching |
| Choose when | You want rich data structures or durability options — the common default | You need a simple, very fast, multi-threaded key-value cache |

(Redis's licence changed in 2024; Valkey is an open-source fork compatible with it. The design concepts are the same.)

## HTTP caching in one minute

Browsers and CDNs follow HTTP headers you send:

- `Cache-Control: public, max-age=31536000, immutable` — cache this file for a year (use for versioned assets like `app.3f9a2c.js`).
- `Cache-Control: no-store` — never cache (sensitive data).
- `Cache-Control: private, max-age=60` — only the user's browser may cache it, not shared caches or CDNs.
- `ETag` / `Last-Modified` with `If-None-Match` / `If-Modified-Since` — the client asks "has it changed?" and the server replies `304 Not Modified` with no body if not.

Getting these headers right is often the cheapest performance work you can do.

## Common mistakes

- **Caching without a TTL**, so a missed invalidation means stale data forever.
- **Same TTL for everything**, causing avalanches.
- **Treating the cache as the source of truth** — caches can be evicted or restarted at any time.
- **A cache key that misses a dimension** (language, user, permissions), leaking one user's data to another.
- **No plan for a cold cache** after a restart or failover.
- **`noeviction`** on a cache that fills up.
- **Caching huge objects**, which hurts network time and memory efficiency; cache what you need.

## Interview questions to practise

**1. Explain cache-aside and its failure behaviour.**
The app checks the cache; on a miss it reads the database and stores the result with a TTL. On writes it updates the database and deletes the cache key. If the cache fails, the app still works by reading the database directly, though more slowly — so the database must be able to survive a temporary surge.

**2. What is a cache stampede and how do you prevent it?**
When a hot key expires, many concurrent requests miss and all rebuild it from the database at once. Prevent it with request coalescing or a rebuild lock, serving stale data while one request refreshes, refreshing hot keys before expiry, and TTL jitter.

**3. Write-through vs write-behind?**
Write-through writes to cache and database synchronously: consistent but slower writes. Write-behind writes to the cache and flushes to the database asynchronously: very fast writes and burst absorption, but risk of data loss if the cache fails before flushing, and more complexity.

**4. Your cache hit ratio drops from 95% to 60% after a deploy. What could cause it and why is it dangerous?**
Causes: changed cache keys (e.g. a new key format or version), shorter TTLs, a cache flush/restart, a new query pattern, or more memory pressure causing evictions. It is dangerous because database load rises sharply — from 5% to 40% of traffic, eight times more — which can overload it.

**5. How do you avoid serving stale data after an update?**
Update the source of truth first, then invalidate (delete) the cache key; keep TTLs as a safety net; for strict cases, use versioned keys or update caches from an ordered change stream; and do not cache data that must always be exact.

## Key takeaways

- Caches keep hot data in fast memory; hit ratio drives both latency and how much load reaches the database.
- Default pattern: cache-aside reads, write to the database then delete the key, always with a TTL.
- Invalidation and staleness are the hard part — decide how stale each piece of data may be.
- Plan for stampedes, avalanches, penetration and hot keys before they happen.
- Choose eviction policy and cache size from the working set, and never treat a cache as the source of truth.

**Next:** the biggest cache of all sits outside your data centre, close to your users — the [CDN](/notes/system-design/cdn/).
