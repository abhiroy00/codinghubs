---
title: Clustering
description: How a group of servers works as one system — high-availability and load-balancing clusters, heartbeats and failure detection, quorum, leader election, split brain and fencing, with real examples like Redis, PostgreSQL, Kafka and Kubernetes.
---

## The idea in one sentence

**A cluster is a group of servers (called nodes) that work together and present themselves as one system, so that the group can share the work and keep running when individual nodes fail.**

A load balancer in front of identical stateless web servers is the simplest kind of cluster. Clustering becomes much more interesting — and much harder — when the nodes hold **state**: a database, a cache, a message log. Then the nodes must agree on who is in charge, who has the latest data, and what to do when they cannot talk to each other.

## A real-life picture: a team of doctors on shift

A hospital ward is run by a team, not one doctor. Each doctor knows who else is on duty. Every few hours they check in with each other (a **heartbeat**). One senior doctor makes final decisions (the **leader**). If the senior doctor suddenly leaves, the team quickly agrees on a new one (**leader election**) — but only if most of the team agrees (a **quorum**), so that two doctors never both think they are in charge and give conflicting orders (**split brain**).

That is clustering in a nutshell: membership, health checks, leadership and agreement.

## Why build clusters

| Goal | How the cluster delivers it |
| --- | --- |
| **High availability** | If one node fails, another takes over its work. |
| **Scalability** | More nodes share more load or store more data. |
| **Durability** | Data is copied to several nodes, so losing one machine loses nothing. |
| **Maintenance without downtime** | Nodes can be patched and restarted one at a time. |

## Kinds of clusters

### 1. Load-balancing clusters (stateless)

Identical nodes behind a [load balancer](/notes/system-design/load-balancing/). Any node can handle any request, so failover is trivial: the balancer stops sending traffic to a dead node. Web and API servers are clustered this way.

### 2. High-availability (failover) clusters

Built so a service keeps running when a node dies.

- **Active–passive:** one node (the primary) does the work; one or more standby nodes keep a copy of the data and wait. If the primary fails, a standby is **promoted**. Simple to reason about, but standby capacity sits idle, and failover takes seconds to minutes.
- **Active–active:** all nodes serve traffic at the same time. Better use of hardware and smoother failure handling, but if the nodes all *write* data, you must handle conflicts between them — which is hard.

Classic example: a PostgreSQL primary with streaming replicas, managed by a tool such as **Patroni** that detects primary failure and promotes a replica.

### 3. Data-partitioned (sharded) clusters

Data is split across nodes — each node owns part of it — usually with copies of each part on several nodes. **Redis Cluster**, **Cassandra**, **MongoDB sharded clusters**, **Elasticsearch**, and **Kafka** all work this way. They scale both storage and throughput horizontally. (Sharding is covered in depth in Module 4.)

### 4. Compute clusters

Many nodes run jobs or containers scheduled by a manager: **Kubernetes**, Spark, Hadoop, or high-performance computing clusters. The cluster manager decides where each job runs and restarts work from failed nodes.

## The building blocks of a stateful cluster

### Membership and heartbeats

Every node needs to know who else is in the cluster and whether they are alive. Nodes send **heartbeats** — small "I'm alive" messages — every second or so, either to a coordinator or to each other (some systems use **gossip**, where each node periodically shares what it knows with a few random others, so information spreads like a rumour).

### Failure detection is guesswork

If node B stops hearing from node A, there are several possibilities: A crashed, A is overloaded and slow, or **the network between them is broken** while A is perfectly fine. B cannot tell the difference. Every cluster therefore uses a **timeout**: "if I hear nothing for 10 seconds, I treat A as dead."

- Too **short** a timeout → false alarms during brief slowdowns (a long garbage-collection pause, a network blip), causing unnecessary and risky failovers.
- Too **long** a timeout → users wait longer during a real failure.

Typical values range from a few seconds to tens of seconds, tuned per system.

### Leader election

Many clusters need exactly one **leader** for some job — accepting writes, assigning work, holding a lock. When the leader dies, the remaining nodes must elect a new one. Well-known algorithms and tools:

- **Raft** — used by etcd (the database behind Kubernetes), Consul, CockroachDB, and Kafka's newer KRaft mode. Nodes vote; a candidate that wins a majority becomes leader for a numbered **term**.
- **Paxos** — the older, famously tricky ancestor of Raft.
- **ZooKeeper** — a coordination service many older systems (and older Kafka versions) rely on for election and configuration.

You rarely implement these yourself; you choose systems that use them correctly.

### Quorum: why majorities matter

A **quorum** is the minimum number of nodes that must agree before the cluster acts. Using a **majority** guarantees that two separate groups can never both have a quorum at the same time — because two majorities of the same group must overlap.

| Cluster size | Majority (quorum) | Failures tolerated |
| --- | --- | --- |
| 1 | 1 | 0 |
| 2 | 2 | 0 |
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |
| 7 | 4 | 3 |

Two lessons from this table:

1. **A cluster of 2N + 1 nodes tolerates N failures.** Three nodes survive one failure; five survive two.
2. **Even numbers add cost but not safety.** Four nodes tolerate the same single failure as three. That is why coordination clusters (etcd, ZooKeeper, Consul) are almost always 3 or 5 nodes.

### Split brain — the most dangerous cluster failure

