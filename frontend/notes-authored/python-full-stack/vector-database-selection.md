---
title: Vector Database Selection
description: Vector stores search for nearby numeric representations and often combine similarity with metadata filters. Two departments use the same terms but their private materials must remain separate.
---
## The idea in one sentence

**Vector stores search for nearby numeric representations and often combine similarity with metadata filters.**

## A practical example

Two departments use the same terms but their private materials must remain separate.

**Study focus** — Vector databases: Pinecone, Chroma, pgvector

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
Query -> compatible embedding
Scope -> department A and active revision
Search -> nearest permitted passages
Review -> relevance and source identity
```

## How it works

pgvector keeps embeddings alongside PostgreSQL data. Chroma can support local experimentation. Pinecone offers a managed service with separate operational and pricing considerations. Compare permitted retrieval quality and maintenance before selecting.

### A closer look

Index choice involves a trade-off among build time, memory use, query latency and retrieval accuracy. A small approved corpus can use an exact search as a reference result. Compare approximate search against that result at the same scope and candidate count. Measure latency with realistic metadata filters because filtering can change the number of useful candidates.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Vector Database Selection** | Results include another department | Apply authorisation before selecting evidence |
| [LlamaIndex Document Retrieval](/notes/python-full-stack/llamaindex-document-retrieval/) | An answer points to an obsolete page | Inspect node versions and source identifiers |
| [RAG Pipeline in Python](/notes/python-full-stack/rag-pipeline-in-python/) | Retrieval omits an important condition | Keep headings and exceptions with relevant passages |

## Interview question

**Why filter before returning candidates?**

Globally similar passages may come from inaccessible courses and crowd out relevant authorised material.

## Practice exercise

Design a benchmark with overlapping questions across two departments. Track permitted recall, latency and any access violations.

### Check your solution

A query must return no records from the wrong department. Report retrieval success only against relevant permitted material and compare timing under the same candidate limit.

## Key takeaways

- Apply authorisation before selecting evidence.
- Vector stores search for nearby numeric representations and often combine similarity with metadata filters.

## Module revision

From [Django PDF Question Answering](/notes/python-full-stack/django-pdf-question-answering/)

**Why keep page labels during extraction?**

The displayed PDF page number may differ from the internal page index. Learners need a usable citation.

**Next:** [RAG Pipeline in Python](/notes/python-full-stack/rag-pipeline-in-python/).
