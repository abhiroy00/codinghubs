---
title: Django Caching with Redis
description: A cache stores reusable results for a defined scope and lifetime. A public article count appears on every page and changes only after publication.
---
## The idea in one sentence

**A cache stores reusable results for a defined scope and lifetime.**

## A practical example

A public article count appears on every page and changes only after publication.

**Study focus** — Caching: cache framework, Redis caching with Django

Django snippets assume a configured project with the referenced models and imports.

```python
from django.core.cache import cache
def public_total():
    return cache.get_or_set("stories:public:v1",
        lambda: Story.objects.filter(published=True).count(), 60)
```

## How it works

The callable calculates the count on a miss. A configured Redis backend shares cached values between workers. Subsequent reads can return a value up to sixty seconds old.

### A closer look

A cache key needs every input affecting visibility. A public total can share one key, while a teacher dashboard may vary by batch, permission level and enrolment status. Avoid putting private data under a public key. For a permissions change, verify that cached information cannot be retrieved by a user whose access has just ended.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Caching with Redis** | An old count survives publication | Invalidate the appropriate cache key after commit |
| [Django Signals and Commit Hooks](/notes/python-full-stack/django-signals-and-commit-hooks/) | A rolled-back story triggers a message | Defer delivery until the transaction commits |
| [Django TestCase and Client](/notes/python-full-stack/django-testcase-and-client/) | A draft test passes for every route | Include a successful published fixture as a control |

## Interview question

**Why invalidate after commit?**

Removing an entry before commit can let another reader refill it from old committed data.

## Practice exercise

Test a published count of zero and a later publication. Delete the key on commit and verify the next request recalculates.

### Check your solution

An empty catalogue should cache zero as a valid value. After the first committed publication the next count should be one even before the original timeout expires.

## Key takeaways

- Invalidate the appropriate cache key after commit.
- A cache stores reusable results for a defined scope and lifetime.

## Module revision

From [Django MVT Architecture](/notes/python-full-stack/django-mvt-architecture/)

**Where should draft visibility be enforced?**

Restrict the query before passing records to a template so another renderer cannot expose drafts.

**Next:** [Django TestCase and Client](/notes/python-full-stack/django-testcase-and-client/).
