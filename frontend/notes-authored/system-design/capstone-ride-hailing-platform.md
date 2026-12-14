---
title: "Capstone: Design and Build a Ride-Hailing Platform with AI"
description: The course capstone project brief — design and build a scaled-down ride-hailing platform with real-time driver tracking, geospatial matching without double booking, a trip state machine, idempotent payments, notifications, reliability patterns, an AI support assistant and an AI trip-insights feature, with milestones, deliverables, a design document template, load and failure tests, and a grading rubric.
---

## The project in one sentence

**You will design, build, test and present a scaled-down ride-hailing platform — riders request rides, nearby drivers are matched in real time, both see live locations, trips move through a strict state machine, payments are idempotent — and add two AI features (a grounded support assistant and an AI insights feature) with proper guardrails, evaluation and cost controls.**

This capstone pulls together the whole course: networking and APIs, caching and databases, distributed consistency, event-driven architecture, messaging and real-time, reliability, security, the interview case study for [ride-hailing](/notes/system-design/design-ride-hailing/), and the AI modules. Read that case study first — this brief turns it into a project.

## What "done" looks like

By the end you will have:

1. A **design document** (8–15 pages) explaining requirements, estimates, architecture, data model, key decisions and trade-offs.
2. A **working system** running locally with Docker Compose (no paid infrastructure needed).
3. **Load and failure test results** with graphs or tables.
4. Two **AI features** with an evaluation report.
5. A **15-minute presentation** and demo, defended like a system design interview.

Teams of 2–4 are recommended; solo work is fine with a reduced scope (marked *core* below).

## Scope

### Core features (everyone)

| Area | Requirement | Course notes |
| --- | --- | --- |
| Accounts | Rider and driver sign-up/login with tokens; roles enforced on the server | [OAuth 2.0 and OpenID Connect](/notes/system-design/oauth2-and-openid-connect/) |
| Driver locations | Drivers send location every 3–5 s; latest positions kept in memory with expiry | [Geohashing and quadtrees](/notes/system-design/geohashing-and-quadtrees/) |
| Nearby drivers | Rider sees available drivers within a radius | Redis GEO or H3/geohash cells |
| Ride request and matching | Offer to best candidates with timeouts; **no double booking** | [Transactions](/notes/system-design/transactions/) |
| Trip state machine | requested → accepted → arrived → in progress → completed/cancelled, with guarded transitions | [Design ride-hailing](/notes/system-design/design-ride-hailing/) |
| Live tracking | Rider sees the driver move during pickup and trip | [WebSockets and SSE](/notes/system-design/long-polling-websockets-sse/) |
| Fares | Upfront fare estimate stored with the trip | — |
| Payments (simulated) | Charge on completion with an **idempotency key**; webhook-style confirmation; retries safe | [Idempotency](/notes/system-design/idempotency/) |
| Events | Trip events published through an **outbox** to a broker; at least two consumers (receipts, analytics) | [Event-driven architecture](/notes/system-design/event-driven-architecture/) |
| Reliability | Timeouts, retries with backoff, a circuit breaker around the payment and AI providers, rate limits on the API | [Circuit breaker](/notes/system-design/circuit-breaker/), [Rate limiting](/notes/system-design/rate-limiting/) |
| Observability | Structured logs with request IDs, basic metrics (latency, errors, match time) | [SLA, SLO and SLI](/notes/system-design/sla-slo-sli/) |

### AI features (everyone: pick both)

**AI feature 1 — Support assistant (grounded and safe).** Riders and drivers ask questions ("Why was I charged a cancellation fee?", "How do I update my vehicle documents?"). The assistant:

- answers from an **approved policy knowledge base** with citations ([retrieval-augmented generation](/notes/system-design/retrieval-augmented-generation/)),
- uses **tools scoped to the logged-in user** to look up their trips and payments,
- **proposes** refunds or fee reversals computed by a policy engine, for **human approval**,
- hands off to a human with a summary when unsure ([design AI customer support](/notes/system-design/design-ai-customer-support/); reuse your [Module 12 lab](/notes/system-design/lab-ai-support-assistant/)).

