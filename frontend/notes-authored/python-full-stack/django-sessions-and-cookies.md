---
title: Django Sessions and Cookies
description: Sessions retain per-visitor values across otherwise independent HTTP requests. A reader wants to reopen the last article after leaving the library.
---
## The idea in one sentence

**Sessions retain per-visitor values across otherwise independent HTTP requests.**

## A practical example

A reader wants to reopen the last article after leaving the library.

**Study focus** — Session and cookie management

Django snippets assume a configured project with the referenced models and imports.

```python
def remember(request, slug):
    request.session["recent"] = slug
    return request.session.get("recent")
```

## How it works

With database sessions a cookie carries the session key and the server stores the data. Assignment marks the session modified. A later request from the same browser can recover the slug.

### A closer look

Session values should be small, serialisable and recoverable. Storing an entire model instance can break serialisation and leave stale permissions cached. Save a stable identifier and reload the current record under the user's access rules. With a signed-cookie backend remember that signing protects integrity while the browser can still inspect the stored content.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Sessions and Cookies** | A nested preference is lost | Replace its top-level session value |
| [Django Middleware Order](/notes/python-full-stack/django-middleware-order/) | An early redirect lacks required headers | Check middleware order around the returning layer |
| [Django Signals and Commit Hooks](/notes/python-full-stack/django-signals-and-commit-hooks/) | A rolled-back story triggers a message | Defer delivery until the transaction commits |

## Interview question

**Why might a nested edit disappear?**

Mutating a nested dictionary may bypass session modification tracking. Reassign the top-level value or mark the session modified.

## Practice exercise

Use two separate clients and record different recent articles. Verify access again when reopening a restricted article.

### Check your solution

Separate browser sessions keep different slugs. A saved slug pointing to an unpublished article should no longer return that article even though the preference still exists.

## Key takeaways

- Replace its top-level session value.
- Sessions retain per-visitor values across otherwise independent HTTP requests.

## Module revision

From [Django TestCase and Client](/notes/python-full-stack/django-testcase-and-client/)

**When use APITestCase?**

DRF's helper adds APIClient conveniences for payload formats, credentials and parsed responses.

**Next:** [Django Signals and Commit Hooks](/notes/python-full-stack/django-signals-and-commit-hooks/).
