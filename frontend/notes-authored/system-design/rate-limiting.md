---
title: Rate Limiting
description: Rate limiting from first principles — why limit, what to key on, the fixed window, sliding log, sliding window counter, token bucket and leaky bucket algorithms with code, distributed limits in Redis with atomic Lua scripts, HTTP 429 and rate-limit headers, where to enforce limits, and how to design a rate limiter in an interview.
---

## The idea in one sentence

**Rate limiting caps how many requests a client may make in a period of time — for example 100 requests per minute per user — and rejects or delays the excess, so that no single client, bug or attacker can overload the system or take more than its fair share.**

## A real-life picture: the ATM and the metro gate

- Your bank lets you withdraw at most ₹50,000 per day from an ATM, and only a few PIN attempts before the card is blocked. That protects you from thieves, and the bank from running out of cash.
- At a metro station during rush hour, the gates let people through one at a time. The platform never becomes dangerously crowded; people wait a little at the gate instead.

The first is a **quota** (a limit per period); the second is **flow control** (smoothing the rate). Rate limiters do both.

## Why rate limit?

| Reason | Example |
| --- | --- |
| **Protect availability** | A buggy mobile app release that retries in a tight loop must not take down the API for everyone |
| **Security** | Stop brute-force login, OTP and password-reset attempts; slow down scraping and credential stuffing |
| **Fairness** | One heavy user or partner cannot use all the capacity |
| **Cost control** | Each AI mentor question costs money for model tokens; free users get 20 per day (Module 12) |
| **Business tiers** | Free API keys: 1,000 calls/day; paid: 100,000 |
| **Protect downstream systems** | Sending SMS through a provider that allows 50 messages per second |

## What do you limit by? (the key)

| Key | Good for | Watch out for |
| --- | --- | --- |
| **User ID** | Logged-in users | Needs authentication first |
| **API key / client ID** | Partner and developer APIs | Keys can be shared or leaked |
| **IP address** | Anonymous endpoints (login, signup) | Many users share one IP (college Wi-Fi, mobile carrier NAT); attackers rotate IPs |
| **Endpoint + key** | Stricter limits on expensive or sensitive routes | More counters |
| **Tenant / organisation** | B2B SaaS fairness | One big tenant needs custom limits |
| **Global** | Protecting a fragile resource | Does not stop one client from using it all |

Real systems combine several: login gets 5 attempts per 15 minutes per account **and** 20 per minute per IP; the general API gets 100 per minute per user; and a global limit protects the SMS provider.

## The algorithms

### 1. Fixed window counter

Count requests in fixed time slots (12:00:00–12:00:59, 12:01:00–12:01:59…). Reject when the count exceeds the limit.

```text
 limit 100/min
 window 12:00 ──────────── count 100 (full) │ window 12:01 ──── count resets to 0
```

- ✔ Very simple: one counter per key per window (`INCR` + `EXPIRE` in Redis).
- ✘ **Boundary burst**: 100 requests at 12:00:59 and another 100 at 12:01:00 means 200 requests in 2 seconds, double the intended rate.

### 2. Sliding window log

Store the timestamp of every request; on each request, drop timestamps older than the window and count the rest.

- ✔ Exact.
- ✘ Memory grows with the limit (store up to N timestamps per key), so it is expensive for high limits.

### 3. Sliding window counter (approximation)

Keep counters for the current and previous fixed windows, and weight the previous one by how much of it still overlaps the sliding window:

```text
 estimated count = current_window_count + previous_window_count × (1 − elapsed_fraction_of_current_window)

 example: limit 100/min, 15 s into the current minute
 previous minute had 80, current has 30 → 30 + 80 × 0.75 = 90 → allowed
```

