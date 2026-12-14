---
title: Caching and Queues for AI
description: Applying classic caching and queueing to AI workloads — prompt caching, exact response caching, semantic caching with embeddings and its risks, caching embeddings and retrieval results, invalidation and personalisation rules, moving slow AI work to queues and workers, batch APIs, priorities, backpressure against provider rate limits, and idempotent AI jobs.
---

## The idea in one sentence

**Caching avoids paying for the same AI work twice — by reusing processed prompt prefixes, stored answers, embeddings and retrieval results — and queues move slow or non-urgent AI work out of the user's request into background workers that run at a controlled rate, so the system stays fast, affordable and within provider limits.**

These are the same tools from [caching](/notes/system-design/caching/) and [message queues](/notes/system-design/message-queues/), adapted to a component that is slow, expensive per call and probabilistic.

## A real-life picture: the coaching centre's doubt desk

At a coaching centre, the same doubts come up every year: "What is the difference between TCP and UDP?" A wise teacher writes a **model answer** once and hands out copies (response caching). The teacher keeps the **syllabus and notes open on the desk** instead of fetching them for every student (prompt caching). For long requests — "please check my 20-page project report" — students **drop their reports in a tray**, and the teacher reviews them in order through the day (a queue), rather than making everyone stand in line.

## Part 1 — Caching

### The layers of AI caching

```text
 request ─► [1] response cache (exact) ─► [2] semantic cache ─► [3] retrieval cache ─► [4] embedding cache
                                                                    ─► model call with [5] prompt caching (provider side)
```

| Layer | What is reused | Saves | Risk |
| --- | --- | --- | --- |
| **Prompt caching** (provider) | The processed form of an identical prompt prefix | Input cost and time to first token | Almost none; must keep prefixes byte-identical |
| **Exact response cache** | The full answer for an identical (normalised) request | The entire model call | Stale or personalised answers |
| **Semantic cache** | An answer to a *similar* earlier question | The entire model call | Wrong answer for a question that only looks similar |
| **Retrieval cache** | Search results for a query | Embedding + vector search time | Stale after content changes |
| **Embedding cache** | The vector for a given text | Embedding API calls | Must be keyed by model version |

### 1. Prompt caching (provider side)

Most AI requests share a long, stable prefix: system instructions, tool definitions, a long reference document. Providers can cache the processed prefix so repeated requests read it at a fraction of the input price and start faster ([tokens and context windows](/notes/system-design/tokens-and-context-windows/)).

Rules that make it work:

- **Stable content first**, variable content last: `tools → system instructions → reference material → conversation → new question`.
- **No timestamps, request IDs or shuffled lists** inside the cached prefix.
- **Deterministic serialisation** (sorted JSON keys, fixed tool order).
- **Verify** with the usage fields that report cache reads; if they stay at zero, something in the prefix keeps changing.

This is usually the **cheapest, safest optimisation** available.

### 2. Exact response caching

If two requests are identical after normalisation, return the stored answer:

```python
import hashlib
import json


def cache_key(feature: str, model: str, prompt_version: str, system: str, messages: list[dict]) -> str:
    payload = json.dumps({"f": feature, "m": model, "p": prompt_version, "s": system, "msg": messages},
                         sort_keys=True, ensure_ascii=False)
    return "ai:resp:" + hashlib.sha256(payload.encode()).hexdigest()


def cached_complete(redis, model, feature, prompt_version, system, messages, ttl_seconds=86_400):
    key = cache_key(feature, model.name, prompt_version, system, messages)
    hit = redis.get(key)
    if hit is not None:
        return json.loads(hit) | {"cache": "hit"}
    result = model.complete(system, messages, max_tokens=600)
    redis.set(key, json.dumps({"text": result.text}), ex=ttl_seconds)
    return {"text": result.text, "cache": "miss"}
```

Include in the key **everything that changes the answer**: model, prompt version, retrieved context, user-specific facts. Good targets: definitions and FAQs ("What is a CDN?"), generated content that is the same for everyone (lesson summaries, quiz questions per lesson), and deterministic transformations (formatting, translation of fixed text).

