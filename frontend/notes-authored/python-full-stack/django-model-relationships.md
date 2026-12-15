---
title: Django Model Relationships
description: Relationship fields encode how many objects can participate on each side of an association. A writer has one profile, many articles and each article can carry multiple topics.
---
## The idea in one sentence

**Relationship fields encode how many objects can participate on each side of an association.**

## A practical example

A writer has one profile, many articles and each article can carry multiple topics.

**Study focus** — Model relationships: ForeignKey, ManyToMany, OneToOne

Django snippets assume a configured project with the referenced models and imports.

```python
class Article(models.Model):
    author = models.ForeignKey(Writer, on_delete=models.PROTECT)
    topics = models.ManyToManyField(Topic)
class Profile(models.Model):
    writer = models.OneToOneField(Writer, on_delete=models.CASCADE)
```

## How it works

With Writer and Topic already defined the foreign key stores one author per article. Many-to-many membership uses an intermediate table. A unique profile link prevents a second profile for the same writer.

### A closer look

Use select_related for a single related object that can be fetched through a SQL join, such as the writer. Use prefetch_related for the collection of topics so that related rows are loaded in a separate bounded query and associated in Python. Count queries before and after loading a list of several articles.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Model Relationships** | An article list performs many queries | Join single relations and prefetch collections |
| [Django QuerySets and Aggregation](/notes/python-full-stack/django-querysets-and-aggregation/) | Counts increase after joining tags | Inspect the grouping and distinct story identifiers |
| [Custom Django Admin](/notes/python-full-stack/custom-django-admin/) | Reviewers can edit records from direct links | Enforce object permissions outside the list view |

## Interview question

**Why protect the author reference?**

Deleting a referenced writer would otherwise risk losing or disconnecting published work.

## Practice exercise

Draw the intermediate table and add an explicit through model when assignments need a timestamp.

### Check your solution

The through table requires both relationships and the timestamp. Define whether repeated assignment of the same topic should create history or update the original membership.

## Key takeaways

- Join single relations and prefetch collections.
- Relationship fields encode how many objects can participate on each side of an association.

## Module revision

From [Django Login and Logout](/notes/python-full-stack/django-login-and-logout/)

**Does login_required enforce record ownership?**

It establishes authentication. The queryset or object permission still needs the owner condition.

**Next:** [Custom Django Admin](/notes/python-full-stack/custom-django-admin/).
