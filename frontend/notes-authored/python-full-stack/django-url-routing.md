---
title: Django URL Routing
description: Named URL patterns separate the public address from code that links to a view. Two applications both need a route called detail.
---
## The idea in one sentence

**Named URL patterns separate the public address from code that links to a view.**

## A practical example

Two applications both need a route called detail.

**Study focus** — URL routing: path(), re_path(), include(), URL namespacing

Django snippets assume a configured project with the referenced models and imports.

```python
from django.urls import path
from . import views
app_name = "stories"
urlpatterns = [path("<int:pk>/", views.detail, name="detail")]
```

## How it works

Mount this module with include under stories/. The converter passes an integer to detail. Reverse stories:detail with pk seven to build /stories/7/. Reserve re_path for patterns requiring a regular expression.

### A closer look

A nested URL can contain both a parent course ID and a lesson ID. A converter checks only the syntax. The view must also ensure that the selected lesson belongs to that course and is visible to the current reader. Generate links with the named parameters and test a mismatched but individually valid pair.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django URL Routing** | An unrelated lesson opens inside a course | Constrain the lookup by both route identifiers |
| [Django Function and Class Views](/notes/python-full-stack/django-function-and-class-views/) | Per-request data persists unexpectedly | Remove mutable shared class attributes |
| [Django Template Inheritance](/notes/python-full-stack/django-template-inheritance/) | A child template renders no body | Match block names between parent and child |

## Interview question

**Why can a broad route hide another view?**

Django accepts the first matching pattern, so an early catch-all may consume a specific path.

## Practice exercise

Add an archive route and test valid integers, text and a missing trailing slash with redirect handling disabled.

### Check your solution

A positive integer matches the detail route. A nonnumeric segment should miss it. The explicit archive route should resolve independently of the detail converter.

## Key takeaways

- Constrain the lookup by both route identifiers.
- Named URL patterns separate the public address from code that links to a view.

## Module revision

From [Django Models and Migrations](/notes/python-full-stack/django-models-and-migrations/)

**How do blank and null differ?**

Blank controls validation while null controls storage of database NULL. Text fields often use a single empty-string representation.

**Next:** [Django Template Inheritance](/notes/python-full-stack/django-template-inheritance/).
