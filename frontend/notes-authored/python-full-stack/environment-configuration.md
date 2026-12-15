---
title: Environment Configuration
description: Runtime configuration allows one build to run with different settings in development, test and production. An environment variable containing the word false unexpectedly enables debugging.
---
## The idea in one sentence

**Runtime configuration allows one build to run with different settings in development, test and production.**

## A practical example

An environment variable containing the word false unexpectedly enables debugging.

**Study focus** — Environment variables and configuration management

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```python
import os
raw = os.getenv("DEBUG", "false").strip().lower()
if raw not in {"true", "false"}:
    raise ValueError("Invalid DEBUG")
debug = raw == "true"
print(debug)
```

## How it works

With no setting the program prints False. Converting a nonempty string directly with bool would treat even false as true. Validate required hosts and database settings during startup.

### A closer look

Keep the list of required variable names under version control with harmless descriptions or dummy values. A deployment checklist can compare required names without revealing their contents. Log the selected environment and configuration version rather than the complete environment dictionary. A worker and web process should agree on the same database and queue configuration.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Environment Configuration** | The string false enables debugging | Parse and validate the configuration explicitly |
| [Nginx Reverse Proxy](/notes/python-full-stack/nginx-reverse-proxy/) | Static requests reach Python unexpectedly | Inspect location matching and root mapping |
| [AWS EC2 Deployment Planning](/notes/python-full-stack/aws-ec2-deployment-planning/) | A replacement loses uploads | Identify instance-local data and move persistent records |

## Interview question

**Why fail early on missing credentials?**

A predictable startup error prevents partial operation with insecure or unintended defaults.

## Practice exercise

Test mixed case, whitespace, an invalid value and an absent setting. Distinguish harmless defaults from mandatory secrets.

### Check your solution

False and mixed-case false remain disabled after normalisation. An unsupported spelling raises the configuration error. Missing mandatory credentials must stop startup instead of silently selecting a fallback.

## Key takeaways

- Parse and validate the configuration explicitly.
- Runtime configuration allows one build to run with different settings in development, test and production.

## Module revision

From [AWS RDS for PostgreSQL](/notes/python-full-stack/aws-rds-for-postgresql/)

**Why use an endpoint name?**

Underlying addresses can change during maintenance or failover. Clients must handle reconnection safely.

**Next:** [AWS EC2 Deployment Planning](/notes/python-full-stack/aws-ec2-deployment-planning/).
