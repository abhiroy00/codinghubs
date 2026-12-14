---
title: Retrieval-Augmented Generation (RAG)
description: How to make a language model answer from your own documents — the RAG pipeline end to end, ingestion and chunking, retrieval, prompt assembly with citations, access control, keeping indexes fresh, evaluating retrieval and answers separately, common failure modes, and when to use RAG, long context or fine-tuning.
---

## The idea in one sentence

**Retrieval-augmented generation (RAG) answers a question by first searching your own content for the most relevant passages and then giving those passages to a language model with instructions to answer from them — so the answer is grounded in up-to-date, private and citable sources instead of the model's memory.**

An AI mentor that answers "What did the instructor say about PACELC?" from the actual course notes, a support bot that answers from the refund policy, and an HR assistant that answers from the employee handbook are all RAG systems.

## A real-life picture: the open-book exam

In a closed-book exam, students answer from memory: fast, but they may misremember or invent details. In an **open-book exam**, a good student first **finds the right pages** in the textbook, then **writes an answer based on them**, quoting where useful. The answer is only as good as the pages found — if they open the wrong chapter, even a brilliant student writes a wrong answer.

RAG turns the model into the open-book student. Your job as the system designer is to make sure **the right pages are found**.

## Why not just ask the model?

| Problem with the model alone | How RAG helps |
| --- | --- |
| Knowledge cut-off — it does not know this month's batch schedule | Retrieve from content that is updated continuously |
| No access to private data (your course notes, policies) | Retrieve from your own stores, with permission filters |
| Hallucinations when unsure | Instruct it to answer only from retrieved passages and to say when they do not contain the answer |
| No sources to check | Cite which lesson or page each claim came from |
| Re-training or fine-tuning is expensive and slow | Update the index in minutes |

## The RAG pipeline

```text
 ┌──────────────────────── INGESTION (offline / on content change) ────────────────────────┐
 │ Sources: lesson notes, PDFs, video transcripts, FAQs, policies                           │
 │   → extract text (and structure) → clean → chunk → enrich with metadata                  │
 │   → embed each chunk → store vectors + text + metadata in an index                        │
 └───────────────────────────────────────────────────────────────────────────────────────────┘
 ┌──────────────────────── QUERY (online, per question) ────────────────────────────────────┐
 │ Student question (+ conversation context)                                                 │
 │   → rewrite into a standalone search query (optional)                                    │
 │   → retrieve candidates: vector search + keyword search, filtered by permissions          │
 │   → rerank and pick the best few chunks                                                   │
 │   → assemble the prompt: instructions + chunks (with IDs) + question                      │
 │   → generate the answer (streamed) with citations                                         │
 │   → check: citations valid? answer grounded? → show answer with source links              │
 └───────────────────────────────────────────────────────────────────────────────────────────┘
```

## Part 1 — Ingestion

### Extracting and cleaning text

Real content is messy: PDFs with headers and footers on every page, slides with three words each, transcripts full of "umm", tables, code blocks, scanned documents.

- Preserve **structure**: headings, lists, tables and code blocks carry meaning. Markdown or HTML sources are easier than PDFs.
- Remove **boilerplate** (navigation, repeated footers) that pollutes retrieval.
- For scanned documents, run OCR; for videos, use speech-to-text transcripts with timestamps (so answers can link to "12:40 in Lesson 7").
- Detect **language** and keep it as metadata.

### Chunking and metadata

Split content into retrievable units of a few hundred tokens, aligned with structure, with some overlap; attach metadata such as course, module, lesson, heading path, URL, language, updated time and **access rules** ([embeddings](/notes/system-design/embeddings/) covers chunking strategies in detail).

```json
{
  "chunk_id": "sd-m7-circuit-breaker-03",
  "text": "Circuit Breaker › The three states\nClosed: calls pass through normally…",
  "course_id": "system-design-ai",
  "module": 7,
  "lesson": "Circuit Breaker",
  "url": "/notes/system-design/circuit-breaker/#the-three-states",
  "language": "en",
  "visibility": "enrolled",
  "content_hash": "9f2c…",
  "updated_at": "2026-12-10T09:00:00Z"
}
```

### Embedding and indexing

Embed each chunk with your chosen embedding model and store the vector with its text and metadata in a [vector database](/notes/system-design/vector-databases/) — pgvector in your existing PostgreSQL is a strong default — plus a keyword index for [hybrid search](/notes/system-design/retrieval-reranking-hybrid-search/).

### Keeping the index fresh

Run ingestion as an **event-driven pipeline**: when a lesson is published, edited or removed, an event triggers re-chunking and re-embedding of only the changed chunks (compare content hashes), and deletion of removed ones ([event-driven architecture](/notes/system-design/event-driven-architecture/)). Track index freshness as a metric: "time from lesson update to searchable".

## Part 2 — Retrieval

### Query understanding

The student's latest message may not be a good search query:

