---
title: LLMs and Generative AI
description: A language model estimates likely token continuations given its input and the text generated so far. A support assistant must summarise a cancellation notice without inventing a new class date.
---
## The idea in one sentence

**A language model estimates likely token continuations given its input and the text generated so far.**

## A practical example

A support assistant must summarise a cancellation notice without inventing a new class date.

**Study focus** — Introduction to Generative AI: LLMs, GPT, Claude, Gemini

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
Source: Saturday lab cancelled. New date pending.
Task: Extract the status and the confirmed replacement date.
Expected: cancelled / unknown
```

## How it works

GPT, Claude and Gemini are model families that can produce language under instructions. The source contains no replacement date. A plausible Monday would be unsupported even if grammatically convincing.

### A closer look

A model can correctly identify the word cancelled yet attach it to the wrong class when a notice mentions several events. Extract the subject, date and action together. Compare the generated record against the source sentence rather than checking for matching keywords. Separate a high-quality paraphrase from an unsupported new claim in the evaluation rubric.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **LLMs and Generative AI** | A summary invents a date | Require explicit evidence or an unknown value |
| [Python SDKs for LLM APIs](/notes/python-full-stack/python-sdks-for-llm-apis/) | An SDK response has no text | Distinguish tool requests, refusals and failures |
| [Prompt Design and Examples](/notes/python-full-stack/prompt-design-and-examples/) | Mixed questions receive arbitrary labels | Specify ambiguous cases and a fallback |

## Interview question

**How is generation different from retrieval?**

Retrieval selects existing material. Generation constructs a response and can introduce claims absent from the selected evidence.

## Practice exercise

Prepare three notices with confirmed, missing and conflicting dates. Score the factual fields independently of writing style.

### Check your solution

The confirmed notice should return the stated date. The missing notice should preserve unknown. Conflicting notices need a revision decision or an explicit ambiguity, never a silently invented answer.

## Key takeaways

- Require explicit evidence or an unknown value.
- A language model estimates likely token continuations given its input and the text generated so far.

## Module revision

From [Python Summarization Endpoints](/notes/python-full-stack/python-summarization-endpoints/)

**How is open-ended text generation different?**

It can propose new language or ideas. A summary requires every factual claim to be grounded in the source.

**Next:** [Prompt Design and Examples](/notes/python-full-stack/prompt-design-and-examples/).
