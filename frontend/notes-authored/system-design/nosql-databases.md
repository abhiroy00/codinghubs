---
title: NoSQL Databases
description: Key-value, document, wide-column and graph databases explained with examples — why NoSQL exists, how each type models data, query-first design, tunable consistency, and what you give up compared with SQL.
---

## The idea in one sentence

**NoSQL databases are non-relational databases that store data in other shapes — key-value pairs, JSON documents, wide rows or graphs — usually so they can scale out across many machines easily or fit a particular data shape better than tables.**

"NoSQL" originally meant "no SQL", but today it is better read as **"not only SQL"**. Several NoSQL databases even offer SQL-like query languages. What unites them is that they relax some of the relational model's rules — fixed schemas, joins, multi-row transactions — in exchange for scale, speed or flexibility.

## Why NoSQL appeared

In the late 2000s, companies like Google, Amazon and Facebook hit limits of single-server relational databases:

- **Scale:** billions of users and writes per day, more than one primary database could take.
- **Availability:** they needed systems that kept accepting writes even when machines or whole data centres failed.
- **Flexibility:** fast-changing products with data that did not fit neatly into rigid tables.

Google's **Bigtable** paper (2006) and Amazon's **Dynamo** paper (2007) inspired a generation of databases — Cassandra, HBase, DynamoDB, Riak, MongoDB and others — designed from the start to **partition data across many machines** and **replicate it automatically**.

## A real-life picture

- **Key-value store — a cloakroom.** You hand over a bag and get a token number. Later, the token gets you the bag back instantly. The attendant never looks inside the bag.
- **Document store — a folder per customer.** Each customer's folder holds everything about them: profile, addresses, preferences. Open one folder, get the whole story — but folders may contain different papers.
- **Wide-column store — a huge ledger split across many books.** Each book holds the entries for a range of customers, written in time order, so you can read "all entries for customer X in March" very fast.
- **Graph database — a map of friendships drawn with lines.** Following "friends of friends" means following lines, not searching tables.

## 1. Key-value stores

The simplest model: a **key** maps to a **value**. The database does not care what the value contains.

```text
session:9f2c1a     → {"user_id": 42, "expires": "2026-12-13T18:00:00Z"}
rate:ip:203.0.113.7 → 17
cart:user:42       → ["course:7", "course:12"]
```

- **Examples:** Redis, Amazon DynamoDB (key-value with extras), Memcached, etcd, Riak.
- **Operations:** `GET key`, `SET key value`, `DELETE key`, often with expiry (TTL) and atomic counters.
- **Strengths:** extremely fast (often sub-millisecond), trivially partitioned by key, simple.
- **Weaknesses:** you can only look things up by key — no "find all sessions for user 42" unless you build that index yourself.
- **Uses:** caching, sessions, shopping carts, rate limiters, feature flags, leaderboards (Redis sorted sets), distributed locks.

## 2. Document databases

Data is stored as **documents** — usually JSON or a binary form of it (BSON in MongoDB). Documents in the same collection can have different fields, and they can contain nested objects and arrays.

```json
{
  "_id": "course-system-design",
  "title": "System Design with AI",
  "price_inr": 45000,
  "modules": [
    { "number": 1, "title": "Getting Started & Networking", "lessons": 7 },
    { "number": 2, "title": "Scalability Building Blocks", "lessons": 7 }
  ],
  "tags": ["backend", "architecture", "ai"],
  "instructor": { "name": "R. Gupta", "experience_years": 12 }
}
```

- **Examples:** MongoDB, Couchbase, Google Firestore, Amazon DocumentDB; PostgreSQL's JSONB also works as a document store.
- **Strengths:** natural mapping to objects in code; read a whole aggregate (a course with its modules) in one fetch with no joins; flexible fields for evolving products; secondary indexes on any field; horizontal scaling through sharding.
- **Weaknesses:** data used in several places is often duplicated; cross-document joins are limited (MongoDB has `$lookup`, but it is not its strength); without discipline, "schemaless" becomes "every document is different".

### Embed or reference? The key document-modelling decision

