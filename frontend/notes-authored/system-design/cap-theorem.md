---
title: The CAP Theorem
description: Why a distributed data system cannot be both perfectly consistent and always available when the network splits — what C, A and P really mean, CP vs AP systems with real examples, common misconceptions, and how to use CAP in a design.
---

## The idea in one sentence

**The CAP theorem says that when a network partition splits a distributed system into groups that cannot talk to each other, the system must choose between consistency (every read sees the latest write) and availability (every request gets a non-error answer) — it cannot guarantee both.**

CAP was proposed by Eric Brewer in 2000 and proved by Seth Gilbert and Nancy Lynch in 2002. It is one of the most quoted — and most misquoted — ideas in system design. Used correctly, it forces a clear, honest question: **when the network breaks, what should my system do?**

## A real-life picture: two branch offices and a cut phone line

A company has two branch offices, each with a copy of the customer accounts. Normally they phone each other after every change to keep the copies in sync. One day the phone line is cut. A customer walks into branch A and wants to withdraw money.

Branch A has two options:

1. **Refuse** ("sorry, we can't confirm your latest balance until the line is fixed"). The data stays correct, but the customer gets no service. → **Consistency over availability (CP).**
2. **Serve** using its own copy. The customer gets service, but if they also withdrew money at branch B a minute ago, the two copies now disagree. → **Availability over consistency (AP).**

There is no third option where the branch both serves the customer and is certain its answer reflects every change made at the other branch. That is CAP.

## The three letters, precisely

### C — Consistency (linearizability)

Every read receives **the most recent write** (or an error). The whole system behaves as if there were a single copy of the data. If Asha updates her status and the update is confirmed, every later read by anyone, from any replica, sees the new status.

This is a strict, specific meaning — technically **linearizability**. It is **not** the "C" of ACID (which is about preserving rules and constraints — see [ACID and BASE](/notes/system-design/acid-and-base/)).

### A — Availability

Every request to a **non-failing node** receives a **non-error response** — without a guarantee that it contains the latest write. In CAP's formal sense, "available" means *every* working node answers, not "99.9% uptime".

### P — Partition tolerance

The system keeps operating even when the network **drops or delays messages** between nodes, splitting them into groups that cannot communicate. Partitions are not rare theory: switches fail, cables are cut, cloud zones lose connectivity, overloaded nodes stop responding to heartbeats, long garbage-collection pauses look like network failures.

## Why "pick two of three" is misleading

CAP is often taught as "choose any two of C, A and P". That framing is wrong in practice:

- In any system that runs on more than one machine and communicates over a network, **partitions will happen**. You cannot "choose" not to have them.
- So P is not optional. The real choice is: **during a partition, do you give up C or A?**
- When there is **no** partition, a well-designed system can be both consistent and available.

A "CA" system — consistent and available, but not partition tolerant — only really exists as a **single-node** system (one database server). The moment you replicate across a network, you are in CP-or-AP territory for partition time.

## CP systems: correct or nothing

During a partition, a CP system **refuses some requests** (returns errors or times out) rather than risk returning stale data or accepting conflicting writes.

```text
          Partition
   ┌───────────┐   ╳   ┌───────────┐
   │ Node 1    │       │ Node 2    │
   │ Node 3    │       │           │
   │ (majority)│       │ (minority)│
   └───────────┘       └───────────┘
   keeps serving        refuses writes (and strongly consistent reads)
```

Typically the side holding a **majority quorum** continues; the minority side stops accepting writes (see quorums in [clustering](/notes/system-design/clustering/)).

**Examples:** ZooKeeper, etcd and Consul (coordination services — correctness of configuration and locks is everything); HBase; single-primary relational databases with synchronous failover; MongoDB with majority write and read concerns; Google Spanner (which is CP but engineered so partitions are rare and short).

**Use CP when** stale or conflicting data would be harmful: financial ledgers, inventory, bookings, leader election, distributed locks, configuration.

## AP systems: always answer, reconcile later

During a partition, an AP system **keeps serving reads and writes on every side**, accepting that replicas will temporarily disagree. When the partition heals, replicas exchange updates and **resolve conflicts** (last-write-wins, merging, CRDTs, or application logic) until they converge — eventual consistency.

**Examples:** Cassandra and ScyllaDB (at low consistency levels), DynamoDB with eventually consistent reads, Riak, CouchDB, DNS, CDNs and most caches.

**Use AP when** being available matters more than perfect freshness: shopping carts, social feeds, likes and view counts, presence ("online now"), sensor data, product catalogues, DNS.

## Many systems are tunable

CAP is not always a fixed property of a product. Many databases let you choose **per operation**:

