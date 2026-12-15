---
title: Python Profiling with cProfile
description: Profiling attributes execution time to functions so optimisation can target measured costs. A report repeatedly recomputes the same class total inside a loop.
---
## The idea in one sentence

**Profiling attributes execution time to functions so optimisation can target measured costs.**

## A practical example

A report repeatedly recomputes the same class total inside a loop.

**Study focus** — Profiling Python code: cProfile, py-spy

Use local services and synthetic records when measuring the example.

```python
import cProfile
def report():
    scores = list(range(500))
    return [sum(scores) for _ in range(100)]
cProfile.run("report()", sort="cumulative")
```

## How it works

The profile shows repeated sum calls. Calculate the value once and reuse it when inputs are unchanged. Compare cumulative time including callees with time spent in a function itself. py-spy can sample an authorised Python process.

### A closer look

Cumulative time includes work performed in nested calls. Adding cumulative totals across parents and children therefore double-counts some time. Use call counts to find repeated work and direct time to find locally expensive operations. A sampling profile may miss very short functions but reveal which long-running stack dominates a real workload.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Profiling with cProfile** | A summed profile exceeds elapsed time | Avoid adding overlapping cumulative costs |
| [Locust Load Testing](/notes/python-full-stack/locust-load-testing/) | Measured throughput falls during slow responses | Interpret request rate together with wait time |
| [Structured Logging and ELK](/notes/python-full-stack/structured-logging-and-elk/) | A job appears to finish twice | Compare logical job identifiers and attempt numbers |

## Interview question

**Why profile again after a change?**

Removing one cost can expose another bottleneck and a faster implementation still needs equivalent output.

## Practice exercise

Rewrite the example with one sum, assert identical results and compare call counts before comparing noisy elapsed times.

### Check your solution

The revised function should produce one hundred copies of 124750 while calculating the sum once. Check output equality before interpreting any difference in profile duration.

## Key takeaways

- Avoid adding overlapping cumulative costs.
- Profiling attributes execution time to functions so optimisation can target measured costs.

## Module revision

From [Black, isort and flake8](/notes/python-full-stack/black-isort-and-flake8/)

**Why repeat hooks in CI?**

Developers may use different local setups. A clean environment gives reviewers a consistent result for the actual revision.

**Next:** [Structured Logging and ELK](/notes/python-full-stack/structured-logging-and-elk/).
