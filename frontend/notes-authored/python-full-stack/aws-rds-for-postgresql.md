---
title: AWS RDS for PostgreSQL
description: RDS provides a managed PostgreSQL service while the application retains responsibility for connection policy and schema changes. A Django deployment moves from local PostgreSQL to a private managed endpoint.
---
## The idea in one sentence

**RDS provides a managed PostgreSQL service while the application retains responsibility for connection policy and schema changes.**

## A practical example

A Django deployment moves from local PostgreSQL to a private managed endpoint.

**Study focus** — AWS RDS: managed PostgreSQL, connection from Django

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```text
Application role -> authorised network path -> RDS endpoint
Django settings -> host, database, port, credentials, TLS trust
Release job -> reviewed migrations -> smoke test
```

## How it works

Keep the database private and allow only necessary application connections. Use a trusted CA and hostname verification. Monitor connection counts across web and background workers. Managed backups still need restoration drills.

### A closer look

A connection pool may retain connections that became invalid during a database failover. Configure connection health handling and use bounded retries for safe operations. A write that lost its acknowledgement may already have committed. Inspect durable identifiers before retrying and ensure an automatic restart cannot submit an order twice.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **AWS RDS for PostgreSQL** | Reconnects fail after database maintenance | Review endpoint resolution and pool health handling |
| [AWS S3 Objects and Media](/notes/python-full-stack/aws-s3-objects-and-media/) | Private files share public caching rules | Separate object access policies and retention |
| [AWS IAM Least Privilege](/notes/python-full-stack/aws-iam-least-privilege/) | A service has deployment privileges | Separate runtime and release roles |

## Interview question

**Why use an endpoint name?**

Underlying addresses can change during maintenance or failover. Clients must handle reconnection safely.

## Practice exercise

Calculate the connection budget for three replicas with four workers and one connection each. Add reserve capacity for jobs and administration.

### Check your solution

Three times four produces twelve ordinary web connections under the assumption given. Add worker and maintenance demand before comparing with the managed database's actual limit.

## Key takeaways

- Review endpoint resolution and pool health handling.
- RDS provides a managed PostgreSQL service while the application retains responsibility for connection policy and schema changes.

## Module revision

From [GitHub Actions CI and CD](/notes/python-full-stack/github-actions-ci-and-cd/)

**Why avoid rebuilding after approval?**

A changed dependency or external input can make the second build different from the tested artefact.

**Next:** [AWS IAM Least Privilege](/notes/python-full-stack/aws-iam-least-privilege/).
