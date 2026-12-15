---
title: Django Template Tags and Filters
description: Tags control rendering operations while filters transform individual displayed values. A page needs linked headlines and a useful empty state.
---
## The idea in one sentence

**Tags control rendering operations while filters transform individual displayed values.**

## A practical example

A page needs linked headlines and a useful empty state.

**Study focus** — Template tags and filters: for, if, url, static, custom tags

Django snippets assume a configured project with the referenced models and imports.

```html
{% load static %}
{% for story in stories %}
<a href="{% url 'stories:detail' story.pk %}">{{ story.title|default:"Untitled" }}</a>
{% empty %}<p>No stories yet</p>{% endfor %}
```

## How it works

An empty collection activates the empty branch. The URL tag resolves a named route. The default filter supplies fallback text. Use the static tag for managed assets and if for conditional fragments.

### A closer look

The default filter treats many false values as missing. A measured score of zero can therefore become an unwanted fallback label. Use default_if_none when a zero is meaningful and only a missing value should be replaced. Check the same template with an empty string, zero and None before deciding which behaviour matches the interface.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Template Tags and Filters** | A score of zero becomes unavailable | Use default_if_none for missing values |
| [Django Template Inheritance](/notes/python-full-stack/django-template-inheritance/) | A child template renders no body | Match block names between parent and child |
| [Django Models and Migrations](/notes/python-full-stack/django-models-and-migrations/) | The model has a field the table lacks | Compare generated and applied migration history |

## Interview question

**When is a custom tag useful?**

A repeated byline with several inputs can be an inclusion tag. Keep expensive queries outside rendering loops.

## Practice exercise

Add a featured label using if and compare output for missing titles and missing stories.

### Check your solution

Featured stories should gain the label exactly once. A missing title needs fallback text, while an empty queryset displays a single empty-state paragraph without broken links.

## Key takeaways

- Use default_if_none for missing values.
- Tags control rendering operations while filters transform individual displayed values.

## Module revision

From [Django Model Relationships](/notes/python-full-stack/django-model-relationships/)

**Why protect the author reference?**

Deleting a referenced writer would otherwise risk losing or disconnecting published work.

**Next:** [Django Models and Migrations](/notes/python-full-stack/django-models-and-migrations/).
