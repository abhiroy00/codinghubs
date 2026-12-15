---
title: DRF Throttling and Rate Limits
description: A throttle restricts request frequency for a selected identity and time window. A report preview consumes more CPU than an ordinary list request.
---
## The idea in one sentence

**A throttle restricts request frequency for a selected identity and time window.**

## A practical example

A report preview consumes more CPU than an ordinary list request.

**Study focus** — Throttling and rate limiting

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
class PreviewRate(UserRateThrottle):
    rate = "10/min"
    scope = "preview"
```

## How it works

Attach the class through throttle_classes. With an initially empty history ten quick requests may pass and a subsequent request can receive 429. Use shared cache storage for multiple processes.

### A closer look

A per-user quota does not necessarily limit total load when many different learners request the same expensive report simultaneously. Combine request limits with a worker concurrency budget and a bounded queue. Provide a useful retry indication where appropriate. Track throttled responses separately from server failures so a configured policy is not mistaken for an outage.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF Throttling and Rate Limits** | Requests exceed an exact quota | Use atomic accounting for hard usage limits |
| [DRF Object Permissions](/notes/python-full-stack/drf-object-permissions/) | Private items appear in a list | Apply visibility rules to the collection queryset |
| [DRF Filtering and Search](/notes/python-full-stack/drf-filtering-and-search/) | Equal timestamps reorder unpredictably | Add a stable unique secondary ordering key |

## Interview question

**Can this enforce a precise billing quota?**

Cache-based throttles can race under concurrency. Exact usage accounting needs an atomic durable operation.

## Practice exercise

Use a controlled test clock and separate test users. Verify one learner's burst does not consume another learner's allowance.

### Check your solution

The first learner's remaining allowance falls with each preview. A second learner should start with an independent allowance and become eligible according to their own time window.

## Key takeaways

- Use atomic accounting for hard usage limits.
- A throttle restricts request frequency for a selected identity and time window.

## Module revision

From [REST API Versioning](/notes/python-full-stack/rest-api-versioning/)

**Does adding a field always need a new version?**

Tolerant readers can accept optional additions. Removing or changing the type of a required field is riskier.

**Next:** [DRF Filtering and Search](/notes/python-full-stack/drf-filtering-and-search/).
