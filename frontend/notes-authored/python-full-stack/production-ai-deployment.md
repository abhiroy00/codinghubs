---
title: Production AI Deployment
description: An AI release needs evaluation gates, observability and a fallback when generation is unavailable. A new model responds faster but cites the wrong document revision more often.
---
## The idea in one sentence

**An AI release needs evaluation gates, observability and a fallback when generation is unavailable.**

## A practical example

A new model responds faster but cites the wrong document revision more often.

**Study focus** — Deploying AI-powered apps to production

The example uses illustrative data. A provider account is unnecessary for the exercise.

```text
Offline evaluation -> limited rollout -> compare with baseline
Quality regression -> disable new route -> source search
Stable results -> expand gradually
```

## How it works

Version the prompt, model identifier, retrieval index and evaluation set together. Track supported answers, latency percentiles, failed requests and usage without retaining private prompts unnecessarily. Keep provider secrets server-side.

### A closer look

A model change and a retrieval change released together make regressions hard to attribute. Record a baseline with the original index and model, then change one component at a time. Maintain a small set of previously failed questions as regression tests. Confirm the fallback route can still enforce the same document permissions as the main feature.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Production AI Deployment** | Faster responses contain worse citations | Gate promotion on evidence quality as well as speed |
| [Token Costs and Quotas](/notes/python-full-stack/token-costs-and-quotas/) | A cheaper prompt raises total spend | Include retries and unresolved questions in the comparison |
| [Responsible AI Evaluation](/notes/python-full-stack/responsible-ai-evaluation/) | A refusal hides retrieval failure | Check source availability before grading the response |

## Interview question

**Why retain a non-generative fallback?**

Students can still open the approved source during outages, quota exhaustion or a quality rollback.

## Practice exercise

Write a release decision for faster responses accompanied by worse evidence accuracy. Assign a rollback owner and define the signal for recovery.

### Check your solution

Pause expansion when the citation quality threshold fails. Restore the approved combination of model and retrieval settings and repeat the failed evaluation before resuming traffic.

## Key takeaways

- Gate promotion on evidence quality as well as speed.
- An AI release needs evaluation gates, observability and a fallback when generation is unavailable.

## Module revision

From [Python SDKs for LLM APIs](/notes/python-full-stack/python-sdks-for-llm-apis/)

**Why inject the generator?**

Tests can simulate rejection, timeout and successful completion deterministically without provider fees.

**Next:** [Async Python, FastAPI and System Design](/notes/python-full-stack/advanced-python-system-design/).
