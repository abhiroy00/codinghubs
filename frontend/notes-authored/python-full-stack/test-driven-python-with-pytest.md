---
title: Test Driven Python with pytest
description: Test-driven development moves through a failing behavioural example, a minimal implementation and a cleanup step. A grading rule must include exactly fifty while preserving missing results.
---
## The idea in one sentence

**Test-driven development moves through a failing behavioural example, a minimal implementation and a cleanup step.**

## A practical example

A grading rule must include exactly fifty while preserving missing results.

**Study focus** — Writing clean, testable code: TDD with pytest

Use local services and synthetic records when measuring the example.

```python
import pytest
@pytest.mark.parametrize("score, expected", [(49,False),(50,True),(None,False)])
def test_pass(score, expected):
    assert passed(score) is expected
def passed(score):
    return score is not None and score >= 50
```

## How it works

Save as test_grade.py and run python -m pytest. The three cases should pass. During development write the examples first and observe a meaningful failure before implementing the rule.

### A closer look

A boundary test documents the agreed inclusive threshold. Changing the implementation to a strict comparison should make the equality case fail. This small mutation checks whether the tests can detect a realistic mistake. Keep test names and fixture values understandable to a reviewer who knows the grading rule but has never read the implementation.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Test Driven Python with pytest** | Equality at the threshold goes untested | Include the exact boundary and adjacent cases |
| [Structured Logging and ELK](/notes/python-full-stack/structured-logging-and-elk/) | A job appears to finish twice | Compare logical job identifiers and attempt numbers |
| [Black, isort and flake8](/notes/python-full-stack/black-isort-and-flake8/) | Formatting passes but a rule is wrong | Keep behavioural tests separate from style checks |

## Interview question

**What does a green suite establish?**

Only the behaviours covered by the tests. Missing requirements and untested cases can still be wrong.

## Practice exercise

Add an invalid range requirement. Write a failing exception test, implement validation and refactor without changing the observed results.

### Check your solution

A score of fifty should still pass after validation is added. An out-of-range value should follow the newly documented exception rule instead of being classified as an ordinary pass.

## Key takeaways

- Include the exact boundary and adjacent cases.
- Test-driven development moves through a failing behavioural example, a minimal implementation and a cleanup step.

## Module revision

From [Python Concurrency Models](/notes/python-full-stack/python-concurrency-models/)

**Why bound worker count?**

Every additional task consumes resources and may overwhelm an upstream service or connection pool.

**Next:** [Black, isort and flake8](/notes/python-full-stack/black-isort-and-flake8/).
