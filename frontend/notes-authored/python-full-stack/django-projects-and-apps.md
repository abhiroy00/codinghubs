---
title: Django Projects and Apps
description: A project coordinates settings and routing while an app groups a business capability. A school portal needs an announcements feature separate from accounts.
---
## The idea in one sentence

**A project coordinates settings and routing while an app groups a business capability.**

## A practical example

A school portal needs an announcements feature separate from accounts.

**Study focus** — Project setup: startproject, startapp, settings.py, urls.py

Django snippets assume a configured project with the referenced models and imports.

```bash
django-admin startproject config .
python manage.py startapp announcements
python manage.py check
```

## How it works

Run in an empty directory with Django installed. Register announcements in INSTALLED_APPS inside config/settings.py and include its URL configuration from config/urls.py once created. Check reports configuration issues.

### A closer look

The app label becomes part of migration dependencies and default table naming. Renaming a mature app is more involved than changing a folder. Choose a stable business name and keep environment-specific values outside the app. Separate settings for tests can reuse the same URLs and views with an isolated database and test media directory.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Projects and Apps** | An app is absent from migration discovery | Check registration in the active settings module |
| [Django MVT Architecture](/notes/python-full-stack/django-mvt-architecture/) | Drafts appear in an alternate feed | Centralise the public visibility query |
| [Django Function and Class Views](/notes/python-full-stack/django-function-and-class-views/) | Per-request data persists unexpectedly | Remove mutable shared class attributes |

## Interview question

**Does startapp create database tables?**

Models require migrations and an applied schema. Scaffolding only creates source files.

## Practice exercise

Trace the settings module from manage.py. Add one named announcement route and confirm the check succeeds again.

### Check your solution

The project settings should list the new app, the included URL module should resolve and reversing the named route should produce the intended public path.

## Key takeaways

- Check registration in the active settings module.
- A project coordinates settings and routing while an app groups a business capability.

## Module revision

From [Django Template Inheritance](/notes/python-full-stack/django-template-inheritance/)

**Why avoid marking arbitrary body text safe?**

Automatic escaping keeps ordinary user text from becoming executable markup.

**Next:** [Django Function and Class Views](/notes/python-full-stack/django-function-and-class-views/).