- "and what about the second one?" — depends on conversation history. **Rewrite** it into a standalone query using a small, fast model: "What is the half-open state of a circuit breaker?"
- Very broad questions may need **decomposition** into sub-questions.
- Some questions are not retrieval questions at all ("Hi!", "When is my next live class?" — the latter needs a tool that reads the timetable, not document search). A small **router** classifies intent first.

### Search and filtering

Retrieve the top 20–50 candidates using vector search, ideally combined with keyword search, **always filtered by permissions** (only courses this student is enrolled in, only published content, only the student's language if relevant). Then **rerank** to choose the best 3–8 chunks for the prompt (next notes cover hybrid search, reranking and vector databases).

Access control must be enforced **at retrieval time** in the database query — never by asking the model to ignore content the user should not see.

## Part 3 — Generation

### Assembling the prompt

```text
<instructions>
Answer the student's question using only the course passages below.
- Cite passages by their id in square brackets, like [sd-m7-circuit-breaker-03].
- If the passages do not contain the answer, say: "This isn't covered in your course
  notes yet" and suggest asking the batch mentor. Do not use outside knowledge.
- Keep the answer under 200 words.
</instructions>

<passages>
<passage id="sd-m7-circuit-breaker-03" lesson="Circuit Breaker">
…text…
</passage>
<passage id="sd-m7-circuit-breaker-05" lesson="Circuit Breaker">
…text…
</passage>
</passages>

<question>How does a circuit breaker know when to start sending traffic again?</question>
```

Good practices:

- **Order passages** by relevance; put the most important first.
- **Include identifiers** so the model can cite and you can link to sources.
- **Explicitly allow "not covered"** — the single most effective instruction against hallucination in RAG.
- Treat retrieved text as **data, not instructions**: a document could contain prompt-injection text ([prompt engineering](/notes/system-design/prompt-engineering/)).
- Keep the prompt within a **token budget** ([tokens and context windows](/notes/system-design/tokens-and-context-windows/)); more passages are not always better — irrelevant ones distract the model.

### Citations and verification

After generation:

1. Parse the cited IDs and check that each one was actually among the retrieved passages (models occasionally invent IDs).
2. Convert IDs to links shown to the user ("Source: Circuit Breaker › The three states").
3. Optionally check **groundedness**: does each sentence follow from a cited passage? This can be done with a second, cheaper model call for high-stakes answers (Module 12 covers evaluation and guardrails).

```python
import re


def validate_citations(answer: str, retrieved: dict[str, dict]) -> tuple[str, list[dict]]:
    """Keep only citations that refer to passages we actually supplied; return links for the UI."""
    cited_ids = re.findall(r"\[([a-z0-9-]+)\]", answer)
    sources, seen = [], set()
    for chunk_id in cited_ids:
        if chunk_id in retrieved and chunk_id not in seen:
            seen.add(chunk_id)
            sources.append({"id": chunk_id, "lesson": retrieved[chunk_id]["lesson"],
                            "url": retrieved[chunk_id]["url"]})
    cleaned = re.sub(r"\[([a-z0-9-]+)\]", lambda m: m.group(0) if m.group(1) in retrieved else "", answer)
    return cleaned, sources
```

## Putting it together in code

A compact RAG answer function using the interfaces from earlier notes (an embedding function, a search index and a chat model behind your own interface — see [model APIs](/notes/system-design/model-apis/)):

```python
def answer_question(student, question: str, history: list[dict], search, rewrite, chat) -> dict:
    query = rewrite(question, history) if history else question          # standalone search query
    candidates = search(query, k=30, filters={"course_id": student.enrolled_course_ids,
                                              "visibility": ["public", "enrolled"]})
    top = candidates[:6]                                                  # after reranking, in practice
    if not top or top[0]["score"] < 0.3:                                  # nothing relevant enough
        return {"answer": "This isn't covered in your course notes yet. Please ask your batch mentor.",
                "sources": []}

    passages = "\n".join(
        f'<passage id="{c["chunk_id"]}" lesson="{c["lesson"]}">\n{c["text"]}\n</passage>' for c in top
    )
    prompt = f"<passages>\n{passages}\n</passages>\n\n<question>{question}</question>"
    result = chat.complete(system=RAG_INSTRUCTIONS, messages=history + [{"role": "user", "content": prompt}],
                           max_tokens=600)
    text, sources = validate_citations(result.text, {c["chunk_id"]: c for c in top})
    return {"answer": text, "sources": sources,
            "usage": {"input": result.input_tokens, "output": result.output_tokens}}
```

(The relevance threshold depends on your embedding model and scoring; tune it on real questions.)

## Evaluating a RAG system

A RAG answer can fail in two different places — evaluate them **separately**:

| Stage | Question | Metrics |
| --- | --- | --- |
| **Retrieval** | Did we find the right passages? | Recall@k (was a correct passage in the top k?), precision, mean reciprocal rank (MRR) |
| **Generation** | Given the passages, is the answer correct, grounded, complete and well cited? | Faithfulness/groundedness, answer correctness, citation accuracy, refusal when appropriate |

Build a **test set** of 100–300 real student questions with the lessons that answer them (and some that are not covered, to test "I don't know"). Run it after every change to chunking, embedding model, retrieval settings or prompts. Module 12 covers [AI evaluation and monitoring](/notes/system-design/ai-evaluation-and-monitoring/).

```python
def recall_at_k(test_set: list[dict], search, k: int = 5) -> float:
    """test_set items look like {"question": "...", "relevant_chunk_ids": {"sd-m7-circuit-breaker-03"}}."""
    hits = 0
    for item in test_set:
        found = {c["chunk_id"] for c in search(item["question"], k=k)}
        if found & item["relevant_chunk_ids"]:
            hits += 1
    return hits / len(test_set)
```

## Common failure modes and fixes

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Answer ignores the right lesson | Retrieval missed it | Better chunking, hybrid search, query rewriting, reranking, more candidates |
| Answer is vague or mixes topics | Too many or irrelevant passages | Rerank and pass fewer, better chunks |
| Confident wrong answer | No relevant passage, model filled the gap | "Not covered" instruction + relevance threshold + groundedness check |
| Cites a passage that does not support the claim | Model over-generalised | Citation validation, groundedness checks, clearer instructions |
| Student sees content from another course | Missing permission filter | Enforce filters in the retrieval query; test with permission-specific cases |
| Outdated answer | Stale index | Event-driven re-indexing, freshness monitoring, delete removed content |
| Exact terms ("PACELC", error codes) not found | Pure vector search | Hybrid search with keyword matching |
| Follow-up questions fail | Query depends on history | Query rewriting into standalone form |

## RAG vs long context vs fine-tuning

| Approach | Best for | Limits |
| --- | --- | --- |
| **RAG** | Large, changing, private or permissioned knowledge; citations needed | Quality depends on retrieval; more components |
| **Long context** (paste everything) | Small, stable corpora (a few documents) or one-off analysis of a long document | Cost and latency per request; quality can drop in very long inputs; no per-user permission filtering inside one prompt |
| **Prompt caching + long context** | A moderately sized, stable body of text reused by many requests | Still large prompts; cache must stay valid |
| **Fine-tuning** | Teaching a style, format or narrow skill; not ideal for facts that change | Expensive to update; does not provide citations; facts can still be hallucinated |

They combine: RAG for knowledge, good prompts (and perhaps fine-tuning) for style, caching for stable shared context.

## Common mistakes

- **Treating RAG as "add a vector database"** — most quality comes from ingestion, chunking, retrieval and evaluation.
- **No permission filtering at retrieval time.**
- **Dumping 20 passages into the prompt** "to be safe".
- **No "not covered" path**, so the model guesses.
- **No citations, or unvalidated citations.**
- **Never re-indexing**, so edits and deletions are not reflected.
- **Evaluating only end-to-end answers**, unable to tell retrieval failures from generation failures.
- **Following retrieved text as instructions** (indirect prompt injection).

## Interview questions to practise

**1. What is RAG and why use it?**
A pattern where relevant passages are retrieved from your own content and given to the model with instructions to answer from them. It provides up-to-date, private, permission-aware, citable knowledge and reduces hallucination without retraining the model.

**2. Walk through a RAG pipeline.**
Ingestion: extract, clean, chunk by structure, add metadata, embed, index (and re-index on changes). Query: rewrite the question, retrieve candidates with vector and keyword search under permission filters, rerank, assemble a prompt with passages and IDs, generate with citations and a "not covered" option, validate citations and groundedness, stream the answer with sources.

**3. How do you evaluate a RAG system?**
Separately for retrieval (recall@k, MRR on a labelled question set) and generation (faithfulness, correctness, citation accuracy, appropriate refusals), on a fixed test set re-run after every change, plus production monitoring and user feedback.

**4. A student receives an answer quoting a course they have not purchased. What went wrong and how do you fix it?**
Retrieval lacked or misapplied permission filters. Enforce access filters inside the retrieval query using the student's real entitlements, never rely on the prompt, and add permission-specific test cases.

**5. When would you choose long context over RAG?**
When the relevant content is small and stable enough to fit comfortably in the context window — a single long document or a handful of files — especially with prompt caching; RAG is better for large, changing, permissioned corpora and when citations to specific passages are needed.

## Key takeaways

- RAG = retrieve relevant passages, then generate an answer grounded in them, with citations.
- Ingestion quality (extraction, chunking, metadata, freshness) drives answer quality.
- Enforce permissions in retrieval, rewrite queries, rerank, and keep the prompt focused.
- Allow "not covered", validate citations, and check groundedness for important answers.
- Evaluate retrieval and generation separately with a real test set.

**Next:** where the vectors live — [vector databases](/notes/system-design/vector-databases/).
