---
title: Streaming AI Responses
description: Streaming sends partial results while work continues and needs a clear completion signal. A learner receives the first sentence quickly but loses the connection before the final citation.
---
## The idea in one sentence

**Streaming sends partial results while work continues and needs a clear completion signal.**

## A practical example

A learner receives the first sentence quickly but loses the connection before the final citation.

**Study focus** — Streaming API responses to frontend (SSE / WebSockets)

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
event: delta
data: {"seq":1,"text":"The lab"}

event: delta
data: {"seq":2,"text":" starts Friday"}

event: done
data: {"seq":3}
```

## How it works

In an SSE stream a blank line terminates each event. The client appends ordered deltas and marks completion only after done. WebSockets also support messages from the client during generation.

### A closer look

A native EventSource normally opens a GET connection. When the question requires a POST, one option is to create a job first and then open a permitted stream for that job. Another option is a streaming fetch response. Close the upstream generation when appropriate after disconnection so a closed tab does not silently consume unnecessary resources.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Streaming AI Responses** | A partial stream looks complete | Require explicit completion and track event order |
| [Python Summarization Endpoints](/notes/python-full-stack/python-summarization-endpoints/) | A critical exception disappears | Check section boundaries and preserve qualifiers |
| [LangChain Chains and Tools](/notes/python-full-stack/langchain-chains-and-tools/) | A tool implies more than it measures | State the limits of its returned evidence |

## Interview question

**Can a network chunk be parsed as one event?**

A chunk may split an event or contain several. Buffer incomplete records and decode text incrementally.

## Practice exercise

Split the example halfway through a JSON string. Reassemble it and handle an interrupted stream without marking the response complete.

### Check your solution

The split payload should produce exactly one parsed event after reassembly. Without the completion event the interface should preserve partial text and clearly report interruption.

## Key takeaways

- Require explicit completion and track event order.
- Streaming sends partial results while work continues and needs a clear completion signal.

## Module revision

From [Vector Database Selection](/notes/python-full-stack/vector-database-selection/)

**Why filter before returning candidates?**

Globally similar passages may come from inaccessible courses and crowd out relevant authorised material.

**Next:** [LangChain Chains and Tools](/notes/python-full-stack/langchain-chains-and-tools/).
