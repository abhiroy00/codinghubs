---
title: Availability and Scalability
description: What "highly available" and "scalable" really mean — the nines and downtime budgets, availability maths for chains and redundancy, failure domains, vertical vs horizontal scaling, the scale cube, percentiles and capacity planning.
---

## The idea in one sentence

**Availability is how much of the time a system is up and working for its users; scalability is how well the system can handle more load by adding resources.**

They are related but different. A system can be scalable and still go down often; a system can almost never go down and still collapse the day traffic doubles. Good designs plan for both — and put real numbers on each.

## A real-life picture: a metro line

- **Availability:** is the metro running when you reach the station? If trains stop for 30 minutes every day, the line is unreliable however fast the trains are.
- **Scalability:** on a festival day, ridership triples. A scalable metro adds more trains, longer trains, more frequent trains — and the station entrances, ticket gates and platforms must handle the crowd too. One narrow entrance (a **bottleneck**) limits the whole line, however many trains you add.

## Part 1 — Availability

### Measuring it: the "nines"

Availability is usually written as a percentage of time the service works correctly:

**Availability = uptime ÷ (uptime + downtime)**

| Availability | Downtime per year | Per month (30 days) | Per week |
| --- | --- | --- | --- |
| 99% ("two nines") | 3.65 days | 7.2 hours | 1.68 hours |
| 99.9% ("three nines") | 8.76 hours | 43.2 minutes | 10.1 minutes |
| 99.95% | 4.38 hours | 21.6 minutes | 5 minutes |
| 99.99% ("four nines") | 52.6 minutes | 4.32 minutes | 1 minute |
| 99.999% ("five nines") | 5.26 minutes | 25.9 seconds | 6 seconds |

Each extra nine cuts the allowed downtime **tenfold** — and usually costs a lot more engineering effort and money. At four nines, a single 10-minute incident uses up more than two months' budget. At five nines, there is not even time for a human to notice a problem and react; failover must be fully automatic.

**Pick the target the business needs.** An internal reporting dashboard might be fine at 99.5%. A payment API might need 99.99%. A college project needs no target at all.

### MTBF and MTTR

Two numbers explain availability:

- **MTBF** — mean time between failures: how long things usually work before breaking.
- **MTTR** — mean time to recovery: how long it takes to get back up.

**Availability = MTBF ÷ (MTBF + MTTR)**

Example: a server fails on average once every 1,000 hours and takes 1 hour to replace → 1,000 ÷ 1,001 ≈ **99.9%**. If automation cuts recovery to 6 minutes (0.1 hour) → 1,000 ÷ 1,000.1 ≈ **99.99%**.

The lesson: **you raise availability as much by recovering fast as by failing less.** Automatic failover, fast rollbacks and good alerting attack MTTR, and are usually cheaper than making hardware never fail.

### Availability of chained components

If a request needs components A **and** B **and** C, all must work. Availabilities **multiply**:

```text
Load balancer (99.99%) → App (99.9%) → Database (99.9%)
Total = 0.9999 × 0.999 × 0.999 ≈ 0.9979 → about 99.8%
```

Every dependency you add in series **lowers** availability. A request that touches ten services, each 99.9% available, is only about 99.0% available overall. This is one hidden cost of very fine-grained microservices.

### Availability with redundancy

If you have two independent copies and need **either** one, the system fails only when both fail:

**Availability = 1 − (1 − a)ⁿ** for n independent copies, each with availability a.

- One server at 99%: 99% available.
- Two servers at 99% each: 1 − (0.01 × 0.01) = **99.99%**.
- Three servers: 1 − 0.01³ = **99.9999%**.

Redundancy is the main tool for availability. But the formula assumes the copies fail **independently**. Two servers in the same rack, on the same power supply, running the same buggy release, do **not** fail independently. That brings us to failure domains.

### Failure domains

A failure domain is anything whose failure takes down everything inside it:

