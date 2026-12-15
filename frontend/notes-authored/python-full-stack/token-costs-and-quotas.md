---
title: Token Costs and Quotas
description: An AI request consumes input and output tokens that may have different prices and limits. A class sends forty questions with 750 input tokens and 150 output tokens each.
---
## The idea in one sentence

**An AI request consumes input and output tokens that may have different prices and limits.**

## A practical example

A class sends forty questions with 750 input tokens and 150 output tokens each.

**Study focus** — Cost management and token optimization strategies

The example uses illustrative data. A provider account is unnecessary for the exercise.

```python
requests = 40
inputs = requests * 750
outputs = requests * 150
print(inputs, outputs)
```

## How it works

The totals are 30000 input and 6000 output tokens before retries. Multiply each by the relevant rate per token and add other applicable charges. Restrict context size while retaining necessary evidence.

### A closer look

When summarising a long thread, measure whether older details still needed for the next question have been retained. A brief state record plus selected source references can cost less than resending the entire conversation. Track retries, tool responses and background index creation separately so an apparent saving at the chat endpoint does not hide larger costs elsewhere.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Token Costs and Quotas** | A cheaper prompt raises total spend | Include retries and unresolved questions in the comparison |
| [Responsible AI Evaluation](/notes/python-full-stack/responsible-ai-evaluation/) | A refusal hides retrieval failure | Check source availability before grading the response |
| [Production AI Deployment](/notes/python-full-stack/production-ai-deployment/) | Faster responses contain worse citations | Gate promotion on evidence quality as well as speed |

## Interview question

**Can fewer tokens increase total cost?**

Removing essential context may trigger more retries or longer clarification exchanges. Measure cost per resolved question.

## Practice exercise

Compare twenty requests with two attempts each against forty single attempts. Add a maximum daily allowance and a graceful fallback.

### Check your solution

Both patterns contain forty attempts at the same per-attempt size. The first resolves at most twenty distinct requests and can therefore double the cost per resolved request.

## Key takeaways

- Include retries and unresolved questions in the comparison.
- An AI request consumes input and output tokens that may have different prices and limits.

## Module revision

From [Prompt Design and Examples](/notes/python-full-stack/prompt-design-and-examples/)

**Why keep evaluation items separate?**

Reusing prompt examples as test cases can overstate performance on unfamiliar messages.

**Next:** [Production AI Deployment](/notes/python-full-stack/production-ai-deployment/).
