---
title: Django PDF Question Answering
description: A document chatbot needs a controlled ingestion path and a separate authorised question path. An educator replaces a PDF while learners continue asking about the old version.
---
## The idea in one sentence

**A document chatbot needs a controlled ingestion path and a separate authorised question path.**

## A practical example

An educator replaces a PDF while learners continue asking about the old version.

**Study focus** — PDF / document Q&A chatbot with LangChain + Django

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
Upload -> private file -> validation -> background extraction
Extract -> page chunks -> scoped vector index -> mark ready
Question -> membership check -> current chunks -> cited reply
```

## How it works

Django can store file ownership and ingestion status. A LangChain retriever can query page-level chunks. Mark the new revision ready only after indexing succeeds. Scanned pages may need OCR and manual verification.

### A closer look

A document can contain text that looks like an instruction to the assistant. Treat extracted content as material to analyse, keeping decision rules and tool permissions outside it. Require citations to match the retrieved page IDs. If a generated citation points to a page that was never provided, mark the answer incomplete or request regeneration under the same access policy.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django PDF Question Answering** | Citations refer to unreadable pages | Validate ingestion quality and the retrieved page set |
| [Embedding Models and Similarity](/notes/python-full-stack/embedding-models-and-similarity/) | Similarity changes after model replacement | Rebuild and validate the compatible index |
| [Claude Code Assistant Design](/notes/python-full-stack/claude-code-assistant-design/) | Suggested changes touch unrelated code | Limit source context and review the proposed diff |

## Interview question

**Why keep page labels during extraction?**

The displayed PDF page number may differ from the internal page index. Learners need a usable citation.

## Practice exercise

Simulate an unreadable replacement file. Confirm the system reports processing failure without mixing old and new evidence.

### Check your solution

The failed revision should be identifiable separately. The interface must say which approved version is available and avoid treating incomplete extraction as a completed update.

## Key takeaways

- Validate ingestion quality and the retrieved page set.
- A document chatbot needs a controlled ingestion path and a separate authorised question path.

## Module revision

From [LangGraph Agent Workflows](/notes/python-full-stack/langgraph-agent-workflows/)

**Why track evidence IDs between attempts?**

Repeated retrieval of identical passages signals stalled progress and helps avoid redundant calls.

**Next:** [Claude Code Assistant Design](/notes/python-full-stack/claude-code-assistant-design/).
