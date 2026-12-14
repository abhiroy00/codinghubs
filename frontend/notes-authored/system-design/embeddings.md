---
title: Embeddings
description: How embeddings turn text into vectors that capture meaning — what a vector space is, cosine similarity with code, semantic search vs keyword search, chunking documents, choosing embedding models, storing and indexing vectors, approximate nearest neighbour search, and uses beyond search such as deduplication, clustering and classification.
---

## The idea in one sentence

**An embedding is a list of numbers (a vector) produced by a model to represent the meaning of a piece of text — so that texts with similar meaning have vectors that point in similar directions, which lets a computer find "related" content by measuring distances instead of matching exact words.**

Embeddings are the foundation of **semantic search** and **retrieval-augmented generation (RAG)**, which is how an AI mentor answers from your course material instead of from memory (Module 11).

## A real-life picture: a library arranged by meaning

Imagine a library where books are not arranged alphabetically but placed on a giant map by **topic**: all cooking books in one area, Indian cooking near Thai cooking, baking a little further away; databases near distributed systems, which are near networking. To find books similar to the one in your hand, you simply look at its **neighbours on the map** — even if their titles share no words with it.

An embedding model gives every piece of text **coordinates on such a map** — not in two dimensions, but in hundreds or thousands.

## Keyword search vs semantic search

A student asks: **"How do I stop one slow service from crashing the whole app?"**

- **Keyword search** looks for those exact words. The lesson titled "Circuit Breaker" never says "crashing the whole app" — it says "cascading failure". Keyword search may miss it.
- **Semantic search** embeds the question and finds lessons whose embeddings are close — "Circuit Breaker", "Bulkheads", "Timeouts" — because they **mean** the same thing.

| | Keyword search (BM25, full-text indexes) | Semantic search (embeddings) |
| --- | --- | --- |
| Matches | Exact words and their variants | Meaning, paraphrases, synonyms, even other languages |
| Strong at | Names, codes, error messages, rare terms ("ERR_CONNECTION_REFUSED", "PACELC") | Natural-language questions, vague descriptions |
| Weak at | Synonyms and paraphrases | Exact identifiers, very specific terms, negation |
| Infrastructure | Search engine or database full-text index | Embedding model + vector index |

Production systems usually combine both — **hybrid search** — and then rerank results (Module 11).

## What an embedding looks like

```text
 "circuit breaker pattern"     → [ 0.021, -0.113,  0.087, …, 0.004]   (e.g. 1,024 numbers)
 "stop cascading failures"     → [ 0.019, -0.098,  0.091, …, 0.011]   (close to the one above)
 "paneer butter masala recipe" → [-0.140,  0.052, -0.003, …, 0.120]   (far away)
```

The individual numbers have no human-readable meaning; only the **relationships between vectors** matter.

## Measuring similarity

The most common measure is **cosine similarity**: the cosine of the angle between two vectors. 1 means the same direction (very similar), 0 means unrelated, and negative means opposite.

```python
import math


def cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    return dot / (norm_a * norm_b)


# toy 3-dimensional "embeddings" to see the idea
circuit_breaker = [0.9, 0.1, 0.0]
cascading_failure = [0.8, 0.2, 0.1]
recipe = [0.0, 0.1, 0.95]
print(round(cosine_similarity(circuit_breaker, cascading_failure), 3))   # high, about 0.98
print(round(cosine_similarity(circuit_breaker, recipe), 3))              # low, about 0.01
```

If vectors are **normalised** to length 1 (many embedding models do this), cosine similarity equals the plain **dot product**, which is faster to compute. Other measures you will see: Euclidean (L2) distance and inner product. Use the measure the embedding model was trained for.

## Semantic search, end to end

```text
 Indexing (offline, when content changes)                Querying (online, per question)
 ─────────────────────────────────────────               ──────────────────────────────────
 Course lessons, PDFs, transcripts                       Student question
        │ split into chunks                                     │ embed with the SAME model
        ▼                                                       ▼
 Embedding model ──► vectors ──► Vector index ◄──── nearest-neighbour search (top k)
                      + metadata (course, lesson, URL, access rules)    │
                                                                        ▼
                                                       relevant chunks → shown to the user
                                                       or given to an LLM as context (RAG)
```

