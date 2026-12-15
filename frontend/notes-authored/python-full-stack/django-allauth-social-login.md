---
title: Django Allauth Social Login
description: Social login maps a provider identity to a local account under an explicit linking policy. A student signs in with Google today and requests GitHub linking next week.
---
## The idea in one sentence

**Social login maps a provider identity to a local account under an explicit linking policy.**

## A practical example

A student signs in with Google today and requests GitHub linking next week.

**Study focus** — Django AllAuth for social login (Google, GitHub)

Django snippets assume a configured project with the referenced models and imports.

```python
from django.urls import include, path
urlpatterns = [path("accounts/", include("allauth.urls"))]
```

## How it works

After configuring django-allauth, its middleware, backends and provider apps, this mounts account routes. Register exact callback addresses and keep client secrets in server configuration. The callback completes provider verification.

### A closer look

Keep development and production callback addresses separate. A staging domain must not inherit production credentials simply because both environments share code. On cancellation return to a safe screen with the original session intact. When unlinking an identity, verify that another usable sign-in method remains available before making the change permanent.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Allauth Social Login** | A callback lands in the wrong environment | Match registered callback URLs to the active client |
| [Django Login and Logout](/notes/python-full-stack/django-login-and-logout/) | A client receives HTML instead of JSON | Distinguish browser redirects from API denials |
| [Django File and Image Uploads](/notes/python-full-stack/django-file-and-image-uploads/) | The request has no file part | Check multipart encoding and request.FILES binding |

## Interview question

**Why avoid linking by matching display names?**

Names change and can collide. Use verified provider identifiers and require authenticated confirmation for linking.

## Practice exercise

Draw sign-in, cancellation and unlinking flows. Check that removing the final method cannot silently lock a learner out.

### Check your solution

Cancellation should leave the initial account usable. Unlinking should require another verified method or redirect the user through a safe recovery setup first.

## Key takeaways

- Match registered callback URLs to the active client.
- Social login maps a provider identity to a local account under an explicit linking policy.

## Module revision

From [Django Middleware Order](/notes/python-full-stack/django-middleware-order/)

**Why does placement matter for CORS?**

A layer must wrap the responses it needs to modify, including relevant redirects or errors. Keep SecurityMiddleware appropriately early.

**Next:** [Django File and Image Uploads](/notes/python-full-stack/django-file-and-image-uploads/).
