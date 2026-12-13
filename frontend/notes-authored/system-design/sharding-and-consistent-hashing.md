---
title: Sharding and Consistent Hashing
description: Splitting a large database across many machines — choosing a shard key, range vs hash vs directory sharding, hot spots, cross-shard queries, resharding, global IDs, and how consistent hashing with virtual nodes moves only a small share of data when machines change.
---

## The idea in one sentence

**Sharding splits one large dataset into smaller pieces (shards), each stored on a different database server, so that storage and write load are spread across many machines — and consistent hashing is a clever way of deciding which machine holds which piece so that adding or removing machines moves as little data as possible.**

Replication ([database replication](/notes/system-design/database-replication/)) copies the **same** data to several machines, which scales reads. Sharding gives each machine **different** data, which scales **writes and storage**. Large systems usually do both: each shard is itself replicated.

## A real-life picture: a city's phone directory

One phone book for a city of 20 million people would be too heavy to print and too slow to search. So it is split into volumes: A–D, E–H, I–M, and so on. Each volume is a **shard**; the first letter of the surname is the **shard key**; the rule "surnames starting with E–H are in volume 2" is the **sharding strategy**. Everyone with the same surname is in the same volume, so finding a person means opening only one volume.

But notice the problems already: a volume for surnames starting with "S" (Sharma, Singh, Shah…) might be far thicker than one for "Q" — a **hot shard**. And if a new volume is added, many pages must move.

## When you actually need sharding

Shard **late**. Before sharding, try: better indexes and queries, vertical scaling, caching, read replicas, archiving old data, and splitting databases by function ([database federation](/notes/system-design/database-federation/)). Shard when one primary can no longer handle:

- the **write rate** (tens of thousands of writes per second sustained),
- the **data size** (tens of terabytes, with indexes no longer fitting in memory),
- or operational limits (backups and restores taking too long, schema changes on huge tables too risky).

Sharding is a one-way door: it adds permanent complexity to queries, transactions, operations and code.

## Choosing the shard key

The shard key decides which shard each row lives on. It is the most important — and hardest to change — sharding decision. A good shard key has:

1. **High cardinality** — many distinct values, so data can be spread across many shards. (`country` with 200 values is poor; `user_id` with 100 million is good.)
2. **Even distribution** — no single value holds a huge share of rows or traffic.
3. **Alignment with queries** — the most frequent queries include the shard key, so each query hits **one** shard.
4. **Stability** — the value of a row's key does not change (moving a row between shards is expensive).

Example: in a learning platform, sharding **enrolments by `user_id`** means "my courses" queries hit one shard — but "all students in course 17" must ask **every** shard. Sharding by `course_id` flips that. Pick the key that matches your **dominant** query, and serve the other pattern another way (a second copy keyed differently, a search index, or an analytics store).

## Sharding strategies

### 1. Range sharding

Each shard owns a continuous range of keys: users 1–1,000,000 on shard 1, 1,000,001–2,000,000 on shard 2, or orders by date.

- ✔ Range queries are efficient ("orders from March" hits few shards).
- ✘ **Hot spots**: with time-based or auto-incrementing keys, all new writes land on the last shard.
- Used by HBase, Bigtable, MongoDB (range sharding option), CockroachDB/TiDB (automatically splitting ranges).

### 2. Hash sharding

Apply a hash function to the key, and use the hash to pick the shard.

- ✔ Spreads keys evenly, avoids sequential hot spots.
- ✘ Range queries must ask every shard (neighbouring keys are scattered).
- ✘ With the naive formula, changing the number of shards moves almost everything (see below).

### 3. Directory (lookup) sharding

A separate **lookup service** stores which shard holds each key (or each tenant): "tenant `acme` → shard 7".

- ✔ Total flexibility: move a big customer to its own shard, rebalance gradually.
- ✘ The directory is an extra component that must be fast, highly available and cached.
- Common in multi-tenant SaaS (one shard per group of customers).

### 4. Geographic sharding

Data is placed by region: Indian users' data in Mumbai, European users' data in Frankfurt. Lower latency for users and helps with data-residency laws; users moving regions need careful migration.

## The problem with `hash(key) % N`

The simplest hash sharding: `shard = hash(key) % N`, where N is the number of shards.