| System | More consistent setting | More available setting |
| --- | --- | --- |
| Cassandra | `QUORUM` / `ALL` reads and writes | `ONE` / `ANY` |
| DynamoDB | Strongly consistent reads | Eventually consistent reads (default, cheaper) |
| MongoDB | `writeConcern: majority`, `readConcern: majority/linearizable` | `w: 1`, reads from secondaries |
| PostgreSQL with replicas | Read from the primary, synchronous replication | Read from asynchronous replicas |

So in a design, it is more precise to say "**this operation** uses quorum reads and writes, so it is CP under partition" than "Cassandra is AP".

## Walking through a partition in detail

Three replicas of a user's profile across two availability zones. A partition isolates zone B (1 replica) from zone A (2 replicas). Asha, connected to zone B, changes her display name.

| Design | What happens to Asha's write | What other users see | After the partition heals |
| --- | --- | --- | --- |
| **CP** (majority quorum) | Rejected or times out — zone B has no majority | Old name, consistently, everywhere | Asha retries and succeeds |
| **AP** (write to any replica) | Accepted in zone B | Users in zone A see the old name; users in zone B the new one | Replicas sync; the new name wins (by timestamp/version) |

And if another user in zone A changed the *same* field meanwhile, the AP design now has a **conflict** to resolve, while the CP design never allowed it to happen.

## Common misconceptions

| Misconception | Reality |
| --- | --- |
| "Pick any two of three." | Partitions are a fact; you choose C or A **during** a partition. |
| "Our database is CA." | Only true of a single node. Replicated systems face partitions. |
| "AP means inconsistent all the time." | AP systems are usually consistent within milliseconds when the network is healthy; the trade-off bites during failures. |
| "CP means unavailable." | CP systems are fully available when there is no partition, and the majority side keeps working during one. |
| "CAP covers latency." | It does not. The everyday trade-off between consistency and latency is described by [PACELC](/notes/system-design/pacelc-theorem/). |
| "A whole product is CP or AP." | Often it is per operation, set by consistency levels. |

## Using CAP in a system design

1. **List the data** and ask, for each: during a network failure, is a stale/conflicting answer worse than no answer?
2. **Choose per data type.** Payments and stock: CP. Feeds, likes, carts, catalogue: AP.
3. **Name the mechanism.** CP: majority quorums, single leader, synchronous replication, fencing. AP: multi-replica writes, conflict resolution, read repair, anti-entropy.
4. **Design the user experience for the trade-off.** CP: clear error messages and safe retries ("payment pending, do not pay again"). AP: tolerate stale views, show "syncing…", merge conflicts sensibly.
5. **State it in one line** in interviews: "Bookings are CP — during a partition we reject writes on the minority side rather than risk double-booking; the seat map display is AP and may be a few seconds stale."

## Interview questions to practise

**1. State the CAP theorem correctly.**
In a distributed system, when a network partition occurs, you cannot guarantee both linearizable consistency and availability (every non-failing node returning a non-error response). Since partitions cannot be ruled out, the practical choice is between consistency and availability during a partition.

**2. Is a single PostgreSQL server CP, AP or CA?**
A single node has no internal network partition, so it is sometimes called CA — but it is not partition-tolerant in the sense that matters: if clients cannot reach it, it is simply unavailable. Once you add replicas and failover, you must decide whether replicas serve possibly stale reads (towards AP) or reads go to the primary (towards CP).

**3. Would you design a distributed lock service as CP or AP? Why?**
CP. A lock is useless if two clients can both hold it during a partition. Lock services like etcd and ZooKeeper use majority quorums; the minority side refuses requests.

**4. Would you design a shopping cart as CP or AP? Why?**
AP, as Amazon famously did with Dynamo. Users must always be able to add items; if two replicas diverge, merging carts (taking the union) is acceptable, and the order is checked again at checkout, which is CP.

**5. How can one database be both CP and AP?**
Through tunable consistency: the same Cassandra or DynamoDB table can use quorum/strong reads for operations needing consistency and one-replica/eventual reads for operations favouring availability and speed.

## Key takeaways

- During a network partition, a replicated system must choose consistency or availability.
- C = linearizability (latest write everywhere), A = every working node answers, P = surviving lost messages.
- Partitions are inevitable, so "CA" only describes a single node.
- CP for money, stock, locks and bookings; AP for feeds, carts, counters and catalogues.
- Many databases let you choose per operation — state the choice per data type in your designs.

**Next:** CAP only talks about failures. Most of the time the network is fine — and you still trade consistency against speed. That is [PACELC](/notes/system-design/pacelc-theorem/).
