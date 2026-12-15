---
title: Linux Files and Permissions
description: Linux uses file ownership and permission bits to decide how processes access directories and files. A Python app reads a configuration file in the developer shell but fails under a service account.
---
## The idea in one sentence

**Linux uses file ownership and permission bits to decide how processes access directories and files.**

## A practical example

A Python app reads a configuration file in the developer shell but fails under a service account.

**Study focus** — Linux basics: file system, permissions, bash commands

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```bash
pwd
id
ls -ld .
ls -l settings.py
```

## How it works

The working directory determines relative paths. Compare the effective user and groups with the owner, group and other permissions. Directory execute permission allows traversal while file read permission allows opening content.

### A closer look

A service may inherit a smaller environment than an interactive shell. Commands discovered through an activated environment can disappear when the supervisor starts the application. Configure an explicit working directory and interpreter path. Keep log output in the intended service destination and avoid granting broad write access just to solve a single missing-directory error.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Linux Files and Permissions** | A service fails outside the login shell | Check effective identity and the working directory |
| [GitHub Pull Requests](/notes/python-full-stack/github-pull-requests/) | A review describes an older revision | Confirm the latest commit and its check results |
| [Git Commits and Branches](/notes/python-full-stack/git-commits-and-branches/) | A change is missing from a commit | Compare staged changes with later edits |

## Interview question

**Why can a readable file remain inaccessible?**

Every parent directory along its path must permit traversal by the service user.

## Practice exercise

Draw a directory tree for source, static files and uploads. Assign only the necessary read and write permissions to each.

### Check your solution

Source files normally require read access. Upload storage needs scoped write access. Parent directories require traversal. The runtime user should have no general permission to rewrite application code.

## Key takeaways

- Check effective identity and the working directory.
- Linux uses file ownership and permission bits to decide how processes access directories and files.

## Module revision

From [SSH Keys and Remote Access](/notes/python-full-stack/ssh-keys-and-remote-access/)

**Why does a changed host key matter?**

It may reflect legitimate replacement or a different endpoint. Confirm the change with the administrator first.

**Next:** [Git Commits and Branches](/notes/python-full-stack/git-commits-and-branches/).
