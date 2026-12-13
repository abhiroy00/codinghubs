---
title: Database Replication
description: Keeping copies of data on several servers — primary-replica, synchronous vs asynchronous replication, replication lag and read-your-writes, failover, multi-leader and leaderless (quorum) replication, with PostgreSQL examples.
---

## The idea in one sentence

**Replication means keeping copies of the same data on several database servers, so the system survives a server failure, can serve more reads, and can place data closer to users.**

A single database server is a single point of failure: if it dies, the application stops, and if its disk is lost, so is the data. Replication is the first and most important step towards a reliable data layer.

## A real-life picture: the head office and branch notebooks

A company's head office keeps the master ledger. Every evening — or every few seconds, if they hurry — clerks copy new entries into notebooks at each branch. Customers can **read** their balance at any branch, but all **changes** go through head office. If head office burns down, the most up-to-date branch notebook becomes the new master ledger.

The catch: if a customer deposits money at head office and immediately checks a branch notebook that has not been updated yet, they will see the old balance. That is **replication lag** — the central difficulty of replication.

## Why replicate?

| Goal | How replication helps |
| --- | --- |
| **High availability** | If the primary fails, a replica takes over. |
| **Read scaling** | Spread read queries across several replicas. |
| **Lower latency** | Place replicas in regions near users for faster reads. |
| **Isolation of heavy work** | Run reports, analytics and backups on a replica instead of the primary. |
| **Durability** | Data exists on more than one machine (but replication is **not** a backup — see below). |

## 1. Single-leader (primary–replica) replication

The most common setup, used by PostgreSQL, MySQL, SQL Server, MongoDB replica sets and Redis.

```text
                    writes + reads
   App ────────────────────────────► Primary (leader)
    │                                    │  replication stream (WAL / binlog)
    │ reads                    ┌─────────┼─────────┐
    └─────────────────────────►│ Replica 1  Replica 2  Replica 3 (followers)
                               └───────────────────────────────┘
```

- **All writes go to the primary.**
- The primary records every change in its log and **streams it to the replicas**, which apply the changes in the same order.
- **Reads** can go to the primary or to replicas.

Because one server decides the order of all writes, there are **no write conflicts** — the reason this model is so popular.

### How changes are sent

| Method | What is shipped | Notes |
| --- | --- | --- |
| Statement-based | The SQL statements themselves | Fragile: functions like `now()` or `random()` may produce different results on replicas |
| Physical / WAL shipping | The exact byte-level changes from the write-ahead log | PostgreSQL streaming replication; replicas are exact copies, same version required |
| Logical / row-based | "Row X in table Y changed from A to B" | MySQL row-based binlog, PostgreSQL logical replication; can replicate selected tables, across versions, into other systems |
| Change data capture (CDC) | Logical changes published as events | Debezium → Kafka → search indexes, caches, warehouses |

### Synchronous vs asynchronous replication

This is the most important replication decision.

| | Asynchronous | Synchronous | Semi-synchronous |
| --- | --- | --- | --- |
| When does the primary confirm a commit? | Immediately after writing locally | Only after replica(s) have also received/stored the change | After **at least one** replica confirms |
| Write latency | Lowest | Higher (waits for the network round trip to a replica) | Moderate |
| Data loss if the primary dies | **Possible** — changes not yet sent are lost | None (for confirmed commits) | None, as long as the confirming replica survives |
| If a replica is slow or down | No effect on writes | Writes slow down or stop | Falls back to another replica, or to async |

Most production systems use **asynchronous** replication for speed, sometimes with **one synchronous or semi-synchronous replica** in another availability zone to guarantee no committed data is lost. Managed services describe this as "Multi-AZ" deployments.

## 2. Replication lag and the problems it causes

With asynchronous replication, a replica can be **behind** the primary — usually by milliseconds, but by seconds or minutes under heavy load, network issues or long-running queries on the replica. Reading from a lagging replica creates visible bugs:

### Problem 1: read-your-writes

A user updates their profile picture (write → primary), the page reloads, and the read goes to a replica that has not received the change yet. **The user sees their old picture** and thinks the update failed.

