---
title: LLM Function Calling
description: Tool calling lets a model request a structured operation that the application validates and executes. An assistant needs a verified course deadline from an internal schedule.
---
## The idea in one sentence

**Tool calling lets a model request a structured operation that the application validates and executes.**

## A practical example

An assistant needs a verified course deadline from an internal schedule.

**Study focus** — Function calling / tool use with OpenAI / Claude

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
{"name":"get_deadline","arguments":{"course_id":7}}
{"course_id":7,"deadline":"2027-01-16","source":"schedule-v3"}
```

## How it works

The first object is a proposed call and the second is a fictional result. Validate name and fields, obtain identity from the session and verify membership before lookup. Adapt the exchange to OpenAI or Claude tool messages.

### A closer look

Separate the model's requested arguments from the application-supplied context. A course identifier can be supplied by the user while the current organisation, identity and permitted operation are determined by the server. A tool result should disclose only the fields necessary for the answer. Repeating a tool request must not silently repeat a side effect.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **LLM Function Calling** | An operation uses an untrusted user ID | Resolve identity from the authenticated server session |
| [Claude Code Assistant Design](/notes/python-full-stack/claude-code-assistant-design/) | Suggested changes touch unrelated code | Limit source context and review the proposed diff |
| [LangGraph Agent Workflows](/notes/python-full-stack/langgraph-agent-workflows/) | An agent repeatedly retrieves identical content | Stop at a bounded attempt or repeated evidence |

## Interview question

**Who authorises the operation?**

Application policy decides. The model cannot grant itself new privileges through its arguments.

## Practice exercise

Reject unknown fields, unavailable courses and unapproved actions. Add a separate confirmation step for an operation that changes state.

### Check your solution

The server should reject malformed or unauthorised tool requests before invoking the operation. A meaningful external change requires explicit confirmation and a durable record of the decision.

## Key takeaways

- Resolve identity from the authenticated server session.
- Tool calling lets a model request a structured operation that the application validates and executes.

## Module revision

From [Django and Flask AI APIs](/notes/python-full-stack/django-and-flask-ai-apis/)

**Where should usage limits live?**

Enforce shared quotas on the server before expensive work and reconcile actual usage after response completion.

**Next:** [LangGraph Agent Workflows](/notes/python-full-stack/langgraph-agent-workflows/).
