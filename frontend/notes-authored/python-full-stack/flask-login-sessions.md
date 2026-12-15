---
title: Flask Login Sessions
description: Flask-Login restores a signed-in user across browser requests and protects views requiring identity. A student should only see their own saved reports.
---
## The idea in one sentence

**Flask-Login restores a signed-in user across browser requests and protects views requiring identity.**

## A practical example

A student should only see their own saved reports.

**Study focus** — Flask-Login: user authentication and session management

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
from flask_login import current_user, login_required
@app.get("/mine")
@login_required
def mine():
    return {"id": current_user.get_id()}
```

## How it works

Configure LoginManager, a user loader and a secret key. After credential verification login_user establishes the session. Use logout_user through a protected state-changing action. The route returns the current account ID.

### A closer look

The user loader receives a stored identifier and must handle accounts that were removed or disabled after the session began. Return an unauthenticated result for an unavailable account and enforce current permissions when loading private material. For sensitive changes require a fresh login where policy demands it. Validate return destinations before redirecting.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask Login Sessions** | A deleted account remains active | Check the user loader and current account state |
| [Flask Migrate and Alembic](/notes/python-full-stack/flask-migrate-and-alembic/) | A revision appears to remove existing values | Review generated operations for a mistaken rename |
| [Flask JWT Extended](/notes/python-full-stack/flask-jwt-extended/) | An old role still grants access | Verify membership at the protected operation |

## Interview question

**Does a login check imply ownership?**

Filter report queries using the authenticated user and check permissions for the selected action.

## Practice exercise

Compare anonymous, logged-in and logged-out requests using the test client. Check whether API callers receive JSON or an HTML redirect.

### Check your solution

Anonymous requests should follow the configured unauthorised handling. A signed-in user should receive the correct identity. After logout the private representation must become inaccessible.

## Key takeaways

- Check the user loader and current account state.
- Flask-Login restores a signed-in user across browser requests and protects views requiring identity.

## Module revision

From [Flask RESTful Resources](/notes/python-full-stack/flask-restful-resources/)

**Why group verbs on one resource?**

Related operations share routing and resource-specific policies while each method remains independently testable.

**Next:** [Flask JWT Extended](/notes/python-full-stack/flask-jwt-extended/).
