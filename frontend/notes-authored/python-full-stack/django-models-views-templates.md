---
title: Django Models, Views and Templates
description: Create a Django blog CMS with models, migrations, templates, forms and staff workflows. Test draft visibility, file handling and query performance.
---
An editor creates a draft and shares its preview with a colleague. A public reader who guesses the URL must still see a 404. Treat visibility as a query rule so that a template change cannot accidentally publish the draft.

## Follow Django's MVT request path

Install Django in a virtual environment, run `django-admin startproject config .` and then `python manage.py startapp stories`. Register stories in INSTALLED_APPS in settings.py. In the project urls.py mount `path("stories/", include("stories.urls"))`. A URL pattern selects the view, the view queries a model and the template renders the result.

```python
# stories/models.py
from django.conf import settings
from django.db import models

class Story(models.Model):
    author = models.ForeignKey(settings.AUTH_USER_MODEL,
                               on_delete=models.PROTECT)
    title = models.CharField(max_length=160)
    published = models.BooleanField(default=False)
    body = models.TextField()
```

Run `python manage.py makemigrations stories` and inspect the migration before `python manage.py migrate` applies it. A foreign key allows many stories per author. Use OneToOneField for a single author profile and ManyToManyField for shared tags.

## Keep public and editorial queries separate

```python
# stories/views.py
from django.shortcuts import get_object_or_404, render
from .models import Story

def detail(request, pk):
    visible = Story.objects.filter(published=True).select_related("author")
    story = get_object_or_404(visible, pk=pk)
    return render(request, "stories/detail.html", {"story": story})
```

In stories/urls.py import path and views, set `app_name = "stories"` and define `urlpatterns = [path("<int:pk>/", views.detail, name="detail")]`. Prefer a converter for integer keys and reserve re_path for patterns that need a regular expression. A class-based DetailView can implement the same policy in get_queryset.

`get` expects one row, `filter` returns a lazy queryset and `exclude` removes matching results. Use annotate to attach a count per author and aggregate to calculate one overall total. The joined author fetch above avoids a second query when rendering the name.

## Render the article

```html
{% extends "base.html" %}
{% block content %}
<article>
  <h1>{{ story.title }}</h1>
  <p>{{ story.author.username }}</p>
  {{ story.body|linebreaks }}
</article>
{% endblock %}
```

Define the matching block in base.html. In the index, loop with the for tag, use if for optional metadata and reverse links with `{% url 'stories:detail' story.pk %}`. Load static for asset paths. A custom inclusion tag can render repeated bylines. Jinja2 supports similar inheritance with its own tag and filter conventions.

## Editing, identity and media

Use a ModelForm with an explicit title and body field list. Assign the author from the authenticated request after `save(commit=False)`. Use an ordinary Form for a search query. Widgets control presentation, while clean methods enforce cross-field rules. In admin, set list_display to show title and publication status. Check publish permissions before any bulk action.

Register users through a user creation form. Protect editor views with login_required and check the specific story owner. Login establishes a session and POST logout ends it. Django allauth can connect Google or GitHub accounts. Keep provider credentials on the server. For FileField or ImageField accept multipart input, validate size and format and serve uploads separately. collectstatic gathers trusted assets for a static server such as WhiteNoise.

## Test the publication boundary

Middleware processes requests and responses. Configure security headers and restrict CORS when another origin needs access. Use CSRF tokens in modifying forms, keep output escaping enabled and pass ORM parameters separately. See [Django security guidance](https://docs.djangoproject.com/en/stable/topics/security/).

A pre_save receiver runs before persistence and post_save runs after saving, potentially inside an open transaction. For Redis cache invalidation, schedule work with transaction.on_commit. Reserve custom signals for loosely coupled notifications. Avoid sharing editor previews through a public cache.

**CMS assignment** Use TestCase and Client to request the same URL before publication, after publication and after withdrawal. Expect 404, 200 and 404. Repeat through DRF's APITestCase for a headless React reader. Add categories, sanitised Markdown rendering and distinct page titles for published stories.

## Lessons in this module

1. [Django MVT Architecture](/notes/python-full-stack/django-mvt-architecture/)
2. [Django Projects and Apps](/notes/python-full-stack/django-projects-and-apps/)
3. [Django Function and Class Views](/notes/python-full-stack/django-function-and-class-views/)
4. [Django URL Routing](/notes/python-full-stack/django-url-routing/)
5. [Django Template Inheritance](/notes/python-full-stack/django-template-inheritance/)
6. [Django Template Tags and Filters](/notes/python-full-stack/django-template-tags-and-filters/)
7. [Django Models and Migrations](/notes/python-full-stack/django-models-and-migrations/)
8. [Django QuerySets and Aggregation](/notes/python-full-stack/django-querysets-and-aggregation/)
9. [Django Model Relationships](/notes/python-full-stack/django-model-relationships/)
10. [Custom Django Admin](/notes/python-full-stack/custom-django-admin/)
11. [Django Forms and ModelForms](/notes/python-full-stack/django-forms-and-modelforms/)
12. [Django Login and Logout](/notes/python-full-stack/django-login-and-logout/)
13. [Django Allauth Social Login](/notes/python-full-stack/django-allauth-social-login/)
14. [Django File and Image Uploads](/notes/python-full-stack/django-file-and-image-uploads/)
15. [Django Static Files and WhiteNoise](/notes/python-full-stack/django-static-files-and-whitenoise/)
16. [Django Middleware Order](/notes/python-full-stack/django-middleware-order/)
17. [Django Sessions and Cookies](/notes/python-full-stack/django-sessions-and-cookies/)
18. [Django Signals and Commit Hooks](/notes/python-full-stack/django-signals-and-commit-hooks/)
19. [Django Caching with Redis](/notes/python-full-stack/django-caching-with-redis/)
20. [Django TestCase and Client](/notes/python-full-stack/django-testcase-and-client/)
21. [Django Security Defaults](/notes/python-full-stack/django-security-defaults/)

**Next:** [Django MVT Architecture](/notes/python-full-stack/django-mvt-architecture/).
