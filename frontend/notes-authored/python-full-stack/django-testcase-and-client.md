---
title: Django TestCase and Client
description: Django tests can exercise routing, views and database rules together with isolated fixtures. A private draft must remain absent from public detail pages.
---
## The idea in one sentence

**Django tests can exercise routing, views and database rules together with isolated fixtures.**

## A practical example

A private draft must remain absent from public detail pages.

**Study focus** — Django testing: TestCase, Client, APITestCase

Django snippets assume a configured project with the referenced models and imports.

```python
from django.test import TestCase
class DraftTests(TestCase):
    def test_private(self):
        draft = make_story(published=False)
        response = self.client.get(f"/stories/{draft.pk}/")
        self.assertEqual(response.status_code, 404)
```

## How it works

Provide a factory that creates all required model fields. TestCase gives a client and isolates database changes. A real existing draft makes this test stronger than requesting an arbitrary missing ID.

### A closer look

Use the client to assert both the selected template and a meaningful piece of rendered content. A 200 response alone could come from an unexpected fallback page. For query budgets create several related rows before measuring calls. A single fixture row often hides an inefficient one-query-per-record pattern that grows rapidly on a real page.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django TestCase and Client** | A draft test passes for every route | Include a successful published fixture as a control |
| [Django Caching with Redis](/notes/python-full-stack/django-caching-with-redis/) | An old count survives publication | Invalidate the appropriate cache key after commit |
| [Django Security Defaults](/notes/python-full-stack/django-security-defaults/) | A protected POST returns 403 | Check the active session and submitted CSRF token |

## Interview question

**When use APITestCase?**

DRF's helper adds APIClient conveniences for payload formats, credentials and parsed responses.

## Practice exercise

Publish the same fixture and assert 200 and the correct title. This catches a view that always returns 404.

### Check your solution

The same story should first yield 404, then 200 with the expected title. An unrelated missing identifier should continue returning 404 in both states.

## Key takeaways

- Include a successful published fixture as a control.
- Django tests can exercise routing, views and database rules together with isolated fixtures.

## Module revision

From [Django Projects and Apps](/notes/python-full-stack/django-projects-and-apps/)

**Does startapp create database tables?**

Models require migrations and an applied schema. Scaffolding only creates source files.

**Next:** [Django Security Defaults](/notes/python-full-stack/django-security-defaults/).
