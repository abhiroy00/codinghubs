---
title: Monoliths and Microservices
description: Monoliths, modular monoliths and microservices compared in depth — what each really costs, how to find service boundaries with domain-driven design, how services communicate and own data, the distributed monolith trap, and when (and how) to migrate.
---

## The idea in one sentence

**A monolith is one application deployed as a single unit that contains all the features; microservices split the features into many small, independently deployable services that each own their data and talk over the network — and the right choice depends far more on your team and stage than on technology.**

Both are ways to organise the application tier of an [N-tier architecture](/notes/system-design/n-tier-architecture/). Neither is "modern" or "old-fashioned"; each trades one set of problems for another.

## A real-life picture: one big kitchen vs a food court

- A **monolith** is one restaurant with one big kitchen. Everyone works in the same room, shares the same fridge and can shout across to each other. Coordination is easy and food comes out fast. But when the kitchen grows to 80 cooks, they bump into each other, one fire closes the whole restaurant, and changing the menu needs everyone to agree.
- **Microservices** are a food court: separate stalls for dosa, pizza and juice, each with its own staff, fridge and opening hours. Each stall can change its menu, hire staff and close for cleaning on its own. But a customer who wants a combo meal must visit several stalls, payment and seating must be coordinated, and running 20 stalls needs far more management than one kitchen.

## The monolith

One codebase, one build, one deployable unit (which can still run as many identical copies behind a load balancer), usually one database.

```text
              ┌──────────────── Monolith (one deployable) ────────────────┐
 Clients ───► │  Accounts   Courses   Enrolment   Payments   Notifications │ ───► One database
              └────────────────────────────────────────────────────────────┘
                       (scaled by running N identical copies)
```

**Strengths**

- **Simple to build, test, deploy and debug.** One repository, one pipeline, one log stream; a stack trace shows the whole request.
- **Fast in-process calls** — a function call costs nanoseconds; a network call costs milliseconds and can fail.
- **Real ACID transactions** across all features ([transactions](/notes/system-design/transactions/)): "create order + reserve seat + record payment" is one `COMMIT`.
- **Easy refactoring** — the IDE can rename a function everywhere; moving code between modules is cheap.
- **Low operational cost** — one thing to monitor, secure and upgrade.

**Weaknesses (that appear as it grows)**

- **Coupling creep** — without discipline, every module reaches into every other's tables and classes ("big ball of mud").
- **Slow, risky deployments** — a one-line change to notifications redeploys payments too; one bad change can take down everything.
- **Team contention** — 60 developers in one codebase step on each other: merge conflicts, a shared release train, long builds and test suites.
- **Scaling is all-or-nothing** — you cannot give the video-transcoding feature more memory without giving it to everything.
- **One technology stack** for everything.
- **Failure blast radius** — a memory leak in one feature crashes the process serving all features.

## The modular monolith: the underrated middle

A **modular monolith** is still one deployable unit, but the code is divided into modules with **strict boundaries**: each module owns its tables, exposes a small public interface, and other modules may only use that interface.

```text
 ┌──────────────────────────── Modular monolith ────────────────────────────┐
 │  accounts/            courses/             enrolment/          payments/    │
 │  ├─ api.py  ◄──────── only public API used by other modules ───────►       │
 │  ├─ service.py                                                              │
 │  └─ tables: users     tables: courses      tables: enrolments  tables: payments │
 └─────────────────────────────────────────────────────────────────────────────┘
```

Rules that keep it modular:

1. A module **never reads another module's tables** — it calls that module's public API.
2. No circular dependencies between modules (tools such as import-linter for Python or ArchUnit for Java can enforce this in CI).
3. Modules can communicate with in-process events ("`PaymentCompleted`") instead of calling each other directly.

You keep the simplicity of a monolith (one deploy, real transactions, easy debugging) while getting clean boundaries — and if one module later needs to become a service, the seam already exists. For most startups and small-to-medium teams, **this is the best starting point.** (The Coding Hub platform itself is a Django modular monolith: separate apps for courses, batches, payments and certificates sharing one deployment.)

## Microservices

Each service:

- owns **one business capability** (accounts, catalogue, enrolment, payments),
- **owns its data** — its own database or schema that no other service touches,
- is **deployed independently** — on its own schedule, without coordinating with others,
- communicates over the network — synchronous APIs (REST, gRPC) or asynchronous messages and events,
- is owned by **one small team** ("you build it, you run it").

```text
              ┌──► Accounts service ───► Accounts DB
 Clients ─► API ──► Catalogue service ──► Catalogue DB (document store)
          gateway├──► Enrolment service ──► Enrolment DB
              └──► Payments service ───► Payments DB
                         │
                         └── events ──► Message broker ──► Notification service
```

**Strengths**

