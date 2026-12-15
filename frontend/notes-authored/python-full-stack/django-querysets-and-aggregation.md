---
title: Django QuerySets and Aggregation
description: A queryset describes a database operation that usually runs when its results are consumed. A moderator needs published stories grouped by author with empty titles excluded.
---
## The idea in one sentence

**A queryset describes a database operation that usually runs when its results are consumed.**

## A practical example

A moderator needs published stories grouped by author with empty titles excluded.

**Study focus** — ORM queries: filter, exclude, get, annotate, aggregate

Django snippets assume a configured project with the referenced models and imports.

```python
from django.db.models import Count
counts = (Story.objects.filter(published=True)
          .exclude(title="").values("author_id")
          .annotate(total=Count("id")).order_by("author_id"))
print(list(counts))
```

## How it works

Each dictionary contains one author ID and its count. Values before annotate establishes the grouping key. Aggregate instead returns one summary dictionary over the queryset.

### A closer look

A loop over authors followed by a separate story count for each one can perform an additional query per author. A grouped annotation can calculate counts in a single query. Check join multiplicity if the story also has multiple tags. Counting distinct story IDs may be required when the tags multiply rows.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django QuerySets and Aggregation** | Counts increase after joining tags | Inspect the grouping and distinct story identifiers |
| [Django Models and Migrations](/notes/python-full-stack/django-models-and-migrations/) | The model has a field the table lacks | Compare generated and applied migration history |
| [Django Model Relationships](/notes/python-full-stack/django-model-relationships/) | An article list performs many queries | Join single relations and prefetch collections |

## Interview question

**Why can get raise an exception?**

It requires exactly one object and raises different errors for no match and multiple matches.

## Practice exercise

Add two stories by one writer and one by another. Compare grouped counts with the single aggregate total.

### Check your solution

Two authors should produce two grouped records with totals two and one. The aggregate should return a single overall total of three eligible stories.

## Key takeaways

- Inspect the grouping and distinct story identifiers.
- A queryset describes a database operation that usually runs when its results are consumed.

## Module revision

From [Django Forms and ModelForms](/notes/python-full-stack/django-forms-and-modelforms/)

**When use ModelForm?**

Use it for fields mapped to a model and explicitly allow editable names. Set ownership separately on the server.

**Next:** [Django Model Relationships](/notes/python-full-stack/django-model-relationships/).
