---
title: The System Design Interview Framework
description: A step-by-step method for any system design interview — clarifying requirements, back-of-the-envelope estimation with worked numbers, API and data model design, the high-level diagram, deep dives, bottlenecks and trade-offs, time management for 45 minutes, what interviewers score, and common mistakes.
---

## The idea in one sentence

**A system design interview is a structured conversation in which you turn a vague prompt ("design WhatsApp") into a clear set of requirements, a reasonable high-level architecture and a few well-justified deep dives — and the interviewer scores your process, trade-offs and communication far more than any "correct" final diagram.**

There is no single right answer. Two strong candidates can draw different designs and both pass, because each explained **why** they chose what they chose.

## A real-life picture: the architect and the client

A family asks an architect, "Build us a house." A bad architect immediately starts drawing a three-storey villa. A good architect first asks: How many people live here? What is the budget? Is the plot in Pune or in Shimla (earthquakes, snow)? Do elderly parents need a ground-floor bedroom? Then the architect sketches the overall plan, checks it fits the plot and budget, and only then details the tricky parts: the staircase, the water tank, the foundations.

That is exactly the interview: **clarify → estimate → outline → deep dive → review**.

## The six steps

```text
 1. Requirements        (5–7 min)   what exactly are we building, for whom, at what scale?
 2. Estimation          (3–5 min)   traffic, storage, bandwidth — only the numbers that drive decisions
 3. API and data model  (5 min)     the contract and the main entities
 4. High-level design   (10 min)    boxes and arrows covering every functional requirement
 5. Deep dives          (10–15 min) the 2–3 hardest parts, with trade-offs
 6. Wrap-up             (3–5 min)   bottlenecks, failures, monitoring, what you would do next
```

The timings assume a 45-minute interview; adjust for 60 minutes by spending longer on deep dives.

## Step 1 — Clarify requirements

Never start drawing immediately. Ask questions and **write the answers down** where the interviewer can see them.

### Functional requirements: what the system does

Narrow the scope to **3–5 core features**. For "design a chat app":

- One-to-one messaging ✔
- Group chats up to 256 members ✔
- Online / last-seen status ✔
- Read receipts ✔
- Media messages? → "Let's support images by reference, but not design the media pipeline in depth."
- Voice and video calls? → "Out of scope."

Saying explicitly what is **out of scope** is a strength, not a weakness.

### Non-functional requirements: how well it does it

| Quality | Questions to ask |
| --- | --- |
| **Scale** | How many users? Daily active users? Peak vs average? Growth? |
| **Latency** | What feels fast here? (A chat message: under 300 ms end to end; a report: seconds) |
| **Availability** | Can it be down? Which parts matter most? |
| **Consistency** | Must everyone see the same data instantly, or is eventual consistency acceptable? ([CAP theorem](/notes/system-design/cap-theorem/)) |
| **Durability** | Can we ever lose data? (Messages: never. Typing indicators: who cares.) |
| **Read/write ratio** | Read-heavy (feeds, URL redirects) or write-heavy (logging, location updates)? |
| **Security and privacy** | Authentication, encryption, compliance? |
| **Geography** | One country or global? |

If the interviewer says "you decide", **state an assumption** and move on: "I'll assume 50 million daily active users, mostly in India, and that we need 99.99% availability for sending messages."

## Step 2 — Back-of-the-envelope estimation

The goal is **orders of magnitude** that change the design — not precise arithmetic. Round aggressively and say your numbers aloud.

### Useful numbers to remember

| Quantity | Approximate value |
| --- | --- |
| Seconds in a day | 86,400 ≈ **10⁵** |
| Seconds in a month | ≈ 2.5 × 10⁶ |
| 1 million requests per day | ≈ **12 requests/second** on average |
| Peak traffic | 2–5 × average (often 10× for spiky events) |
| A character (ASCII) | 1 byte; a UUID 16 bytes (36 as text); a timestamp 8 bytes |
| A typical JSON record | 0.5–2 KB |
| A compressed photo | 200 KB – 2 MB |
| One minute of 720p video | ≈ 20–40 MB (depends heavily on codec and bitrate) |
| Main memory reference | ~100 ns |
| Read 1 MB sequentially from memory | ~a few µs to tens of µs |
| SSD random read | ~16–100 µs |
| Round trip within a data centre | ~0.5 ms |
| Round trip Mumbai ↔ Singapore | ~60–70 ms; Mumbai ↔ US East ~200 ms |
| One server (modern) | Thousands to tens of thousands of simple requests/s; 100s of GB of RAM |

