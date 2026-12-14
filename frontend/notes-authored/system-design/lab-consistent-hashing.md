---
title: "Lab: Shard a Database with Consistent Hashing"
description: Build a sharded users table across four PostgreSQL containers with a Python consistent-hash router, measure balance with and without virtual nodes, compare hash-mod-N with the ring, add a fifth shard and rebalance live data, and run scatter-gather queries.
---

## What you will build

```text
                       ┌──► shard1 (PostgreSQL :5441)
 Python router ────────┼──► shard2 (PostgreSQL :5442)
 (consistent-hash ring)├──► shard3 (PostgreSQL :5443)
                       ├──► shard4 (PostgreSQL :5444)
                       └──► shard5 (PostgreSQL :5445)  ← added later, then rebalanced
```

You will:

1. Compare `hash % N` and consistent hashing **without any database** — how many keys move when a shard is added.
2. Measure how **virtual nodes** even out the data across shards.
3. Load 200,000 users into four real PostgreSQL shards through your router.
4. Add a fifth shard and **rebalance** only the keys that must move, verifying nothing is lost.
5. Run a **scatter-gather** query and see why queries without the shard key are expensive.

This lab puts the [sharding and consistent hashing](/notes/system-design/sharding-and-consistent-hashing/) note into practice.

## What you need

- Docker with Compose v2, Python 3.10+, and `pip install "psycopg[binary]"`.

## Step 1 — The ring (shared code)

`ring.py`:

```python
import bisect
import hashlib


def stable_hash(value: str) -> int:
    """A hash that is the same in every process and every run (Python's hash() is not)."""
    return int.from_bytes(hashlib.md5(value.encode()).digest()[:8], "big")


class ConsistentHashRing:
    def __init__(self, nodes=(), vnodes=150):
        self.vnodes = vnodes
        self.nodes = set()
        self._positions = []
        self._owner = {}
        for node in nodes:
            self.add(node)

    def add(self, node: str) -> None:
        self.nodes.add(node)
        for i in range(self.vnodes):
            position = stable_hash(f"{node}#{i}")
            bisect.insort(self._positions, position)
            self._owner[position] = node

    def remove(self, node: str) -> None:
        self.nodes.discard(node)
        for i in range(self.vnodes):
            position = stable_hash(f"{node}#{i}")
            self._positions.remove(position)
            del self._owner[position]

    def node_for(self, key: str) -> str:
        index = bisect.bisect(self._positions, stable_hash(key)) % len(self._positions)
        return self._owner[self._positions[index]]


def modulo_node(key: str, nodes: list) -> str:
    return nodes[stable_hash(key) % len(nodes)]
```

Why not Python's built-in `hash()`? It is randomised per process for strings, so two router processes would disagree about where a key lives. A sharding hash must be **deterministic everywhere**.

## Step 2 — Experiment 1: how many keys move?

`compare.py`:

```python
from ring import ConsistentHashRing, modulo_node

keys = [f"user:{i}" for i in range(200_000)]
four = ["shard1", "shard2", "shard3", "shard4"]
five = four + ["shard5"]

moved_mod = sum(modulo_node(k, four) != modulo_node(k, five) for k in keys)

ring = ConsistentHashRing(four)
before = {k: ring.node_for(k) for k in keys}
ring.add("shard5")
moved_ring = sum(before[k] != ring.node_for(k) for k in keys)
went_to_new = sum(ring.node_for(k) == "shard5" for k in keys if before[k] != ring.node_for(k))

print(f"hash % N : {moved_mod / len(keys):6.1%} of keys move")
print(f"ring     : {moved_ring / len(keys):6.1%} of keys move "
      f"({went_to_new} of {moved_ring} moved keys went to the new shard)")
```

```bash
$ python compare.py
```

**Expect** roughly 80% moved with `hash % N` and roughly 20% with the ring — and with the ring, **every** moved key moves **to the new shard** (no key moves between old shards). Write down your exact numbers.

## Step 3 — Experiment 2: balance and virtual nodes

`balance.py`:

```python
from collections import Counter
from statistics import pstdev

from ring import ConsistentHashRing

keys = [f"user:{i}" for i in range(200_000)]
shards = ["shard1", "shard2", "shard3", "shard4"]

for vnodes in (1, 10, 50, 150, 500):
    ring = ConsistentHashRing(shards, vnodes=vnodes)
    counts = Counter(ring.node_for(k) for k in keys)
    sizes = [counts[s] for s in shards]
    ideal = len(keys) / len(shards)
    print(f"vnodes={vnodes:>3}  sizes={sizes}  max/ideal={max(sizes) / ideal:.2f}  "
          f"stdev={pstdev(sizes) / ideal:.1%} of ideal")
```