**AI feature 2 — Choose one insights feature:**

| Option | Description | Watch out for |
| --- | --- | --- |
| **Trip summary and receipt explanation** | After each trip, generate a short plain-language receipt explanation ("Your fare included a 1.2× surge because…") from structured trip data | Numbers must come from data, not the model; validate them |
| **Demand insight for operations** | Each hour, summarise demand vs supply by zone from event data and suggest where drivers are needed | Aggregations in code; the model writes the narrative; label it as advisory |
| **Driver feedback triage** | Classify rider comments (safety, cleanliness, route, behaviour), escalate safety issues immediately | Safety cases must never be missed: high-recall rules + human review |

All AI features must run through a single **AI gateway module** with quotas, logging of tokens and cost, timeouts and a fallback ([AI gateway and model routing](/notes/system-design/ai-gateway-and-model-routing/)), and must work in a **free practice mode** (a fake model or a small local model) so the project costs nothing to run.

### Stretch goals (choose any for extra credit)

- Surge pricing per hexagon from live supply and demand.
- Batched matching (assign several riders at once to minimise total pickup time).
- Multi-city partitioning: separate live indexes and trip shards per city.
- Driver earnings ledger with event sourcing ([event sourcing](/notes/system-design/event-sourcing/)).
- mTLS between two internal services ([SSL, TLS and mTLS](/notes/system-design/ssl-tls-mtls/)).
- A mobile client (React Native/Expo) for riders.

## Suggested architecture

```text
 Rider web / app ─┐                                     ┌─► Live location index (Redis GEO, TTL per driver)
 Driver simulator ┼─► Nginx (TLS, rate limits) ─► API ──┼─► PostgreSQL: users, trips (state machine), payments, outbox
 Ops dashboard ───┘   WebSocket/SSE gateway ◄───────────┤
                                                        ├─► Matching worker (offers, timeouts, atomic assignment)
                                                        ├─► Outbox relay ─► Kafka/Redpanda or Redis Streams ─► consumers:
                                                        │                     receipts · analytics · AI insights
                                                        ├─► Payment simulator (webhooks, random failures)
                                                        └─► AI gateway module ─► model (practice mode / optional hosted)
                                                                             └─► policy KB (pgvector + full text)
```

A modular monolith plus workers is a perfectly good answer ([monoliths and microservices](/notes/system-design/monoliths-and-microservices/)) — justify any service you split out.

**Suggested stack** (free and open source): Python (FastAPI or Django) or Node.js/TypeScript; PostgreSQL with pgvector; Redis; Redpanda or Redis Streams; Nginx; a React or plain HTML front end with a map (Leaflet with OpenStreetMap tiles); k6 or Locust for load tests; Docker Compose for everything.

## The driver simulator

You will not have real drivers, so write a simulator: N virtual drivers move along random routes around a city (use a bounding box for your city), send location updates over WebSockets or HTTP, accept or decline offers with some probability and delay, and complete trips. The simulator is also your **load generator**.

```python
import asyncio
import random

import httpx

CITY = {"min_lat": 18.45, "max_lat": 18.60, "min_lon": 73.75, "max_lon": 73.95}   # a box around Pune


async def driver(driver_id: int, client: httpx.AsyncClient, token: str) -> None:
    lat = random.uniform(CITY["min_lat"], CITY["max_lat"])
    lon = random.uniform(CITY["min_lon"], CITY["max_lon"])
    heading_lat, heading_lon = random.uniform(-1, 1), random.uniform(-1, 1)
    while True:
        lat = min(max(lat + heading_lat * 0.0003, CITY["min_lat"]), CITY["max_lat"])   # ~30 m steps
        lon = min(max(lon + heading_lon * 0.0003, CITY["min_lon"]), CITY["max_lon"])
        if random.random() < 0.05:                                                     # turn sometimes
            heading_lat, heading_lon = random.uniform(-1, 1), random.uniform(-1, 1)
        await client.put("/v1/drivers/me/location", json={"lat": lat, "lon": lon},
                         headers={"Authorization": f"Bearer {token}"})
        await asyncio.sleep(4)


async def main(count: int = 500) -> None:
    async with httpx.AsyncClient(base_url="http://localhost:8000", timeout=5) as client:
        tokens = [await login_driver(client, i) for i in range(count)]     # your own login helper
        await asyncio.gather(*(driver(i, client, t) for i, t in enumerate(tokens)))
```

