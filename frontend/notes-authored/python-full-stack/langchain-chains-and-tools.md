---
title: LangChain Chains and Tools
description: A chain follows predefined steps while an agent can select from explicitly offered tools. A syllabus assistant may need a timetable lookup before answering a room question.
---
## The idea in one sentence

**A chain follows predefined steps while an agent can select from explicitly offered tools.**

## A practical example

A syllabus assistant may need a timetable lookup before answering a room question.

**Study focus** — LangChain framework: chains, agents, tools

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
Question -> extract course -> authorised schedule lookup
Lookup -> validated room and date -> concise answer
Missing course -> ask for clarification
```

## How it works

A LangChain workflow can compose prompts, calls and parsers. Keep the route fixed for predictable tasks. An agent adds value when several different tools may be appropriate. Enforce access inside each tool.

### A closer look

Tool descriptions should distinguish what the tool can establish from what it cannot establish. A timetable lookup can return a scheduled room. It cannot prove that a session actually occurred. Keep that distinction in the final answer and provide a separate attendance source if completion matters. Record the minimum tool result needed for troubleshooting.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **LangChain Chains and Tools** | A tool implies more than it measures | State the limits of its returned evidence |
| [Streaming AI Responses](/notes/python-full-stack/streaming-ai-responses/) | A partial stream looks complete | Require explicit completion and track event order |
| [LlamaIndex Document Retrieval](/notes/python-full-stack/llamaindex-document-retrieval/) | An answer points to an obsolete page | Inspect node versions and source identifiers |

## Interview question

**Why restrict the available actions?**

A narrower tool set reduces ambiguity and limits unintended side effects from model-selected actions.

## Practice exercise

Define a read-only course lookup with typed inputs. Test a valid course, an unknown course and a course outside the learner's access.

### Check your solution

The valid course yields the permitted schedule. The unknown and unauthorised requests must disclose no private class details. A lookup must never modify the schedule.

## Key takeaways

- State the limits of its returned evidence.
- A chain follows predefined steps while an agent can select from explicitly offered tools.

## Module revision

From [RAG Pipeline in Python](/notes/python-full-stack/rag-pipeline-in-python/)

**Why inspect retrieval separately?**

A missing passage cannot be repaired reliably through prompt changes. Verify the correct revision reaches the answer stage.

**Next:** [LlamaIndex Document Retrieval](/notes/python-full-stack/llamaindex-document-retrieval/).