With **1** virtual node per shard, one shard may hold far more than its fair 50,000 keys (a `max/ideal` well above 1). As virtual nodes increase, the shard sizes converge towards equal. Note the value at which the imbalance becomes small enough that you would accept it in production — and the cost: more ring entries to store and search.

## Step 4 — Start five PostgreSQL shards

`docker-compose.yml`:

```yaml
x-shard: &shard
  image: postgres:16
  environment:
    POSTGRES_USER: lab
    POSTGRES_PASSWORD: lab
    POSTGRES_DB: lab

services:
  shard1: { <<: *shard, ports: ["5441:5432"] }
  shard2: { <<: *shard, ports: ["5442:5432"] }
  shard3: { <<: *shard, ports: ["5443:5432"] }
  shard4: { <<: *shard, ports: ["5444:5432"] }
  shard5: { <<: *shard, ports: ["5445:5432"] }    # empty spare, joins the ring in Step 7
```

```bash
$ docker compose up -d
```

## Step 5 — The router

`router.py` decides the shard for each user and talks to the right database:

```python
import psycopg

from ring import ConsistentHashRing

DSN = {f"shard{i}": f"postgresql://lab:lab@localhost:{5440 + i}/lab" for i in range(1, 6)}
SCHEMA = "CREATE TABLE IF NOT EXISTS users (id BIGINT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL)"


class ShardedUsers:
    def __init__(self, active_shards, vnodes=150):
        self.ring = ConsistentHashRing(active_shards, vnodes=vnodes)
        self.conn = {name: psycopg.connect(dsn, autocommit=True) for name, dsn in DSN.items()}
        for conn in self.conn.values():
            conn.execute(SCHEMA)

    @staticmethod
    def key(user_id: int) -> str:
        return f"user:{user_id}"

    def shard_of(self, user_id: int) -> str:
        return self.ring.node_for(self.key(user_id))

    def put(self, user_id: int, name: str, city: str) -> None:
        self.conn[self.shard_of(user_id)].execute(
            "INSERT INTO users (id, name, city) VALUES (%s, %s, %s) "
            "ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, city = EXCLUDED.city",
            (user_id, name, city),
        )

    def get(self, user_id: int):
        return self.conn[self.shard_of(user_id)].execute(
            "SELECT id, name, city FROM users WHERE id = %s", (user_id,)
        ).fetchone()

    def count_in_city(self, city: str) -> int:
        """Scatter-gather: the shard key is not in the query, so every active shard is asked."""
        return sum(
            self.conn[name].execute("SELECT count(*) FROM users WHERE city = %s", (city,)).fetchone()[0]
            for name in sorted(self.ring.nodes)
        )

    def sizes(self) -> dict:
        return {name: conn.execute("SELECT count(*) FROM users").fetchone()[0]
                for name, conn in sorted(self.conn.items())}
```

## Step 6 — Load 200,000 users into four shards

`load.py` groups rows by shard and bulk-loads each group with `COPY` (inserting row by row through the router would also work, just more slowly):

```python
import random
from collections import defaultdict

from router import ShardedUsers

random.seed(42)
CITIES = ["Delhi", "Mumbai", "Bengaluru", "Pune", "Hyderabad", "Chennai", "Kolkata", "Jaipur"]

users = ShardedUsers(["shard1", "shard2", "shard3", "shard4"])
by_shard = defaultdict(list)
for user_id in range(1, 200_001):
    by_shard[users.shard_of(user_id)].append((user_id, f"User {user_id}", random.choice(CITIES)))

for shard, rows in by_shard.items():
    with users.conn[shard].cursor() as cur, cur.copy("COPY users (id, name, city) FROM STDIN") as copy:
        for row in rows:
            copy.write_row(row)

print(users.sizes())
print(users.get(123456), "lives on", users.shard_of(123456))
```

```bash
$ python load.py
```

Check the four shard sizes are close to 50,000 each and that `shard5` is empty.

## Step 7 — Add shard5 and rebalance

When `shard5` joins the ring, only the users whose owner changes must move. `rebalance.py`:

