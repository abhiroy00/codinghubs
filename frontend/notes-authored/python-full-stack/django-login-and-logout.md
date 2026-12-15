---
title: Django Login and Logout
description: Django authentication connects a verified identity to later requests through a session. A learner must sign in before opening a personal reading list.
---
## The idea in one sentence

**Django authentication connects a verified identity to later requests through a session.**

## A practical example

A learner must sign in before opening a personal reading list.

**Study focus** — User authentication: login, logout, register, @login_required

Django snippets assume a configured project with the referenced models and imports.

```python
from django.contrib.auth.decorators import login_required
from django.shortcuts import render
@login_required
def saved(request):
    rows = Bookmark.objects.filter(owner=request.user)
    return render(request, "saved.html", {"rows": rows})
```

## How it works

Anonymous requests redirect to the configured login page. Authenticated requests query only their own bookmarks. Use UserCreationForm for registration and Django's login and logout views with protected forms.

### A closer look

A login redirect can carry the original destination. Validate that destination against approved hosts before redirecting after successful login. For an API, a redirect to an HTML login page may confuse a client expecting JSON. Document browser and API behaviour separately and make sure expired sessions produce a useful recovery path in each client.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Login and Logout** | A client receives HTML instead of JSON | Distinguish browser redirects from API denials |
| [Django Forms and ModelForms](/notes/python-full-stack/django-forms-and-modelforms/) | An edit creates another record | Bind the existing instance during POST |
| [Django Allauth Social Login](/notes/python-full-stack/django-allauth-social-login/) | A callback lands in the wrong environment | Match registered callback URLs to the active client |

## Interview question

**Does login_required enforce record ownership?**

It establishes authentication. The queryset or object permission still needs the owner condition.

## Practice exercise

Create two local accounts. Save a different article in each and verify logout prevents access to the prior account.

### Check your solution

Each client should see only its own bookmark. A fresh protected request after logout should require login and contain no other user's saved titles.

## Key takeaways

- Distinguish browser redirects from API denials.
- Django authentication connects a verified identity to later requests through a session.

## Module revision

From [Django Static Files and WhiteNoise](/notes/python-full-stack/django-static-files-and-whitenoise/)

**Why namespace static paths?**

Two apps may contain the same filename and the first discovered file can shadow the other.

**Next:** [Django Allauth Social Login](/notes/python-full-stack/django-allauth-social-login/).
