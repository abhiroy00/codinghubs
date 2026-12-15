---
title: Python Design Patterns
description: A design pattern names a recurring design choice and its trade-offs. A grade report supports different scoring policies without changing the caller.
---
## The idea in one sentence

**A design pattern names a recurring design choice and its trade-offs.**

## A practical example

A grade report supports different scoring policies without changing the caller.

**Study focus** — Design patterns in Python: Singleton, Factory, Observer, Strategy

Use local services and synthetic records when measuring the example.

```python
def report(scores, strategy):
    return strategy(scores)
print(report([40, 80], max))
print(report([40, 80], lambda s: sum(s)/len(s)))
```

## How it works

The Strategy functions give 80 and 60. A Factory could select one from an approved name. An Observer could react to a completed report. A Singleton shares a process-local instance but can make test isolation difficult.

### A closer look

A factory can be a short mapping from approved policy names to functions. Validate an unknown policy instead of silently choosing an unrelated algorithm. Observers are useful for independent reporting tasks, but a requirement that must succeed before a transaction commits deserves an explicit step. Draw the difference between a required action and an optional notification.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Design Patterns** | A formatter silently chooses the wrong policy | Use a validated strategy registry |
| [Pydantic Validation and Settings](/notes/python-full-stack/pydantic-validation-and-settings/) | An invalid combination survives individual bounds | Validate relationships across configuration fields |
| [SOLID Principles in Python](/notes/python-full-stack/solid-principles-in-python/) | Implementations disagree on missing values | Write a shared behavioural contract |

## Interview question

**When is a plain function enough?**

If behaviour has no persistent state and a simple contract, a callable may express the entire strategy.

## Practice exercise

Add a minimum-score strategy and define an explicit policy for empty input. Keep the caller unchanged.

### Check your solution

The minimum strategy returns forty for the example. Define an empty-input policy before calling min, max or the average calculation and test it consistently across strategies.

## Key takeaways

- Use a validated strategy registry.
- A design pattern names a recurring design choice and its trade-offs.

## Module revision

From [Monoliths and Microservices](/notes/python-full-stack/monoliths-and-microservices/)

**What becomes harder after extraction?**

Transactions spanning services need explicit coordination, retries, tracing and reconciliation when only one side succeeds.

**Next:** [SOLID Principles in Python](/notes/python-full-stack/solid-principles-in-python/).
