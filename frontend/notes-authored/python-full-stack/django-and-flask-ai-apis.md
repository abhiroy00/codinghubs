---
title: Django and Flask AI APIs
description: An AI service layer keeps model access, limits and error handling independent of the web framework. A Django course portal and a Flask demonstration app need identical summarisation behaviour.
---
## The idea in one sentence

**An AI service layer keeps model access, limits and error handling independent of the web framework.**

## A practical example

A Django course portal and a Flask demonstration app need identical summarisation behaviour.

**Study focus** — Integrating AI features into a Django/Flask REST API

The example uses illustrative data. A provider account is unnecessary for the exercise.

```python
def answer(question, evidence, model):
    if not evidence:
        return {"state":"unanswered"}
    return {"state":"ready", "text":model(question, evidence)}
```

## How it works

Each framework adapter validates its request and supplies only permitted evidence. An empty evidence list skips model invocation. Map a provider timeout to a clear temporary failure rather than an empty success.

### A closer look

A client retry after a network interruption can create a second provider request. Keep a caller-scoped request identifier and store an appropriate completion record to recognise retries. Avoid sharing cached results across courses with different permissions. If the user cancels, propagate cancellation where supported and reconcile usage for work that already completed.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django and Flask AI APIs** | Retries create duplicate model calls | Recognise repeated requests under one caller-scoped key |
| [Fine Tuning Decisions](/notes/python-full-stack/fine-tuning-decisions/) | Evaluation gains vanish on new courses | Use independent examples and inspect distribution changes |
| [React Streaming Chat UI](/notes/python-full-stack/react-streaming-chat-ui/) | Fragments appear in a different conversation | Associate every update with a persistent message ID |

## Interview question

**Where should usage limits live?**

Enforce shared quotas on the server before expensive work and reconcile actual usage after response completion.

## Practice exercise

Write a fake model that counts calls. Verify no call occurs without evidence and both adapters expose the same successful shape.

### Check your solution

A call with no evidence returns unanswered and the fake invocation count stays zero. Supplying approved evidence to each adapter should produce equivalent response fields.

## Key takeaways

- Recognise repeated requests under one caller-scoped key.
- An AI service layer keeps model access, limits and error handling independent of the web framework.

## Module revision

From [Token Costs and Quotas](/notes/python-full-stack/token-costs-and-quotas/)

**Can fewer tokens increase total cost?**

Removing essential context may trigger more retries or longer clarification exchanges. Measure cost per resolved question.

**Next:** [React Streaming Chat UI](/notes/python-full-stack/react-streaming-chat-ui/).
