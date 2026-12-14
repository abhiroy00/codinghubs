---
title: Retrieval, Reranking and Hybrid Search
description: Getting the right passages into the prompt — keyword search with BM25, dense vector search, combining them with reciprocal rank fusion, cross-encoder and LLM rerankers, query rewriting, multi-query and HyDE, metadata boosts, deduplication and diversity, the two-stage retrieve-then-rerank architecture, and measuring retrieval quality.
---

## The idea in one sentence

**Good retrieval casts a wide net with fast methods — keyword search and vector search together (hybrid search) — and then uses a slower, more accurate model to reorder the best candidates (reranking), so that the few passages placed in the prompt are the ones that actually answer the question.**

In [retrieval-augmented generation](/notes/system-design/retrieval-augmented-generation/), the answer can only be as good as the passages retrieved. This note is about improving that step.

## A real-life picture: hiring for a job

A company receives 5,000 applications.

1. **Screening**: a quick filter by keywords ("Python", "3+ years") **and** by an overall sense of fit picks 100 candidates. Fast, but rough.
2. **Interviews**: an experienced interviewer spends real time with each of those 100 and ranks them carefully. Slow, but accurate.
3. **Offers** go to the top 5.

Nobody interviews all 5,000 (too slow), and nobody hires straight from the keyword filter (too rough). Retrieval works the same way: **cheap recall first, expensive precision second**.

## The two-stage architecture

```text
 Query ─► rewrite / expand (optional)
        ├─► Keyword search (BM25)  ── top 50 ─┐
        └─► Vector search (ANN)    ── top 50 ─┼─► fuse (RRF) ─► ~50 candidates ─► rerank ─► top 5 ─► prompt
                 (both with permission and metadata filters)    dedupe, diversify
```

- **Stage 1 — retrieval (recall)**: fast methods over millions of chunks, aiming to make sure the right passages are *somewhere* in the candidate list.
- **Stage 2 — reranking (precision)**: an accurate but slower model scores each candidate against the query, putting the best at the top.

## Keyword search: BM25

**BM25** is the classic ranking function used by search engines (Elasticsearch, OpenSearch, Lucene, PostgreSQL full-text with extensions). It scores a document higher when:

- it contains the query's words **often** (term frequency, with diminishing returns),
- those words are **rare across the collection** (inverse document frequency — "PACELC" matters more than "the"),
- the document is **not unusually long** (length normalisation).

Keyword search is excellent for **exact terms**: names ("Raft", "Snowflake ID"), error messages ("ERR_CONNECTION_REFUSED"), code identifiers (`SELECT … FOR UPDATE SKIP LOCKED`), course codes and numbers. It is poor at synonyms and paraphrases.

PostgreSQL's built-in full-text search gives a good keyword baseline without new infrastructure:

```sql
ALTER TABLE course_chunks
    ADD COLUMN search_text tsvector
    GENERATED ALWAYS AS (to_tsvector('english', lesson || ' ' || content)) STORED;
CREATE INDEX course_chunks_search_idx ON course_chunks USING gin (search_text);

SELECT chunk_key, ts_rank_cd(search_text, query) AS rank
FROM   course_chunks, websearch_to_tsquery('english', $1) AS query
WHERE  search_text @@ query AND course_id = ANY($2)
ORDER  BY rank DESC
LIMIT  50;
```

## Dense (vector) search

[Embeddings](/notes/system-design/embeddings/) capture meaning, so vector search finds "How do I stop a slow service from taking down my app?" → *Circuit Breaker*, even with no shared words. It struggles with rare exact terms, numbers, negation ("not") and very short queries. Stored and searched in a [vector database](/notes/system-design/vector-databases/).

## Hybrid search: combining both

The two methods fail in different ways, so combining them improves recall substantially in most real systems.

### Reciprocal rank fusion (RRF)

Scores from BM25 and cosine similarity are on different scales and cannot be added directly. **RRF** ignores the raw scores and combines **ranks**:

