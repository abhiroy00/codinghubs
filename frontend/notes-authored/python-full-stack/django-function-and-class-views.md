---
title: Django Function and Class Views
description: A Django view receives an HTTP request and returns a response. A status endpoint needs a short GET response and predictable behaviour for other methods.
---
## The idea in one sentence

**A Django view receives an HTTP request and returns a response.**

## A practical example

A status endpoint needs a short GET response and predictable behaviour for other methods.

**Study focus** — Views: function-based views (FBVs) and class-based views (CBVs)

Django snippets assume a configured project with the referenced models and imports.

```python
from django.http import HttpResponse
from django.views import View
class Status(View):
    def get(self, request):
        return HttpResponse("ready")
```

## How it works

Register Status.as_view() in the URL configuration. Dispatch selects get for GET requests and unsupported methods receive 405. A function-based view can achieve the same result with require_GET.

### A closer look

A class-based view instance is created for a request, but mutable class attributes can still be shared across instances. Avoid storing request-specific results in a class-level list. Use local variables or instance methods. A function-based view can be easier to follow when the whole operation fits into a few explicit branches.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Function and Class Views** | Per-request data persists unexpectedly | Remove mutable shared class attributes |
| [Django Projects and Apps](/notes/python-full-stack/django-projects-and-apps/) | An app is absent from migration discovery | Check registration in the active settings module |
| [Django URL Routing](/notes/python-full-stack/django-url-routing/) | An unrelated lesson opens inside a course | Constrain the lookup by both route identifiers |

## Interview question

**Why choose a class here?**

Shared method dispatch and reusable mixins help when several views follow the same policy.

## Practice exercise

Implement the same endpoint as a function and compare status, body and allowed methods for GET and POST.

### Check your solution

A successful GET returns ready. A rejected POST should report 405. Check the Allow header because class dispatch can also support HEAD and OPTIONS automatically.

## Key takeaways

- Remove mutable shared class attributes.
- A Django view receives an HTTP request and returns a response.

## Module revision

From [Django Template Tags and Filters](/notes/python-full-stack/django-template-tags-and-filters/)

**When is a custom tag useful?**

A repeated byline with several inputs can be an inclusion tag. Keep expensive queries outside rendering loops.

**Next:** [Django URL Routing](/notes/python-full-stack/django-url-routing/).
