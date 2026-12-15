---
title: Fine Tuning Decisions
description: Fine-tuning adjusts model parameters using examples of desired behaviour. An assistant finds the correct course policy but repeatedly formats its answer incorrectly.
---
## The idea in one sentence

**Fine-tuning adjusts model parameters using examples of desired behaviour.**

## A practical example

An assistant finds the correct course policy but repeatedly formats its answer incorrectly.

**Study focus** — Fine-tuning fundamentals: when and why to fine-tune

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
Baseline: 80 valid records from 100
Prompt revision: 95 valid records from 100
Adapted model: 96 valid records from 100
```

## How it works

On this hypothetical evaluation the adapted model improves one case over the prompt revision. Compare consistency, review cost and regressions before training. Keep a held-out dataset separate from examples used for tuning.

### A closer look

A one-point improvement on a hundred items could represent a single changed answer. Inspect which examples improved and which regressed. Repeat the evaluation over several diverse sets and review difficult cases with subject experts. Record the original model, training data rights and expected deployment cost before committing to a tuning approach.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Fine Tuning Decisions** | Evaluation gains vanish on new courses | Use independent examples and inspect distribution changes |
| [LangGraph Agent Workflows](/notes/python-full-stack/langgraph-agent-workflows/) | An agent repeatedly retrieves identical content | Stop at a bounded attempt or repeated evidence |
| [Django and Flask AI APIs](/notes/python-full-stack/django-and-flask-ai-apis/) | Retries create duplicate model calls | Recognise repeated requests under one caller-scoped key |

## Interview question

**Should training store next week's deadlines?**

Frequently changing facts belong in an updatable data source. Training is more appropriate for stable behavioural patterns.

## Practice exercise

Design an evaluation split by course rather than randomly duplicating closely related questions across training and testing.

### Check your solution

A course excluded from training should remain excluded from prompt development and model selection when reserved for final evaluation. Review individual regressions as well as the aggregate rate.

## Key takeaways

- Use independent examples and inspect distribution changes.
- Fine-tuning adjusts model parameters using examples of desired behaviour.

## Module revision

From [Responsible AI Evaluation](/notes/python-full-stack/responsible-ai-evaluation/)

**How should uncertain answers appear?**

Acknowledge insufficient evidence, point to relevant source material and offer a human review path when appropriate.

**Next:** [Django and Flask AI APIs](/notes/python-full-stack/django-and-flask-ai-apis/).
