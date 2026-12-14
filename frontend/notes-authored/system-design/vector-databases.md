---
title: Vector Databases
description: How vectors are stored and searched at scale — exact vs approximate nearest neighbour search, HNSW and IVF indexes explained, recall vs speed trade-offs, quantisation, metadata filtering, pgvector with real SQL, dedicated vector databases compared, sizing memory, updates and deletes, multi-tenancy, sharding and replication.
---

## The idea in one sentence

**A vector database stores embedding vectors together with their metadata and can quickly find the vectors closest to a query vector — using special approximate nearest-neighbour indexes so that searching millions of vectors takes milliseconds instead of comparing the query with every single one.**

It is the storage layer of semantic search and [retrieval-augmented generation](/notes/system-design/retrieval-augmented-generation/).

## A real-life picture: finding similar songs

A music app has 50 million songs, each described by a vector of its "feel". You want songs similar to the one playing. Comparing it with all 50 million is too slow to do every time someone presses "radio".

Instead, imagine the songs organised so that you can **hop from a song to its close neighbours, and from those to their neighbours**, quickly zooming in on the right region — the way you find a friend's flat by asking for the city, then the area, then the building. You may occasionally miss the very best match, but you find excellent matches almost instantly. That is approximate nearest-neighbour search.

## Exact search: brute force

The simplest method computes the similarity between the query and **every** stored vector and keeps the top k.

```text
 cost per query ≈ number of vectors × dimensions multiply-adds
 1,000,000 vectors × 1,024 dimensions ≈ 1 billion operations per query
```

- ✔ **Perfect recall** (always finds the true top k), no index to build, trivial updates.
- ✘ Time grows linearly with data. Fine for up to tens or a few hundreds of thousands of vectors (especially with optimised libraries), too slow for millions at high query rates.

Exact search is also the **ground truth** you use to measure how accurate an approximate index is.

## Approximate nearest neighbour (ANN) search

ANN indexes return **almost** the best matches, much faster. The trade-off is measured by **recall@k**: the fraction of the true top-k results that the index returns. Recall of 0.95–0.99 is typical and, for RAG, usually indistinguishable from perfect — the embedding model's own imperfections matter far more.

### HNSW (Hierarchical Navigable Small World)

The most widely used ANN index. Vectors are nodes in a **multi-layer graph**: the top layers have few nodes with long-range links (like highways), lower layers have more nodes with short-range links (like local streets).

```text
 Layer 2:   A ───────────────── F                        (few nodes, long jumps)
 Layer 1:   A ───── C ───── F ───── H
 Layer 0:   A ─ B ─ C ─ D ─ E ─ F ─ G ─ H ─ I ─ J        (all nodes, short links)

 Search: start at the top, greedily move to the neighbour closest to the query,
         drop down a layer, repeat — a few dozen hops instead of millions of comparisons.
```

Key parameters:

| Parameter | Meaning | Effect |
| --- | --- | --- |
| `M` | Links per node | Higher → better recall, more memory, slower builds |
| `ef_construction` | Candidate list size while building | Higher → better graph quality, slower builds |
| `ef_search` | Candidate list size while querying | Higher → better recall, slower queries (tunable per query) |

- ✔ Excellent speed and recall; supports inserts without full rebuilds.
- ✘ Memory-hungry (vectors plus graph links usually kept in RAM); deletes are handled by marking and later cleanup; builds can be slow for huge datasets.

### IVF (inverted file index)

Cluster all vectors into, say, 1,000–10,000 groups (with k-means). Each vector belongs to its nearest cluster centre. At query time, find the few **closest clusters** and search only inside them.

```text
 Query → nearest 10 of 4,096 cluster centres → compare with vectors in those 10 clusters only
```

| Parameter | Effect |
| --- | --- |
| `lists` (number of clusters) | More clusters → smaller lists to scan, but more risk of missing neighbours near cluster edges |
| `probes` (clusters searched per query) | More probes → better recall, slower |

- ✔ Lower memory than HNSW, fast to build, works well with compression.
- ✘ Needs representative data to train the clusters; recall depends heavily on `probes`; clusters drift as data changes.

### Quantisation: making vectors smaller

| Technique | Idea | Size reduction (from 32-bit floats) |
| --- | --- | --- |
| **Half precision** (float16) | 16 bits per number | 2× |
| **Scalar quantisation** (int8) | Map each number to 8 bits | 4× |
| **Binary quantisation** | 1 bit per dimension (sign) | 32× |
| **Product quantisation (PQ)** | Split the vector into parts, replace each part with the ID of the nearest "codeword" | 10–60× |

A common recipe: search a compressed index to get, say, 100 candidates quickly, then **re-score** them with the full-precision vectors (or a reranker) to restore accuracy.

## Metadata filtering

