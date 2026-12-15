---
title: React on S3 and CloudFront
description: A static React build can be served through a CDN backed by a restricted object store. A user opens a bookmarked course URL and receives a missing-object response.
---
## The idea in one sentence

**A static React build can be served through a CDN backed by a restricted object store.**

## A practical example

A user opens a bookmarked course URL and receives a missing-object response.

**Study focus** — Deploying frontend (React) to AWS S3 + CloudFront

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```text
Browser /courses/7 -> route rewrite -> index.html
Browser /assets/site.ab12.js -> exact cached object
Browser /api/courses/7 -> API origin
```

## How it works

Build the Vite project locally. In a planned deployment keep S3 private behind CloudFront origin access controls. Cache fingerprinted assets for longer than the HTML shell and upload new assets before switching HTML.

### A closer look

The default root document may handle the site root while still failing a nested path. Design a path-aware rewrite that recognises client routes and leaves assets and APIs alone. When HTML points to new hashed assets, retain the earlier generation long enough for already open clients. Verify cache invalidation costs before adopting frequent broad invalidations.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React on S3 and CloudFront** | A missing script returns HTML | Limit fallback rewriting to client routes |
| [Database Backups and Recovery](/notes/python-full-stack/database-backups-and-recovery/) | A restored database lacks recent records | Check the available log chain and recovery target |
| [CloudWatch and Application Logs](/notes/python-full-stack/cloudwatch-and-application-logs/) | Average latency hides a slow group | Inspect tail latency by route and revision |

## Interview question

**Why avoid rewriting every failure?**

Missing scripts and genuine API errors need their actual status and content type.

## Practice exercise

Test a nested client route, a missing image and an API 404 in a local simulation. Record the expected cache policy for each.

### Check your solution

A nested course route receives the entry shell. The missing image remains a missing asset. An API error retains its JSON response and should never become a cached HTML page.

## Key takeaways

- Limit fallback rewriting to client routes.
- A static React build can be served through a CDN backed by a restricted object store.

## Module revision

From [GitHub Pull Requests](/notes/python-full-stack/github-pull-requests/)

**Why review again after a new commit?**

A passing result or approval for an earlier revision may no longer describe the proposed code.

**Next:** [Python GenAI, RAG and Streaming](/notes/python-full-stack/generative-ai-rag-python/).
