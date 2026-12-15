---
title: GitHub Actions CI and CD
description: Continuous integration checks revisions while delivery promotes an identified build through controlled environments. A team wants production to receive the same package that passed staging.
---
## The idea in one sentence

**Continuous integration checks revisions while delivery promotes an identified build through controlled environments.**

## A practical example

A team wants production to receive the same package that passed staging.

**Study focus** — CI/CD with GitHub Actions: build, test, deploy pipeline

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```text
Commit -> install locked dependencies -> test
Tested revision -> build once -> record digest
Staging -> smoke checks -> approval -> production
```

## How it works

Use GitHub Actions jobs with explicit dependencies and minimal permissions. Separate untrusted pull-request validation from privileged deployment. Reference an immutable build digest and keep the previous approved digest available.

### A closer look

A release containing a database change needs compatibility between old and new application versions during the transition. Add the field first, deploy code that tolerates both states and remove obsolete fields only after all readers have moved. Test the rollback path before the final destructive step. Retain evidence of which revision and migration versions ran.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **GitHub Actions CI and CD** | The deployed binary differs from staging | Promote the approved immutable build |
| [Managed Python Deployment](/notes/python-full-stack/managed-python-deployment/) | A rollout constantly restarts healthy workers | Distinguish readiness checks from process liveness |
| [DNS and Domain Routing](/notes/python-full-stack/dns-and-domain-routing/) | Changing a DNS record has no effect | Identify the authoritative nameservers and cached TTL |

## Interview question

**Why avoid rebuilding after approval?**

A changed dependency or external input can make the second build different from the tested artefact.

## Practice exercise

Write a workflow diagram in which a failed migration rehearsal prevents promotion. Add a rollback branch and verification step.

### Check your solution

A failed migration rehearsal must leave production on the previous approved revision. Rollback verification should check application health, database compatibility and an actual learner workflow.

## Key takeaways

- Promote the approved immutable build.
- Continuous integration checks revisions while delivery promotes an identified build through controlled environments.

## Module revision

From [CloudWatch and Application Logs](/notes/python-full-stack/cloudwatch-and-application-logs/)

**Why inspect percentiles alongside averages?**

A few very slow requests can disappear inside a healthy-looking average.

**Next:** [DNS and Domain Routing](/notes/python-full-stack/dns-and-domain-routing/).
