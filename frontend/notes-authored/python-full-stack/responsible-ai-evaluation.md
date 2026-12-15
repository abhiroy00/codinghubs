---
title: Responsible AI Evaluation
description: Responsible deployment requires measuring unsupported claims, uneven performance and unnecessary data exposure. A study assistant handles both English and Hindi questions about the same syllabus.
---
## The idea in one sentence

**Responsible deployment requires measuring unsupported claims, uneven performance and unnecessary data exposure.**

## A practical example

A study assistant handles both English and Hindi questions about the same syllabus.

**Study focus** — Ethical AI: bias, hallucinations, data privacy, responsible use

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
English: 18 supported answers / 20
Hindi: 15 supported answers / 20
Matched topics: 20
```

## How it works

The observed support rates are 90 and 75 percent. Investigate retrieval, translation and grading quality before attributing the difference to one cause. Small samples limit certainty. Store redacted evaluation examples.

### A closer look

A useful evaluation rubric distinguishes a supported refusal from a wrong refusal. If the source genuinely lacks a deadline, declining to invent one is correct. If the deadline is present but retrieval misses it, the same refusal reveals a system limitation. Label these cases separately and involve fluent reviewers when evaluating different languages.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Responsible AI Evaluation** | A refusal hides retrieval failure | Check source availability before grading the response |
| [React Streaming Chat UI](/notes/python-full-stack/react-streaming-chat-ui/) | Fragments appear in a different conversation | Associate every update with a persistent message ID |
| [Token Costs and Quotas](/notes/python-full-stack/token-costs-and-quotas/) | A cheaper prompt raises total spend | Include retries and unresolved questions in the comparison |

## Interview question

**How should uncertain answers appear?**

Acknowledge insufficient evidence, point to relevant source material and offer a human review path when appropriate.

## Practice exercise

Build matched question pairs for missing, conflicting and clear evidence. Compare retrieval success separately from citation correctness.

### Check your solution

Missing evidence warrants an appropriate refusal. Conflicts need qualification. Clear evidence should produce a correct supported answer in both languages without exposing private details.

## Key takeaways

- Check source availability before grading the response.
- Responsible deployment requires measuring unsupported claims, uneven performance and unnecessary data exposure.

## Module revision

From [LLMs and Generative AI](/notes/python-full-stack/llms-and-generative-ai/)

**How is generation different from retrieval?**

Retrieval selects existing material. Generation constructs a response and can introduce claims absent from the selected evidence.

**Next:** [Token Costs and Quotas](/notes/python-full-stack/token-costs-and-quotas/).