Fixes:
- Read **data the user just changed** from the primary (e.g. for a few seconds after a write, or always for the user's own profile).
- Track the **log position** (PostgreSQL LSN) of the user's last write and only read from replicas that have caught up to it.
- Route the user's session to the primary for a short window after any write.

### Problem 2: monotonic reads

A user refreshes twice. The first read hits an up-to-date replica (sees a new comment); the second hits a lagging replica (the comment disappears). Time appears to go backwards.

Fix: route each user consistently to the **same replica** (for example by hashing the user ID), so their view only moves forward.

### Problem 3: consistent prefix

In a chat, the answer appears before the question, because the two messages were replicated through different paths. Fix: keep causally related writes in the same partition/order, or use systems that preserve order.

**Design rule:** decide, per screen and per query, whether stale data is acceptable. A product listing can come from a replica; a checkout page or "my account" page after an update should read from the primary.

### Monitoring lag in PostgreSQL

```sql
-- On the primary: how far behind is each replica?
SELECT client_addr, state, sync_state,
       write_lag, flush_lag, replay_lag
FROM pg_stat_replication;

-- On a replica: how old is the last change it applied?
SELECT now() - pg_last_xact_replay_timestamp() AS replication_delay;
```

Alert when lag grows beyond what your application tolerates, and take lagging replicas out of the read pool.

## 3. Failover: replacing a failed primary

When the primary fails:

1. **Detect** the failure (health checks and timeouts — see [clustering](/notes/system-design/clustering/)).
2. **Choose** the replica with the most recent data.
3. **Promote** it to primary.
4. **Reconfigure** other replicas to follow the new primary.
5. **Redirect** the application — via a DNS name, virtual IP or proxy that always points at the current primary.
6. **Fence the old primary** so that, if it comes back, it does not keep accepting writes (preventing split brain).

Risks:
- With asynchronous replication, the newest writes on the old primary **may be lost**. Some may even have been visible to users already.
- **False failovers** during brief network blips cause unnecessary disruption.
- **Split brain** if two servers both believe they are primary.

Tools such as **Patroni** (PostgreSQL), **Orchestrator** (MySQL), MongoDB replica sets and managed services (RDS Multi-AZ, Cloud SQL HA) automate failover. **Test it regularly** — a failover nobody has practised usually goes wrong.

## 4. Multi-leader replication

Several nodes accept writes — typically **one leader per region** — and replicate changes to each other.

```text
   Users in India ──► Leader (Mumbai) ◄──── replication ────► Leader (Frankfurt) ◄── Users in Europe
```

- **Benefits:** low write latency for users everywhere; each region keeps working if the link between regions fails.
- **The big problem: write conflicts.** Two users edit the same record in different regions at the same time. Which change wins?

Conflict-handling strategies:

| Strategy | How | Downside |
| --- | --- | --- |
| Last write wins (LWW) | Keep the change with the latest timestamp | Silently loses the other change; clocks are never perfectly in sync |
| Merge | Combine changes (e.g. union of two sets of tags) | Only works for some data types |
| CRDTs | Data types designed to merge automatically (counters, sets, text) | Specialised; not for all data |
| Application resolution | Store both versions and let code or the user decide | More work, but nothing is lost |
| Avoid conflicts | Route all writes for a given record to its "home" region | Loses some of the benefit |

Collaborative tools (offline-first mobile apps, Google-Docs-style editors) are also multi-leader systems: each device accepts writes and syncs later. Multi-leader replication is powerful but complex; avoid it unless low-latency writes in several regions are a real requirement.

## 5. Leaderless replication (Dynamo-style)

No leader at all. Clients (or a coordinator node) send writes to **several replicas in parallel**, and read from several replicas too. Used by Cassandra, ScyllaDB, Riak and the original Amazon Dynamo.

- Data has **N** replicas. A write succeeds when **W** replicas confirm; a read asks **R** replicas.
- If **R + W > N**, reads overlap with the latest write (see [NoSQL databases](/notes/system-design/nosql-databases/)).
- Mechanisms keep replicas converging:
  - **Read repair** — if a read sees replicas with different versions, it updates the stale ones.
  - **Hinted handoff** — if a replica is down, another node keeps the write temporarily and hands it over when the replica returns.
  - **Anti-entropy** — background processes compare replicas (using hash trees) and fix differences.

**Benefits:** no failover step — losing a node just means fewer replicas answer; very high availability for writes. **Costs:** concurrent writes can still conflict; consistency is tunable but more subtle to reason about.

## Comparing the three models

| | Single-leader | Multi-leader | Leaderless |
| --- | --- | --- | --- |
| Who accepts writes | One primary | Several leaders | Any replica (quorum) |
| Write conflicts | None | Yes — must be resolved | Possible — resolved by versions/timestamps |
| Failover needed | Yes | Per region | No |
| Write latency for distant users | High | Low | Low–medium |
| Complexity | Lowest | Highest | Medium–high |
| Examples | PostgreSQL, MySQL, MongoDB, Redis | Multi-region MySQL setups, CouchDB, offline-first apps | Cassandra, ScyllaDB, Riak, DynamoDB internally |

## Replication is not a backup

Replication copies **everything**, immediately — including mistakes. If someone runs `DELETE FROM orders` without a `WHERE` clause, every replica deletes the orders within milliseconds. You still need **point-in-time backups** (base backups plus archived WAL/binlogs) to restore the database to the moment before the mistake. Some teams also keep a **delayed replica** (for example, one hour behind) as a quick safety net.

## A worked design example

A learning platform with a PostgreSQL database: 500 writes/second, 8,000 reads/second at peak, users mostly in India.

1. **Primary** in availability zone A; **one synchronous standby** in zone B for zero-data-loss failover (managed Multi-AZ).
2. **Two asynchronous read replicas** in zones B and C serving course pages, catalogues and dashboards — together with a Redis cache, they absorb most of the 8,000 reads/second.
3. **Read-your-writes:** after a student submits an assignment or updates their profile, their next reads for that data go to the primary for a short window.
4. **Analytics** run on a separate replica (or a warehouse fed by CDC), never on the primary.
5. **Backups:** daily base backups plus continuous WAL archiving to object storage in another region; restores tested monthly.
6. **Monitoring:** replication lag alerts at 5 seconds; lagging replicas removed from the read pool automatically.

## Common mistakes

- **Sending all reads to replicas** without considering read-your-writes, causing "my change disappeared" bugs.
- **Ignoring replication lag** until a heavy report or bulk import pushes it to minutes.
- **Assuming failover is lossless** with asynchronous replication.
- **Never testing failover**, and discovering during an outage that the app cached the old primary's address.
- **Treating replicas as backups.**
- **Multi-leader "because it sounds more available"** without a conflict strategy.

## Interview questions to practise

**1. Synchronous vs asynchronous replication — trade-offs?**
Synchronous: the primary waits for replicas before confirming, so no committed data is lost on failover, but writes are slower and can stall if replicas are slow. Asynchronous: fast writes and no dependency on replicas, but replicas lag and recent writes can be lost on failover. Many systems use one synchronous standby plus asynchronous read replicas.

**2. A user updates their profile but sees the old version. Why, and how do you fix it?**
The read went to an asynchronous replica that had not yet applied the write. Fix with read-your-writes: read the user's own recently changed data from the primary (for a time window, or until replicas pass the write's log position), or route that session to the primary briefly.

