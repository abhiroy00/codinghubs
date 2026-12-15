---
title: Django Static Files and WhiteNoise
description: Static asset collection builds one deployable set of CSS, scripts and trusted images. The development stylesheet works locally but disappears when debug mode is disabled.
---
## The idea in one sentence

**Static asset collection builds one deployable set of CSS, scripts and trusted images.**

## A practical example

The development stylesheet works locally but disappears when debug mode is disabled.

**Study focus** — Static files: collectstatic, WhiteNoise

Django snippets assume a configured project with the referenced models and imports.

```bash
python manage.py findstatic stories/site.css
python manage.py collectstatic --noinput
```

## How it works

The first command identifies the discovered source. The second copies discovered assets into configured STATIC_ROOT. A configured WhiteNoise middleware or external web server can serve the collected files.

### A closer look

A hashed stylesheet URL can change when file contents change. If templates still refer to an old hash, deleting prior assets immediately can break in-flight pages. Deploy new collected files before the templates that reference them. Keep old immutable assets available through a transition window and test with a cold browser cache.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Static Files and WhiteNoise** | CSS works only in development | Compare collected paths with production URLs |
| [Django File and Image Uploads](/notes/python-full-stack/django-file-and-image-uploads/) | The request has no file part | Check multipart encoding and request.FILES binding |
| [Django Middleware Order](/notes/python-full-stack/django-middleware-order/) | An early redirect lacks required headers | Check middleware order around the returning layer |

## Interview question

**Why namespace static paths?**

Two apps may contain the same filename and the first discovered file can shadow the other.

## Practice exercise

Use a disposable output directory. Compare the generated URL with the actual asset path and inspect its HTTP content type.

### Check your solution

The generated asset URL must resolve to the collected stylesheet with a CSS content type. Returning an HTML application shell at that path is a deployment defect.

## Key takeaways

- Compare collected paths with production URLs.
- Static asset collection builds one deployable set of CSS, scripts and trusted images.

## Module revision

From [Django Signals and Commit Hooks](/notes/python-full-stack/django-signals-and-commit-hooks/)

**When prefer a custom signal?**

Independent observers can subscribe to a domain event. Keep required business steps explicit in the calling service.

**Next:** [Django Middleware Order](/notes/python-full-stack/django-middleware-order/).
