---
title: "Case Study: Design a URL Shortener"
description: A complete interview-style design of a URL shortener like a link-sharing service — requirements, estimates, API, short-code generation with base 62 and ID ranges, storage and sharding, caching redirects, 301 vs 302, click analytics through a stream, custom aliases, expiry, abuse prevention and failure handling.
---

## The problem

Design a service that turns a long URL such as `https://codinghubs.in/courses/system-design-with-ai?utm_source=whatsapp&batch=dec-2026` into a short one like `https://chub.in/aZ3k9Qx`, and redirects anyone who opens the short link to the original. Think of the link shorteners used in SMS campaigns, WhatsApp forwards and printed posters.

It looks simple, which is exactly why it is a favourite interview question: the interesting parts are **unique ID generation**, **very read-heavy traffic**, **caching**, **analytics at scale** and **abuse**. We follow the [interview framework](/notes/system-design/interview-framework/).

## Step 1 — Requirements

### Functional

1. Given a long URL, create a short link (optionally with a **custom alias** like `chub.in/sd-dec`).
2. Opening a short link **redirects** to the long URL.
3. Links may have an **expiry date**.
4. Owners can see **click statistics** (total clicks, by day, by country, by referrer).

Out of scope: editing the destination after creation (we will mention it), user management details, a full analytics dashboard UI.

### Non-functional

- **Very low redirect latency** (users are waiting): p99 under ~50 ms server-side.
- **Highly available redirects** (a broken short link on a printed poster cannot be fixed): 99.99%.
- **Short codes must be unique** and **not easily guessable** for private links.
- **Durable**: a link, once created, must work for years.
- **Read-heavy**: around 100 redirects per link creation.
- Analytics can be **eventually consistent** (a few minutes behind is fine).

## Step 2 — Estimation

| Quantity | Estimate |
| --- | --- |
| New links | 100 million / month ≈ **40/s** average, ~200/s peak |
| Redirects (100:1) | ≈ **4,000/s** average, ~20,000/s peak |
| Record size | ~500 bytes (code, URL up to ~2 KB but usually short, owner, timestamps) |
| Storage | 100 M × 500 B = 50 GB/month → ~600 GB/year → **~3 TB in 5 years** |
| Click events | 4,000/s × ~200 B ≈ 0.8 MB/s ≈ **70 GB/day** of raw events |
| Cache | Hot links are a small fraction; tens of GB of cache covers most traffic |

**Key length**: with 62 characters (`a–z`, `A–Z`, `0–9`):

| Length | Combinations |
| --- | --- |
| 6 | 62⁶ ≈ 56.8 billion |
| 7 | 62⁷ ≈ 3.5 trillion |

At 1.2 billion links per year, 7 characters lasts for thousands of years and leaves room for random, sparse codes.

**What the numbers tell us**: writes are easy; redirects need caching and horizontal scaling; storage reaches terabytes (plan for a horizontally scalable store); click events are a separate, much bigger write stream that must not slow down redirects.

## Step 3 — API

```text
POST   /v1/links
       Authorization: Bearer …           Idempotency-Key: …
       {"long_url": "https://…", "custom_alias": "sd-dec", "expires_at": "2027-03-31T23:59:59Z"}
       → 201 {"code": "aZ3k9Qx", "short_url": "https://chub.in/aZ3k9Qx"}

GET    /{code}                    → 302 Found, Location: https://…   (or 404 / 410 Gone if expired)

GET    /v1/links/{code}/stats?from=…&to=…
       → {"total": 18234, "by_day": […], "by_country": {…}, "by_referrer": {…}}

DELETE /v1/links/{code}           → 204 (owner only)
```

Notes: link creation is authenticated and **rate-limited** per user to stop spam ([rate limiting](/notes/system-design/rate-limiting/)); the idempotency key prevents duplicate links when a client retries ([idempotency](/notes/system-design/idempotency/)).

## Step 4 — Data model

```text
links
  code         VARCHAR(16)  PRIMARY KEY     -- the lookup key for every redirect
  long_url     TEXT         NOT NULL
  owner_id     BIGINT
  created_at   TIMESTAMP
  expires_at   TIMESTAMP    NULL
  is_active    BOOLEAN                       -- for takedowns of abusive links

click_events (append-only, in an analytics store — not the links database)
  code, clicked_at, country, device, referrer, ip_hash
```

Access pattern: almost every query is **"get `long_url` by `code`"** — a pure key-value lookup. That fits PostgreSQL with replicas for a long time, and later a horizontally scalable key-value or wide-column store (DynamoDB, Cassandra) — or PostgreSQL sharded by `code`. Choose based on team skills and growth; both are defensible ([SQL vs NoSQL](/notes/system-design/sql-vs-nosql/)).

## Step 5 — High-level design