A minimal in-memory version, to understand the mechanics (production systems use a vector index, covered in Module 11):

```python
import numpy as np


class TinyVectorIndex:
    def __init__(self):
        self.vectors: list[np.ndarray] = []
        self.items: list[dict] = []

    def add(self, vector: list[float], item: dict) -> None:
        v = np.asarray(vector, dtype=np.float32)
        self.vectors.append(v / np.linalg.norm(v))            # normalise once, at insert time
        self.items.append(item)

    def search(self, query_vector: list[float], k: int = 5, course_id: int | None = None) -> list[tuple[float, dict]]:
        q = np.asarray(query_vector, dtype=np.float32)
        q = q / np.linalg.norm(q)
        scores = np.stack(self.vectors) @ q                     # cosine similarity for every chunk at once
        ranked = np.argsort(-scores)
        results = []
        for i in ranked:
            if course_id is not None and self.items[i]["course_id"] != course_id:
                continue                                        # metadata filter: only this course's content
            results.append((float(scores[i]), self.items[i]))
            if len(results) == k:
                break
        return results
```

The `embed()` function that produces the vectors comes from an embedding model — an API call to an embedding provider, or a local open-source model (for example via the `sentence-transformers` library). **The same model must embed both the documents and the queries.**

## Chunking: what exactly do you embed?

You rarely embed a whole 40-page document as one vector — its meaning gets averaged into mush, and you could not point to the relevant paragraph. Instead, split content into **chunks**:

| Strategy | How | Notes |
| --- | --- | --- |
| Fixed size | e.g. 300–800 tokens with 10–20% overlap | Simple; may cut sentences or sections in half |
| Structure-aware | Split by headings, sections, paragraphs, slides, code blocks | Usually better for course notes and docs |
| Semantic | Split where the topic changes (based on embedding similarity between sentences) | More compute; helpful for long transcripts |
| Parent–child | Embed small chunks for precise matching, but return the larger parent section as context | Precise retrieval with enough surrounding context |

Store **metadata** with each chunk: source document, heading path ("Module 7 › Circuit Breaker › The three states"), URL, course ID, language, last updated time, and **access permissions**. Metadata enables filtering (only courses this student is enrolled in), citations, and updates.

A small structure-aware chunker for Markdown notes:

```python
import re


def chunk_markdown(text: str, source: str, max_chars: int = 2400) -> list[dict]:
    """Split on ## and ### headings, then split very long sections by paragraphs."""
    chunks, heading = [], ""
    for section in re.split(r"\n(?=#{2,3} )", text):
        lines = section.strip().splitlines()
        if not lines:
            continue
        if lines[0].startswith("#"):
            heading = lines[0].lstrip("# ").strip()
        buffer = ""
        for paragraph in section.split("\n\n"):
            if len(buffer) + len(paragraph) > max_chars and buffer:
                chunks.append({"source": source, "heading": heading, "text": buffer.strip()})
                buffer = ""
            buffer += paragraph + "\n\n"
        if buffer.strip():
            chunks.append({"source": source, "heading": heading, "text": buffer.strip()})
    return chunks
```

A useful trick: prepend the heading path to the chunk text before embedding ("Circuit Breaker › Fallbacks: …") so short chunks carry their context.

## Choosing an embedding model

| Consideration | Questions |
| --- | --- |
| **Quality on your data** | Test on real questions from your users — public leaderboards (such as MTEB) are only a starting point |
| **Languages** | Do students ask in Hindi, Hinglish or regional languages? Use a multilingual model and test it |
| **Dimensions** | 384–3,072 numbers; more dimensions can mean better quality but more storage and slower search. Some models let you shorten vectors |
| **Maximum input length** | Chunks must fit the model's input limit |
| **Cost and hosting** | API price per million tokens vs running an open-source model on your own CPU/GPU |
| **Stability** | Changing the embedding model means **re-embedding everything** — vectors from different models are not comparable |