```text
 RRF_score(doc) = Σ over each result list of  1 / (k + rank_in_that_list)      (k is usually 60)
```

A document ranked well by both methods rises to the top; a document found by only one still gets credit.

```python
def reciprocal_rank_fusion(result_lists: list[list[str]], k: int = 60, limit: int = 50) -> list[str]:
    """Each list holds chunk ids, best first. Returns fused ids, best first."""
    scores: dict[str, float] = {}
    for results in result_lists:
        for rank, chunk_id in enumerate(results, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)[:limit]


keyword = ["cb-03", "rate-02", "cb-05", "retry-01"]
vector = ["cb-05", "cb-03", "bulkhead-01", "timeouts-02"]
print(reciprocal_rank_fusion([keyword, vector]))   # cb-03 and cb-05 first: both lists agree on them
```

Alternatives: **weighted score fusion** (normalise both scores, then combine with weights such as 0.3 keyword + 0.7 vector) — tunable, but more sensitive to score distributions. Several search engines and vector databases provide hybrid search built in.

## Reranking

A reranker looks at the **query and a candidate passage together** and outputs a relevance score. Because it reads both texts jointly, it is much more accurate than comparing two independently computed vectors — and much slower, which is why it only runs on the shortlist.

| Reranker type | How | Speed and cost | Notes |
| --- | --- | --- | --- |
| **Cross-encoder** (e.g. open-source models of the "bge-reranker" or "ms-marco" family) | A transformer reads `[query, passage]` and outputs a score | Tens of milliseconds for ~50 passages on a GPU; slower on CPU | Strong default; can self-host |
| **Hosted rerank APIs** | Send query + candidates, receive scores | Per-call pricing; low effort | Quick to adopt |
| **LLM as reranker** | Ask a model to rate or order passages | Slowest and most expensive | Flexible; useful when criteria are complex ("prefers the newest policy") |

```python
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("BAAI/bge-reranker-base")        # an open-source cross-encoder; downloads once


def rerank(query: str, candidates: list[dict], top_n: int = 5) -> list[dict]:
    pairs = [(query, c["text"]) for c in candidates]
    scores = reranker.predict(pairs)                        # one relevance score per (query, passage)
    for candidate, score in zip(candidates, scores):
        candidate["rerank_score"] = float(score)
    return sorted(candidates, key=lambda c: c["rerank_score"], reverse=True)[:top_n]
```

Tips:

- Rerank **30–100** candidates: fewer limits recall; more adds latency.
- Use rerank scores for a **relevance cut-off** ("nothing scored high enough → answer 'not covered'").
- Measure the added latency against your [latency budget](/notes/system-design/ai-cost-and-latency/).

## Improving the query

Students rarely type perfect search queries.

| Technique | What it does | Example |
| --- | --- | --- |
| **Standalone rewriting** | Use conversation history to make the query self-contained | "what about the second one?" → "What is the half-open state of a circuit breaker?" |
| **Spelling and normalisation** | Fix typos, expand abbreviations | "cosistent hasing" → "consistent hashing"; "LB" → "load balancer" |
| **Multi-query** | Generate several phrasings, retrieve for each, fuse results | "why is my api slow under load" → also "API latency at high traffic", "performance bottlenecks" |
| **Decomposition** | Split compound questions | "Compare Kafka and RabbitMQ and say which suits notifications" → two retrievals |
| **HyDE** (hypothetical document embeddings) | Ask a model to write a hypothetical answer, then embed *that* for search | Useful when questions are short and documents are long |
| **Translation** | Map Hinglish or Hindi questions to the corpus language (or use multilingual embeddings) | "load balancer kaise kaam karta hai" → "How does a load balancer work?" |

Use a **small, fast model** for these steps, and keep them optional — each adds latency and cost. Measure whether each one actually improves retrieval metrics.

## After reranking: dedupe, diversify, boost

