---
title: Custom Django Admin
description: ModelAdmin configures how authorised staff inspect and change model records. A publisher wants to find drafts without opening each article.
---
## The idea in one sentence

**ModelAdmin configures how authorised staff inspect and change model records.**

## A practical example

A publisher wants to find drafts without opening each article.

**Study focus** — Django Admin: customizing admin panels, list_display, actions

Django snippets assume a configured project with the referenced models and imports.

```python
from django.contrib import admin
from .models import Story
@admin.register(Story)
class StoryAdmin(admin.ModelAdmin):
    list_display = ("title", "published")
    list_filter = ("published",)
    search_fields = ("title",)
```

## How it works

The change list shows publication state and allows filtering and title lookup. Keep fields inexpensive because list display methods run once for every shown row.

### A closer look

Changing a user's visible list alone may leave direct editing paths open. Review get_queryset along with object-level change and delete permissions. If a bulk publish operation is allowed, define whether a partial selection can succeed. An audit record should identify the acting editor and the exact records whose publication state changed.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Custom Django Admin** | Reviewers can edit records from direct links | Enforce object permissions outside the list view |
| [Django Model Relationships](/notes/python-full-stack/django-model-relationships/) | An article list performs many queries | Join single relations and prefetch collections |
| [Django Forms and ModelForms](/notes/python-full-stack/django-forms-and-modelforms/) | An edit creates another record | Bind the existing instance during POST |

## Interview question

**Why review bulk actions separately?**

An action may update many rows without individual save hooks. Check permissions, allowed rows and audit requirements.

## Practice exercise

Create a read-only reviewer role and verify that it can search drafts but cannot change publication status.

### Check your solution

Search and filtering should remain usable to the reviewer. Direct edits and bulk changes must be denied even if another staff member can perform them.

## Key takeaways

- Enforce object permissions outside the list view.
- ModelAdmin configures how authorised staff inspect and change model records.

## Module revision

From [Django Allauth Social Login](/notes/python-full-stack/django-allauth-social-login/)

**Why avoid linking by matching display names?**

Names change and can collide. Use verified provider identifiers and require authenticated confirmation for linking.

**Next:** [Django Forms and ModelForms](/notes/python-full-stack/django-forms-and-modelforms/).