Storage estimate: 1 million chunks × 1,024 dimensions × 4 bytes (float32) ≈ **4 GB** of raw vectors (plus index overhead). Quantisation (storing 8-bit or 1-bit versions) can cut this by 4–32× with a small loss in quality.

## Storing and searching vectors at scale

Comparing a query with every vector (brute force) is fine for tens of thousands of chunks, and is exact. For millions, use **approximate nearest neighbour (ANN)** indexes, which find *almost* the best matches very quickly:

- **HNSW** (Hierarchical Navigable Small World graphs): very popular, fast and accurate, memory-hungry.
- **IVF** (inverted file with clustering) and **product quantisation**: smaller memory, slightly lower accuracy.

Where to store them: **pgvector** in PostgreSQL (a great default if you already run PostgreSQL), dedicated vector databases (Qdrant, Weaviate, Milvus, Pinecone), or search engines with vector support (OpenSearch, Elasticsearch). Module 11 compares them in [vector databases](/notes/system-design/vector-databases/).

## Keeping embeddings fresh

Content changes: lessons are edited, new videos get transcripts, old courses are retired.

- Store a **content hash** with each chunk; re-embed only changed chunks.
- Run indexing as an **asynchronous pipeline** triggered by content events ([event-driven architecture](/notes/system-design/event-driven-architecture/)).
- **Delete** vectors for removed or unpublished content — otherwise the assistant keeps quoting retired material.
- When changing embedding models, build a **new index in parallel**, compare quality, then switch traffic.

## Beyond search: other uses of embeddings

| Use | Example on a learning platform |
| --- | --- |
| **Recommendations** | "Students who watched this lesson also found these helpful" — nearest lessons to what the student just completed |
| **Deduplication** | Detect near-duplicate forum questions or support tickets |
| **Clustering** | Group thousands of student doubts into themes to improve weak lessons |
| **Classification** | Route support tickets by comparing them with labelled examples |
| **Anomaly detection** | Flag assignment submissions that are unusually similar (possible copying) — always with human review |
| **Caching** | Semantic caching: reuse an earlier answer when a new question means the same thing (Module 12) |

## Common mistakes

- **Embedding queries and documents with different models** (or different versions).
- **Huge chunks** that blur meaning, or **tiny chunks** without context.
- **No metadata or permission filters**, so a student retrieves content from courses they have not purchased.
- **Semantic search alone** for queries full of exact codes and names — use hybrid search.
- **Never re-indexing**, leaving stale or deleted content searchable.
- **Choosing a model from a leaderboard** without testing on your own questions and languages.
- **Ignoring storage and memory** for ANN indexes at millions of vectors.

## Interview questions to practise

**1. What is an embedding?**
A fixed-length vector produced by a model to represent the meaning of text (or images, audio), such that semantically similar inputs map to nearby vectors, enabling similarity search, clustering and classification.

**2. How does semantic search differ from keyword search?**
Keyword search matches exact terms (great for names, codes and rare words); semantic search compares embedding vectors and finds content with similar meaning even with different words. Production systems often combine both and rerank.

**3. How would you chunk course material for retrieval?**
Split by structure — headings, sections, paragraphs, slides — into chunks of a few hundred tokens with some overlap, attach metadata (course, lesson, heading path, URL, permissions, language, updated time), optionally embed small chunks but return larger parent sections, and re-embed only changed chunks.

**4. What happens if you switch embedding models?**
All existing vectors become incompatible with new query vectors, so you must re-embed the entire corpus into a new index, evaluate quality, and switch over, ideally running both in parallel during migration.

**5. How do you search millions of vectors quickly?**
With approximate nearest neighbour indexes such as HNSW or IVF with quantisation, in pgvector or a vector database, trading a little recall for large speed gains, combined with metadata filters.

## Key takeaways

- Embeddings map meaning to vectors; similar meaning means nearby vectors.
- Cosine similarity (or dot product on normalised vectors) measures closeness.
- Chunk content by structure, attach rich metadata including permissions, and keep it fresh.
- Use the same embedding model for documents and queries; switching means re-embedding.
- Combine semantic and keyword search; use ANN indexes at scale.

**Next:** how to instruct a model clearly and reliably — [prompt engineering](/notes/system-design/prompt-engineering/).
