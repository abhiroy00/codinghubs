---
title: Flask with Gunicorn and Nginx
description: Gunicorn runs a WSGI application and Nginx can route external traffic to its workers. A development dashboard must serve several requests while preserving shared readings.
---
## The idea in one sentence

**Gunicorn runs a WSGI application and Nginx can route external traffic to its workers.**

## A practical example

A development dashboard must serve several requests while preserving shared readings.

**Study focus** — Deploying Flask apps with Gunicorn + Nginx

Route fragments assume a local Flask application and the referenced imports and fixtures.

```bash
gunicorn --workers 2 --bind 127.0.0.1:8000 'readings:create_app()'
```

## How it works

Run on a compatible local Unix environment with the application installed. Gunicorn imports the factory. A reverse proxy can forward approved requests to the loopback listener and serve static assets directly.

### A closer look

A proxy timeout, an application exception and a worker restart can create similar symptoms for a visitor. Correlate the proxy access log, application log and process supervisor event using time and a request identifier. Check graceful shutdown during deployments so a new revision can receive traffic before the previous workers leave active requests unfinished.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask with Gunicorn and Nginx** | A reading disappears across requests | Move state out of individual worker memory |
| [Flask Limiter Rate Policies](/notes/python-full-stack/flask-limiter-rate-policies/) | All users consume one allowance | Review identity selection behind the trusted proxy |
| [Flask Service Communication](/notes/python-full-stack/flask-service-communication/) | A remote failure makes a chart show zero | Represent missing data as a separate outcome |

## Interview question

**Why do readings disappear with multiple workers?**

Separate processes have independent dictionaries. Persist shared state in a database.

## Practice exercise

Draw the request path through the proxy and workers. Compare a proxy connection failure with an application-generated 500.

### Check your solution

An unreachable upstream fails at the proxy boundary. A Python exception reaches the application and should leave a correlated log entry. Both require a safe public error response.

## Key takeaways

- Move state out of individual worker memory.
- Gunicorn runs a WSGI application and Nginx can route external traffic to its workers.

## Module revision

From [Flask HTTP Methods](/notes/python-full-stack/flask-http-methods/)

**Where should creation live?**

POST usually targets the collection. PUT supplies the desired representation at a known resource address.

**Next:** [Web Security, OAuth and JWT](/notes/python-full-stack/authentication-web-security/).
