---
title: Flask Limiter Rate Policies
description: Rate limits allocate a request allowance over a defined interval and identity. A heavy chart export should have a smaller allowance than the ordinary dashboard.
---
## The idea in one sentence

**Rate limits allocate a request allowance over a defined interval and identity.**

## A practical example

A heavy chart export should have a smaller allowance than the ordinary dashboard.

**Study focus** — Rate limiting with Flask-Limiter

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
limiter = Limiter(get_remote_address, app=app)
@app.get("/preview")
@limiter.limit("5 per minute")
def preview():
    return {"ready":True}
```

## How it works

In a single local process the route limits repeated requests for one remote address. Use appropriate shared storage across workers. Multiple students can share a network address, so identity selection matters.

### A closer look

A limiter reading the apparent address behind a proxy may see only the proxy's own address. Configure forwarded-address handling for the actual trusted proxy topology. For authenticated operations a stable internal account identifier can produce a fairer policy. Avoid placing raw access tokens or personal email addresses in shared cache keys.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask Limiter Rate Policies** | All users consume one allowance | Review identity selection behind the trusted proxy |
| [Flask Service Communication](/notes/python-full-stack/flask-service-communication/) | A remote failure makes a chart show zero | Represent missing data as a separate outcome |
| [Flask with Gunicorn and Nginx](/notes/python-full-stack/flask-with-gunicorn-and-nginx/) | A reading disappears across requests | Move state out of individual worker memory |

## Interview question

**What does 429 communicate?**

The caller has exceeded a policy and should wait according to available retry guidance.

## Practice exercise

Use a controlled test client to check the response boundary and ensure ordinary dashboard reads use a separate allowance.

### Check your solution

Under the isolated rule the sixth immediate preview should be limited while a separate unrestricted dashboard request should remain available. Reset the test history between cases.

## Key takeaways

- Review identity selection behind the trusted proxy.
- Rate limits allocate a request allowance over a defined interval and identity.

## Module revision

From [Flask Dynamic URL Rules](/notes/python-full-stack/flask-dynamic-url-rules/)

**How should links be generated?**

Use url_for with the endpoint name and named route argument to avoid duplicating paths.

**Next:** [Flask with Gunicorn and Nginx](/notes/python-full-stack/flask-with-gunicorn-and-nginx/).
