---
title: Django MVT Architecture
description: Django separates data models, request handling and template rendering. An editor wants a common list of published stories for all visitors.
---
## The idea in one sentence

**Django separates data models, request handling and template rendering.**

## A practical example

An editor wants a common list of published stories for all visitors.

**Study focus** — Django introduction: MVT architecture, why Django

Django snippets assume a configured project with the referenced models and imports.

```python
def index(request):
    stories = Story.objects.filter(published=True)
    return render(request, "stories/index.html", {"stories": stories})
```

## How it works

A URL pattern dispatches to the view. The Story model describes persistence. The template iterates the supplied records. Django also supplies authentication, migrations and administration for this workflow.

### A closer look

A view may serve JSON instead of HTML without changing the underlying model. Keep a shared published queryset close to the model or service so that the HTML index, search and JSON feed agree. Inspect the SQL generated for the list and avoid retrieving large body fields when only titles and dates are needed.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django MVT Architecture** | Drafts appear in an alternate feed | Centralise the public visibility query |
| [Django Function and Class Views](/notes/python-full-stack/django-function-and-class-views/) | Per-request data persists unexpectedly | Remove mutable shared class attributes |
| [Django Projects and Apps](/notes/python-full-stack/django-projects-and-apps/) | An app is absent from migration discovery | Check registration in the active settings module |

## Interview question

**Where should draft visibility be enforced?**

Restrict the query before passing records to a template so another renderer cannot expose drafts.

## Practice exercise

Trace one request from the URL to the response and replace the list template without changing the database.

### Check your solution

The same published records should reach both layouts. Changing the template should affect presentation while a private draft remains excluded before either template is rendered.

## Key takeaways

- Centralise the public visibility query.
- Django separates data models, request handling and template rendering.

## Module revision

From [Django URL Routing](/notes/python-full-stack/django-url-routing/)

**Why can a broad route hide another view?**

Django accepts the first matching pattern, so an early catch-all may consume a specific path.

**Next:** [Django Projects and Apps](/notes/python-full-stack/django-projects-and-apps/).
