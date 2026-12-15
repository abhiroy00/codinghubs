---
title: LangGraph Agent Workflows
description: A state graph describes allowed transitions in a multi-step assistant workflow. An agent must choose between answering, retrieving another passage and asking a learner to clarify.
---
## The idea in one sentence

**A state graph describes allowed transitions in a multi-step assistant workflow.**

## A practical example

An agent must choose between answering, retrieving another passage and asking a learner to clarify.

**Study focus** — Agentic AI: building multi-step AI agents with LangGraph

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
Start -> retrieve -> evaluate evidence
Supported -> compose -> cite -> finish
Ambiguous -> clarify -> finish
Insufficient and budget remains -> retrieve
```

## How it works

Represent question, authorised scope, evidence IDs and attempts in graph state. LangGraph nodes update state and conditional edges choose the next transition. A step budget ensures an unsuccessful search terminates.

### A closer look

A saved graph checkpoint can support resuming after a pause. Persist only the state necessary to continue and recheck permissions before resuming a private workflow. If a tool performed an external action before the checkpoint was recorded, repeating the node can duplicate that effect. Use durable operation identifiers and a clear completion record for side effects.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **LangGraph Agent Workflows** | An agent repeatedly retrieves identical content | Stop at a bounded attempt or repeated evidence |
| [LLM Function Calling](/notes/python-full-stack/llm-function-calling/) | An operation uses an untrusted user ID | Resolve identity from the authenticated server session |
| [Fine Tuning Decisions](/notes/python-full-stack/fine-tuning-decisions/) | Evaluation gains vanish on new courses | Use independent examples and inspect distribution changes |

## Interview question

**Why track evidence IDs between attempts?**

Repeated retrieval of identical passages signals stalled progress and helps avoid redundant calls.

## Practice exercise

Simulate three attempts with the same evidence. Add a stopping rule that asks a targeted clarification on the second repetition.

### Check your solution

The second repeated evidence set should cause the configured clarification branch to run. No third generation step should consume budget after the terminal decision.

## Key takeaways

- Stop at a bounded attempt or repeated evidence.
- A state graph describes allowed transitions in a multi-step assistant workflow.

## Module revision

From [React Streaming Chat UI](/notes/python-full-stack/react-streaming-chat-ui/)

**Why avoid announcing every token?**

Repeated announcements can overwhelm screen readers. Report useful status changes and expose the completed text.

**Next:** [Fine Tuning Decisions](/notes/python-full-stack/fine-tuning-decisions/).
