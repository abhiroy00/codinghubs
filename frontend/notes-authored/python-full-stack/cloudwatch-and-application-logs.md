---
title: CloudWatch and Application Logs
description: Metrics summarise behaviour over time while logs preserve details of selected events. A dashboard feels slow after a release even though CPU looks normal.
---
## The idea in one sentence

**Metrics summarise behaviour over time while logs preserve details of selected events.**

## A practical example

A dashboard feels slow after a release even though CPU looks normal.

**Study focus** — Monitoring: AWS CloudWatch, logging best practices

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```json
{"event":"report_ready","request_id":"demo-8","elapsed_ms":920,"db_ms":810,"status":200}
```

## How it works

The database accounts for about 88 percent of this request's measured time. Compare many requests before drawing conclusions. CloudWatch can collect logs, metrics and alarms. Apply retention limits and omit tokens and personal data.

### A closer look

Compare the 95th percentile request duration against the same metric from an earlier release under similar load. Add separate indicators for errors, queue age and connection wait. A mean duration can improve while a small group of requests becomes unusably slow. Include a time window and sample count whenever reporting a percentile.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **CloudWatch and Application Logs** | Average latency hides a slow group | Inspect tail latency by route and revision |
| [Certbot and HTTPS Renewal](/notes/python-full-stack/certbot-and-https-renewal/) | Renewal succeeded but the browser sees expiry | Inspect the active certificate at TLS termination |
| [Database Backups and Recovery](/notes/python-full-stack/database-backups-and-recovery/) | A restored database lacks recent records | Check the available log chain and recovery target |

## Interview question

**Why inspect percentiles alongside averages?**

A few very slow requests can disappear inside a healthy-looking average.

## Practice exercise

Calculate the remaining time outside the database. Design a local alert using duration and minimum request volume.

### Check your solution

The example spends 110 milliseconds outside the measured database interval. An alert should combine a sustained latency threshold with enough requests to avoid reacting to one isolated event.

## Key takeaways

- Inspect tail latency by route and revision.
- Metrics summarise behaviour over time while logs preserve details of selected events.

## Module revision

From [Linux Files and Permissions](/notes/python-full-stack/linux-files-and-permissions/)

**Why can a readable file remain inaccessible?**

Every parent directory along its path must permit traversal by the service user.

**Next:** [Database Backups and Recovery](/notes/python-full-stack/database-backups-and-recovery/).
