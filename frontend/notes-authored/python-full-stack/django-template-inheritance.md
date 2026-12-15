---
title: Django Template Inheritance
description: Inheritance lets a base template own page structure while child templates provide selected blocks. A blog needs one navigation bar and different article content on every page.
---
## The idea in one sentence

**Inheritance lets a base template own page structure while child templates provide selected blocks.**

## A practical example

A blog needs one navigation bar and different article content on every page.

**Study focus** — Templates: Jinja2/Django template language, blocks, inheritance

Django snippets assume a configured project with the referenced models and imports.

```html
{% extends "base.html" %}
{% block content %}
<article><h1>{{ story.title }}</h1><p>{{ story.body }}</p></article>
{% endblock %}
```

## How it works

Define the content block inside base.html. Rendering the child fills that position while retaining the shared shell. Jinja2 offers related syntax but its environment and available helpers differ.

### A closer look

Include a small reusable partial for a byline repeated across pages. Pass only the context the partial requires so a new use does not accidentally depend on variables from a different view. Inheritance works best for the overall layout, while includes work well for repeated smaller pieces that can appear more than once.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Template Inheritance** | A child template renders no body | Match block names between parent and child |
| [Django URL Routing](/notes/python-full-stack/django-url-routing/) | An unrelated lesson opens inside a course | Constrain the lookup by both route identifiers |
| [Django Template Tags and Filters](/notes/python-full-stack/django-template-tags-and-filters/) | A score of zero becomes unavailable | Use default_if_none for missing values |

## Interview question

**Why avoid marking arbitrary body text safe?**

Automatic escaping keeps ordinary user text from becoming executable markup.

## Practice exercise

Create a title block and override it from two children. Check a story containing literal angle brackets.

### Check your solution

The two pages should retain one shared navigation bar and different tab titles. Angle brackets supplied by an author should appear as text in a normal escaped field.

## Key takeaways

- Match block names between parent and child.
- Inheritance lets a base template own page structure while child templates provide selected blocks.

## Module revision

From [Django QuerySets and Aggregation](/notes/python-full-stack/django-querysets-and-aggregation/)

**Why can get raise an exception?**

It requires exactly one object and raises different errors for no match and multiple matches.

**Next:** [Django Template Tags and Filters](/notes/python-full-stack/django-template-tags-and-filters/).
