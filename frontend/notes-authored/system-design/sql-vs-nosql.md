---
title: SQL vs NoSQL
description: How to choose the right database for a job — a practical decision framework, side-by-side comparison, worked scenarios (shop, chat, IoT, social, LMS), polyglot persistence, and the myths to avoid.
---

## The idea in one sentence

**Choosing between SQL and NoSQL means matching the database to your data's shape, your access patterns, your consistency needs and your scale — not picking whichever is fashionable.**

In interviews, "Which database would you use?" is one of the most common questions. A strong answer never starts with a product name; it starts with the **requirements** and then picks the database that fits them, explaining what is given up.

## A real-life picture: vehicles

A bus, a delivery bike and a cargo truck are all "vehicles". None is "better" — a bus is great for 50 people on a fixed route, a bike for quick single parcels through narrow lanes, a truck for heavy loads on highways. Choosing a database is the same: SQL databases are excellent general-purpose buses; each NoSQL family is a specialist vehicle for a particular kind of load.

## Side-by-side comparison

| | SQL (relational) | NoSQL (non-relational) |
| --- | --- | --- |
| Data model | Tables, rows, columns, relationships | Key-value, documents, wide rows, graphs |
| Schema | Defined up front, enforced by the database | Flexible; enforced (if at all) by the application |
| Relationships | Joins and foreign keys | Embedding, duplication, or application-side lookups |
| Transactions | Full ACID across many rows and tables | Usually per item/document; multi-item support varies |
| Consistency | Strong by default | Often eventual or tunable per request |
| Query flexibility | Very high — any question, any time | Best for access patterns designed in advance |
| Scaling writes | Vertical first; sharding is extra work | Horizontal partitioning usually built in |
| Typical strengths | Correctness, integrity, rich queries, reporting | Massive scale, high write rates, flexible data, low-latency key lookups |
| Examples | PostgreSQL, MySQL, SQL Server, Oracle | Redis, DynamoDB, MongoDB, Cassandra, Neo4j |

## A decision framework

Answer these questions in order.

### 1. What does the data look like?

- **Structured, with many relationships** (users ↔ orders ↔ products ↔ payments) → SQL.
- **Self-contained aggregates read as a whole** (a product with all its variants, a profile with settings) → document store, or SQL with JSON columns.
- **Simple lookups by a key** (sessions, carts, counters) → key-value.
- **Highly connected data where relationships are the point** (friends, recommendations, fraud) → graph.
- **Huge append-only streams keyed by an entity and time** (messages, events, sensor readings) → wide-column or time-series.

### 2. How will it be read and written?

- **Unknown, changing or ad-hoc queries, reports, admin screens** → SQL.
- **A small set of known, high-volume access patterns** → NoSQL designed around them.
- **Read/write volume** — thousands of writes per second is comfortable for a well-tuned relational primary; hundreds of thousands to millions per second, sustained, points to a partitioned NoSQL store (or sharded SQL).

### 3. How correct must it be, and how fast?

- **Money, stock, seats, bookings** — must never be double-spent or oversold → strong consistency and transactions → SQL (or a NoSQL store used carefully with conditional writes and transactions).
- **Likes, view counts, feeds, recommendations** — a few seconds of staleness is fine → eventual consistency is acceptable, and NoSQL's availability and speed shine.

### 4. How big will it get, and how available must it be?

- Can one primary (scaled up) plus replicas handle the next few years? → SQL keeps things simple.
- Need to accept writes in several regions at once, or survive a data-centre loss without a failover pause? → multi-region NoSQL (Cassandra, DynamoDB global tables) or distributed SQL (Spanner, CockroachDB).

### 5. What can the team operate well?

A database your team understands, monitors and backs up properly beats a theoretically better one nobody can debug at 2 a.m.

```text
            Need multi-row transactions, strong integrity, ad-hoc queries?
                         │ yes                         │ no
                         ▼                             ▼
                   Relational (SQL)          What is the main access pattern?
                         │                    │          │          │          │
                Outgrowing one primary?    key lookup  aggregate  huge writes  relationships
                         │ yes                │          │          │          │
                         ▼                    ▼          ▼          ▼          ▼
           replicas → cache → shard /     Key-value  Document  Wide-column    Graph
           distributed SQL
```

## Worked scenarios

### An online shop

- Orders, payments, inventory → **PostgreSQL**: transactions keep stock and payments correct.
- Product catalogue with varied attributes (a phone has RAM and storage, a shirt has size and colour) → JSONB columns in PostgreSQL, or a **document store** if the catalogue is large and independent.
- Shopping cart and sessions → **Redis**.
- Product search with typo tolerance and filters → **Elasticsearch/OpenSearch**, fed from the main database.

### A chat application like WhatsApp

- Messages: billions per day, always read as "latest N messages in a conversation" → **wide-column** (Cassandra/ScyllaDB) partitioned by conversation. Discord, for example, has publicly described moving its message storage from MongoDB to Cassandra and later to ScyllaDB as volume grew.
- Users, contacts, group membership → a relational or key-value store.
- Online presence → **Redis** with expiry.

### IoT sensor monitoring

- Millions of readings per minute, queried by device and time range, aggregated into charts → a **time-series database** (TimescaleDB, InfluxDB) or wide-column store, with old data downsampled and archived.

### A social network's "people you may know"