- ✔ Two counters per key; smooths the boundary problem very well (it assumes the previous window's requests were evenly spread).
- Used widely, for example by Cloudflare.

### 4. Token bucket

A bucket holds up to **B tokens** (the burst size) and is refilled at **R tokens per second**. Each request takes one token; with no token, the request is rejected.

```text
   refill R tokens/second
          │
          ▼
   ┌─────────────┐  capacity B
   │ ● ● ● ● ●   │
   └──────┬──────┘
          │ each request removes 1 token (or is rejected if empty)
```

- ✔ Allows **short bursts** (up to B) while enforcing a long-run average rate (R) — which matches real user behaviour (a page load fires 10 API calls at once, then nothing).
- ✔ Only two values per key: token count and last refill time.
- Used by AWS API Gateway, Stripe and many others.

### 5. Leaky bucket

Requests enter a queue (the bucket) and **leave at a constant rate**, like water dripping from a hole. When the queue is full, new requests are dropped.

- ✔ Produces a perfectly smooth output rate — ideal in front of something that needs steady traffic (an SMS provider, a legacy system).
- ✘ Adds queueing delay; bursts are delayed rather than served immediately.
- Nginx's `limit_req` is based on the leaky bucket idea.

### Comparison

| Algorithm | Memory per key | Bursts | Accuracy | Typical use |
| --- | --- | --- | --- | --- |
| Fixed window | 1 counter | Up to 2× at the boundary | Low | Simple quotas (per day) |
| Sliding log | N timestamps | Exact | Exact | Low limits needing precision (login attempts) |
| Sliding window counter | 2 counters | Smoothed | Good approximation | General API limits |
| Token bucket | 2 values | Allowed up to B | Good | APIs where short bursts are normal |
| Leaky bucket | A queue | Smoothed into a steady flow | Good | Shaping traffic to a fixed-rate downstream |

## Token bucket in Python (single process)

```python
import time


class TokenBucket:
    def __init__(self, rate_per_second: float, capacity: int):
        self.rate = rate_per_second
        self.capacity = capacity
        self.tokens = float(capacity)
        self.updated = time.monotonic()

    def allow(self, cost: float = 1.0) -> bool:
        now = time.monotonic()
        self.tokens = min(self.capacity, self.tokens + (now - self.updated) * self.rate)
        self.updated = now
        if self.tokens >= cost:
            self.tokens -= cost
            return True
        return False


bucket = TokenBucket(rate_per_second=2, capacity=10)     # 120 per minute on average, bursts of 10
print([bucket.allow() for _ in range(12)])               # ten True, then False, False
```

The `cost` parameter lets expensive operations use more tokens: a big export might cost 10 and a simple read 1. For AI features, the cost can be the number of tokens the model used.

## Distributed rate limiting

With 10 API servers, a limit kept in each server's memory allows 10× the intended rate, and a user hitting different servers is barely limited. Counters must be **shared** — usually in Redis.

The trap is a **race condition**: two servers each read "99", both allow, and both write "100". The check and the update must be **atomic**. In Redis, use a Lua script, which runs atomically:

```python
import time

import redis

r = redis.Redis()

TOKEN_BUCKET = r.register_script("""
local key      = KEYS[1]
local rate     = tonumber(ARGV[1])      -- tokens per second
local capacity = tonumber(ARGV[2])
local now      = tonumber(ARGV[3])      -- seconds, with fractions
local cost     = tonumber(ARGV[4])

local state   = redis.call('HMGET', key, 'tokens', 'updated')
local tokens  = tonumber(state[1]) or capacity
local updated = tonumber(state[2]) or now

tokens = math.min(capacity, tokens + math.max(0, now - updated) * rate)
local allowed = 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
end

redis.call('HSET', key, 'tokens', tokens, 'updated', now)
redis.call('EXPIRE', key, math.ceil(capacity / rate) * 2)   -- idle buckets disappear
return {allowed, tostring(tokens)}
""")


def allow(user_id: int, rate: float = 2.0, capacity: int = 10, cost: int = 1) -> tuple[bool, float]:
    allowed, remaining = TOKEN_BUCKET(keys=[f"rl:{user_id}"], args=[rate, capacity, time.time(), cost])
    return bool(allowed), float(remaining)
```

Points to note:

- Passing `now` from app servers assumes their clocks roughly agree; alternatively use Redis's own `TIME` command inside the script.
- **Expire idle keys** so memory does not grow forever.
- One Redis call per request adds about 1 ms. At very high scale, use **local pre-aggregation** (each server takes small batches of tokens from Redis) or accept approximate limits.
- **Decide what happens when Redis is down.** Usually **fail open** (allow the request) for general API limits, so the limiter does not cause an outage, but **fail closed** for security limits such as OTP attempts.

A fixed-window counter, for comparison, needs no script — `INCR` is already atomic:

```python
def allow_fixed_window(user_id: int, limit: int = 100, window_seconds: int = 60) -> bool:
    window = int(time.time() // window_seconds)
    key = f"rl:fw:{user_id}:{window}"
    pipe = r.pipeline()
    pipe.incr(key)
    pipe.expire(key, window_seconds * 2)
    count, _ = pipe.execute()
    return count <= limit
```

## Telling clients they are limited

Return **HTTP 429 Too Many Requests**, with headers that let well-behaved clients slow down:

```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json
Retry-After: 12
RateLimit-Limit: 100
RateLimit-Remaining: 0
RateLimit-Reset: 12

{"error": "rate_limited", "detail": "Too many requests. Try again in 12 seconds."}
```

- `Retry-After` is standard; the `RateLimit-*` headers follow an IETF draft (many APIs use `X-RateLimit-*` variants).
- Include the remaining quota on **successful** responses too, so clients can pace themselves.
- Client SDKs should respect `Retry-After` and back off with jitter.
- For login and OTP endpoints, avoid revealing exactly how the limit works to attackers. A generic message and a growing lockout period work better.

## Hard limits, soft limits and throttling

- **Hard limit**: reject beyond the limit (429).
- **Soft limit**: allow a little beyond it, but log and alert, or charge overage (paid API tiers).
- **Throttling / delaying**: queue the request and process it slower instead of rejecting it (leaky bucket, `limit_req` with `burst` and no `nodelay`).
- **Degrading**: over the limit, serve cached or lower-quality responses — for example a smaller, cheaper AI model after the daily quota (Module 12).

## Where to enforce limits

```text
 Client ─► CDN/WAF ─► Load balancer ─► API gateway ─► Service ─► Downstream provider
           IP floods,   connection     per user/key/    per business     per provider
           bots         limits         route limits     action (OTP,     limit (SMS 50/s)
                                                        AI questions)
```

- **Edge (CDN, WAF)**: crude but cheap protection against floods and bots before traffic reaches you.
- **API gateway**: standard per-user and per-route limits ([API gateway](/notes/system-design/api-gateway/)).
- **Inside services**: limits that need business context ("5 OTP sends per phone number per hour", "20 AI mentor questions per student per day").
- **Before calling downstream providers**: respect their limits, usually with a queue and a leaky bucket.

Rate limiting is not a full defence against large distributed attacks (DDoS). Those need network-level protection from a CDN or cloud provider.

## Designing a rate limiter (interview walk-through)

1. **Requirements**: what is limited (per user, IP, key)? Which rules and limits? Hard or soft? How accurate must it be? Latency budget (a few ms)? Scale (requests/s, number of keys)? Behaviour when the limiter fails?
2. **Placement**: in the gateway or as middleware, with a shared store.
3. **Algorithm**: token bucket (bursts allowed) or sliding window counter (smooth), justified.
4. **Storage**: Redis (in-memory, atomic Lua, TTL); shard keys across a Redis cluster by key hash.
5. **Rules**: kept in configuration (`route`, `key type`, `rate`, `burst`), cached in each limiter instance and reloaded on change.
6. **Responses**: 429 with `Retry-After` and quota headers.
7. **Failure handling**: fail open or closed per rule; timeouts on Redis calls.
8. **Scale and latency**: Redis pipelining, local caches for hot keys, approximate counting for very high traffic, multi-region strategy (per-region limits or eventual synchronisation).
9. **Monitoring**: counts of allowed and rejected requests per rule, top limited keys, Redis latency.

## Common mistakes

- **Per-server in-memory limits** in a multi-server deployment.
- **Non-atomic read-then-write** on shared counters.
- **IP-only limits** that block an entire college network behind one NAT address.
- **No `Retry-After`**, so clients retry immediately and make things worse.
- **Limiter failure taking the API down** (blocking every request when Redis is unreachable) for non-security limits.
- **Same limit for every endpoint** — a cheap read and an expensive export are not equal.
- **Never expiring keys**, slowly filling Redis memory.
- **Forgetting internal callers** (batch jobs, retries) that hit your own limits.

## Interview questions to practise

**1. Compare the token bucket and the sliding window counter.**
The token bucket refills at a steady rate up to a capacity, allowing short bursts while enforcing an average rate, using two values per key. The sliding window counter estimates requests in the last window by weighting the previous fixed window, smoothing boundary bursts with two counters. Pick the token bucket when bursts are normal, and sliding windows for smooth, steady quotas.

**2. What is wrong with a fixed window counter?**
Bursts at window boundaries: a client can send the full limit at the end of one window and again at the start of the next, up to twice the intended rate in a short time.

**3. How do you implement rate limiting across 20 API servers?**
Keep counters in a shared fast store such as Redis, keyed by user or route, and make check-and-update atomic with `INCR` or a Lua script; set TTLs on keys; decide fail-open or fail-closed per rule; and cut latency with pipelining or local token batches.

**4. How should an API respond when a client is rate limited?**
HTTP 429 with a `Retry-After` header and quota information (limit, remaining, reset), plus a clear error body. Clients should back off with jitter.

**5. How would you protect an OTP endpoint?**
Several limits: per phone number (e.g. 3 sends per 10 minutes, 10 per day), per IP and per device, with failed verification attempts limited per OTP and exponential lockouts; fail closed if the limiter store is unavailable, plus monitoring for abuse patterns and cost.

## Key takeaways

- Rate limiting protects availability, security, fairness and cost.
- Choose the key carefully (user, key, IP, route), and combine several limits.
- Fixed window is simple but bursty; sliding windows smooth; the token bucket allows controlled bursts; the leaky bucket shapes output.
- Distributed limits need a shared store and atomic updates (Redis + Lua), with TTLs and a fail-open or fail-closed decision.
- Respond with 429 and `Retry-After`, and enforce limits at the edge, gateway, services and before providers.

**Next:** making retries safe so that "try again" never means "charge twice" — [idempotency](/notes/system-design/idempotency/).
