---
title: Prompt Design and Examples
description: A prompt specifies the task, relevant input, output contract and treatment of missing evidence. Support messages need consistent labels for routing to teaching or administration.
---
## The idea in one sentence

**A prompt specifies the task, relevant input, output contract and treatment of missing evidence.**

## A practical example

Support messages need consistent labels for routing to teaching or administration.

**Study focus** — Prompt engineering: zero-shot, few-shot, chain-of-thought

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
Labels: lesson, billing, unknown
Example: Explain a loop -> lesson
Example: Need an invoice -> billing
Input: Can someone help?
Return one label.
```

## How it works

The appropriate label is unknown because the message supplies no subject. Zero-shot prompts omit examples. Few-shot prompts demonstrate boundary cases. Break complex chain-of-thought style tasks into verifiable outputs such as extracted facts and a decision.

### A closer look

Few-shot examples should include ambiguous cases and counterexamples, not just the most common category. A message asking whether a paid course contains a Python lesson includes billing language but may be a curriculum question. Define how mixed intents are handled and allow the model to ask a targeted question when the evidence cannot distinguish them.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Prompt Design and Examples** | Mixed questions receive arbitrary labels | Specify ambiguous cases and a fallback |
| [LLMs and Generative AI](/notes/python-full-stack/llms-and-generative-ai/) | A summary invents a date | Require explicit evidence or an unknown value |
| [Python SDKs for LLM APIs](/notes/python-full-stack/python-sdks-for-llm-apis/) | An SDK response has no text | Distinguish tool requests, refusals and failures |

## Interview question

**Why keep evaluation items separate?**

Reusing prompt examples as test cases can overstate performance on unfamiliar messages.

## Practice exercise

Compare the prompt with and without examples on five unseen requests. Count incorrect confident labels and unnecessary unknowns separately.

### Check your solution

Report both types of mistake. A lower unknown rate is useful only when it also preserves correct decisions for messages that genuinely lack enough context.

## Key takeaways

- Specify ambiguous cases and a fallback.
- A prompt specifies the task, relevant input, output contract and treatment of missing evidence.

## Module revision

From [Streaming AI Responses](/notes/python-full-stack/streaming-ai-responses/)

**Can a network chunk be parsed as one event?**

A chunk may split an event or contain several. Buffer incomplete records and decode text incrementally.

**Next:** [Python SDKs for LLM APIs](/notes/python-full-stack/python-sdks-for-llm-apis/).