### 3. Semantic caching

Students ask the same thing in many ways: "what is a cdn", "CDN kya hota hai", "explain content delivery network". A **semantic cache** embeds the new question, finds the most similar cached question, and reuses its answer if the similarity is above a threshold.

```python
def semantic_lookup(question: str, embed, index, threshold: float = 0.93):
    vector = embed(question)
    best = index.nearest(vector, k=1, filters={"feature": "tutor-faq"})   # a small vector index of past questions
    if best and best.score >= threshold:
        return best.item["answer"]
    return None
```

Semantic caching is powerful but **risky**: "What is a primary key?" and "What is a foreign key?" are very similar as vectors, and opposite in meaning for a learner. Safer practices:

- Use it only for **general, non-personal** questions (definitions, FAQs), never for answers that depend on the user's data, grades or account.
- Set a **high threshold**, tuned on a labelled set of question pairs that should and should not match.
- Scope by **feature, course and language**; include the prompt version.
- Prefer **curated answers**: pre-generate, review and store answers for the top FAQ questions, and let the semantic cache serve only those.
- Monitor hit rate and **wrong-hit reports**.

### 4. Caching embeddings and retrieval

- Cache embeddings by `hash(model_version, text)` — re-embedding identical text (during re-indexing or repeated queries) is pure waste.
- Cache retrieval results for popular queries for a short time, invalidated when the index changes (store an index version in the key).

### Invalidation and personalisation rules

The classic hard problem gets harder with AI:

| Change | Invalidate |
| --- | --- |
| Prompt version or model changed | Everything keyed by them (include both in keys) |
| Lesson content edited | Retrieval caches and cached answers that used it (tag entries with source document IDs) |
| Policy changed (refund rules) | All cached answers about the policy |
| User-specific data | Never share across users; key per user or do not cache |

Never cache answers that contain **one user's personal data** in a shared cache, and keep TTLs short where facts change.

## Part 2 — Queues for AI work

### What belongs in a queue

| Interactive (synchronous, streamed) | Background (queued) |
| --- | --- |
| Tutor chat answer | Grading 300 assignments with feedback |
| Quick hint during a quiz | Generating a question bank for a new course |
| Search-as-you-type suggestions | Summarising every lecture transcript |
| | Re-embedding content after edits |
| | Nightly analysis of student doubts by topic |
| | Long agent tasks (research, report generation) |

Queued work is **cheaper** (batch APIs, off-peak capacity, smaller models), **more reliable** (retries, no request timeouts) and **kinder to rate limits**.

### The architecture

```text
 App ─► POST /assignments/91/feedback ─► store job (status = queued) ─► enqueue {job_id}
                                                                         │
                         Workers (pool sized to provider limits) ◄───────┘
                           │  take job → load data → call model (via the AI gateway)
                           │  → validate output → save result → status = done → notify student
                           └─ failures: retry with backoff → dead-letter queue → human review
 Student UI: "Feedback is being prepared…" → push / email when ready
```

Key design points:

- **Idempotent jobs**: a job may run twice (worker crash, redelivery). Key results by job ID and skip if already done ([idempotency](/notes/system-design/idempotency/)). AI calls cost money, so avoid paying twice: check for an existing result before calling the model.
- **Store inputs by reference**: the job message carries IDs; workers load the data, so messages stay small.
- **Validate outputs** (schema, policy) before saving; route failures to human review.
- **Progress and notification**: status in the database, push or email on completion.

### Respecting provider rate limits: backpressure

Providers limit requests and tokens per minute. If 50 workers all fire at once, most get rate-limited, retry, and waste time.

- **Size the worker pool** to the limit: with 400,000 tokens per minute and ~4,000 tokens per job, about 100 jobs per minute fit.
- Use a **shared token bucket** (in Redis) that workers draw from before each call, measured in tokens, not just requests ([rate limiting](/notes/system-design/rate-limiting/)).
- On a 429 response, **back off** with jitter and honour `retry-after`.
- Leave **headroom for interactive traffic**: background jobs should never starve the live tutor.