- **Deduplicate** near-identical chunks (the same paragraph in a lesson and its PDF handout).
- **Diversify** (for example with maximal marginal relevance, MMR): prefer a set of passages that together cover the question rather than five versions of the same point.
- **Metadata boosts**: prefer the student's current course and module, newer content, official notes over forum posts.
- **Expand context**: if a small chunk wins, include its neighbouring chunks or its parent section so the model sees enough context.
- **Order** the final passages by relevance (most relevant first) and keep within the prompt's token budget.

## Measuring retrieval quality

Build a labelled set of real questions with the chunks that answer them, then compute:

| Metric | Meaning |
| --- | --- |
| **Recall@k** | Fraction of questions where at least one correct chunk appears in the top k |
| **Precision@k** | Fraction of the top k that are relevant |
| **MRR** (mean reciprocal rank) | Average of 1 / rank of the first correct result — rewards putting it at the top |
| **nDCG** | Rewards relevant results near the top, supports graded relevance |

```python
def mean_reciprocal_rank(test_set: list[dict], retrieve) -> float:
    total = 0.0
    for item in test_set:
        ranked = [c["chunk_id"] for c in retrieve(item["question"])]
        for position, chunk_id in enumerate(ranked, start=1):
            if chunk_id in item["relevant_chunk_ids"]:
                total += 1 / position
                break
    return total / len(test_set)
```

Compare configurations on the same set:

| Configuration | Recall@20 | MRR | p95 latency |
| --- | --- | --- | --- |
| Vector only | | | |
| Keyword only | | | |
| Hybrid (RRF) | | | |
| Hybrid + reranker | | | |
| Hybrid + rewriting + reranker | | | |

Typical pattern: hybrid improves recall@20; reranking improves MRR and the quality of the top 5; each step adds latency. Choose the cheapest configuration that meets your quality bar. Also watch **production signals**: answers marked unhelpful, "not covered" rates, and which sources get cited.

## Common mistakes

- **Vector search only**, missing exact terms and codes.
- **Adding raw scores** from different methods instead of fusing ranks or normalising.
- **Reranking too few candidates** (the right passage was never in the shortlist) or too many (latency explodes).
- **No relevance threshold**, so weak passages are passed to the model, inviting hallucination.
- **Query rewriting everywhere** without measuring its benefit.
- **Duplicate passages** wasting the context budget.
- **Tuning on a handful of examples** instead of a real labelled set.

## Interview questions to practise

**1. Why use hybrid search?**
Keyword search (BM25) excels at exact terms, names and codes; vector search handles paraphrases and meaning. They fail differently, so combining them — commonly with reciprocal rank fusion — gives better recall than either alone.

**2. What is reciprocal rank fusion?**
A way to merge ranked lists by summing 1/(k + rank) for each document across lists, ignoring incomparable raw scores; documents ranked highly by several methods rise to the top.

**3. What does a reranker do, and why not use it on everything?**
It scores each query–passage pair jointly (e.g. with a cross-encoder), which is far more accurate than comparing separate embeddings, but too slow and costly for millions of documents, so it runs only on a shortlist of tens of candidates from fast retrieval.

**4. How would you handle follow-up questions like "and the second one?"**
Rewrite the latest message into a standalone query using the conversation history with a small, fast model before retrieval, and evaluate whether rewriting improves retrieval metrics.

**5. How do you know a retrieval change helped?**
Measure recall@k, MRR or nDCG on a labelled set of real questions before and after, alongside latency and cost, and confirm with production signals such as helpfulness ratings and "not covered" rates.

## Key takeaways

- Retrieve broadly with cheap methods, then rerank a shortlist with an accurate model.
- Hybrid search (BM25 + vectors, fused with RRF) beats either alone on most real data.
- Rewrite, expand or translate queries where it measurably helps.
- Dedupe, diversify, boost and threshold before building the prompt.
- Measure retrieval with recall@k, MRR and nDCG on real questions, and watch latency.

**Next:** letting the model use tools and take steps on its own — [AI agents and tools](/notes/system-design/ai-agents-and-tools/).
