---
title: Django Security Defaults
description: Django provides distinct controls for unsafe requests, rendered output and database parameters. A comment form must preserve ordinary punctuation without interpreting user text as code.
---
## The idea in one sentence

**Django provides distinct controls for unsafe requests, rendered output and database parameters.**

## A practical example

A comment form must preserve ordinary punctuation without interpreting user text as code.

**Study focus** — Django security: CSRF, XSS, SQL injection prevention

Django snippets assume a configured project with the referenced models and imports.

```html
<form method="post">
 {% csrf_token %}
 <button>Confirm</button>
</form>
<p>{{ comment.body }}</p>
```

## How it works

CSRF middleware checks the submitted token for protected changes. Template autoescaping handles ordinary HTML text. In the view, ORM filters bind database values rather than building query strings.

### A closer look

A template's autoescaping is designed for common HTML contexts. Data placed directly inside JavaScript or a URL needs additional context-specific handling. Use a framework-supported JSON transport for structured values and allow only intended URL schemes. Review unsafe raw SQL fragments, custom template filters and deliberate exemptions separately during a release.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Django Security Defaults** | A protected POST returns 403 | Check the active session and submitted CSRF token |
| [Django TestCase and Client](/notes/python-full-stack/django-testcase-and-client/) | A draft test passes for every route | Include a successful published fixture as a control |
| [Django Caching with Redis](/notes/python-full-stack/django-caching-with-redis/) | An old count survives publication | Invalidate the appropriate cache key after commit |

## Interview question

**Can one control replace the other two?**

Each addresses a separate boundary. A valid request can still contain unsafe output or malformed data.

## Practice exercise

Use a CSRF-enforcing test client and ordinary text with angle brackets. Check both request rejection and escaped rendering.

### Check your solution

The missing-token write should fail without changing the record. The protected valid write should retain the submitted text while HTML rendering escapes its special characters.

## Key takeaways

- Check the active session and submitted CSRF token.
- Django provides distinct controls for unsafe requests, rendered output and database parameters.

## Module revision

From [Django Function and Class Views](/notes/python-full-stack/django-function-and-class-views/)

**Why choose a class here?**

Shared method dispatch and reusable mixins help when several views follow the same policy.

**Next:** [Django REST Framework APIs](/notes/python-full-stack/django-rest-framework/).