Real queries always include conditions: **this student's enrolled courses**, published lessons only, language = Hindi, updated after a date. Filtering interacts with ANN indexes in tricky ways:

- **Post-filtering**: search the top 50, then drop those that fail the filter. If the filter is selective (a student enrolled in 1 of 300 courses), few or no results survive.
- **Pre-filtering**: first select rows matching the filter, then search only among them — accurate, but can fall back to brute force on large filtered sets.
- **Filter-aware ANN**: modern engines integrate filters into the graph traversal or use per-filter partitions.

Design tips: partition or index by the most common, highly selective filter (tenant or course), keep metadata fields indexed, and **test recall with filters**, not just without.

## pgvector: vectors inside PostgreSQL

If you already run PostgreSQL, the **pgvector** extension is often the best first choice: one database, transactions, joins with your existing tables, backups and permissions you already understand.

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE course_chunks (
    id           BIGSERIAL PRIMARY KEY,
    chunk_key    TEXT UNIQUE NOT NULL,          -- e.g. 'sd-m7-circuit-breaker-03'
    course_id    BIGINT NOT NULL,
    lesson       TEXT NOT NULL,
    url          TEXT NOT NULL,
    visibility   TEXT NOT NULL,                 -- 'public' | 'enrolled'
    content      TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    embedding    vector(1024) NOT NULL,         -- dimension must match the embedding model
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- approximate index using cosine distance
CREATE INDEX course_chunks_embedding_hnsw
    ON course_chunks USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

CREATE INDEX course_chunks_course_idx ON course_chunks (course_id);
```

Querying — the six nearest chunks within the courses this student may access (`<=>` is cosine distance, so smaller is closer):

```sql
SET hnsw.ef_search = 80;                                 -- recall vs speed, per session or transaction

SELECT chunk_key, lesson, url, content,
       1 - (embedding <=> $1::vector) AS similarity
FROM   course_chunks
WHERE  course_id = ANY($2)                               -- the student's enrolled course ids
  AND  visibility IN ('public', 'enrolled')
ORDER  BY embedding <=> $1::vector
LIMIT  6;
```

From Python with psycopg (the `pgvector` package registers the vector type):

```python
import numpy as np
import psycopg
from pgvector.psycopg import register_vector

conn = psycopg.connect("postgresql://app@localhost/learning", autocommit=True)
register_vector(conn)


def search_chunks(query_embedding: list[float], course_ids: list[int], k: int = 6) -> list[dict]:
    rows = conn.execute(
        """
        SELECT chunk_key, lesson, url, content, 1 - (embedding <=> %s) AS similarity
        FROM course_chunks
        WHERE course_id = ANY(%s) AND visibility IN ('public', 'enrolled')
        ORDER BY embedding <=> %s
        LIMIT %s
        """,
        (np.array(query_embedding), course_ids, np.array(query_embedding), k),
    ).fetchall()
    return [{"chunk_id": r[0], "lesson": r[1], "url": r[2], "text": r[3], "score": float(r[4])} for r in rows]
```

pgvector supports HNSW and IVFFlat indexes, several distance operators (`<->` L2, `<#>` negative inner product, `<=>` cosine), half-precision and binary vectors, and iterative index scans that help when filters remove many results. It comfortably serves millions of vectors on a well-sized server; beyond tens of millions with high query rates, dedicated engines or sharding become attractive.

## Dedicated vector databases and alternatives

| Option | Type | Strengths | Consider when |
| --- | --- | --- | --- |
| **pgvector** (PostgreSQL) | Extension | One database, SQL joins, transactions, familiar operations | You already use PostgreSQL; up to millions of vectors |
| **Qdrant** | Open-source vector DB | Strong filtering, quantisation, good performance; self-host or managed | Heavier vector workloads with rich filters |
| **Weaviate** | Open-source vector DB | Built-in hybrid search and modules | Hybrid search out of the box |
| **Milvus / Zilliz** | Open-source, distributed | Very large scale (billions), many index types | Huge datasets |
| **Pinecone** | Managed service | No operations, serverless scaling | You prefer managed and accept vendor lock-in and cost |
| **OpenSearch / Elasticsearch** | Search engine with vectors | Keyword + vector in one system, mature operations | You already run a search cluster |
| **Redis** (vector search) | In-memory store | Very low latency | Small to medium, latency-critical sets |
| **FAISS, hnswlib, Annoy** | Libraries, not databases | Fast in-process search, full control | Offline jobs, research, custom services |

Choose based on scale, filtering needs, hybrid search, operational skills and budget — and remember the cheapest option is usually the database you already operate.

## Sizing: how much memory?

```text
 raw vectors   = number_of_vectors × dimensions × bytes_per_value
 1M × 1,024 × 4 bytes (float32)  ≈ 4.1 GB
 HNSW links    ≈ number_of_vectors × M × 2 × 4–8 bytes   → roughly another 0.1–0.5 GB for M = 16
 + metadata and text (often stored separately or on disk)
```

| Scale | Rough approach |
| --- | --- |
| < 100k vectors | Anything works, even brute force |
| 100k – 10M | pgvector HNSW or a single-node vector DB; fits in RAM on a modest server, more so with int8/half precision |
| 10M – 1B+ | Quantisation, disk-based indexes, sharded clusters |

## Updates, deletes and re-indexing

- **Inserts and updates**: HNSW supports incremental inserts; updating a vector is a delete plus insert.
- **Deletes**: often "soft" (marked) and cleaned up by background maintenance (vacuum/compaction). Monitor index bloat.
- **Changing the embedding model** requires a full re-embed into a **new index**; run both, compare retrieval metrics, then switch (blue–green re-indexing).
- **Rebuilds** can be heavy: schedule them, and size build memory (`maintenance_work_mem` in PostgreSQL) appropriately.

## Multi-tenancy and security

A platform with many institutes or courses must keep each tenant's content separate:

| Approach | How | Trade-off |
| --- | --- | --- |
| Shared index + tenant filter | One table, `tenant_id` column, filter every query | Simple; filters must never be forgotten; noisy neighbours |
| Partition per tenant | PostgreSQL partitions or one collection per tenant | Better isolation and filter performance; more objects to manage |
| Separate database per large tenant | Dedicated instance | Strongest isolation; most operational cost |

Enforce tenant and permission filters in the data-access layer (or with PostgreSQL row-level security), not in prompts. Embeddings can leak information about the original text, so protect them like the content itself.

## Scaling and reliability

- **Replication** for read throughput and failover (read replicas in PostgreSQL; replica sets in vector DBs) ([database replication](/notes/system-design/database-replication/)).
- **Sharding** for very large indexes: split vectors across nodes (by tenant, or randomly), query shards in parallel, merge top-k results — a scatter-gather pattern ([sharding and consistent hashing](/notes/system-design/sharding-and-consistent-hashing/)).
- **Caching** frequent query results and embeddings of frequent questions.
- **Backups**: vectors can be regenerated from source content, but that costs time and money — back them up anyway, and keep source content as the true source of truth.

## Common mistakes

- **Adopting a new vector database** before trying pgvector in the PostgreSQL you already run.
- **Mismatched distance metric** (indexing with L2 when the model expects cosine).
- **Dimension mismatches** after changing models.
- **Post-filtering selective filters**, returning too few results.
- **Never measuring recall** of the ANN index against exact search.
- **Ignoring memory** until the index no longer fits in RAM.
- **Forgetting deletes**, leaving unpublished content searchable.
- **Tenant isolation by prompt** instead of by query filters.

## Interview questions to practise

**1. Why do we need approximate nearest neighbour indexes?**
Exact search compares the query with every vector, so cost grows linearly with data and becomes too slow for millions of vectors at high query rates. ANN indexes such as HNSW or IVF find almost the best matches in milliseconds, trading a small amount of recall for large speed gains.

**2. Explain HNSW in simple terms.**
Vectors are nodes in a layered graph: sparse upper layers with long links, dense lower layers with short links. A search starts at the top, greedily moves towards the query, and descends layers, refining to the nearest neighbours in a small number of hops. Parameters M, ef_construction and ef_search trade memory and speed for recall.

**3. How do metadata filters affect vector search?**
Post-filtering can discard most results when filters are selective; pre-filtering is accurate but can degrade to brute force; filter-aware indexes or partitioning by common filters solve this. Recall must be tested with realistic filters.

**4. When would you use pgvector instead of a dedicated vector database?**
When you already run PostgreSQL and have up to millions of vectors: you get transactions, joins with business data, familiar backups and permissions, and one less system to operate. Dedicated engines become attractive at very large scale, heavy filtering or specialised features.

**5. Estimate memory for 5 million 768-dimensional vectors.**
5M × 768 × 4 bytes ≈ 15.4 GB as float32, plus HNSW graph overhead (roughly a few hundred MB to a few GB depending on M) and metadata; int8 quantisation would cut vector storage to about 3.8 GB.

## Key takeaways

- Vector databases store vectors plus metadata and answer nearest-neighbour queries.
- Exact search is perfect but linear; ANN indexes (HNSW, IVF) trade a little recall for speed.
- Quantisation shrinks memory; re-scoring restores accuracy.
- Filters and multi-tenancy must be designed into queries and indexes, not prompts.
- Start with pgvector if you run PostgreSQL; measure recall, latency and memory as you grow.

**Next:** getting the best passages, not just similar ones — [retrieval, reranking and hybrid search](/notes/system-design/retrieval-reranking-hybrid-search/).