| Embed (nest inside the document) when… | Reference (store an ID) when… |
| --- | --- |
| The data is read together with its parent | The data is read independently |
| It belongs to one parent only | It is shared by many parents |
| It is small and bounded (a few addresses, module list) | It grows without limit (comments, orders, messages) |
| It changes rarely | It changes often |

A blog post can embed its tags and author's display name, but should **reference** its comments (which can grow to thousands). MongoDB documents also have a size limit (16 MB), so unbounded arrays are a design bug.

MongoDB has supported **multi-document ACID transactions** since version 4.0 (and across shards since 4.2), but they cost more than single-document operations; good designs try to keep data that changes together inside one document, where updates are atomic anyway.

## 3. Wide-column stores

Data lives in tables, but they behave very differently from SQL tables. Rows are grouped by a **partition key**, which decides which machine stores them, and sorted within the partition by **clustering columns**.

Example: storing chat messages in Cassandra (CQL looks like SQL but behaves differently):

```sql
CREATE TABLE messages_by_conversation (
    conversation_id  UUID,
    sent_at          TIMEUUID,
    sender_id        UUID,
    body             TEXT,
    PRIMARY KEY ((conversation_id), sent_at)    -- partition key, then clustering column
) WITH CLUSTERING ORDER BY (sent_at DESC);

-- The query this table was designed for: latest 50 messages in a conversation
SELECT sender_id, body, sent_at
FROM messages_by_conversation
WHERE conversation_id = ?
LIMIT 50;
```

All messages of a conversation sit together on the same nodes, already sorted newest first. Reading the latest 50 messages is one sequential read — even with billions of messages in total.

- **Examples:** Apache Cassandra, ScyllaDB, HBase, Google Bigtable.
- **Strengths:** enormous write throughput (LSM-tree storage), linear horizontal scaling (double the nodes, roughly double the capacity), multi-data-centre replication, no single primary.
- **Weaknesses:** **you must design tables around your queries.** Queries that do not use the partition key are inefficient or impossible; no joins; limited transactions; data is duplicated into several tables, one per query pattern ("messages_by_conversation", "messages_by_user").
- **Uses:** messaging, activity feeds, IoT and time-series data, event logs, anything with huge write rates and known access patterns.

## 4. Graph databases

Data is stored as **nodes** (people, products, places) and **relationships** (FRIENDS_WITH, BOUGHT, LIVES_IN), both of which can have properties.

```text
(Asha) ─FRIENDS_WITH─► (Ravi) ─FRIENDS_WITH─► (Meera)
   │                       │
 BOUGHT                 BOUGHT
   ▼                       ▼
(Course: System Design) (Course: Python)
```

A query in Neo4j's Cypher language — "courses bought by friends of Asha that she has not bought":

```text
MATCH (me:Person {name: "Asha"})-[:FRIENDS_WITH]->(friend)-[:BOUGHT]->(c:Course)
WHERE NOT (me)-[:BOUGHT]->(c)
RETURN c.title, count(friend) AS friends_who_bought
ORDER BY friends_who_bought DESC
```

- **Examples:** Neo4j, Amazon Neptune, ArangoDB, JanusGraph.
- **Strengths:** queries that follow many relationships ("friends of friends of friends", shortest path, fraud rings) are fast and natural, where SQL would need many expensive self-joins.
- **Weaknesses:** harder to scale horizontally; not ideal for simple bulk storage or heavy aggregation.
- **Uses:** social graphs, recommendations, fraud detection, knowledge graphs, network and dependency maps.

## The four types side by side

| | Key-value | Document | Wide-column | Graph |
| --- | --- | --- | --- | --- |
| Data model | Key → value | JSON documents | Partitioned, sorted rows | Nodes + relationships |
| Query by | Key only | Any indexed field | Partition key (+ clustering range) | Relationship traversal |
| Scale-out | Excellent | Good (sharding) | Excellent | Limited |
| Best at | Speed and simplicity | Flexible aggregates | Massive writes, known queries | Connected data |
| Examples | Redis, DynamoDB | MongoDB, Firestore | Cassandra, ScyllaDB, Bigtable | Neo4j, Neptune |

## Ideas shared by many NoSQL systems

### Query-first data modelling

