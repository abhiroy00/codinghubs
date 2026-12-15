---
title: SSH Keys and Remote Access
description: SSH authenticates the remote host and can authenticate a user through a public-key pair. A developer needs individual access to an approved practice server.
---
## The idea in one sentence

**SSH authenticates the remote host and can authenticate a user through a public-key pair.**

## A practical example

A developer needs individual access to an approved practice server.

**Study focus** — SSH: key generation, connecting to remote servers

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```bash
ssh-keygen -t ed25519 -f ./practice_key
ssh -i ./practice_key student@lab.example
```

## How it works

These are illustrative commands for a private lab. Choose a new unused filename and a passphrase. Only the public key belongs on the authorised host. Verify the host fingerprint through a trusted channel before connecting.

### A closer look

The user's private key proves identity to a server while the server's host key helps the client identify the machine. These two checks answer opposite questions. A passphrase protects a private key stored on disk. An agent can hold an unlocked key for a controlled session, but access to that agent should also be limited to trusted processes.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **SSH Keys and Remote Access** | A known host presents a different identity | Pause and confirm the replacement through a trusted channel |
| [GitHub Pull Requests](/notes/python-full-stack/github-pull-requests/) | A review describes an older revision | Confirm the latest commit and its check results |
| [Docker Images and Containers](/notes/python-full-stack/docker-images-and-containers/) | A changed script produces the old result | Rebuild and run the intended image revision |

## Interview question

**Why does a changed host key matter?**

It may reflect legitimate replacement or a different endpoint. Confirm the change with the administrator first.

## Practice exercise

Draw which machine holds each public and private key. Explain how removing one user's access leaves other team members unaffected.

### Check your solution

The client retains its private key. The approved server stores the user's public key. Removing that public key from the account leaves unrelated authorised public keys intact.

## Key takeaways

- Pause and confirm the replacement through a trusted channel.
- SSH authenticates the remote host and can authenticate a user through a public-key pair.

## Module revision

From [Gunicorn WSGI Workers](/notes/python-full-stack/gunicorn-wsgi-workers/)

**Why avoid guessing the worker count?**

CPU load, memory, blocking I/O and database limits determine useful concurrency.

**Next:** [Docker Images and Containers](/notes/python-full-stack/docker-images-and-containers/).
