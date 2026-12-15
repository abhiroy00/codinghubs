---
title: Structured Logging and ELK
description: Structured logs give each event stable field names for searching and correlation. A report request crosses a web process and a worker before the final result appears.
---
## The idea in one sentence

**Structured logs give each event stable field names for searching and correlation.**

## A practical example

A report request crosses a web process and a worker before the final result appears.

**Study focus** — Logging best practices: structured logging, ELK stack intro

Use local services and synthetic records when measuring the example.

```python
import json
print(json.dumps({"event":"report_done", "job":"demo-7",
                  "duration_ms":315, "attempt":2}))
```

## How it works

The JSON line preserves numeric duration and attempt count. Use a shared job reference across the lifecycle. Logstash can process events, Elasticsearch stores searchable records and Kibana displays trends. Limit retention and avoid credentials.

### A closer look

Log levels should communicate the action an operator needs to take. A single temporary retry may be routine while a permanently failed report needs investigation. Include the final outcome and elapsed time so the incident can be reconstructed without reading every low-level event. Keep field types consistent across releases so dashboards can aggregate them reliably.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Structured Logging and ELK** | A job appears to finish twice | Compare logical job identifiers and attempt numbers |
| [Python Profiling with cProfile](/notes/python-full-stack/python-profiling-with-cprofile/) | A summed profile exceeds elapsed time | Avoid adding overlapping cumulative costs |
| [Test Driven Python with pytest](/notes/python-full-stack/test-driven-python-with-pytest/) | Equality at the threshold goes untested | Include the exact boundary and adjacent cases |

## Interview question

**Why distinguish a job ID from a request ID?**

Retries and background work can span several HTTP requests while belonging to one logical job.

## Practice exercise

Write accepted, started and completed events for one job. Identify missing transitions and calculate queue wait separately from processing time.

### Check your solution

A common job ID connects the events. Queue delay is the difference between acceptance and start, while processing duration runs from the chosen attempt's start to completion.

## Key takeaways

- Compare logical job identifiers and attempt numbers.
- Structured logs give each event stable field names for searching and correlation.

## Module revision

From [Scalability, Availability and CAP](/notes/python-full-stack/scalability-availability-and-cap/)

**Will horizontal scaling solve the conflict?**

Extra web replicas increase request capacity but cannot independently guarantee a single shared decision during lost communication.

**Next:** [Test Driven Python with pytest](/notes/python-full-stack/test-driven-python-with-pytest/).
