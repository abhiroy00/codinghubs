---
title: Django Forms and ModelForms
description: A form converts raw fields into validated Python values and reports errors close to their source. An editor must supply a headline with at least three visible characters.
---
## The idea in one sentence

**A form converts raw fields into validated Python values and reports errors close to their source.**

## A practical example

An editor must supply a headline with at least three visible characters.

**Study focus** — Forms: ModelForm, Form, form validation, widgets

Django snippets assume a configured project with the referenced models and imports.

```python
from django import forms
class Headline(forms.Form):
    title = forms.CharField(min_length=3, widget=forms.TextInput)
form = Headline({"title": " A "})
print(form.is_valid())
```

## How it works

After Django setup this prints False. The field strips surrounding spaces before checking length. A widget controls the HTML representation. Access cleaned_data after validation succeeds.

### A closer look

When editing an existing row pass the existing instance into the ModelForm on both the initial and submitted request. Without the instance a valid submission may create another record. On invalid submission render the bound form again so the reader sees the entered values and errors. Redirect after a successful save to reduce accidental resubmission.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Forms and ModelForms** | An edit creates another record | Bind the existing instance during POST |
| [Custom Django Admin](/notes/python-full-stack/custom-django-admin/) | Reviewers can edit records from direct links | Enforce object permissions outside the list view |
| [Django Login and Logout](/notes/python-full-stack/django-login-and-logout/) | A client receives HTML instead of JSON | Distinguish browser redirects from API denials |

## Interview question

**When use ModelForm?**

Use it for fields mapped to a model and explicitly allow editable names. Set ownership separately on the server.

## Practice exercise

Add a second field and a clean method that rejects equal title and subtitle. Verify field errors remain readable.

### Check your solution

Equal values should surface a form-level validation error. An empty or too-short title should still produce the original field error independently of the second field.

## Key takeaways

- Bind the existing instance during POST.
- A form converts raw fields into validated Python values and reports errors close to their source.

## Module revision

From [Django File and Image Uploads](/notes/python-full-stack/django-file-and-image-uploads/)

**Why separate media from static assets?**

User uploads have different trust, access and retention rules from application files.

**Next:** [Django Login and Logout](/notes/python-full-stack/django-login-and-logout/).