- The friendship graph and multi-hop queries → a **graph database**, or precomputed suggestions stored in a key-value store.
- Posts and profiles → relational or document stores; feeds → precomputed per user in a key-value or wide-column store (Module 9 covers feed design).

### A learning platform (like this one)

- Users, courses, enrolments, payments, certificates, progress → **PostgreSQL**. The data is relational, the scale fits comfortably, and payments and certificates must be correct and verifiable.
- Sessions, rate limits, cached course pages → **Redis**.
- Video files and uploads → **object storage + CDN**.
- AI tutor's document search → **pgvector** inside PostgreSQL to start, a dedicated vector database later if needed (Module 11).

Notice that **most real systems use more than one store** — each for what it does best.

## Polyglot persistence — with care

Using several databases, each chosen for a job, is called **polyglot persistence**:

```text
             ┌──► PostgreSQL     (source of truth: users, orders, payments)
             │
 App ────────┼──► Redis          (cache, sessions, rate limits)
             │
             ├──► Elasticsearch  (search, built from PostgreSQL changes)
             │
             └──► Object storage (files)  ──► CDN
```

The benefits are real, but every extra database adds operations work (backups, upgrades, monitoring, on-call knowledge) and a **synchronisation problem**: how does the search index learn about a changed product? Common answers are publishing events or using **change data capture** (CDC) from the main database's log (for example with Debezium into Kafka). Keep **one clear source of truth** for each piece of data; other stores are derived copies that can be rebuilt.

## Myths to avoid

| Myth | Reality |
| --- | --- |
| "SQL doesn't scale." | Relational databases run some of the largest systems on earth (Instagram, for example, has publicly described running on sharded PostgreSQL). Scaling writes beyond one primary takes work, but most systems never need it. |
| "NoSQL is faster." | Faster for the access patterns it was designed for; often slower or unable to do others. A well-indexed SQL query is very fast too. |
| "NoSQL means no schema." | The schema still exists — in your code. Skipping design just moves the problem. |
| "NoSQL can't do transactions." | Many can (MongoDB, DynamoDB, Cassandra lightweight transactions), with limits and extra cost. |
| "We'll need to scale, so start with NoSQL." | Premature. Start with what fits the data and the team; design so you *can* scale later. |

## Hybrid options worth knowing

- **PostgreSQL JSONB** — relational tables plus indexed JSON documents in one database.
- **Distributed SQL** (CockroachDB, YugabyteDB, Spanner, TiDB) — SQL and transactions with automatic sharding and multi-region replication.
- **NoSQL with SQL-like querying** — DynamoDB PartiQL, Cassandra's CQL, Couchbase N1QL — familiar syntax, but the underlying access-pattern rules still apply.

## How to answer "which database?" in an interview

1. Restate the key requirements: data shape, access patterns, scale, consistency.
2. Name the choice and **why** in one sentence: "Orders need multi-row transactions and strong consistency, so PostgreSQL."
3. Name **what you give up**: "Writes scale vertically at first; at 10× we would shard by user_id."
4. Add specialised stores only where justified: "Messages are write-heavy and read per conversation, so Cassandra partitioned by conversation_id."
5. Explain how copies stay in sync and which store is the source of truth.

## Common mistakes

- Choosing a database before listing access patterns.
- Using a NoSQL store for deeply relational, transactional data and re-implementing joins and integrity in application code.
- Forcing huge, write-heavy, append-only streams into one relational primary with no partitioning plan.
- Adding several databases without a plan for keeping them consistent.
- Forgetting operational cost and team skills.

## Interview questions to practise

**1. You are designing a payments system. SQL or NoSQL?**
SQL. Payments need ACID transactions, strong consistency, constraints (no negative balances, unique idempotency keys) and auditable history. Scale per second is moderate compared with what a tuned relational primary handles; shard by account later if needed.

**2. You are storing billions of chat messages. SQL or NoSQL?**
A wide-column store such as Cassandra or ScyllaDB, partitioned by conversation and clustered by time. The access pattern is known (latest messages per conversation), writes are enormous, and horizontal scaling with replication is built in. Small staleness is acceptable.

**3. Can a single system use both? Give an example.**
Yes — e.g. an online shop with PostgreSQL for orders and payments, Redis for carts and caching, Elasticsearch for search fed by change data capture, and object storage for images. PostgreSQL stays the source of truth.

**4. What would make you switch from PostgreSQL to a NoSQL database later?**
Measured limits that cheaper steps cannot fix: sustained write volume beyond a vertically scaled primary, data size that needs partitioning, a need for multi-region active-active writes, or an access pattern (graph traversal, huge time series) that a specialised store serves far better.

**5. What is the biggest risk of choosing NoSQL early?**
Locking in a data model built around today's access patterns. New product questions may need new tables, data duplication or a separate analytics system, and fixing a poor partition key later is very costly.

## Key takeaways

- There is no universally better database — match data shape, access patterns, consistency and scale.
- SQL is the strong default for structured, relational, transactional data and evolving queries.
- NoSQL types shine for specific patterns: key lookups, flexible aggregates, massive writes, connected data.
- Real systems combine stores, with one clear source of truth and a plan to keep derived copies in sync.
- In interviews, justify the choice from requirements and state the trade-off.

**Next:** whichever database you choose, you need more than one copy of the data — [database replication](/notes/system-design/database-replication/).
