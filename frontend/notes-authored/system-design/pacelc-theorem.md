---
title: The PACELC Theorem
description: CAP's missing half — even with no failures, replicated systems trade latency against consistency. PACELC explained, how real databases are classified (PA/EL, PC/EC), the spectrum of consistency models, and how to choose with real latency numbers.
---

## The idea in one sentence

**PACELC says: if there is a Partition, a distributed system must choose between Availability and Consistency (that part is CAP); Else — when everything is working normally — it must still choose between Latency and Consistency.**

The name is read as **"P-A-C, E-L-C"**: **P**artition → **A** or **C**; **E**lse → **L** or **C**. It was proposed by Daniel Abadi (2010, published 2012) because CAP only describes behaviour during failures, while the trade-off engineers feel **every single day** is between being fast and being perfectly consistent.

## A real-life picture: confirming with every branch

Back to the bank with several branches holding copies of accounts. Even when all phone lines work perfectly:

- **Option 1 (consistency):** before confirming any deposit, the clerk phones every other branch and waits until each has written it down. Every branch always agrees — but every deposit takes as long as the slowest phone call.
- **Option 2 (low latency):** the clerk confirms immediately and lets the other branches update a moment later. Customers are served fast — but for a short while, another branch might show the old balance.

There is no partition here; everything works. The trade-off still exists. That is the **ELC** half of PACELC.

## Why consistency costs latency

To guarantee that every read sees the latest write, a write must reach enough replicas — and a read must check enough replicas — **before** answering. Every one of those steps is a network round trip, and round trips cost time:

| Where the replicas are | Typical round trip | Cost of waiting for one replica |
| --- | --- | --- |
| Same availability zone | ~0.1–0.5 ms | Negligible |
| Different zones, same region | ~1–2 ms | Small |
| Mumbai ↔ Singapore | ~50–70 ms | Noticeable |
| Mumbai ↔ Frankfurt | ~110–150 ms | Large |
| Mumbai ↔ US East | ~200–250 ms | Very large |

A strongly consistent write that must be confirmed by replicas on three continents cannot finish faster than the round trip to the farthest one it waits for. Light in fibre is fast, but not that fast. **Synchronous coordination across regions is the expensive part of strong consistency.**

## The four combinations

| Class | During a partition | Normal operation | What it means |
| --- | --- | --- | --- |
| **PA/EL** | Stay available | Prefer low latency | Fast and always on; eventual consistency. Designed for scale and responsiveness. |
| **PC/EC** | Stay consistent | Prefer consistency | Always correct; pays latency normally and refuses some requests during partitions. |
| **PA/EC** | Stay available | Prefer consistency | Consistent in normal times, but keeps serving (possibly stale) during partitions. |
| **PC/EL** | Stay consistent | Prefer low latency | Rare: fast and loosely consistent normally, strict only when partitioned. |

### How common systems are usually classified

These classifications describe **default or typical configurations** — most systems can be tuned in either direction.

| System | Usual class | Why |
| --- | --- | --- |
| Cassandra, ScyllaDB | PA/EL | Writes and reads to one or a few replicas by default; tunable up to quorum |
| Amazon DynamoDB | PA/EL | Eventually consistent reads by default; strongly consistent reads optional (higher cost and latency) |
| Riak | PA/EL | Dynamo-style leaderless design |
| Google Spanner | PC/EC | Synchronous, globally ordered transactions; pays latency for correctness |
| HBase, Bigtable | PC/EC | Single owner (region server) per key range; consistent reads |
| VoltDB / H-Store | PC/EC | Strictly serializable transactions |
| MongoDB | Often described as PA/EC | Reads and writes go to the primary by default (consistent), with failover availability; depends heavily on read/write concerns |
| Yahoo! PNUTS | PC/EL | The classic example of this rare combination |

## Consistency is a spectrum, not a switch

Between "perfectly consistent" and "eventually consistent" lie useful middle grounds. Each costs less latency than the one above it:

| Model | Promise | Example of what it prevents |
| --- | --- | --- |
| **Linearizable (strong)** | Every read sees the latest write, as if there were one copy | Anyone seeing an old balance after a confirmed transfer |
| **Sequential** | Everyone sees all operations in the same order (though maybe delayed) | Two users seeing events in different orders |
| **Causal** | Operations that depend on each other are seen in order | An answer appearing before its question |
| **Read-your-writes** | You always see your own updates | "I changed my photo but still see the old one" |
| **Monotonic reads** | You never see older data after seeing newer data | A comment appearing, then disappearing on refresh |
| **Eventual** | Copies converge if updates stop | Nothing during the window — only convergence later |

