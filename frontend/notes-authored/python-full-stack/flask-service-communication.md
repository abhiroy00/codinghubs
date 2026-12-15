---
title: Flask Service Communication
description: A service boundary turns an ordinary function call into a network operation with independent failures. The reporting app requests attendance from another service that can temporarily become unavailable.
---
## The idea in one sentence

**A service boundary turns an ordinary function call into a network operation with independent failures.**

## A practical example

The reporting app requests attendance from another service that can temporarily become unavailable.

**Study focus** — Flask microservices: communication between services

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
import requests
def attendance(url):
    response = requests.get(url, timeout=(1, 2))
    response.raise_for_status()
    return response.json()["total"]
```

## How it works

Use a trusted configured URL. The tuple specifies connect and read timeouts. Handle malformed data separately from network failures. A timeout should display unavailable rather than a misleading zero.

### A closer look

A nominal two-second timeout can still exceed an end-to-end deadline when repeated across several services and retries. Allocate one budget across the whole request. Spend less time waiting on optional sections and preserve time to return a useful response. Log dependency duration separately from time spent preparing the final dashboard.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask Service Communication** | A remote failure makes a chart show zero | Represent missing data as a separate outcome |
| [Flask PyMongo Integration](/notes/python-full-stack/flask-pymongo-integration/) | A response cannot encode an identifier | Project or convert BSON-specific values deliberately |
| [Flask Limiter Rate Policies](/notes/python-full-stack/flask-limiter-rate-policies/) | All users consume one allowance | Review identity selection behind the trusted proxy |

## Interview question

**When is retry appropriate?**

Bound retries for transient failures on safe reads. A write may already have succeeded despite a lost reply.

## Practice exercise

Mock success, a timeout and a missing total field. Define which responses may use an explicitly dated cached value.

### Check your solution

Success returns the measured count. A timeout may permit an explicitly dated fallback. A missing required field should surface a contract failure for investigation.

## Key takeaways

- Represent missing data as a separate outcome.
- A service boundary turns an ordinary function call into a network operation with independent failures.

## Module revision

From [Flask Application Basics](/notes/python-full-stack/flask-application-basics/)

**Why pass __name__?**

Flask uses the import name to locate application resources including templates and static files.

**Next:** [Flask Limiter Rate Policies](/notes/python-full-stack/flask-limiter-rate-policies/).