```text
                         ┌──────────────── write path ────────────────┐
 Creator ─► LB ─► Link API ─► ID allocator (ranges) ─► Links DB (primary) ─┐
                                                                           │ replication
 Visitor ─► CDN/edge ─► LB ─► Redirect service ─► Redis cache ─(miss)─► Links DB replicas
                                     │
                                     └─(async, never blocks)─► Kafka "clicks" ─► Stream processor ─► Analytics store
                                                                                       (ClickHouse / BigQuery)
 Owner ─► Stats API ─► Analytics store
```

The **redirect path** and the **creation path** are separate services: redirects are 100× more frequent and must stay fast and available even if creation or analytics are having problems.

### The redirect flow

1. `GET /aZ3k9Qx` reaches a redirect server.
2. Look up `aZ3k9Qx` in **Redis** — a hit takes about a millisecond.
3. On a miss, read from a database **replica**, then cache it (with a TTL).
4. Check `is_active` and `expires_at`.
5. Publish a click event **asynchronously** (fire-and-forget to a local buffer that sends to Kafka).
6. Respond `302 Found` with `Location: <long_url>`.

## Step 6 — Deep dives

### Deep dive 1: generating unique short codes

| Option | How | Pros | Cons |
| --- | --- | --- | --- |
| **Hash the URL** (MD5/SHA → take 7 chars) | `base62(sha256(url))[:7]` | No coordination | Collisions must be checked and resolved; the same URL always gives the same code (bad for per-user links and stats) |
| **Random code + uniqueness check** | Generate 7 random base-62 chars, insert with a unique constraint, retry on conflict | Codes are unguessable; simple | One extra check per insert; collision chance grows slowly as the space fills (tiny at 7 chars) |
| **Counter + base 62** | A unique, increasing integer converted to base 62 | Never collides; compact | A single counter is a bottleneck and single point of failure; sequential codes are guessable |
| **Counter ranges** | Each server reserves a block of IDs (e.g. 1,000 at a time) from a coordinator (a database sequence, ZooKeeper, etcd) | No per-request coordination; no collisions | Gaps when a server dies with unused IDs (harmless); still sequential within ranges |
| **Snowflake-style IDs** | Timestamp + machine ID + sequence, per server | Fully distributed | Longer codes (64-bit → 11 base-62 chars) |

Base-62 encoding:

```python
ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"


def to_base62(number: int) -> str:
    if number == 0:
        return ALPHABET[0]
    digits = []
    while number:
        number, remainder = divmod(number, 62)
        digits.append(ALPHABET[remainder])
    return "".join(reversed(digits))


def from_base62(code: str) -> int:
    number = 0
    for char in code:
        number = number * 62 + ALPHABET.index(char)
    return number


print(to_base62(125_000_000_000))   # a 7-character code
```

A range allocator using a database sequence (each API server keeps its current block in memory):

```python
class RangeAllocator:
    def __init__(self, db, block_size: int = 1000):
        self.db, self.block_size = db, block_size
        self.next_id, self.end = 0, 0

    def next(self) -> int:
        if self.next_id >= self.end:
            # one database round trip per 1,000 links: each nextval() hands out a new block number
            start = self.db.execute("SELECT nextval('link_id_blocks')").fetchone()[0] * self.block_size
            self.next_id, self.end = start, start + self.block_size
        value = self.next_id
        self.next_id += 1
        return value
```

**Recommended answer**: counter ranges + base 62 for public links, giving short, collision-free codes. If guessability matters (private documents), either use random 8–10 character codes with a unique constraint, or **scramble** the counter with a reversible permutation (a format-preserving encryption or multiply-by-a-large-prime-mod-62ⁿ bijection) so consecutive IDs look unrelated.

**Custom aliases**: insert with the unique constraint on `code`; if taken, return `409 Conflict`. Reserve a blocklist (`admin`, `login`, offensive words) and keep aliases in the same namespace as generated codes (or prefix generated codes so they can never clash).

### Deep dive 2: 301 or 302 redirect?

| | 301 Moved Permanently | 302 Found (or 307) |
| --- | --- | --- |
| Browser caching | Browsers cache it; later clicks may skip our servers entirely | Every click comes to us |
| Server load | Lower | Higher |
| Analytics | Misses repeat clicks | Counts every click |
| Changing or disabling the link later | Cached browsers keep the old destination | Takes effect immediately |

Most commercial shorteners use **302** because **analytics and control** (disabling malicious links) matter more than saving requests. Use `Cache-Control` headers deliberately; a CDN can still cache 302 responses for a short time to absorb a viral link.

### Deep dive 3: caching and hot links

- **Cache-aside** in Redis keyed by code, with a TTL of hours ([caching](/notes/system-design/caching/)). Redirect traffic is extremely skewed, so the hit ratio is high (often 90%+).
- **Negative caching**: cache "not found" for a short time so bots scanning random codes do not hammer the database.
- **Viral links** (one link on a news site or a cricket-score push notification): the cache absorbs them; add an **in-process LRU cache** in each redirect server for the very hottest codes, and let the **CDN** cache redirects for a few seconds.
- **Invalidation**: when a link is deleted or taken down, delete the cache entry and purge the CDN.

### Deep dive 4: storage and scaling