```python
from router import ShardedUsers

old = ShardedUsers(["shard1", "shard2", "shard3", "shard4"])
new = ShardedUsers(["shard1", "shard2", "shard3", "shard4", "shard5"])

moved = 0
for shard in ["shard1", "shard2", "shard3", "shard4"]:
    ids = [row[0] for row in old.conn[shard].execute("SELECT id FROM users ORDER BY id").fetchall()]
    leaving = [i for i in ids if new.shard_of(i) != shard]
    for start in range(0, len(leaving), 1000):                       # move in batches
        batch = leaving[start:start + 1000]
        rows = old.conn[shard].execute(
            "SELECT id, name, city FROM users WHERE id = ANY(%s)", (batch,)
        ).fetchall()
        for user_id, name, city in rows:                             # 1. copy to the new owner
            new.put(user_id, name, city)
        copied = new.conn["shard5"].execute(                         # 2. verify the copy
            "SELECT count(*) FROM users WHERE id = ANY(%s)", (batch,)
        ).fetchone()[0]
        assert copied == len(rows), "copy incomplete - stop before deleting anything"
        old.conn[shard].execute("DELETE FROM users WHERE id = ANY(%s)", (batch,))   # 3. then delete
        moved += len(rows)

print(f"moved {moved} users ({moved / 200_000:.1%})")
print(new.sizes())

missing = [i for i in range(1, 200_001) if new.get(i) is None]   # every user must be reachable
print("missing users:", len(missing))
```

```bash
$ python rebalance.py
```

Expect about 20% of users to move — all of them to `shard5` — new sizes of roughly 40,000 per shard, and **zero** missing users. (The final check reads all 200,000 users one by one, so it takes a little while.)

**Think about production:** while this script runs, live traffic is still reading and writing. Which reads could fail or go to the wrong shard during the move? Real systems handle this with dual writes or log-based streaming, a short per-range write pause, then a routing switch — and they keep the old copy until verification is complete.

## Step 8 — Scatter-gather vs single-shard queries

In a Python shell:

```python
import time
from router import ShardedUsers

users = ShardedUsers(["shard1", "shard2", "shard3", "shard4", "shard5"])

start = time.perf_counter(); users.get(98765); single = time.perf_counter() - start
start = time.perf_counter(); users.count_in_city("Pune"); scatter = time.perf_counter() - start
print(f"single-shard lookup: {single * 1000:.1f} ms, scatter-gather: {scatter * 1000:.1f} ms")
```

The lookup by user ID asks **one** shard; the city count asks **all five** and waits for the slowest. With 100 shards, or one slow shard, scatter-gather queries become the bottleneck. How would you serve "users per city" efficiently? (Ideas: a counter table updated on write, a search index, or an analytics store.)

## Record your results

| Measurement | Your result |
| --- | --- |
| Keys moved, `hash % N`, 4 → 5 shards | |
| Keys moved, consistent hashing, 4 → 5 | |
| Max/ideal shard size with 1 vnode | |
| Max/ideal shard size with 150 vnodes | |
| Users moved during rebalance | |
| Users missing after rebalance | |
| Single-shard lookup time | |
| Scatter-gather query time | |

### Questions for your report

1. Why did every key that moved go to the new shard, and none between old shards?
2. What vnode count would you choose, and what does a higher count cost?
3. Your rebalance script deletes only after verifying the copy. What would go wrong if it deleted first and crashed halfway?
4. Suppose user IDs 1–1,000 belong to very active accounts generating 50% of all traffic. Does consistent hashing spread that *traffic* evenly? What would you do about hot keys?
5. Which queries in a real product would turn into scatter-gather if you shard users by `user_id`?

## Clean up

```bash
$ docker compose down -v
```

## Extension challenges

1. **Remove a shard:** take `shard3` out of the ring and move its users to their new owners. Do they all go to one neighbour, or are they spread across the remaining shards? Explain using virtual nodes.
2. **Replication on the ring:** store each user on the first **two distinct** physical shards clockwise; read from the first and fall back to the second when you stop its container.
3. **Weighted shards:** give `shard5` twice as many virtual nodes and check that it ends up with about twice the users.
4. **Hash slots:** reimplement routing with 1,024 fixed slots (`slot = stable_hash(key) % 1024`) assigned to shards, and rebalance by moving whole slots, the way Redis Cluster does.

## Key takeaways

- A sharding hash must be deterministic across processes and machines.
- With consistent hashing, adding a shard moves about 1/N of the keys — and only to the new shard — while `hash % N` moves most of them.
- Virtual nodes make shard sizes even; weights let bigger machines take more.
- Rebalancing safely means copy, verify, then delete — and live systems need more care than an offline script.
- Queries without the shard key touch every shard: design shard keys around your main access pattern and serve the rest another way.

**Next module:** Module 5 moves from data to architecture, starting with [N-tier architecture](/notes/system-design/n-tier-architecture/) — then monoliths and microservices, events, event sourcing and CQRS.
