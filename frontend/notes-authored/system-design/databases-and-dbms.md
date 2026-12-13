---
title: Databases and DBMS
description: What a database and a database management system are, what happens inside one (storage engine, buffer pool, write-ahead log, query planner), OLTP vs OLAP, and how to think about the data layer of any system.
---

## The idea in one sentence

**A database is an organised collection of data that is stored permanently, and a database management system (DBMS) is the software that stores, protects, searches and updates that data safely for many users at once.**

When people say "the database" in a design discussion, they usually mean the DBMS — PostgreSQL, MySQL, MongoDB, Cassandra, Redis — plus the data inside it. It is the part of a system that holds the truth: users, orders, payments, messages. App servers can be thrown away and recreated; the database cannot.

## A real-life picture: the library and the librarian

A library holds thousands of books (the **data**). A good librarian (the **DBMS**):

- knows exactly where each book is kept (**storage**),
- keeps a catalogue so any book can be found in seconds (**indexes**),
- lets many readers borrow and return books at the same time without mixing up the records (**concurrency control**),
- writes every loan in a register before handing the book over, so nothing is forgotten if the lights go out (**write-ahead logging and durability**),
- checks your library card before giving you anything (**access control**),
- and keeps a copy of the register in another building (**backups and replication**).

You could store books in a pile in your room (plain files). It works for ten books. For a city's library, you need the librarian.

## Why not just use files?

Early programs saved data straight into files. That breaks down quickly:

| Problem with plain files | What a DBMS provides |
| --- | --- |
| Two programs write at once and corrupt each other's changes | **Concurrency control** — locks or versioning so simultaneous users do not clash |
| A crash halfway through a write leaves half-saved data | **Atomicity and durability** — a change is either fully saved or not at all |
| Finding one record means reading the whole file | **Indexes and a query language** — find data in milliseconds |
| Every program invents its own format | **A shared data model and schema** |
| Anyone with file access can read everything | **Authentication and permissions** |
| Copying files while they change gives inconsistent backups | **Consistent backups, replication and recovery** |

## Database vs DBMS vs schema

- **Database:** the data itself — tables of users and orders, or collections of documents.
- **DBMS:** the software managing it — PostgreSQL, MySQL, Oracle, SQL Server, MongoDB, Cassandra, Redis, DynamoDB.
- **Schema:** the description of the data's shape — which tables or collections exist, their fields, types and rules (for example "every order must belong to an existing user").
- **Instance / server:** one running copy of the DBMS software. One server can host several databases.

## What happens inside a DBMS

You do not need to build a database to design systems, but knowing its main parts explains almost every performance and reliability discussion.

```text
 Client query ──► Parser ──► Query planner / optimiser ──► Executor
                                                             │
                     ┌───────────────────────────────────────┤
                     ▼                                       ▼
            Buffer pool (pages cached in RAM)        Lock / transaction manager
                     │                                       │
                     ▼                                       ▼
            Data files + indexes on disk      Write-ahead log (WAL) on disk
```

### 1. Parser and query planner

The DBMS reads your query (for example SQL), checks it, and the **planner** (optimiser) decides *how* to run it: which index to use, in what order to join tables, whether to scan everything. The same query can run in 2 ms or 2 minutes depending on the plan. You can see the plan with `EXPLAIN` — the most important debugging tool for slow queries (see [indexes and normalisation](/notes/system-design/indexes-and-normalization/)).

### 2. Storage engine, pages and the buffer pool

