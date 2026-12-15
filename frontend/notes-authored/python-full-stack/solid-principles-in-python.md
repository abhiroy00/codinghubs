---
title: SOLID Principles in Python
description: SOLID describes five design pressures that help code evolve without coupling unrelated changes. A receipt formatter, database lookup and email sender currently live in one function.
---
## The idea in one sentence

**SOLID describes five design pressures that help code evolve without coupling unrelated changes.**

## A practical example

A receipt formatter, database lookup and email sender currently live in one function.

**Study focus** — SOLID principles applied to Python projects

Use local services and synthetic records when measuring the example.

```python
def deliver(receipt, format_text, send):
    message = format_text(receipt)
    return send(message)
print(deliver(7, str, lambda text: len(text)))
```

## How it works

The example returns one. Separate responsibilities keep formatting independent. New formatters extend behaviour without editing deliver. Substitution requires compatible callables. Narrow interfaces keep each dependency small. Injecting them inverts the dependency on concrete services.

### A closer look

A broad repository interface containing payment, email and attendance operations forces test doubles to implement unrelated behaviour. A narrow lookup protocol can expose only the call needed by an eligibility rule. A concrete database object can satisfy several such protocols. Keep the return semantics clear, especially whether a missing row produces None or a domain exception.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **SOLID Principles in Python** | Implementations disagree on missing values | Write a shared behavioural contract |
| [Python Design Patterns](/notes/python-full-stack/python-design-patterns/) | A formatter silently chooses the wrong policy | Use a validated strategy registry |
| [Clean Architecture in Python](/notes/python-full-stack/clean-architecture-in-python/) | Tests require a running web server | Inject a domain-level lookup into the use case |

## Interview question

**Can a replacement violate substitution despite matching the signature?**

Yes, returning bytes when callers require text changes the behavioural contract.

## Practice exercise

Write a fake sender and two formatters. Test the same delivery contract against each implementation.

### Check your solution

Each formatter must return a compatible message. The fake sender should capture the expected text without network access and the caller should not need to know which formatter ran.

## Key takeaways

- Write a shared behavioural contract.
- SOLID describes five design pressures that help code evolve without coupling unrelated changes.

## Module revision

From [Celery Queue Reliability](/notes/python-full-stack/celery-queue-reliability/)

**Why avoid promising exactly-once execution?**

A lost acknowledgement and a failed operation can look similar to the sender. Design effects to tolerate duplicates.

**Next:** [Clean Architecture in Python](/notes/python-full-stack/clean-architecture-in-python/).