Imagine a two-node database cluster. The network link between the nodes breaks. Each node thinks the other is dead and **both promote themselves to primary**. Both accept writes. Now you have two diverging copies of the truth — customers charged twice, orders lost, inventory wrong — and merging them later may be impossible.

Ways clusters prevent split brain:

- **Quorum** — a node may act as leader only if it can reach a majority. In a network split, at most one side has a majority; the minority side stops accepting writes.
- **A tiebreaker (witness)** — two data nodes plus a small third "witness" node in another location, just to make a majority.
- **Fencing** — making sure the old leader truly cannot write any more: cutting its access to shared storage, rejecting writes that carry an old **fencing token** or term number, or, in extreme cases, powering it off ("STONITH" — *shoot the other node in the head*).

The safest assumption: **a node that has been declared dead may still be alive and still trying to write.** Good cluster designs make its writes harmless.

## Real-world examples

| System | How it clusters |
| --- | --- |
| **Redis Sentinel** | One Redis primary with replicas; a group of Sentinel processes (at least 3) monitor it and agree by majority before promoting a replica. |
| **Redis Cluster** | Data split across 16,384 hash slots spread over several primaries, each with replicas that take over automatically. |
| **PostgreSQL + Patroni** | Patroni stores the leader lock in etcd/Consul/ZooKeeper; on primary failure it promotes the most up-to-date replica and fences the old one. |
| **Kafka** | Each topic partition has a leader broker and follower replicas; only in-sync replicas can become leader, so acknowledged messages are not lost. |
| **Elasticsearch** | Master-eligible nodes elect a master that manages the cluster; data is in shards with replica shards on other nodes. |
| **Kubernetes** | The control plane stores all cluster state in etcd (a 3- or 5-node Raft cluster); worker nodes run containers and are replaced automatically on failure. |

## Clustering vs load balancing vs replication

These words are often mixed up:

- **Load balancing** — spreading *requests* across servers.
- **Replication** — keeping *copies of data* on several servers (Module 3).
- **Clustering** — making several servers *act as one system*, which usually involves both: load balancing for work, replication for data, plus membership, failure detection and leadership.

## Designing a cluster: questions to answer

1. **Is the workload stateless or stateful?** Stateless → a load-balanced cluster is enough. Stateful → you need replication, failover and quorum.
2. **How many failures must it survive?** One node? One whole availability zone? Size it as 2N + 1 and spread nodes across zones (a 3-node cluster across 3 zones survives losing one zone).
3. **How fast must failover be, and is losing the last few seconds of writes acceptable?** This decides synchronous vs asynchronous replication (Module 3).
4. **What prevents split brain?** Quorum, a witness, fencing tokens.
5. **How do clients find the current leader after failover?** A virtual IP, DNS update, a proxy (e.g. HAProxy or PgBouncer in front of PostgreSQL), or cluster-aware client libraries.
6. **How do you test it?** Regularly kill nodes in a staging environment — and eventually in production, carefully (chaos engineering, Module 7).

## Common mistakes

- **Two-node clusters with automatic failover and no witness** — an invitation to split brain.
- **All nodes in one availability zone or one rack**, so a single power or network failure kills the "redundant" cluster.
- **Failure timeouts that are too aggressive**, causing failovers during harmless slowdowns (which are themselves risky).
- **Never testing failover** until a real outage — then discovering clients cache the old leader's address.
- **Assuming failover loses no data** when replication is asynchronous: the last writes on the old primary may not have reached the replica.

## Interview questions to practise

**1. What is split brain and how do you prevent it?**
A network partition makes two parts of a cluster each believe the other is dead, and both act as leader and accept writes, so the data diverges. Prevent it with majority quorums (only the side with a majority may lead), a witness node to break ties, and fencing (old leaders' writes are rejected using term numbers or fencing tokens, or the old leader is cut off).

**2. Why do coordination clusters like etcd or ZooKeeper usually have 3 or 5 nodes?**
They need a majority to make decisions. 2N + 1 nodes tolerate N failures, so 3 tolerate 1 and 5 tolerate 2. An even number adds cost without tolerating more failures (4 still only tolerates 1).

**3. Active–passive vs active–active: trade-offs?**
Active–passive is simpler, with one writer and clear data ownership, but standby capacity is idle and failover takes time. Active–active uses all capacity and handles failures more smoothly, but concurrent writes on several nodes require conflict handling or partitioning of data ownership.

**4. Why is failure detection in a distributed system fundamentally uncertain?**
A silent node might be crashed, slow, or simply unreachable because of a network problem. Others cannot tell which, so they rely on timeouts — trading false alarms (short timeouts) against slow detection (long timeouts) — and must design for the possibility that a "dead" node is still alive.

**5. After a database failover, how do applications find the new primary?**
Through a stable endpoint that is updated on failover — a virtual IP, a DNS record with a short TTL, a proxy (HAProxy, PgBouncer, RDS endpoint) that always points to the current primary, or a cluster-aware client that asks the cluster who the leader is.

## Key takeaways

- A cluster is a group of nodes acting as one system, for availability, scale and durability.
- Stateless clusters are easy (load balancing); stateful clusters need membership, failure detection, leader election and quorum.
- Majority quorum with 2N + 1 nodes tolerates N failures and prevents two leaders.
- Split brain is the worst cluster failure — prevent it with quorum, witnesses and fencing.
- Spread nodes across failure domains and test failover before you need it.

**Next:** the cheapest way to make a system faster is often not more servers, but [caching](/notes/system-design/caching/).