Data is stored on disk in fixed-size **pages** (8 KB in PostgreSQL, 16 KB in MySQL's InnoDB). Reading from disk is slow, so the DBMS keeps recently used pages in memory — the **buffer pool** (or shared buffers). A query that finds all its pages in memory is fast; one that must read many pages from disk is slow.

This is why **memory size matters so much for databases**, and why a database whose "hot" data fits in RAM performs dramatically better than one that does not.

### 3. The write-ahead log (WAL): how durability works

When you change data, the DBMS does not immediately rewrite the data files (random writes are slow). Instead it:

1. **Appends a record of the change to the write-ahead log** — a sequential file — and flushes it to disk.
2. Tells you "committed".
3. Updates the actual data pages in memory, and writes them to the data files later, in the background.

If the server crashes, on restart the DBMS **replays the log** to restore every committed change. Sequential log writes are fast, and the log guarantees nothing committed is lost. The same log is also what **replicas** read to copy changes (see [database replication](/notes/system-design/database-replication/)) and what point-in-time backups are built from.

Different engines organise data differently:

- **B-tree based engines** (PostgreSQL, MySQL InnoDB): data and indexes in balanced trees — excellent for reads and range queries, good for mixed workloads.
- **LSM-tree based engines** (Cassandra, RocksDB, ScyllaDB, HBase): writes go to memory and are flushed to disk as sorted files that are merged in the background — excellent for very high write rates, with reads that may check several files.

### 4. Transactions and concurrency control

Many users change data at the same time. The DBMS groups changes into **transactions** and makes sure they do not corrupt each other, using locks and/or **MVCC** (multi-version concurrency control, used by PostgreSQL, MySQL InnoDB, Oracle): readers see a consistent snapshot while writers create new versions, so reads do not block writes. Module 4 covers [transactions](/notes/system-design/transactions/) and [ACID](/notes/system-design/acid-and-base/) in depth.

## Families of databases

| Family | Data looks like | Examples | Typical use |
| --- | --- | --- | --- |
| **Relational (SQL)** | Tables with rows and columns, related by keys | PostgreSQL, MySQL, SQL Server, Oracle | Most business data: users, orders, payments |
| **Document** | JSON-like documents | MongoDB, Couchbase, Firestore | Flexible, nested records: catalogues, content, profiles |
| **Key-value** | A key and an opaque value | Redis, DynamoDB, Memcached | Caching, sessions, simple lookups at huge scale |
| **Wide-column** | Rows with many dynamic columns, partitioned by key | Cassandra, ScyllaDB, HBase, Bigtable | Huge write volumes: time series, events, messages |
| **Graph** | Nodes and relationships | Neo4j, Amazon Neptune | Social networks, recommendations, fraud rings |
| **Search** | Inverted indexes over text | Elasticsearch, OpenSearch | Full-text search, log search |
| **Time-series** | Measurements over time | TimescaleDB, InfluxDB, Prometheus | Metrics, IoT sensor data |
| **Vector** | Embeddings (lists of numbers) | pgvector, Qdrant, Milvus, Pinecone | Semantic search and RAG for AI (Module 11) |

The next notes cover [SQL databases](/notes/system-design/sql-databases/), [NoSQL databases](/notes/system-design/nosql-databases/) and [how to choose between them](/notes/system-design/sql-vs-nosql/).

## OLTP vs OLAP: two very different jobs

| | OLTP (online transaction processing) | OLAP (online analytical processing) |
| --- | --- | --- |
| Question | "Show order #9134", "Add ₹500 to this wallet" | "Total revenue by city per month for 3 years" |
| Each query touches | A few rows | Millions to billions of rows |
| Workload | Many small, fast reads and writes | Fewer, huge read queries |
| Users | The application, serving end users | Analysts, dashboards, data science |
| Storage layout | Row-oriented (a whole row stored together) | Column-oriented (each column stored together, compressed) |
| Examples | PostgreSQL, MySQL, MongoDB | Snowflake, BigQuery, Redshift, ClickHouse |

**Never run heavy analytics on your production OLTP database.** A report scanning a year of orders can slow down checkout for every customer. Instead, copy data (with an ETL pipeline or change data capture) into a **data warehouse** built for analysis, or at least run reports on a read replica.

## How to think about the data layer in a design

When you reach "the database box" in any design, ask:

1. **What are the main entities and relationships?** (users, courses, enrolments, payments)
2. **What are the access patterns?** Which queries run most often, with what filters and sorting? Data models should be designed around how data is *read*, not only how it looks.
3. **What is the read/write ratio and volume?** Thousands of writes per second? Terabytes per year?
4. **What consistency is required?** Must every read see the latest write (payments), or is a few seconds of staleness acceptable (like counts)?
5. **How will it grow?** Can one server handle it for the next few years (vertical scaling, replicas), or must data be partitioned from the start (sharding, Module 4)?
6. **How is it protected?** Backups, replicas across zones, encryption, access control.

Most systems start with **one relational database** and add specialised stores — a cache, a search engine, a warehouse — only when a measured need appears. Using many different databases from day one ("polyglot persistence") multiplies operational work.

## Managed vs self-hosted

| | Managed (RDS, Cloud SQL, Atlas, DynamoDB) | Self-hosted on your own servers |
| --- | --- | --- |
| Setup, patching, backups, failover | Done for you | Your team's job |
| Control and tuning | Limited to what the provider exposes | Full control |
| Cost | Higher per unit, lower people cost | Lower bills, higher people cost |
| Typical choice | Most startups and teams without database specialists | Very large scale, special needs, strict budgets with in-house expertise |

## Common mistakes

- **Choosing a database by popularity** instead of by data shape and access patterns.
- **Ignoring memory sizing**, so the working set does not fit in the buffer pool and every query hits disk.
- **Running analytics on the production database.**
- **No connection pooling** — each app process opening hundreds of connections; PostgreSQL in particular uses a process per connection and suffers with thousands of them.
- **Backups that are never tested.**
- **Treating the database as a dumping ground** for files, logs and blobs that belong in object storage.

## Interview questions to practise

**1. What is the difference between a database and a DBMS?**
The database is the stored data; the DBMS is the software that stores it, runs queries, enforces rules and permissions, handles concurrent access, and guarantees durability and recovery.

**2. How does a database make sure committed data survives a crash?**
With a write-ahead log: every change is appended to a log and flushed to disk before the commit is acknowledged. Data pages are written later. After a crash, the DBMS replays the log to recover all committed changes.

**3. OLTP vs OLAP — why separate them?**
OLTP serves many small, latency-sensitive reads and writes for the application; OLAP runs huge scans for analysis. Running OLAP queries on the OLTP database competes for CPU, memory and I/O and slows the application, so analytics go to a replica or, better, a column-oriented data warehouse.

**4. Why does memory size matter so much for a database?**
Databases cache data pages in a buffer pool. If the working set fits in memory, most reads avoid disk entirely and are fast; if not, queries constantly read from disk, which is far slower.

**5. B-tree vs LSM-tree storage engines?**
B-trees keep data in sorted, balanced trees updated in place — fast reads and range scans, good general-purpose choice. LSM-trees buffer writes in memory and write sorted files sequentially, merging them later — very high write throughput, with reads that may consult several files and background compaction cost.

## Key takeaways

- A DBMS adds safe concurrency, durability, indexing, querying, permissions and recovery on top of raw storage.
- Inside: planner, buffer pool, data files, and the write-ahead log that makes commits durable and powers replication.
- Database families differ by data shape: relational, document, key-value, wide-column, graph, search, time-series, vector.
- Keep OLTP and OLAP apart.
- Design the data layer from entities, access patterns, volume, consistency needs and growth — and start simple.

**Next:** the most widely used family of all — [SQL databases](/notes/system-design/sql-databases/).
