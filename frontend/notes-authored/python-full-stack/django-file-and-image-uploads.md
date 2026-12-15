---
title: Django File and Image Uploads
description: File fields store a reference to a storage object while uploaded bytes arrive through request.FILES. A profile saves its text but loses its photograph.
---
## The idea in one sentence

**File fields store a reference to a storage object while uploaded bytes arrive through request.FILES.**

## A practical example

A profile saves its text but loses its photograph.

**Study focus** — File uploads: ImageField, FileField, serving media files

Django snippets assume a configured project with the referenced models and imports.

```html
<form method="post" enctype="multipart/form-data">
 {% csrf_token %}
 {{ form.as_p }}
 <button>Save profile</button>
</form>
```

## How it works

Bind both request.POST and request.FILES to the form. FileField supports general files while ImageField checks image structure with Pillow. Validate dimensions, size and permitted formats before storage.

### A closer look

Replacing a database reference does not automatically resolve the lifecycle of the previous file. A database rollback may leave an uploaded object without a record, while deleting an old file before commit can break a still-valid reference. Use a clear cleanup policy, distinct object names and periodic reconciliation between database records and storage.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django File and Image Uploads** | The request has no file part | Check multipart encoding and request.FILES binding |
| [Django Allauth Social Login](/notes/python-full-stack/django-allauth-social-login/) | A callback lands in the wrong environment | Match registered callback URLs to the active client |
| [Django Static Files and WhiteNoise](/notes/python-full-stack/django-static-files-and-whitenoise/) | CSS works only in development | Compare collected paths with production URLs |

## Interview question

**Why separate media from static assets?**

User uploads have different trust, access and retention rules from application files.

## Practice exercise

Test a missing image, an oversized image and a valid image. Require authorisation before serving private documents.

### Check your solution

Invalid files should generate clear validation errors without private storage links. A valid image should be accessible only through the configured media policy.

## Key takeaways

- Check multipart encoding and request.FILES binding.
- File fields store a reference to a storage object while uploaded bytes arrive through request.FILES.

## Module revision

From [Django Sessions and Cookies](/notes/python-full-stack/django-sessions-and-cookies/)

**Why might a nested edit disappear?**

Mutating a nested dictionary may bypass session modification tracking. Reassign the top-level value or mark the session modified.

**Next:** [Django Static Files and WhiteNoise](/notes/python-full-stack/django-static-files-and-whitenoise/).
