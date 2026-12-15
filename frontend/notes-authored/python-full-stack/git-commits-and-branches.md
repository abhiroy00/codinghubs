---
title: Git Commits and Branches
description: Git records staged snapshots and lets branches refer to different lines of development. Two students change the same course README in separate exercises.
---
## The idea in one sentence

**Git records staged snapshots and lets branches refer to different lines of development.**

## A practical example

Two students change the same course README in separate exercises.

**Study focus** — Git fundamentals: init, add, commit, branch, merge, rebase

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```bash
git init
git switch -c lesson-notes
git add README.md
git diff --cached
git commit -m "Explain local setup"
```

## How it works

In a new practice directory with a README and Git identity configured, inspect the staged change before committing. Later edits stay outside that commit until staged. A branch moves forward with each new commit.

### A closer look

A file can appear both staged and modified when additional edits follow git add. The next commit records only the staged version. Compare the ordinary diff with the cached diff to identify which explanation a reviewer will receive. Stage only files belonging to the exercise and keep local settings, generated credentials and temporary output outside the commit.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Git Commits and Branches** | A change is missing from a commit | Compare staged changes with later edits |
| [Linux Files and Permissions](/notes/python-full-stack/linux-files-and-permissions/) | A service fails outside the login shell | Check effective identity and the working directory |
| [GitHub Pull Requests](/notes/python-full-stack/github-pull-requests/) | A review describes an older revision | Confirm the latest commit and its check results |

## Interview question

**How do merge and rebase differ?**

Merge joins histories while rebase replays commits with new identities. Coordinate before rewriting shared work.

## Practice exercise

Create two local branches from one commit. Edit different paragraphs and draw the resulting history before and after a merge.

### Check your solution

A normal merge can retain the two original branch histories. A rebase places rewritten commits on the new base. Compare the resulting identifiers before considering either workflow for shared history.

## Key takeaways

- Compare staged changes with later edits.
- Git records staged snapshots and lets branches refer to different lines of development.

## Module revision

From [Docker Images and Containers](/notes/python-full-stack/docker-images-and-containers/)

**Why does editing report.py not change an existing image?**

COPY captures content at build time. Rebuild the image and start a new container.

**Next:** [GitHub Pull Requests](/notes/python-full-stack/github-pull-requests/).
