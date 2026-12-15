---
title: Python SDKs for LLM APIs
description: A provider adapter translates a common application request into the particular SDK's message and response shape. A Django service needs a summary feature that can switch between OpenAI and Anthropic without editing its views.
---
## The idea in one sentence

**A provider adapter translates a common application request into the particular SDK's message and response shape.**

## A practical example

A Django service needs a summary feature that can switch between OpenAI and Anthropic without editing its views.

**Study focus** — OpenAI API / Anthropic API with Python SDK

The example uses illustrative data. A provider account is unnecessary for the exercise.

```python
def summarise(text, generate):
    if not text.strip():
        raise ValueError("Missing text")
    return generate("Summarise only the supplied passage", text)
print(summarise("Room 4", lambda task, data: data))
```

## How it works

The local fake returns Room 4 without a network call. Real adapters initialise their Python SDK on the server, configure limits and extract only intended text from the response. Normalise usage and error fields separately.

### A closer look

Provider SDKs may return multiple content blocks, text fragments, tool requests and safety-related outcomes. Treat these as different response types. A missing text block need not mean a successful empty answer. Convert each supported case into a small application-level result and write fixtures that exercise empty output, a complete message and a temporary service error.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python SDKs for LLM APIs** | An SDK response has no text | Distinguish tool requests, refusals and failures |
| [Prompt Design and Examples](/notes/python-full-stack/prompt-design-and-examples/) | Mixed questions receive arbitrary labels | Specify ambiguous cases and a fallback |
| [Python Summarization Endpoints](/notes/python-full-stack/python-summarization-endpoints/) | A critical exception disappears | Check section boundaries and preserve qualifiers |

## Interview question

**Why inject the generator?**

Tests can simulate rejection, timeout and successful completion deterministically without provider fees.

## Practice exercise

Create two fake providers with different response layouts and expose one consistent text and usage contract.

### Check your solution

Both adapters should return the same application-level fields despite different provider response layouts. A timeout should reach one consistent error branch without fabricating summary text.

## Key takeaways

- Distinguish tool requests, refusals and failures.
- A provider adapter translates a common application request into the particular SDK's message and response shape.

## Module revision

From [LangChain Chains and Tools](/notes/python-full-stack/langchain-chains-and-tools/)

**Why restrict the available actions?**

A narrower tool set reduces ambiguity and limits unintended side effects from model-selected actions.

**Next:** [Python Summarization Endpoints](/notes/python-full-stack/python-summarization-endpoints/).