### A worked example: a URL shortener

- 100 million new short links per month → 100 × 10⁶ / 2.5 × 10⁶ ≈ **40 writes/s** (peak maybe 200/s).
- Read:write ratio 100:1 → **4,000 redirects/s** average, ~20,000/s at peak.
- Each record ≈ 500 bytes → 100 M × 500 B = **50 GB per month** → 600 GB per year → about **3 TB in 5 years**.
- Cache: about 350 M redirects a day (4,000/s × 86,400 s). If 20% of the links get 80% of the traffic, caching records for 20% of a day's requests needs at most 0.2 × 350 M × 500 B ≈ **35 GB**. That is an upper bound, because many requests hit the same link, and it fits in a small Redis cluster.

**Conclusions that change the design**: writes are tiny; reads are heavy and highly cacheable; storage grows to terabytes over years, so plan for sharding or a horizontally scalable store eventually.

Estimation is only useful if you **say what the numbers mean**: "4,000 reads/s is fine for a few app servers, but with 20,000 at peak I want a cache in front of the database."

## Step 3 — API and data model

### API

List the main endpoints or RPCs — just enough to make the contract clear ([REST, GraphQL and gRPC](/notes/system-design/rest-graphql-grpc/)):

```text
POST /v1/links                 {long_url, custom_alias?, expires_at?}  → {short_code, short_url}
GET  /{short_code}             → 302 redirect to the long URL
GET  /v1/links/{code}/stats    → {clicks, by_country, by_day}
```

Mention authentication, pagination, rate limits and idempotency where they matter ([idempotency](/notes/system-design/idempotency/)).

### Data model

The main entities, key fields, and **how they are accessed** — the access pattern decides the database:

```text
links:   short_code (PK) | long_url | owner_id | created_at | expires_at
clicks:  short_code | clicked_at | country | referrer      (append-only, huge → analytics store)
```

Then choose storage with a reason: "Lookups are by key only, very read-heavy, and need to scale horizontally, so a key-value or wide-column store works; PostgreSQL with replicas would also work for years at this size." ([SQL vs NoSQL](/notes/system-design/sql-vs-nosql/))

## Step 4 — High-level design

Draw the end-to-end flow covering **every functional requirement**. Start simple and add components only with a reason.

```text
 Clients ─► DNS/CDN ─► Load balancer ─► API servers (stateless) ─► Cache ─► Database
                                             │
                                             └─► Queue ─► Workers (async tasks)
```

Walk through one request at a time: "When a user creates a link, the request goes… When someone clicks a short link…". Talking through flows exposes missing pieces.

## Step 5 — Deep dives

The interviewer will often steer you ("How do you generate unique short codes?"). If not, pick the **2–3 hardest or most interesting parts** yourself. Typical deep-dive topics:

| Topic | Notes to draw on |
| --- | --- |
| Scaling reads | [Caching](/notes/system-design/caching/), [CDN](/notes/system-design/cdn/), [database replication](/notes/system-design/database-replication/) |
| Scaling writes and storage | [Sharding and consistent hashing](/notes/system-design/sharding-and-consistent-hashing/) |
| Real-time delivery | [WebSockets and SSE](/notes/system-design/long-polling-websockets-sse/), [publish–subscribe](/notes/system-design/publish-subscribe/) |
| Asynchronous work | [Message queues](/notes/system-design/message-queues/), [event-driven architecture](/notes/system-design/event-driven-architecture/) |
| Consistency and money | [Transactions](/notes/system-design/transactions/), [distributed transactions](/notes/system-design/distributed-transactions/) |
| Reliability | [Circuit breaker](/notes/system-design/circuit-breaker/), [rate limiting](/notes/system-design/rate-limiting/), [disaster recovery](/notes/system-design/disaster-recovery/) |
| Location | [Geohashing and quadtrees](/notes/system-design/geohashing-and-quadtrees/) |

For each deep dive, use the pattern: **options → trade-offs → choice → why**.

> "For unique codes I see three options: hashing the URL, a random code with a collision check, or a counter encoded in base 62. Hashing creates collisions and the same URL always maps to the same code, which breaks per-user analytics. Random codes need a uniqueness check on every write. A counter with base-62 encoding never collides; to avoid a single counter bottleneck, each server reserves ranges of 1,000 IDs. I'll choose the counter with ranges, accepting that codes are guessable in sequence — if that matters, I can shuffle the ID with a reversible bijection."

## Step 6 — Wrap-up: bottlenecks and failures