- **Independent deployment** — the payments team ships five times a day without waiting for anyone.
- **Team autonomy at scale** — teams own services end to end; communication overhead between teams drops.
- **Independent scaling** — run 40 copies of the catalogue service and 3 of the payments service.
- **Fault isolation** — if recommendations crash, checkout can keep working (if designed for it).
- **Technology fit** — a machine-learning service in Python, a high-throughput service in Go.

**Costs — and they are large**

| Cost | What it means in practice |
| --- | --- |
| **Network calls instead of function calls** | Latency, timeouts, retries, partial failures; every call can fail in new ways |
| **No cross-service transactions** | Sagas, the outbox pattern and eventual consistency ([distributed transactions](/notes/system-design/distributed-transactions/)) |
| **No cross-service joins** | API composition, denormalised copies, read models ([database federation](/notes/system-design/database-federation/)) |
| **Operational load** | Dozens of pipelines, deployments, dashboards, alerts, on-call rotations |
| **Observability required** | Distributed tracing, correlation IDs and central logs just to follow one request |
| **Contract management** | API versioning, backward compatibility, consumer-driven contract tests |
| **Platform needed** | Containers, orchestration (Kubernetes), service discovery, a gateway, secrets, mTLS |
| **Harder local development and testing** | Running 15 services on a laptop; end-to-end tests that are slow and flaky |

The rule of thumb: **microservices solve organisational scaling problems (many teams) at the price of technical complexity.** With one team of eight developers, you mostly pay the price without getting the benefit.

## Side-by-side comparison

| | Monolith | Modular monolith | Microservices |
| --- | --- | --- | --- |
| Deployable units | 1 | 1 | Many |
| Data | Shared database | Shared database, tables owned by modules | Database per service |
| Transactions | ACID everywhere | ACID everywhere | Local only; sagas across services |
| Calls between parts | In-process | In-process via module APIs | Network |
| Independent deploys | No | No | Yes |
| Independent scaling | No | No | Yes |
| Operational complexity | Low | Low | High |
| Best for | Prototypes, small teams | Most products up to many teams | Large organisations with many teams and a platform |

## Finding service boundaries: domain-driven design

Bad boundaries are the most expensive microservice mistake. **Domain-driven design (DDD)** gives a vocabulary:

- **Domain:** the business area (online learning).
- **Subdomains:** parts of the business — course catalogue, enrolment, payments, live classes, certificates.
- **Bounded context:** a boundary within which a model and its words have one precise meaning. "Course" in the catalogue context means title, syllabus and price; in the scheduling context, it means sessions, rooms and educators. Each context gets its **own model** instead of one giant shared `Course` class.
- **Aggregate:** a cluster of objects that must stay consistent together and is changed in one transaction (an `Order` and its `OrderLines`).

Good service boundaries usually **match bounded contexts**. Heuristics:

