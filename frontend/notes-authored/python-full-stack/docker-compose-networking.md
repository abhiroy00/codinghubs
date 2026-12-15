---
title: Docker Compose Networking
description: Compose describes a group of services and their network and storage relationships. A Django web container needs a PostgreSQL database and Redis cache.
---
## The idea in one sentence

**Compose describes a group of services and their network and storage relationships.**

## A practical example

A Django web container needs a PostgreSQL database and Redis cache.

**Study focus** — Docker Compose: multi-container setups (web + db + redis)

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```yaml
services:
  web:
    build: .
    environment:
      DB_HOST: db
      CACHE_HOST: redis
  redis:
    image: redis:7-alpine
```

## How it works

This fragment still needs a db service with approved credentials and a data volume. Compose provides service-name resolution on the shared network. Inside web the address localhost points back to web itself.

### A closer look

A named volume can survive replacement of a database container but remains part of the local environment. It cannot protect against every host failure or bad write. Test starting services against an empty practice volume to confirm migrations and initialisation are sufficient. Separately practise restoring a known dataset into an isolated location.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Docker Compose Networking** | The database hostname points to localhost | Use the configured Compose service name |
| [Docker Images and Containers](/notes/python-full-stack/docker-images-and-containers/) | A changed script produces the old result | Rebuild and run the intended image revision |
| [Gunicorn WSGI Workers](/notes/python-full-stack/gunicorn-wsgi-workers/) | Workers disagree about recent changes | Use durable shared application state |

## Interview question

**Does process start mean dependency readiness?**

A database can be running before it accepts connections. Use health checks and bounded connection retries.

## Practice exercise

Complete a local topology diagram with ports 5432 and 6379. Decide which services require any host-facing port.

### Check your solution

Web should reach db and redis through the internal network. Publishing either dependency to other devices is unnecessary for this local application topology.

## Key takeaways

- Use the configured Compose service name.
- Compose describes a group of services and their network and storage relationships.

## Module revision

From [Environment Configuration](/notes/python-full-stack/environment-configuration/)

**Why fail early on missing credentials?**

A predictable startup error prevents partial operation with insecure or unintended defaults.

**Next:** [Gunicorn WSGI Workers](/notes/python-full-stack/gunicorn-wsgi-workers/).
