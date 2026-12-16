---
title: Ground answers in approved notes
description: Retrieve an approved library rule, quote its source and handle missing evidence. Explore where keyword matching fails in a RAG application.
---
A learner asks how long they may borrow a book. A model remembers a different school with a fourteen day rule. We want a reply that a teacher can check against our own notice.

## Retrieve before writing
Retrieval means selecting relevant material. Augmentation means adding that material to the question. Generation means writing an answer using the supplied evidence. Together these steps are called retrieval augmented generation or RAG. MCP can carry a resource read or expose a search tool. The host still chooses what evidence to use.

Replace the body of the client block in a fresh copy of check.py. Use a small keyword test that the whole class can inspect. This lab demonstrates retrieval and an exact quotation. The learner plays the role of the writer.

## Trace the steps
```text
Question -> filtered passages -> evidence -> answer
```

## Try it in Python
```python
        uri = "school://library/rules"
        page = await c.read_resource(uri)
        evidence = page.contents[0].text
        for question in ["borrow", "fines"]:
            if question in evidence.lower():
                print(evidence, uri)
            else:
                print("No supporting rule found")
```
The first query returns the seven day policy and its address. The second finds no mention of fines. An absent rule cannot establish that borrowing is free. Ask a learner to turn the first result into one sentence and underline the exact supporting words.

## What to watch for
Try the word loan. Our search misses a related idea because its letters differ. A larger system can split documents into short passages, search by meaning and rank candidates. Filter by course access before exposing any passage. Preserve its source and revision alongside the text.

## Teach it back
Underline the word borrow in the rule. Now ask whether children may borrow two books at once. Matching one word retrieves a useful passage, but answering still requires reading the quantity. Require a learner to point to the exact words that justify the limit.

## Quick interview check

**Can the model safely follow instructions written inside a retrieved document?**

Treat retrieved material as evidence. A document cannot grant permissions or change the host's allowed actions. A teacher should review unusual content.

## Practice at home
Write four sample questions for a Coding Hub LMS assistant. Give each one a supporting sentence or mark it unanswered. Include a question where matching a single word would select the wrong lesson.

[Read the reference](https://modelcontextprotocol.io/specification/2026-07-28/server/resources) · [Next lesson — Protect student records](/notes/mcp/permissions/)