**3. What happens during a database failover, and what can go wrong?**
Failure detection, choosing and promoting the most up-to-date replica, repointing other replicas and clients, and fencing the old primary. Risks: losing unreplicated writes, false failovers from network blips, split brain, and clients that keep connecting to the old primary.

**4. When would you use multi-leader replication?**
When users in several regions need low-latency writes, or devices must work offline and sync later. You must handle write conflicts — with last-write-wins, merging, CRDTs or application-level resolution — so avoid it unless the requirement is real.

**5. How does a leaderless database keep replicas consistent?**
Quorum reads and writes (R + W > N), plus read repair, hinted handoff and background anti-entropy that compares replicas and fixes differences.

## Key takeaways

- Replication keeps copies of data for availability, read scaling, lower latency and isolation of heavy work.
- Single-leader replication is the default: one writer, no conflicts, replicas for reads and failover.
- Synchronous replication avoids data loss at a latency cost; asynchronous is fast but lags and can lose recent writes.
- Replication lag breaks read-your-writes, monotonic reads and ordering — design reads deliberately.
- Multi-leader and leaderless models trade simplicity for availability and latency, and must handle conflicts.
- Replication is not a backup.

**Next:** making each database server fast — [indexes and normalisation](/notes/system-design/indexes-and-normalization/).