| Failure domain | Example failure | Defence |
| --- | --- | --- |
| Process | Crash, memory leak | Run several processes; restart automatically |
| Server | Hardware failure | Several servers behind a load balancer |
| Rack | Power or switch failure | Spread across racks (cloud providers do this for you) |
| Availability zone (a data centre or group of them) | Power, cooling or network loss | Spread servers and database replicas across 2–3 zones |
| Region | Major disaster, region-wide service failure | Multi-region deployment and disaster recovery (Module 7) |
| Software release | A bad deploy | Gradual rollouts, canaries, fast rollback |
| Dependency | A third-party API or DNS provider fails | Timeouts, fallbacks, second providers for critical services |

The standard production baseline in the cloud is: **every tier spread across at least two (better three) availability zones**, with automatic failover.

### Design techniques for high availability

1. **Remove single points of failure** — anything with only one copy (one load balancer, one database, one NAT gateway, one DNS provider).
2. **Redundancy plus automatic failover** — copies alone are not enough; switching to them must be automatic and tested.
3. **Health checks** to detect failures quickly ([load balancing](/notes/system-design/load-balancing/)).
4. **Graceful degradation** — when part of the system fails, keep the core working. If recommendations are down, show the product page without them. If search is slow, show cached popular results.
5. **Timeouts, retries with backoff, circuit breakers** so one slow dependency does not take everything down (Module 7).
6. **Safe deployments** — rolling, canary and blue-green releases with instant rollback. Bad deploys cause a large share of real outages.
7. **Load shedding** — under extreme load, reject some requests quickly (with a clear "try again" message) instead of letting everything slow down and fail.

### Availability vs reliability vs durability

- **Availability:** can I use it right now?
- **Reliability:** does it do the right thing, consistently? (A system that is "up" but returns wrong results is available but not reliable.)
- **Durability:** once data is saved, will it still be there later? (Object stores advertise very high durability, such as "eleven nines", by keeping many copies across facilities — a different promise from availability.)

## Part 2 — Scalability

### Vertical scaling (scale up)

Give a machine more resources: more CPU cores, more memory, faster disks.

| Pros | Cons |
| --- | --- |
| No code changes | A hard ceiling — the biggest machine available |
| No distributed-system complexity | Cost grows faster than capacity at the high end |
| Great for databases at moderate scale | Still a single point of failure |
| | Upgrading often means a restart |

### Horizontal scaling (scale out)

Add more machines and spread the work across them.

| Pros | Cons |
| --- | --- |
| Almost unlimited growth | Needs load balancing and stateless services |
| Built-in redundancy | Data must be partitioned or replicated — hard for databases |
| Can use cheap, standard machines | More moving parts, harder debugging |
| Scale up and down with demand (elasticity) | Network calls between machines add latency and failure modes |

In practice, teams **scale stateless tiers horizontally from the start** and **scale databases vertically for as long as reasonable**, then add read replicas, caching, and eventually sharding.

### The scale cube: three ways to scale out

A useful model describes three directions:

| Axis | What you do | Example |
| --- | --- | --- |
| **X — clone** | Run identical copies behind a load balancer | 20 identical API servers |
| **Y — split by function** | Separate the system into services by responsibility | Users, orders, payments, search as separate services (Module 5) |
| **Z — split by data** | Each copy handles a subset of the data | Users A–M on shard 1, N–Z on shard 2; or customers by region (Module 4) |

Most large systems use all three.

### What makes a system scale (or not)

- **Statelessness.** Servers that keep no user state locally can be cloned freely.
- **Asynchronous work.** Moving slow tasks onto queues keeps request paths short and smooths spikes (Module 6).
- **Caching and CDNs.** The cheapest capacity is the request you never have to serve.
- **Partitioning data.** Eventually one database cannot take all writes; data must be split.
- **Avoiding shared bottlenecks.** A single lock, a single counter row everyone updates, a single queue consumer — each caps the whole system no matter how many servers you add.

### Latency and throughput — and why averages lie

- **Throughput:** how many requests per second the system handles.
- **Latency:** how long one request takes.

Always measure latency as **percentiles**, not averages:

- **p50 (median):** half of requests are faster than this.
- **p95 / p99:** 95% / 99% of requests are faster; the rest are the slow "tail".

If p50 is 80 ms but p99 is 2 seconds, one user in a hundred waits two seconds — and a page that makes 20 backend calls will hit that slow tail very often. Targets are therefore written like **"p99 < 300 ms at 5,000 requests per second"**.

