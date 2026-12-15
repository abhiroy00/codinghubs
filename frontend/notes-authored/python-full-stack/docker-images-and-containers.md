---
title: Docker Images and Containers
description: An image packages a filesystem and startup instructions while a container runs an instance of that image. A small Python report must run with the same interpreter on two machines.
---
## The idea in one sentence

**An image packages a filesystem and startup instructions while a container runs an instance of that image.**

## A practical example

A small Python report must run with the same interpreter on two machines.

**Study focus** — Docker: images, containers, Dockerfile,.dockerignore

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY report.py .
USER 10001
CMD ["python", "report.py"]
```

## How it works

With a readable report.py this image runs the script under a numeric non-root user. Build from a minimal context. Use .dockerignore to exclude credentials, caches and local environments. Write persistent output to approved storage.

### A closer look

Copying a dependency manifest before application source can let the build reuse a cached installation layer when only the application changes. A broad COPY near the beginning can invalidate that cache for a minor documentation edit. Keep build inputs small. Review base-image updates deliberately because a mutable tag can resolve to a different build over time.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Docker Images and Containers** | A changed script produces the old result | Rebuild and run the intended image revision |
| [SSH Keys and Remote Access](/notes/python-full-stack/ssh-keys-and-remote-access/) | A known host presents a different identity | Pause and confirm the replacement through a trusted channel |
| [Docker Compose Networking](/notes/python-full-stack/docker-compose-networking/) | The database hostname points to localhost | Use the configured Compose service name |

## Interview question

**Why does editing report.py not change an existing image?**

COPY captures content at build time. Rebuild the image and start a new container.

## Practice exercise

Create a local script printing the Python version. Compare its output with the host interpreter and explain a possible difference.

### Check your solution

The container should report the interpreter from the chosen base image. The host may report an entirely different version because it uses a separate filesystem and executable path.

## Key takeaways

- Rebuild and run the intended image revision.
- An image packages a filesystem and startup instructions while a container runs an instance of that image.

## Module revision

From [Nginx Reverse Proxy](/notes/python-full-stack/nginx-reverse-proxy/)

**Why might a proxy return 502?**

An unavailable upstream or incompatible response can prevent it from obtaining a usable application reply.

**Next:** [Docker Compose Networking](/notes/python-full-stack/docker-compose-networking/).