It works until N changes. Going from 4 shards to 5:

```text
key hash 17:  17 % 4 = 1   →   17 % 5 = 2    (moves)
key hash 22:  22 % 4 = 2   →   22 % 5 = 2    (stays)
key hash 35:  35 % 4 = 3   →   35 % 5 = 0    (moves)
```

On average, about **N ÷ (N + 1)** of all keys move — going from 4 to 5 shards moves around **80%** of the data. For a cache, that means a near-total miss storm; for a database, moving most of the data while serving traffic. We need a scheme where adding one machine moves only about **1 ÷ (N + 1)** of the keys. That scheme is consistent hashing.

## Consistent hashing

### The ring

Imagine the full range of a hash function (say 0 to 2³² − 1) bent into a **circle**.

1. Hash each **server's** name to a position on the ring.
2. Hash each **key** to a position on the ring.
3. A key belongs to the **first server found by moving clockwise** from the key's position.

```text
                    0
             Server A (pos 10)
          ●                     ● key k1 (pos 25) → goes clockwise to Server B
    Server D (pos 85)              Server B (pos 40)
          ●                     ●
              key k2 (pos 70) → goes clockwise to Server D
                  Server C (pos 60)
```

### Adding or removing a server

- **Add server E between B and C:** only the keys between B and E (which used to go to C) now go to E. Everything else stays put.
- **Remove server B:** only B's keys move — to the next server clockwise (C).

On average, adding or removing one of N servers moves only about **1/N of the keys**. That is the whole point.

### Virtual nodes: fixing uneven load

With only a few servers, their random positions can leave one server owning a huge arc of the ring. The fix: give each physical server **many positions** on the ring — **virtual nodes** (for example, 100–200 each: `A#1`, `A#2`, …). With many small arcs per server:

- load evens out statistically,
- when a server leaves, its keys spread across **all** remaining servers instead of dumping onto one neighbour,
- bigger machines can get more virtual nodes (weighting).

### Replication on the ring

To keep N copies, store each key on the **first N distinct physical servers** clockwise from its position. Cassandra, DynamoDB's original design and Riak work this way.

### A small implementation

```python
import bisect
import hashlib

class ConsistentHashRing:
    def __init__(self, nodes=(), vnodes=150):
        self.vnodes = vnodes
        self._positions = []        # sorted hash positions
        self._owner = {}            # position -> physical node
        for node in nodes:
            self.add(node)

    @staticmethod
    def _hash(value: str) -> int:
        return int.from_bytes(hashlib.md5(value.encode()).digest()[:8], "big")

    def add(self, node: str) -> None:
        for i in range(self.vnodes):
            position = self._hash(f"{node}#{i}")
            bisect.insort(self._positions, position)
            self._owner[position] = node

    def remove(self, node: str) -> None:
        for i in range(self.vnodes):
            position = self._hash(f"{node}#{i}")
            self._positions.remove(position)
            del self._owner[position]

    def node_for(self, key: str) -> str:
        position = self._hash(key)
        index = bisect.bisect(self._positions, position) % len(self._positions)   # first node clockwise, wrapping
        return self._owner[self._positions[index]]


ring = ConsistentHashRing(["db-1", "db-2", "db-3", "db-4"])
keys = [f"user:{i}" for i in range(100_000)]
before = {key: ring.node_for(key) for key in keys}
ring.add("db-5")
moved = sum(before[key] != ring.node_for(key) for key in keys)
print(f"{moved / len(keys):.1%} of keys moved")     # about 20% — only what db-5 now owns
```

(MD5 is used here only for spreading keys evenly, not for security.) Run the same experiment with `hash % N` and you will see about 80% move. The [Module 4 lab](/notes/system-design/lab-consistent-hashing/) builds on this code.

### Alternatives you will meet

- **Fixed logical partitions (slots):** create many more partitions than servers up front — e.g. **Redis Cluster's 16,384 hash slots**, or a Kafka topic's partitions. Keys map to slots with a simple hash; **slots** (not keys) are assigned to servers and moved when servers change. Easy to reason about and rebalance.
- **Rendezvous (highest random weight) hashing:** for each key, score every server and pick the highest; adding a server only takes the keys it now wins. Simple, without a ring.
- **Jump consistent hash:** a tiny, fast algorithm for when servers are numbered sequentially.

