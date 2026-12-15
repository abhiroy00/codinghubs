---
title: GitHub Pull Requests
description: A pull request makes a proposed change reviewable against a chosen base branch. A student changes the enrolment form and its tests in one feature branch.
---
## The idea in one sentence

**A pull request makes a proposed change reviewable against a chosen base branch.**

## A practical example

A student changes the enrolment form and its tests in one feature branch.

**Study focus** — GitHub: pull requests, code review, GitHub Actions basics

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```text
Summary -> intended behaviour and affected users
Evidence -> test results and screenshots
Review -> check diff, discuss risks and approve revision
Integration -> merge after required checks
```

## How it works

Read the actual diff and compare behaviour against the stated requirement. GitHub Actions can run test jobs on proposed changes. Keep production credentials unavailable to untrusted contributions.

### A closer look

A useful pull request explains how a change affects a reader at a small screen width, an empty dataset and a failed network request. Include a short reproduction procedure rather than relying exclusively on a screenshot. A reviewer should be able to repeat the exact observation without access to real student records or production credentials.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **GitHub Pull Requests** | A review describes an older revision | Confirm the latest commit and its check results |
| [Git Commits and Branches](/notes/python-full-stack/git-commits-and-branches/) | A change is missing from a commit | Compare staged changes with later edits |
| [SSH Keys and Remote Access](/notes/python-full-stack/ssh-keys-and-remote-access/) | A known host presents a different identity | Pause and confirm the replacement through a trusted channel |

## Interview question

**Why review again after a new commit?**

A passing result or approval for an earlier revision may no longer describe the proposed code.

## Practice exercise

Write a sample review comment identifying a missing boundary test and the expected result. Resolve it with a focused follow-up commit.

### Check your solution

The comment should identify input, expected behaviour and actual risk. A matching test should fail before the correction and pass on the latest proposed revision.

## Key takeaways

- Confirm the latest commit and its check results.
- A pull request makes a proposed change reviewable against a chosen base branch.

## Module revision

From [Docker Compose Networking](/notes/python-full-stack/docker-compose-networking/)

**Does process start mean dependency readiness?**

A database can be running before it accepts connections. Use health checks and bounded connection retries.

**Next:** [SSH Keys and Remote Access](/notes/python-full-stack/ssh-keys-and-remote-access/).