A practical insight: many products do not need global strong consistency. They need **read-your-writes and causal ordering for each user**, which can be provided cheaply (e.g. by routing a user's reads to the primary briefly after a write, or to a consistent replica — see [database replication](/notes/system-design/database-replication/)).

## Designing with PACELC

### Step 1: classify each operation by its cost of staleness

| Operation | Stale read harmful? | Choice |
| --- | --- | --- |
| Show a product page | No | EL — nearest replica or cache |
| Show "my orders" right after ordering | Only for this user | Read-your-writes; otherwise EL |
| Deduct wallet balance | Yes | EC — primary / quorum / transaction |
| Reserve the last seat | Yes | EC |
| Show a like count | No | EL |
| Check a just-revoked permission | Yes | EC (or short TTLs with explicit invalidation) |

### Step 2: keep strong consistency local where possible

Instead of making every operation globally consistent:

- **Home region per user or entity:** each customer's account is owned by one region; writes go there. Users near their home region get both consistency and low latency.
- **Strongly consistent core, eventually consistent edges:** the order and payment database is EC; caches, search indexes, feeds and analytics are EL copies fed by events.
- **Synchronous replication within a region, asynchronous across regions:** zones are close (a few milliseconds), so zero-data-loss failover inside a region is affordable; continents are far, so cross-region copies lag slightly and serve disaster recovery and local reads.

### Step 3: tune per request

With tunable systems, choose per call. Example in DynamoDB-style APIs: a strongly consistent read for the checkout step, an eventually consistent read (faster and cheaper) for browsing.

## A worked example: a global learning platform

Students in India, Southeast Asia and Europe. Requirements: course pages load fast everywhere; payments and certificates must be exactly right; progress tracking should never show a student losing progress.

- **Course catalogue and lesson content:** EL — served from CDN and regional read replicas/caches. A course edit appearing a minute later abroad is fine.
- **Payments and enrolments:** EC — written to a single primary region with synchronous standby in another zone. Users abroad pay ~150–250 ms extra on the payment call, which is acceptable for a rare, critical action.
- **Lesson progress:** per-user read-your-writes — writes go to the user's home region; their own reads are routed there; other systems (dashboards, analytics) read eventually consistent copies.
- **Certificates:** EC on issue; verification pages are EL copies that are only published after the issuing transaction commits, so a verifier never sees a certificate that does not exist.

## Interview questions to practise

**1. What does PACELC add to CAP?**
CAP only covers behaviour during network partitions. PACELC adds that, even when there is no partition, a replicated system trades latency against consistency, because stronger consistency requires waiting for coordination between replicas.

**2. Classify Cassandra and Spanner under PACELC.**
Cassandra is typically PA/EL — available during partitions and low-latency with eventual consistency by default (tunable). Spanner is PC/EC — it keeps strict consistency during partitions and pays coordination latency on every transaction.

**3. Why are cross-region strongly consistent writes slow?**
Each strongly consistent write must be acknowledged by replicas in other regions; the write cannot complete faster than the network round trip to those replicas — often 100–250 ms between continents.

**4. How can you give users "consistent-looking" behaviour without global strong consistency?**
Provide session guarantees: read-your-writes (route a user's reads to the primary or a caught-up replica after they write), monotonic reads (stick a user to one replica), and causal ordering for related operations — while other reads stay low-latency and eventually consistent.

**5. Give an example of choosing EL for one operation and EC for another in the same system.**
In an e-commerce app, product browsing uses eventually consistent replica/cache reads (EL) for speed; placing the order and decrementing stock use a strongly consistent transaction on the primary (EC).

## Key takeaways

- PACELC: during a **P**artition choose **A** or **C**; **E**lse choose **L**atency or **C**onsistency.
- Strong consistency costs round trips; across regions that means 100+ ms per operation.
- Classify systems by defaults (PA/EL like Cassandra, PC/EC like Spanner), but remember most are tunable.
- Consistency is a spectrum — session guarantees often give users what they need at low cost.
- Choose per operation: EC for money and scarce resources, EL for browsing, feeds and counters.

**Next:** the unit that makes changes safe — [transactions](/notes/system-design/transactions/), in depth.