Latency also rises sharply as a server approaches full utilisation: at 50% CPU requests rarely wait; near 90–100%, queues form and latency explodes. That is why capacity plans leave headroom rather than running servers at 95%.

### Elasticity and auto-scaling

Elasticity means capacity follows demand automatically — scaling out for the evening peak and back in at night to save money. It works well for stateless tiers; databases and caches are much harder to scale elastically, so they are usually sized for the peak.

## Capacity planning: a worked example

An exam-results website expects **2 million students** to check results within the **first hour** after release — a classic spike.

1. **Peak rate:** assume most traffic arrives in the first 10 minutes: 2,000,000 ÷ 600 s ≈ **3,300 requests per second**, each student refreshing a few times → plan for **10,000 requests per second**.
2. **Make most requests cheap:** results never change once published. Pre-render each result and serve it from a cache or CDN. The database is touched once per result, ideally before the release.
3. **App servers:** if each server handles 1,000 requests/second from cache, you need 10, plus redundancy across zones → about **15**, pre-scaled *before* the release time (auto-scaling reacts too slowly to an instant spike).
4. **Protect the core:** rate-limit per client, add a queue/waiting page if load exceeds capacity, and serve a lightweight static page rather than failing.
5. **Test it:** load-test at 2× the expected peak in advance.

This is how scalability and availability work together: **cache, pre-scale for known spikes, degrade gracefully, and test**.

## Load testing

You do not know a system's capacity until you measure it. Tools like **k6**, **Locust**, **JMeter** or **wrk** generate traffic so you can find:

- the requests per second at which latency targets break,
- the first component to saturate (CPU, database connections, a lock, network),
- how the system behaves *beyond* its limit — slowing gracefully or collapsing.

## Common mistakes

- **Promising "five nines"** without automatic failover, multi-zone redundancy and the budget to match.
- **Counting redundancy that is not independent** — two replicas in the same zone, or the same bad release on every server.
- **Forgetting dependencies in the availability maths** — your 99.99% service calling a 99.5% service is not 99.99%.
- **Looking only at average latency.**
- **Scaling the wrong tier** — adding app servers when the database is the bottleneck just adds more pressure on the database.
- **Relying on auto-scaling for sudden, predictable spikes** (sales, results, live events) instead of pre-scaling.

## Interview questions to practise

**1. What does 99.99% availability allow per month, and what does it take to achieve?**
About 4.3 minutes of downtime per month. It requires no single points of failure, multi-zone redundancy with automatic failover, fast detection and recovery, safe deploys with quick rollback, and dependencies that are at least as available (or isolated with fallbacks).

**2. A request passes through four components, each 99.9% available. What is the overall availability?**
0.999⁴ ≈ 0.996, about 99.6% — roughly 2.9 hours of downtime a month. Components in series multiply, so each added dependency lowers availability.

**3. Vertical vs horizontal scaling — which would you use for a web tier and which for a database?**
Web tier: horizontal — stateless servers behind a load balancer, easy to add and remove. Database: vertical first (simpler, keeps strong consistency), then read replicas and caching, and only later sharding when writes or data size outgrow one machine.

**4. Why measure p99 latency instead of average?**
Averages hide the slow tail. A small percentage of very slow requests can ruin user experience — especially when one page triggers many backend calls, making it likely that at least one hits the tail.

**5. How do you improve availability without buying more reliable hardware?**
Reduce MTTR: automatic failover, health checks, fast rollback, good alerting, runbooks; add redundancy across independent failure domains; design graceful degradation so partial failures do not become total ones.

## Key takeaways

- Availability = uptime share; each extra "nine" cuts allowed downtime tenfold.
- Availability = MTBF ÷ (MTBF + MTTR): fast recovery matters as much as fewer failures.
- Series dependencies multiply availability down; independent redundancy multiplies failure probability down.
- Spread every tier across failure domains (zones, eventually regions) with automatic failover.
- Scale stateless tiers horizontally; scale data carefully (vertical → replicas and cache → sharding); measure with percentiles and capacity tests.

**Next:** all of this data has to live somewhere. Continue with [storage](/notes/system-design/storage/) — RAID, and block, file and object storage.