Finish by reviewing your own design like a senior engineer:

- **Single points of failure**: what if the cache, database primary or a whole zone dies?
- **Bottlenecks** at 10× scale: which component breaks first?
- **Hot keys and spikes**: a viral link, a celebrity's post, a cricket match.
- **Monitoring**: the SLIs you would watch ([SLA, SLO and SLI](/notes/system-design/sla-slo-sli/)).
- **Security and abuse**: rate limits, spam, malicious URLs.
- **What you would do next** with more time.

## What interviewers are actually scoring

| Signal | What good looks like |
| --- | --- |
| **Problem exploration** | Asks focused questions, states assumptions, defines scope |
| **Estimation** | Quick, rounded numbers that are then *used* in decisions |
| **Design** | A working end-to-end design covering requirements before details |
| **Trade-offs** | Compares options; knows costs as well as benefits; no buzzword shopping |
| **Depth** | Can go deep on at least one or two components |
| **Communication** | Thinks aloud, structures the discussion, checks in with the interviewer, responds to hints |
| **Seniority** | Considers failure, operations, cost, evolution and team impact |

Level expectations differ: a junior candidate should produce a clean working design with guidance; a senior candidate is expected to drive the conversation, find the hard problems unprompted and discuss operations and trade-offs in depth.

## Communication habits that help

- **Think aloud** — silence gives the interviewer nothing to score.
- **Write requirements and numbers** on the board; refer back to them.
- **Check in**: "Does this level of detail work, or shall I go deeper on storage?"
- **Treat hints as gifts**: "Interesting — if the cache fails, then…" is the interviewer steering you.
- **Admit uncertainty honestly** and reason about it: "I don't remember Kafka's exact limits, but partitions cap consumer parallelism, so I'd size them for…"
- **Use the right names** without hiding behind them: "a message broker such as Kafka" is better than "Kafka" with no reason.

## A reusable checklist

```text
 Requirements:  functional (3–5) · out of scope · users · DAU · peak · latency · availability ·
                consistency · durability · read/write ratio · geography
 Estimation:    QPS (avg, peak) · storage per item · total storage (1y, 5y) · bandwidth · cache size
 API:           main endpoints · auth · pagination · idempotency · rate limits
 Data:          entities · keys · access patterns · database choice and why
 Design:        clients · edge (DNS/CDN/LB) · services · data stores · async (queues) · flows walked through
 Deep dives:    2–3 hard parts · options → trade-offs → choice
 Wrap-up:       SPOFs · bottlenecks at 10× · hot keys · failures · monitoring · security · next steps
```

## Common mistakes

- **Jumping into a design** without clarifying requirements.
- **Designing for Google scale** when the stated scale is 10,000 users — or ignoring scale entirely.
- **Spending 15 minutes on estimation arithmetic** that does not influence any decision.
- **Buzzword architecture**: Kafka, Kubernetes, microservices and five databases without reasons.
- **Going deep too early** on one component while the overall design is incomplete.
- **Ignoring the interviewer's hints** or arguing instead of exploring.
- **Never mentioning trade-offs** — presenting choices as if they had no downsides.
- **Forgetting failure modes** and operations.

## Practice questions

Use the framework on these, timing yourself to 45 minutes:

1. Design a URL shortener ([case study](/notes/system-design/design-url-shortener/)).
2. Design a chat application ([case study](/notes/system-design/design-chat-app/)).
3. Design a social media news feed ([case study](/notes/system-design/design-social-feed/)).
4. Design a video streaming platform ([case study](/notes/system-design/design-video-streaming/)).
5. Design a ride-hailing service ([case study](/notes/system-design/design-ride-hailing/)).
6. Design an online judge for coding practice (hint: sandboxing, queues, autoscaling workers).
7. Design a live-class attendance system for 10,000 concurrent students.
8. Design a rate limiter as a service.
9. Design a notification system (email, SMS, push) with user preferences.
10. Design an AI mentor that answers questions about course content (Module 12).

## Key takeaways

- Follow a structure: requirements → estimation → API and data → high-level design → deep dives → wrap-up.
- Clarify scope and non-functional requirements first, and state assumptions.
- Estimate in orders of magnitude, and use the numbers to justify decisions.
- Cover the whole flow before going deep; deep-dive with options, trade-offs and a reasoned choice.
- Communicate continuously; finish with failures, bottlenecks and monitoring.

**Next:** apply the framework to the classic first problem — [design a URL shortener](/notes/system-design/design-url-shortener/).