- Start with PostgreSQL (primary + read replicas), `code` as the primary key. 3 TB over five years is manageable on one well-sized primary with replicas for reads — and most reads hit the cache anyway.
- When needed, **shard by `code`** (hash of code → shard via consistent hashing or a fixed number of logical slots) ([sharding and consistent hashing](/notes/system-design/sharding-and-consistent-hashing/)). Redirects carry the code, so every lookup hits exactly one shard.
- "All links of a user" (for the dashboard) is a secondary access pattern: keep a separate `links_by_owner` table or index, possibly in another store.
- Replicate across availability zones; back up with point-in-time recovery ([disaster recovery](/notes/system-design/disaster-recovery/)).

### Deep dive 5: click analytics without slowing redirects

Writing a database row per click (4,000–20,000/s) in the redirect path would add latency and load. Instead:

```text
 Redirect server ─► in-memory buffer ─► Kafka topic "clicks" (partitioned by code)
                                              │
                         Stream processor (Flink / Kafka Streams / a consumer group)
                         ├─► aggregates per code per minute → analytics DB (ClickHouse, Druid, BigQuery)
                         └─► raw events → object storage (data lake) for later reprocessing
```

- The redirect never waits for analytics. If Kafka is briefly unavailable, buffer locally and drop the oldest events if the buffer fills — losing a few clicks is acceptable; failing redirects is not.
- Pre-aggregate (clicks per code per minute per country), because the stats API needs aggregates, not raw rows.
- Hash or truncate IP addresses for privacy.
- Deduplicate bot traffic and filter known crawlers.

### Deep dive 6: abuse and safety

Short links hide their destination, which attracts phishing and malware.

- Check new URLs against **safe-browsing blocklists** and your own reputation data, asynchronously re-scan existing links, and support fast **takedown** (`is_active = false` + cache purge).
- **Rate limit** link creation per user, per IP and per domain; require verified accounts for high volumes.
- Optional **interstitial preview page** for suspicious links.
- Prevent **open-redirect** abuse of your own domain, and never allow `javascript:` or `data:` URLs.

### Deep dive 7: expiry

- Check `expires_at` on every redirect (cheap, from the cached record) and return `410 Gone`.
- A background job archives or deletes expired links in batches; the cache TTL should not exceed the remaining lifetime.
- Decide whether expired codes can be **reused** — usually no, because old printed material would suddenly point somewhere else.

## Step 7 — Failures and bottlenecks

| Failure | Effect | Mitigation |
| --- | --- | --- |
| Redis down | All lookups hit the database | Replicas can absorb a while; Redis with replicas and automatic failover; in-process caches for the hottest links |
| Primary database down | No new links; redirects continue from replicas and cache | Automatic failover; creation API returns a clear error and clients retry with idempotency keys |
| Kafka down | Click events lost or delayed | Local buffering; redirects unaffected |
| ID coordinator down | Servers finish their current blocks; then creation stalls | Larger blocks, a highly available sequence, or switch to random codes as a fallback |
| A zone or region outage | Partial or full outage | Multi-zone deployment; for 99.99%, a second region serving redirects from replicated data |

Monitoring: redirect p99 latency and error rate (the main SLIs), cache hit ratio, replica lag, Kafka consumer lag, link creation rate (spikes may mean spam).

## Interview questions to practise

**1. How would you generate short codes, and why?**
Compare hashing, random codes with a uniqueness check, a global counter, counter ranges, and Snowflake IDs; choose counter ranges with base-62 encoding for collision-free short codes without per-request coordination, adding scrambling or random codes where guessability matters, and a unique constraint for custom aliases.

**2. 301 or 302 — which would you return?**
Usually 302 (or 307): every click reaches the service, so analytics are complete and links can be disabled or changed immediately. 301 reduces load but browsers cache it, losing repeat clicks and control.

**3. How do you handle 20,000 redirects per second with low latency?**
Stateless redirect servers behind a load balancer, a Redis cache with a high hit ratio, in-process caches for hot codes, database replicas for misses, negative caching for unknown codes, optional short CDN caching, and analytics published asynchronously.

**4. How do you collect click analytics without slowing redirects?**
Publish click events asynchronously to a log such as Kafka; aggregate them with a stream processor into an analytics database; store raw events in object storage; tolerate small losses rather than blocking redirects.

**5. How do you prevent abuse?**
Rate limits and verification for link creation, safe-browsing and reputation checks at creation and periodically, fast takedown with cache purging, blocking dangerous URL schemes, and optional warning pages for suspicious destinations.

## Key takeaways

- Separate the hot, read-heavy redirect path from creation and analytics.
- Use collision-free ID generation (counter ranges + base 62), with scrambling or random codes when needed.
- Cache aggressively, including negative results, and plan for viral links.
- Send analytics through a stream; never let them slow redirects.
- Prefer 302 for control and analytics; design for abuse and takedowns from day one.

**Next:** a real-time problem — [design a chat application](/notes/system-design/design-chat-app/).
