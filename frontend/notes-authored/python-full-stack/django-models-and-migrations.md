---
title: Django Models and Migrations
description: A model declares fields and migrations describe ordered changes to the database schema. A newsroom introduces an optional subtitle to existing stories.
---
## The idea in one sentence

**A model declares fields and migrations describe ordered changes to the database schema.**

## A practical example

A newsroom introduces an optional subtitle to existing stories.

**Study focus** — Django ORM: models, fields, migrations (makemigrations, migrate)

Django snippets assume a configured project with the referenced models and imports.

```python
from django.db import models
class Story(models.Model):
    title = models.CharField(max_length=160)
    subtitle = models.CharField(max_length=220, blank=True, default="")
```

## How it works

Run makemigrations for the app and inspect the generated operation. Apply it with migrate on a practice database. The empty default fills existing rows when adding this field.

### A closer look

An unapplied migration and an ungenerated model change are different problems. Showmigrations identifies which recorded migrations have reached a database. A dry run of makemigrations can identify additional differences between the models and migration history. Keep migration files under version control so another developer applies the same ordered changes.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Models and Migrations** | The model has a field the table lacks | Compare generated and applied migration history |
| [Django Template Tags and Filters](/notes/python-full-stack/django-template-tags-and-filters/) | A score of zero becomes unavailable | Use default_if_none for missing values |
| [Django QuerySets and Aggregation](/notes/python-full-stack/django-querysets-and-aggregation/) | Counts increase after joining tags | Inspect the grouping and distinct story identifiers |

## Interview question

**How do blank and null differ?**

Blank controls validation while null controls storage of database NULL. Text fields often use a single empty-string representation.

## Practice exercise

Inspect the proposed SQL with sqlmigrate. Verify a previously saved record still renders after migration.

### Check your solution

An existing story should retain its original title and have an empty subtitle. The new field should accept text without requiring any change to the primary key.

## Key takeaways

- Compare generated and applied migration history.
- A model declares fields and migrations describe ordered changes to the database schema.

## Module revision

From [Custom Django Admin](/notes/python-full-stack/custom-django-admin/)

**Why review bulk actions separately?**

An action may update many rows without individual save hooks. Check permissions, allowed rows and audit requirements.

**Next:** [Django QuerySets and Aggregation](/notes/python-full-stack/django-querysets-and-aggregation/).
