---
title: Claude Code Assistant Design
description: A code assistant proposes changes to a bounded source context and a reviewer verifies them independently. A beginner wants help with a function that loses valid zero scores.
---
## The idea in one sentence

**A code assistant proposes changes to a bounded source context and a reviewer verifies them independently.**

## A practical example

A beginner wants help with a function that loses valid zero scores.

**Study focus** — AI-powered code assistant using Claude API

The example uses illustrative data. A provider account is unnecessary for the exercise.

```python
def display(score):
    return str(score) if score is not None else "pending"
assert display(0) == "0"
assert display(None) == "pending"
```

## How it works

The explicit identity check preserves zero. A Claude API adapter can receive the approved function, intended behaviour and tests and request a small suggested revision. Exclude secrets and unrelated repository files.

### A closer look

A reviewer should be able to identify exactly which line caused the defect and which test demonstrates the correction. Avoid sending a full repository when a pure function and its expected behaviour are sufficient. If additional context is required, request a narrow interface or type definition. Keep code execution separate from the text generation feature.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Claude Code Assistant Design** | Suggested changes touch unrelated code | Limit source context and review the proposed diff |
| [Django PDF Question Answering](/notes/python-full-stack/django-pdf-question-answering/) | Citations refer to unreadable pages | Validate ingestion quality and the retrieved page set |
| [LLM Function Calling](/notes/python-full-stack/llm-function-calling/) | An operation uses an untrusted user ID | Resolve identity from the authenticated server session |

## Interview question

**Why treat a generated patch as a suggestion?**

Passing examples do not prove behaviour on untested cases. Review the diff and validate in an authorised isolated environment.

## Practice exercise

Write a review prompt limited to this function. Include negative numbers and an empty string in the input contract discussion.

### Check your solution

The proposed review should preserve zero and define the accepted type and range. An empty string or negative score requires a stated contract before a reviewer can decide correctness.

## Key takeaways

- Limit source context and review the proposed diff.
- A code assistant proposes changes to a bounded source context and a reviewer verifies them independently.

## Module revision

From [Fine Tuning Decisions](/notes/python-full-stack/fine-tuning-decisions/)

**Should training store next week's deadlines?**

Frequently changing facts belong in an updatable data source. Training is more appropriate for stable behavioural patterns.

**Next:** [LLM Function Calling](/notes/python-full-stack/llm-function-calling/).