1. **High cohesion inside, low coupling outside** — data and rules that change together stay together.
2. **Data that must be updated atomically stays in one service.**
3. **Align with teams** (Conway's law: systems end up mirroring the communication structure of the organisation that builds them — so design teams and services together).
4. **Avoid "entity services"** (`UserService`, `ProductService` that are just CRUD wrappers over a table) — they make every business operation a chain of network calls. Prefer capability services (Enrolment, Checkout).
5. **Start bigger.** It is easier to split a service later than to merge two that were split wrongly.

## How services communicate

| Style | How | Good for | Watch out for |
| --- | --- | --- | --- |
| **Synchronous request/response** | REST/HTTP, gRPC | Queries needing an immediate answer ("is this coupon valid?") | Temporal coupling: if the callee is down, the caller fails; chains multiply latency and failure |
| **Asynchronous messaging** | Queues (commands to one consumer) | Background work, smoothing load ("generate certificate") | Eventual consistency, duplicate delivery |
| **Asynchronous events** | Publish–subscribe via a broker | Telling many services something happened (`StudentEnrolled`) | Harder to follow the flow; event schema evolution |

A healthy system uses **synchronous calls sparingly** and avoids long chains. If service A calls B, which calls C, which calls D — each with 99.9% availability — the chain's availability is about 99.6%, and its latency is the sum of all four. See [event-driven architecture](/notes/system-design/event-driven-architecture/) for the asynchronous side.

Supporting infrastructure you will meet (covered in later modules): an **API gateway** at the edge for routing, authentication and rate limiting; **service discovery** so services find each other's current addresses; **circuit breakers, timeouts and retries** against cascading failures; and **distributed tracing** to see a request across services.

## Data ownership: database per service

Each service owns its data, and **nobody else reads or writes it directly**. This is the rule that makes independent deployment possible: if three services read the `orders` table, its owner can never change the schema without coordinating with all three.

When others need the data:

- **Ask the owner** through its API.
- **Subscribe to its events** and keep a local read-only copy of just the fields you need.
- **Use a data warehouse** for cross-service reporting.

A **shared database** between services is the most common way teams build a "distributed monolith".

## The distributed monolith trap

A **distributed monolith** has all the costs of microservices and none of the benefits:

- services must be deployed **together** because of shared tables or tightly coupled APIs,
- one business request makes a **chain of synchronous calls** through many services,
- every feature needs changes in **several services and teams**,
- one service going down takes everything down.

Symptoms to watch: "we have to release these five services together", "the order service reads the payments tables", "a change to one shared library forces 30 redeploys". The cure is usually **better boundaries**, or merging services back together.

## Migrating from a monolith: the strangler fig

You rarely rewrite a monolith from scratch (big-bang rewrites famously fail). Instead, the **strangler fig pattern** (named after a vine that slowly grows around a tree) replaces it piece by piece:

```text
 Step 1:  Clients ─► Proxy ─► Monolith (everything)

 Step 2:  Clients ─► Proxy ─┬─► Monolith (everything except notifications)
                            └─► Notification service        (/notifications/* routed here)

 Step 3:  Clients ─► Proxy ─┬─► Monolith (smaller)
                            ├─► Notification service
                            └─► Catalogue service
```

1. **Put a routing layer (proxy or gateway) in front** of the monolith.
2. **Pick a first candidate**: a well-bounded capability with few dependencies and clear value (notifications, search, reporting) — not the core payment flow.
3. **Modularise inside the monolith first** — make the seam clean (own tables, own interface).
4. **Build the new service**, copy or sync its data, and route its traffic to it — gradually, with the ability to switch back.
5. **Remove the old code** from the monolith.
6. Repeat — and stop when the remaining monolith is no longer a problem. Many successful companies keep a large monolith with a handful of extracted services.

The [Module 5 lab](/notes/system-design/lab-monolith-to-services/) walks through exactly this.

## When to choose what

Choose (or stay with) a **monolith or modular monolith** when:

- the team is small (roughly under 20–30 engineers),
- the product is young and domain boundaries are still changing,
- you lack platform automation (CI/CD per service, containers, observability),
- strong consistency across features matters a lot.

Consider **extracting services** when:

- many teams block each other in one codebase and release train,
- one part has very different scaling, reliability or security needs (video processing, payments),
- one part needs a different technology,
- deployment frequency is limited by coordination, not by code.

**Interview tip:** in a system design interview, it is perfectly fine to draw separate services (it helps show responsibilities), but say that early on these could live in one modular deployment, and explain *why* you would split each one.

## Common mistakes

- **Starting with microservices** for a new product with a small team.
- **Splitting by technical layer** (a "database service", a "validation service") instead of business capability.
- **Too fine-grained services** ("nanoservices") — one per table or per function.
- **Shared databases** between services.
- **Long synchronous call chains** without timeouts or circuit breakers.
- **No observability** — no tracing, no correlation IDs, logs scattered across services.
- **Big-bang rewrite** instead of an incremental strangler migration.
- **Shared libraries holding business logic**, forcing lockstep upgrades.

## Interview questions to practise

**1. Monolith vs microservices — what would you choose for a new startup, and why?**
A modular monolith: one deployable with clear internal module boundaries and separate table ownership. It is cheaper to build, test, deploy and debug, keeps ACID transactions, and lets domain boundaries settle. Specific modules can be extracted later when team size or scaling needs justify it.

**2. What problems do microservices solve, and what do they cost?**
They solve organisational scaling (independent teams and deployments), independent scaling and fault isolation, and allow technology choice per service. They cost network latency and partial failure, the loss of cross-service transactions and joins, operational and observability overhead, contract management and a platform to run them.

**3. How do you decide service boundaries?**
Use domain-driven design: find bounded contexts where a model has one meaning; keep data that must change atomically together; maximise cohesion inside and minimise coupling and chatty calls between services; align services with teams; prefer business-capability services to entity CRUD services; start coarse.

**4. What is a distributed monolith and how do you recognise one?**
A system split into services that still cannot be deployed or operate independently — shared databases, lockstep releases, long synchronous call chains, and features that always require changing several services. It has microservice costs without microservice benefits.

**5. How would you migrate a large monolith to services safely?**
Use the strangler fig pattern: put a proxy in front, modularise the target capability inside the monolith, build the new service with its own data, sync data, route traffic gradually with rollback, then delete the old code — one capability at a time, starting with a low-risk, well-bounded one.

## Key takeaways

- A monolith is simple, fast and transactional; it struggles with many teams and all-or-nothing scaling.
- A modular monolith keeps monolith simplicity with clean internal boundaries — the best default for most teams.
- Microservices give independent deployment, scaling and team autonomy at a high technical and operational cost.
- Boundaries matter most: bounded contexts, atomic data together, database per service, few synchronous chains.
- Migrate incrementally with the strangler fig, and beware the distributed monolith.

**Next:** how services can cooperate without calling each other directly — [event-driven architecture](/notes/system-design/event-driven-architecture/).