### Priorities

Use separate queues (or priority lanes) so urgent work is not stuck behind bulk work:

| Queue | Examples | Workers |
| --- | --- | --- |
| `ai-interactive-overflow` | Live requests that were deferred during spikes | Always reserved capacity |
| `ai-standard` | Assignment feedback due today | Normal pool |
| `ai-bulk` | Question-bank generation, re-embedding, analytics | Only spare capacity, off-peak, batch API |

### Batch APIs

Many providers offer **batch processing**: submit thousands of requests in one job, get results within hours, typically at around **half the price**. Ideal for bulk generation, offline evaluation runs and nightly analysis. Results can arrive in any order — key them by your own request IDs.

### Long-running agent tasks

Agent tasks that take minutes need **durable execution**: save progress after each step so a crash resumes rather than restarts (and re-pays). Workflow engines (Temporal, Celery chains with state, cloud step functions) or a simple "steps completed" record per task both work.

## A worked example: assignment feedback for a batch

300 students submit system design assignments at the deadline (midnight). Design:

1. Submission saved; a `feedback` job is enqueued per submission with priority by course.
2. Workers draw from a token bucket sized to the provider limit, leaving 30% for live tutoring.
3. Each job: load the submission and rubric (stable rubric text cached via prompt caching), call the model for structured feedback, validate the JSON, flag low scores for human review.
4. Results saved; students notified in the morning.
5. Monitoring: queue depth, age of the oldest job, failures, cost per job.

Cost and speed: prompt caching makes the shared rubric cheap; running overnight smooths load; using the batch API (if hours of delay are acceptable) halves the cost.

## Common mistakes

- **Breaking prompt caching** with dynamic values at the start of prompts.
- **Response caching without the prompt version, model or context in the key.**
- **Semantic caching personal or high-stakes answers**, or with a low threshold.
- **Shared caches containing one user's personal data.**
- **Synchronous calls for long AI jobs**, hitting timeouts and frustrating users.
- **Workers ignoring provider rate limits**, causing retry storms.
- **Non-idempotent AI jobs** that pay twice and save duplicates.
- **Bulk jobs starving interactive features** of capacity.

## Interview questions to practise

**1. What kinds of caching apply to AI systems?**
Provider prompt caching for stable prefixes, exact response caching for identical normalised requests, semantic caching for paraphrased general questions, retrieval caching, and embedding caching — each keyed by model and prompt version, with invalidation tied to content changes.

**2. What are the risks of semantic caching and how do you limit them?**
Returning an answer to a question that is similar but different in meaning, or leaking personalised answers. Limit it to general non-personal questions, use a high tuned threshold, scope by feature, course and language, prefer curated answers, and monitor wrong hits.

**3. Which AI tasks should go through a queue?**
Anything slow, bulk or not needed immediately: grading, report and content generation, summarisation, re-embedding, analytics and long agent tasks — run by workers with retries, idempotency, progress tracking and notifications.

**4. How do you keep background AI jobs within provider rate limits?**
Size the worker pool to the token and request limits, draw from a shared token bucket before each call, back off with jitter on 429s honouring `retry-after`, and reserve headroom for interactive traffic using priority queues.

**5. How would you cut the cost of generating feedback for 10,000 assignments?**
Cache the shared rubric and instructions via prompt caching, run jobs asynchronously in off-peak windows or via a batch API, use structured outputs with concise feedback, route simple submissions to a cheaper model after evaluation, and avoid duplicate processing with idempotent jobs.

## Key takeaways

- Prompt caching is the safest, cheapest win: keep prefixes stable.
- Cache responses only with complete keys and clear invalidation; never share personal answers.
- Semantic caching needs high thresholds, narrow scope and monitoring.
- Move slow or bulk AI work to queues with idempotent jobs, priorities and notifications.
- Respect provider limits with token-aware backpressure, and use batch APIs for non-urgent work.

**Next:** keeping AI systems safe and secure — [guardrails and AI security](/notes/system-design/guardrails-and-ai-security/).