## Problems sharding brings — and how teams handle them

| Problem | What it means | Common answers |
| --- | --- | --- |
| **Cross-shard queries** | Queries without the shard key must ask every shard ("scatter-gather") and merge results | Design queries around the key; keep a second copy keyed differently; use a search/analytics store for global queries |
| **Cross-shard joins** | Joining data on different shards | Denormalize; co-locate related data on the same shard (shard orders and their items by the same `user_id`) |
| **Cross-shard transactions** | Atomic changes across shards | Avoid by co-location; otherwise sagas or a distributed SQL database ([distributed transactions](/notes/system-design/distributed-transactions/)) |
| **Hot shards / hot keys** | One shard or key gets far more traffic | Better keys; split hot keys by adding a random suffix ("salting"); cache hot items; give a big tenant its own shard |
| **Global unique IDs** | Auto-increment per shard creates duplicates | UUIDs (prefer time-ordered UUIDv7), or Snowflake-style IDs (timestamp + machine ID + sequence) |
| **Secondary indexes** | Indexes on non-key fields | Local indexes per shard (query all shards) or global indexes partitioned by the indexed field (extra writes) |
| **Resharding** | Splitting or moving shards as data grows | Consistent hashing or logical slots; move data in the background with dual writes or log-based copying, then switch reads |
| **Operations** | Backups, migrations and monitoring × number of shards | Automation; managed or natively sharded databases |

### Resharding without downtime (outline)

1. Create the new shard(s) and start copying the data that will move (bulk copy plus streaming of new changes from the log).
2. When caught up, briefly pause writes for the moving key range (or use dual writes), verify, and switch routing for that range to the new shard.
3. Keep the old copy until you are confident, then clean up.

Systems with built-in sharding (Cassandra, MongoDB, CockroachDB, Vitess for MySQL, Citus for PostgreSQL) automate much of this.

## Common mistakes

- **Sharding too early**, before simpler options are exhausted.
- **A low-cardinality or skewed shard key** (`country`, `status`, a date for write-heavy data).
- **`hash % N`** for anything that will change size.
- **Ignoring the queries that do not include the shard key** until they become slow scatter-gather operations.
- **Auto-increment IDs across shards**, causing collisions.
- **No plan for resharding**, discovered when the first shard fills up.

## Interview questions to practise

**1. Sharding vs replication?**
Replication copies the same data to several machines — scaling reads and providing failover. Sharding splits different data across machines — scaling writes and storage. Production systems usually shard and then replicate each shard.

**2. How do you choose a shard key?**
High cardinality, even distribution of data and traffic, stable values, and alignment with the most frequent queries so they hit one shard. Then handle other access patterns with secondary copies, search indexes or analytics stores.

**3. Why is `hash(key) % N` a problem, and how does consistent hashing fix it?**
When N changes, almost all keys map to a different shard (about N/(N+1) move), causing huge data movement or a cache miss storm. Consistent hashing places servers and keys on a ring; a key belongs to the next server clockwise, so adding or removing a server moves only about 1/N of the keys.

**4. What are virtual nodes and why use them?**
Each physical server is placed at many points on the ring. This evens out the share of keys each server owns, spreads a departed server's load across all others rather than one neighbour, and allows weighting by capacity.

**5. How would you generate unique IDs across shards?**
Use UUIDs (time-ordered variants like UUIDv7 keep index locality), or Snowflake-style 64-bit IDs combining a timestamp, a machine/shard ID and a per-millisecond sequence — unique without coordination and roughly time-sorted.

## Key takeaways

- Sharding splits data across machines to scale writes and storage; replicate each shard for availability.
- The shard key is the critical decision: high cardinality, even distribution, query alignment, stability.
- Range, hash, directory and geographic strategies each trade query flexibility against hot-spot risk.
- `hash % N` reshuffles almost everything on resize; consistent hashing (with virtual nodes) or fixed logical slots move only a small share.
- Sharding brings cross-shard queries, transactions, IDs and resharding — shard late, deliberately.

**Next:** a gentler way to split data — by function rather than by row: [database federation](/notes/system-design/database-federation/).
