---
title: Clean Architecture in Python
description: Clean Architecture directs dependencies toward domain rules and away from framework details. A scholarship rule should work from a web view, an import task or a test.
---
## The idea in one sentence

**Clean Architecture directs dependencies toward domain rules and away from framework details.**

## A practical example

A scholarship rule should work from a web view, an import task or a test.

**Study focus** — Clean Architecture: layers, dependency injection

Use local services and synthetic records when measuring the example.

```python
def eligible(student_id, get_score):
    score = get_score(student_id)
    return score is not None and score >= 75
print(eligible(7, {7:80}.get))
```

## How it works

The use case receives a lookup function and returns True. A database repository can later implement the same contract. The outer adapter translates the result to HTTP or a batch report.

### A closer look

Treat the domain as ordinary values and operations that can run without starting a server. The incoming adapter parses user input, checks access and converts it to the expected values. An outgoing adapter turns repository calls into database queries. Test the domain with a fake and the real adapter with a small database fixture to cover both layers.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Clean Architecture in Python** | Tests require a running web server | Inject a domain-level lookup into the use case |
| [SOLID Principles in Python](/notes/python-full-stack/solid-principles-in-python/) | Implementations disagree on missing values | Write a shared behavioural contract |
| [Monoliths and Microservices](/notes/python-full-stack/monoliths-and-microservices/) | A service split adds fragile remote calls | Review ownership and synchronous dependencies |

## Interview question

**Which layer owns the threshold?**

The domain rule owns eligibility. Database code should retrieve facts and leave the decision to that rule.

## Practice exercise

Test missing, 74 and 75 using a dictionary. Sketch how a Django view can inject the real lookup without importing Django into this function.

### Check your solution

The first two inputs should produce False and the final input True. The web adapter should supply the lookup and translate the boolean into the chosen response representation.

## Key takeaways

- Inject a domain-level lookup into the use case.
- Clean Architecture directs dependencies toward domain rules and away from framework details.

## Module revision

From [Django Channels Live Events](/notes/python-full-stack/django-channels-live-events/)

**Why is a shared channel layer useful?**

Different workers can host different sockets. Process-local groups cannot reach all of them.

**Next:** [Monoliths and Microservices](/notes/python-full-stack/monoliths-and-microservices/).
