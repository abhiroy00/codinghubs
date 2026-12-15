---
title: Managed Python Deployment
description: Managed application platforms trade some infrastructure control for automated deployment and instance management. A small team wants to compare maintaining EC2 with an application-oriented service.
---
## The idea in one sentence

**Managed application platforms trade some infrastructure control for automated deployment and instance management.**

## A practical example

A small team wants to compare maintaining EC2 with an application-oriented service.

**Study focus** — AWS Elastic Beanstalk / App Runner for managed deployment

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```text
Source or image -> platform build or registry -> revision
Health check -> traffic routing -> monitored release
```

## How it works

Elastic Beanstalk manages an application environment backed by cloud resources. App Runner is a managed web-service option where accessible to the account. Check availability, network requirements, idle charges and deployment controls before choosing.

### A closer look

Platform health checks should confirm that the service can respond without turning a temporary external outage into continuous process replacement. Distinguish process liveness from readiness to accept traffic. Evaluate whether the chosen platform can reach a private database and whether application startup fits its deployment limits. Keep the application portable through ordinary configuration and documented commands.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Managed Python Deployment** | A rollout constantly restarts healthy workers | Distinguish readiness checks from process liveness |
| [AWS IAM Least Privilege](/notes/python-full-stack/aws-iam-least-privilege/) | A service has deployment privileges | Separate runtime and release roles |
| [GitHub Actions CI and CD](/notes/python-full-stack/github-actions-ci-and-cd/) | The deployed binary differs from staging | Promote the approved immutable build |

## Interview question

**Why separate state from an application revision?**

Replacement instances may have empty local storage and old revisions may need to resume traffic.

## Practice exercise

Compare a local container, EC2 and a managed service against maintenance effort, budget and rollback. Keep the prototype local.

### Check your solution

The local option has no new hosting bill. Managed hosting can reduce some maintenance while introducing platform limits. Every choice needs a documented way to restore the previous revision.

## Key takeaways

- Distinguish readiness checks from process liveness.
- Managed application platforms trade some infrastructure control for automated deployment and instance management.

## Module revision

From [Certbot and HTTPS Renewal](/notes/python-full-stack/certbot-and-https-renewal/)

**Why can renewal succeed yet visitors see expiry?**

A proxy or load balancer may still serve an older certificate or use a different termination point.

**Next:** [GitHub Actions CI and CD](/notes/python-full-stack/github-actions-ci-and-cd/).