Extend it to listen for offers and accept them after 1–8 seconds with 80% probability.

## Milestones

| Week | Milestone | Deliverable |
| --- | --- | --- |
| 1 | **Design** | Requirements, estimates, API, data model, architecture diagram, key decisions (design doc v1) |
| 2 | **Skeleton** | Compose stack up; auth; trips table with state machine; driver locations into Redis; nearby-drivers endpoint |
| 3 | **Matching and real time** | Offers with timeouts, atomic assignment, live tracking over WebSockets/SSE, simulator |
| 4 | **Payments and events** | Payment simulator with webhooks and idempotency, outbox relay, two consumers |
| 5 | **Reliability and AI feature 1** | Timeouts, retries, circuit breaker, rate limits; support assistant with KB, scoped tools, approvals, handoff |
| 6 | **AI feature 2, testing and report** | Insights feature, evaluation suite, load and failure tests, design doc v2, presentation |

Review each milestone with a peer or mentor using the [mock interview rubric](/notes/system-design/lab-mock-interviews/).

## Design document template

1. **Problem and scope** — functional and non-functional requirements; what is out of scope.
2. **Estimates** — drivers, location updates per second, trips per hour, storage; what the numbers imply.
3. **API** — main endpoints and real-time channels.
4. **Data model** — tables/collections, keys, indexes, access patterns; where each piece of data lives and why.
5. **Architecture** — diagram and request flows: location update, ride request and match, trip progress, payment.
6. **Deep dives** — at least three, e.g. double-booking prevention, geospatial indexing, outbox and idempotency, live tracking at scale, AI grounding and permissions.
7. **Reliability** — failure modes table and mitigations; SLOs and what you monitor.
8. **Security** — authentication, authorisation (including object-level checks), secrets, AI guardrails.
9. **AI features** — design, prompts (versioned), evaluation method and results, cost per request and monthly estimate, guardrails.
10. **Scaling plan** — what breaks first at 10× and 100×, and how you would evolve (per-city partitioning, managed services, multi-region).
11. **Trade-offs and alternatives considered.**

## Required tests

### Correctness

- Trip state machine: every illegal transition is rejected (e.g. `completed → in_progress`).
- **Double booking**: 50 concurrent accept attempts for one driver across different trips → exactly one succeeds. 20 drivers accepting the same trip → exactly one wins.
- Payments: the same payment request sent 5 times → one charge; duplicate and out-of-order webhooks handled.
- Authorisation: a rider cannot read another rider's trip; a driver cannot complete another driver's trip; the AI assistant cannot access another user's data (include prompt-injection attempts).

### Load (report numbers)

| Scenario | Target (local machine) |
| --- | --- |
| 1,000 simulated drivers updating every 4 s (~250 updates/s) | p95 update latency < 50 ms, no errors |
| 20 ride requests per second for 5 minutes | p95 time-to-match < 10 s with enough drivers; no double bookings |
| 500 concurrent live-tracking connections | updates delivered within 1 s |

Use k6 or Locust plus your simulator; include graphs or tables and explain the bottlenecks you found.

### Failure injection

