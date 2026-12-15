---
title: Nginx Reverse Proxy
description: A reverse proxy receives requests and selects an upstream service or local static response. One domain needs static CSS and two Python application workers.
---
## The idea in one sentence

**A reverse proxy receives requests and selects an upstream service or local static response.**

## A practical example

One domain needs static CSS and two Python application workers.

**Study focus** — Nginx: reverse proxy, static file serving, load balancing config

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```nginx
upstream school {
 server 127.0.0.1:8001;
 server 127.0.0.1:8002;
}
server {
 listen 127.0.0.1:8080;
 location /static/ { root /srv/site; }
 location / { proxy_pass http://school; }
}
```

## How it works

Inside an HTTP configuration this local illustration maps /static/site.css to /srv/site/static/site.css. Other paths reach the upstream pool. A real deployment also needs trusted forwarding headers and TLS.

### A closer look

Nginx location matching and proxy path replacement are separate decisions. A static location rooted at /srv/site appends the requested path. A proxied location with an explicit replacement URI can transform the path sent to the backend. Check whether the Python router expects a prefix before treating a downstream 404 as a missing view.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Nginx Reverse Proxy** | Static requests reach Python unexpectedly | Inspect location matching and root mapping |
| [Gunicorn WSGI Workers](/notes/python-full-stack/gunicorn-wsgi-workers/) | Workers disagree about recent changes | Use durable shared application state |
| [Environment Configuration](/notes/python-full-stack/environment-configuration/) | The string false enables debugging | Parse and validate the configuration explicitly |

## Interview question

**Why might a proxy return 502?**

An unavailable upstream or incompatible response can prevent it from obtaining a usable application reply.

## Practice exercise

Trace a static file, an API request and an unavailable worker. Identify the logs needed to distinguish each path.

### Check your solution

A static request can finish without contacting Python. An API request reaches an upstream. An unavailable process should be identifiable through proxy and worker logs.

## Key takeaways

- Inspect location matching and root mapping.
- A reverse proxy receives requests and selects an upstream service or local static response.

## Module revision

From [AWS S3 Objects and Media](/notes/python-full-stack/aws-s3-objects-and-media/)

**Does a folder-looking key protect content?**

Prefixes organise object names. Access depends on effective policies and grants.

**Next:** [Environment Configuration](/notes/python-full-stack/environment-configuration/).