In SQL you model the data and write any query later. In most NoSQL systems you **start from the queries**: list the access patterns ("get a user's last 20 orders", "get an order by ID"), then design keys and tables so each pattern is a single, efficient lookup. **DynamoDB** takes this furthest: experienced teams often put many entity types in **one table**, with carefully designed partition and sort keys, so that every access pattern is one request.

### Denormalisation is normal

Because joins are limited, data is duplicated so each query can be answered from one place. The cost: updates must change several copies, usually asynchronously, and copies can briefly disagree.

### Built-in partitioning and replication

NoSQL databases typically split data by key across nodes and keep **several replicas** of each partition (often 3), spread across racks or zones. Adding nodes adds capacity, usually with automatic rebalancing.

### Tunable consistency

Many NoSQL systems let you choose consistency **per request**. In Cassandra, with a **replication factor N = 3**:

- Write with consistency **W** = number of replicas that must confirm the write.
- Read with consistency **R** = number of replicas that must answer the read.
- If **R + W > N** (for example `QUORUM` reads and writes: 2 + 2 > 3), every read overlaps with the latest successful write → strongly consistent reads.
- With `ONE` for both, you get the fastest, most available operations, but a read may return an older value for a short time (eventual consistency).

This idea — trading consistency against latency and availability — is formalised by the CAP and PACELC theorems in Module 4, and is summarised by the **BASE** philosophy (Basically Available, Soft state, Eventually consistent).

## What you give up compared with SQL

- **Ad-hoc queries and joins.** New questions may need new tables or indexes, or a separate analytics system.
- **Multi-record transactions** are limited or more expensive (support varies a lot by product).
- **Database-enforced integrity.** Foreign keys and many constraints do not exist; the application must keep data consistent.
- **Mature tooling and universal skills** — every engineer knows some SQL; NoSQL data modelling is a specialised skill and mistakes are expensive to fix later.

## Common mistakes

- **Choosing NoSQL "for scale" at a scale one PostgreSQL server handles easily.**
- **Modelling NoSQL like SQL** — normalised documents that need many lookups to assemble one page.
- **A bad partition key** — too few distinct values or one very popular value ("hot partition"), so one node does all the work. Example: partitioning orders by `order_date` puts all of today's writes on one partition.
- **Unbounded arrays inside documents** (all comments of a post in one document).
- **Assuming "eventually consistent" means "consistent within milliseconds"** — under failures it can be much longer, and the application must cope.
- **No schema discipline at all** in document stores; use schema validation or a typed data layer.

## Interview questions to practise

**1. Name the four main NoSQL types with one use case each.**
Key-value (Redis) for sessions and caching; document (MongoDB) for product catalogues or user profiles with flexible fields; wide-column (Cassandra) for chat messages or time-series at huge write volume; graph (Neo4j) for social connections and recommendations.

**2. How do you design a Cassandra table?**
Start from the query. Choose a partition key that groups the rows read together and spreads load evenly, add clustering columns for the sort order the query needs, and create a separate denormalised table for each different access pattern.

**3. Embedding vs referencing in MongoDB?**
Embed small, bounded data that is read with its parent and owned by it; reference data that is shared, large, unbounded or updated independently.

**4. What does R + W > N mean in a quorum-based database?**
With N replicas, if a write is confirmed by W replicas and a read consults R replicas with R + W > N, the read set and write set must overlap in at least one replica, so the read sees the latest acknowledged write.

**5. What is a hot partition and how do you avoid it?**
A partition receiving a disproportionate share of traffic, overloading one node while others idle. Avoid it with high-cardinality, evenly used partition keys; split hot keys (add a suffix/bucket to spread them); and avoid time-only partition keys for write-heavy data.

## Key takeaways

- NoSQL databases trade some relational guarantees for horizontal scale, availability, speed or a better-fitting data model.
- Four main types: key-value, document, wide-column, graph — each best at different access patterns.
- Model NoSQL data from the queries first; denormalisation and duplication are expected.
- Many NoSQL systems replicate and partition automatically and let you tune consistency per request (R + W > N).
- You give up flexible joins, broad transactions and database-enforced integrity — choose NoSQL for a concrete reason.

**Next:** with both families understood, learn how to choose — [SQL vs NoSQL](/notes/system-design/sql-vs-nosql/).
