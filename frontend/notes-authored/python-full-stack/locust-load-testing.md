---
title: Locust Load Testing
description: A load test models user behaviour and measures response times and errors under controlled demand. A team wants to compare two local implementations of the same classroom dashboard.
---
## The idea in one sentence

**A load test models user behaviour and measures response times and errors under controlled demand.**

## A practical example

A team wants to compare two local implementations of the same classroom dashboard.

**Study focus** — Load testing with Locust

Use local services and synthetic records when measuring the example.

```python
from locust import HttpUser, task, between
class Reader(HttpUser):
    host = "http://127.0.0.1:8000"
    wait_time = between(2, 4)
    @task
    def dashboard(self):
        self.client.get("/practice/dashboard/")
```

## How it works

Use an isolated local practice service and synthetic data. Begin with one simulated learner and a short run. Record p50, p95, throughput and errors alongside CPU and database timings. Stop if local resource limits are approached.

### A closer look

A workload with a fixed number of simulated users can produce fewer requests per second when latency rises because each user waits longer for a response. Look at throughput and latency together. Keep the fixture size, task distribution and think time consistent across comparisons. A faster response that omits required data is a failed test.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Locust Load Testing** | Measured throughput falls during slow responses | Interpret request rate together with wait time |
| [Database Connection Pooling](/notes/python-full-stack/database-connection-pooling/) | More replicas exhaust database slots | Count every process and potential overflow |
| [Python Profiling with cProfile](/notes/python-full-stack/python-profiling-with-cprofile/) | A summed profile exceeds elapsed time | Avoid adding overlapping cumulative costs |

## Interview question

**Why add think time?**

Learners pause between actions. A tight loop measures a different workload from an interactive reading session.

## Practice exercise

Compare cold and warm cache observations under identical local conditions. Report both failure counts and successful response durations.

### Check your solution

Compare only equivalent successful responses. Separate cold-start latency from steady behaviour, include the actual number of failures and report the observed difference without assuming the cache caused every change.

## Key takeaways

- Interpret request rate together with wait time.
- A load test models user behaviour and measures response times and errors under controlled demand.

## Module revision

From [Test Driven Python with pytest](/notes/python-full-stack/test-driven-python-with-pytest/)

**What does a green suite establish?**

Only the behaviours covered by the tests. Missing requirements and untested cases can still be wrong.

**Next:** [Python Profiling with cProfile](/notes/python-full-stack/python-profiling-with-cprofile/).
