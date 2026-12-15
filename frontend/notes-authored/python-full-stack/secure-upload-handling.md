---
title: Secure Upload Handling
description: An upload remains untrusted until its type, size, ownership and permitted use have been checked. A learner submits a PDF assignment that only the assigned educator may open.
---
## The idea in one sentence

**An upload remains untrusted until its type, size, ownership and permitted use have been checked.**

## A practical example

A learner submits a PDF assignment that only the assigned educator may open.

**Study focus** — Secure file upload handling

Use fictional accounts and local test fixtures for the following review.

```text
Authorise submission -> enforce size limits -> inspect format
Generate storage name -> isolate private object -> record ownership
Download request -> verify access again -> serve attachment
```

## How it works

File extensions and browser media types are hints. Validate actual format, handle malformed content safely and quarantine files requiring review. Keep private files outside executable public directories.

### A closer look

A successfully stored file can remain private even when its download URL is known. Serve it through an access-checked endpoint or issue a temporary scoped link after verification. Define limits for decompressed data as well as upload size when archives are necessary. Delete abandoned temporary objects and avoid previewing active content under the main application origin.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Secure Upload Handling** | Files collide under the same name | Generate independent storage identifiers |
| [Login Rate Limiting](/notes/python-full-stack/login-rate-limiting/) | Legitimate users share a cooldown | Separate account and network signals |
| [Python Dependency Audits](/notes/python-full-stack/python-dependency-audits/) | An indirect package remains outdated | Check the parent constraint and final dependency tree |

## Interview question

**Why generate a storage name?**

Original names can collide or contain unexpected characters. Preserve a cleaned display label separately.

## Practice exercise

Write acceptance tests for wrong format, excessive size, duplicate names and a learner from another batch.

### Check your solution

Invalid uploads should never become active downloadable submissions. Identical original names should map to separate objects. A different batch should be denied even with a valid file reference.

## Key takeaways

- Generate independent storage identifiers.
- An upload remains untrusted until its type, size, ownership and permitted use have been checked.

Further reading: [OWASP guidance on Secure Upload Handling](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

## Module revision

From [Browser Security Headers](/notes/python-full-stack/browser-security-headers/)

**When can a strict framing policy break a feature?**

Legitimate embedded lessons may require a carefully scoped frame-ancestors policy.

**Next:** [Python Dependency Audits](/notes/python-full-stack/python-dependency-audits/).
