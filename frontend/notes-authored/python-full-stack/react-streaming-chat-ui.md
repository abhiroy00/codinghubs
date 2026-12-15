---
title: React Streaming Chat UI
description: Streaming chat needs stable message IDs and state updates that preserve earlier chunks. Two responses arrive out of order after a student starts a second question.
---
## The idea in one sentence

**Streaming chat needs stable message IDs and state updates that preserve earlier chunks.**

## A practical example

Two responses arrive out of order after a student starts a second question.

**Study focus** — AI chatbot UI with React + streaming responses

The example uses illustrative data. A provider account is unnecessary for the exercise.

```jsx
function append(id, delta) {
 setMessages(previous => previous.map(message =>
  message.id === id
   ? {...message, text: message.text + delta}
   : message
 ))
}
```

## How it works

The functional updater reads the latest list. Only the addressed message receives the delta. Keep completion, cancellation and failure status per message. Dispose of the active stream when its component unmounts.

### A closer look

A large number of small updates can cause unnecessary rendering and scroll movement. Accumulate short bursts before committing them to the visible message and keep a final flush for completion. Only follow the bottom automatically when the reader is already near it. Preserve the position of someone who has scrolled back to inspect an earlier explanation.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Streaming Chat UI** | Fragments appear in a different conversation | Associate every update with a persistent message ID |
| [Django and Flask AI APIs](/notes/python-full-stack/django-and-flask-ai-apis/) | Retries create duplicate model calls | Recognise repeated requests under one caller-scoped key |
| [Responsible AI Evaluation](/notes/python-full-stack/responsible-ai-evaluation/) | A refusal hides retrieval failure | Check source availability before grading the response |

## Interview question

**Why avoid announcing every token?**

Repeated announcements can overwhelm screen readers. Report useful status changes and expose the completed text.

## Practice exercise

Interleave deltas for two IDs. Confirm neither answer absorbs the other's text and mark an interrupted answer incomplete.

### Check your solution

Each ID should receive only its own text fragments. The interrupted message keeps the partial answer and remains visibly distinct from a successfully completed message.

## Key takeaways

- Associate every update with a persistent message ID.
- Streaming chat needs stable message IDs and state updates that preserve earlier chunks.

## Module revision

From [Production AI Deployment](/notes/python-full-stack/production-ai-deployment/)

**Why retain a non-generative fallback?**

Students can still open the approved source during outages, quota exhaustion or a quality rollback.

**Next:** [Responsible AI Evaluation](/notes/python-full-stack/responsible-ai-evaluation/).