| Failure | Expected behaviour |
| --- | --- |
| Kill the matching worker mid-offer | Trips remain consistent; matching resumes from stored state |
| Stop Redis for 30 s | Clear errors or degraded mode; system recovers when Redis returns; driver positions rebuilt from new updates |
| Payment simulator returns errors 50% of the time | Retries with backoff; breaker opens; trips still complete; payments settle later with no duplicates |
| Stop the broker | Outbox accumulates; consumers catch up afterwards; no lost events |
| AI provider timeout | Assistant falls back or hands off; the rest of the app is unaffected |

## AI evaluation requirements

For each AI feature, include ([AI evaluation and monitoring](/notes/system-design/ai-evaluation-and-monitoring/)):

- An evaluation set of **at least 30 cases** (normal, edge, not covered, adversarial).
- Code-based checks (citations valid, numbers match data, schema valid) and a rubric for open-ended quality (LLM judge or human review).
- **Security cases**: cross-account data requests, injected instructions in user messages and in KB documents, attempts to trigger refunds.
- Cost per request and an estimate for 10,000 daily users; latency (time to first token, total).
- A short write-up of failures found and fixes made.

## Grading rubric

| Area | Weight | Excellent looks like |
| --- | --- | --- |
| **Design document** | 20% | Clear requirements and estimates that drive decisions; thoughtful trade-offs and alternatives |
| **Core functionality** | 20% | End-to-end flow works: request, match, track, complete, pay |
| **Consistency and correctness** | 15% | No double booking under concurrency; guarded state machine; idempotent payments; outbox events |
| **Real time and scale** | 10% | Smooth live tracking; load test results with bottleneck analysis |
| **Reliability and security** | 10% | Failure tests pass; timeouts, breakers, rate limits; object-level authorisation everywhere |
| **AI features** | 15% | Grounded, permission-safe, evaluated, cost-measured, with guardrails and graceful fallback |
| **Presentation and defence** | 10% | Clear demo; confident answers to "why" and "what if it fails" questions |

## Presentation format (15 minutes + questions)

1. Problem and requirements (2 min).
2. Architecture walkthrough with one request traced end to end (4 min).
3. Live demo: request a ride, match, live tracking, completion, payment, support assistant handling a fee question (5 min).
4. Results: load tests, failure tests, AI evaluation and cost (3 min).
5. What breaks at 100× and what you would build next (1 min).

Expect interviewer-style questions: "What happens if two drivers accept at the same moment?", "Your payment webhook arrives twice — show me the code path", "How would you run this in five cities?", "What stops the assistant from refunding someone else's trip?", "What is your cost per ride for the AI features?"

## Common pitfalls

- **Writing every location update to PostgreSQL** — the database melts; use Redis with TTLs and stream history separately.
- **Check-then-update matching** without atomic conditional updates or locks — double bookings appear under load.
- **Publishing events outside the transaction** — lost or phantom events; use the outbox.
- **Payment retries without idempotency keys.**
- **Letting the AI compute fares or refunds** — numbers must come from code and data.
- **No free practice mode** for AI — the project should run without paid keys.
- **Splitting into many microservices** before the core flow works.
- **Skipping the failure tests** — they are where most of the learning happens.

## How this prepares you for interviews

After this project, you can answer the ride-hailing question — and most other system design questions — from **experience**: you will have measured location throughput, debugged a race condition in matching, watched an outbox recover after a broker outage, and seen an AI assistant refuse an injected instruction because its tools could not do the harmful thing. Put the project on your CV and GitHub with the design document and test results; walk interviewers through one deep dive in detail.

## Key takeaways

- The capstone integrates the whole course: geospatial indexing, consistency, real time, events, reliability, security and AI.
- Get the core flow correct under concurrency before adding features.
- Prove behaviour with correctness, load and failure tests — and report real numbers.
- AI features must be grounded, permission-safe, evaluated, cost-controlled and able to fail gracefully.
- Defend every decision with requirements, numbers and trade-offs — exactly what a system design interview asks of you.

**Congratulations on completing System Design with AI.** Revisit the [interview framework](/notes/system-design/interview-framework/) and the [mock interview lab](/notes/system-design/lab-mock-interviews/) as you prepare for interviews, and keep building.
