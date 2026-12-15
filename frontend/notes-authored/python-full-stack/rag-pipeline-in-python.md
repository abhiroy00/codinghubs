---
title: RAG Pipeline in Python
description: Retrieval-augmented generation supplies selected external evidence to a model at answer time. An attendance rule changed after the original handbook was published.
---
## The idea in one sentence

**Retrieval-augmented generation supplies selected external evidence to a model at answer time.**

## A practical example

An attendance rule changed after the original handbook was published.

**Study focus** — Building a RAG (Retrieval-Augmented Generation) pipeline

The example uses illustrative data. A provider account is unnecessary for the exercise.

```python
documents = [(1, "old", "75 percent"), (2, "current", "80 percent")]
evidence = [(p, rule) for p, state, rule in documents
            if state == "current"]
print(evidence)
```

## How it works

The candidate list contains page two and 80 percent. This tiny example isolates version filtering. A complete pipeline chunks approved text, embeds it, retrieves relevant evidence and asks for a source-backed answer.

### A closer look

A chunk that ends just before an exception may state an incomplete rule. Preserve headings and nearby qualifying sentences when splitting. A small overlap can help continuity, although excessive overlap produces repeated candidates. Remove near-duplicate passages before constructing the prompt and keep a link from each retained passage to its original page.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **RAG Pipeline in Python** | Retrieval omits an important condition | Keep headings and exceptions with relevant passages |
| [Vector Database Selection](/notes/python-full-stack/vector-database-selection/) | Results include another department | Apply authorisation before selecting evidence |
| [Embedding Models and Similarity](/notes/python-full-stack/embedding-models-and-similarity/) | Similarity changes after model replacement | Rebuild and validate the compatible index |

## Interview question

**Why inspect retrieval separately?**

A missing passage cannot be repaired reliably through prompt changes. Verify the correct revision reaches the answer stage.

## Practice exercise

Add a second current policy with conflicting evidence. Make the answer request clarification and identify both pages.

### Check your solution

When both current passages disagree, present their source locations and request clarification. The older record should remain outside the candidate set under the stated version rule.

## Key takeaways

- Keep headings and exceptions with relevant passages.
- Retrieval-augmented generation supplies selected external evidence to a model at answer time.

## Module revision

From [Claude Code Assistant Design](/notes/python-full-stack/claude-code-assistant-design/)

**Why treat a generated patch as a suggestion?**

Passing examples do not prove behaviour on untested cases. Review the diff and validate in an authorised isolated environment.

**Next:** [Embedding Models and Similarity](/notes/python-full-stack/embedding-models-and-similarity/).
