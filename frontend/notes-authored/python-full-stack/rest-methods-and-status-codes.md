---
title: REST Methods and Status Codes
description: REST represents resources at stable addresses and communicates changes through HTTP semantics. A client creates a draft and edits just its title.
---
## The idea in one sentence

**REST represents resources at stable addresses and communicates changes through HTTP semantics.**

## A practical example

A client creates a draft and edits just its title.

**Study focus** — REST API concepts: HTTP methods, status codes, REST principles

View fragments assume configured DRF settings and the named serializers, models and imports.

```text
POST /api/stories/
201 Created
Location: /api/stories/7/

PATCH /api/stories/7/
200 OK
```

## How it works

The collection receives a creation request. The returned location identifies the new resource. A GET reads it, PUT generally replaces its writable representation and DELETE removes it.

### A closer look

A collection can support the same resource through several representations. The HTTP Accept header tells the server which response types the client can consume. Content-Type describes the body actually sent. A malformed JSON document may produce 400, an unsupported request media type 415 and a representation the server cannot offer 406. Record these differences in the client contract.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **REST Methods and Status Codes** | A retry creates another draft | Define a scoped idempotency policy |
| [DRF Serializers and Validation](/notes/python-full-stack/drf-serializers-and-validation/) | A client sets a calculated field | Mark derived data read-only and compute it server-side |
| [Installing DRF and Authentication](/notes/python-full-stack/installing-drf-and-authentication/) | An anonymous request succeeds | Check permission classes and view-level overrides |

## Interview question

**What makes an operation idempotent?**

Repeating it has the same intended server effect. Response status can differ on later calls.

## Practice exercise

Design expected responses for invalid input, a missing item and successful deletion without a response body.

### Check your solution

A typical contract returns 400 for invalid fields, 404 when no accessible item exists and 204 after completed deletion. An empty response must contain no JSON body.

## Key takeaways

- Define a scoped idempotency policy.
- REST represents resources at stable addresses and communicates changes through HTTP semantics.

## Module revision

From [Writable Nested Serializers](/notes/python-full-stack/writable-nested-serializers/)

**Does an omitted list mean delete everything?**

Define omission, an empty array and explicit deletion separately, especially for partial updates.

**Next:** [Installing DRF and Authentication](/notes/python-full-stack/installing-drf-and-authentication/).
