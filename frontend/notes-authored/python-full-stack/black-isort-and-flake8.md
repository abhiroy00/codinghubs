---
title: Black, isort and flake8
description: Automated formatting, import ordering and linting address different classes of code quality issues. A pull request contains inconsistent whitespace, unused imports and a valid business change.
---
## The idea in one sentence

**Automated formatting, import ordering and linting address different classes of code quality issues.**

## A practical example

A pull request contains inconsistent whitespace, unused imports and a valid business change.

**Study focus** — Code quality tools: Black, isort, flake8, pre-commit hooks

Use local services and synthetic records when measuring the example.

```bash
python -m isort --profile black --check-only src
python -m black --check src
python -m flake8 src
```

## How it works

In a project with the tools installed these commands report deviations without rewriting source. Align import and formatting settings. Configure compatible lint rules and versions in pre-commit and CI.

### A closer look

A formatter can rewrite source text while preserving the program's intended structure. A linter reports possible problems such as unused names and style inconsistencies. Neither proves that the grade calculation is correct. Run behavioural tests separately. Agree on compatible line-length settings and review any suppression at the narrowest scope that explains the exception.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Black, isort and flake8** | Formatting passes but a rule is wrong | Keep behavioural tests separate from style checks |
| [Test Driven Python with pytest](/notes/python-full-stack/test-driven-python-with-pytest/) | Equality at the threshold goes untested | Include the exact boundary and adjacent cases |
| [Scalability, Availability and CAP](/notes/python-full-stack/scalability-availability-and-cap/) | Two campuses promise the same seat | Coordinate allocation or partition capacity in advance |

## Interview question

**Why repeat hooks in CI?**

Developers may use different local setups. A clean environment gives reviewers a consistent result for the actual revision.

## Practice exercise

Prepare a small practice file with an unused import and inconsistent formatting. Predict which checks detect each issue and compare results.

### Check your solution

A formatter can correct whitespace while the linter can still report an unused import. After each correction run both tools and the behaviour tests to confirm the distinct outcomes.

## Key takeaways

- Keep behavioural tests separate from style checks.
- Automated formatting, import ordering and linting address different classes of code quality issues.

## Module revision

From [Async Python Network Requests](/notes/python-full-stack/async-python-network-requests/)

**What if a blocking library runs inside the coroutine?**

Other tasks sharing that event loop may stall until the call returns.

**Next:** [Scalability, Availability and CAP](/notes/python-full-stack/scalability-availability-and-cap/).
