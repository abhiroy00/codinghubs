---
title: Flask Blueprints
description: A blueprint groups routes for later registration under an application-specific prefix. A reporting team owns endpoints under a common analytics namespace.
---
## The idea in one sentence

**A blueprint groups routes for later registration under an application-specific prefix.**

## A practical example

A reporting team owns endpoints under a common analytics namespace.

**Study focus** — Flask blueprints: structuring large applications

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
from flask import Blueprint
reports = Blueprint("reports", __name__)
@reports.get("/daily")
def daily():
    return {"period":"day"}
app.register_blueprint(reports, url_prefix="/analytics")
```

## How it works

The public path becomes /analytics/daily and the internal endpoint is reports.daily. The prefix is assigned when registering, so route definitions stay independent of deployment layout.

### A closer look

Organise each feature around routes, services and tests while keeping application setup at the composition point. Importing the concrete app from a blueprint module can introduce circular imports. Use the active application proxy for configuration when necessary and pass ordinary values into reusable functions that should also run outside a request.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask Blueprints** | Importing a blueprint loops back to app setup | Move registration into the composition layer |
| [Flask JSON Requests and Responses](/notes/python-full-stack/flask-json-requests-and-responses/) | A JSON array triggers an attribute error | Check the top-level shape before accessing fields |
| [Flask Application Factories](/notes/python-full-stack/flask-application-factories/) | Tests inherit production configuration | Apply isolated settings before extension initialisation |

## Interview question

**Is a blueprint an independent service?**

It runs within a Flask application and normally shares configuration and process resources.

## Practice exercise

Register a separate billing blueprint containing a daily endpoint. Use both qualified endpoint names to generate links.

### Check your solution

Each blueprint should generate a separate URL despite the same local endpoint name. Replacing one blueprint prefix should leave the other one's paths unchanged.

## Key takeaways

- Move registration into the composition layer.
- A blueprint groups routes for later registration under an application-specific prefix.

## Module revision

From [Flask SQLAlchemy Models](/notes/python-full-stack/flask-sqlalchemy-models/)

**Why can a failed transaction block later writes?**

The session may need a rollback before it can begin clean work again.

**Next:** [Flask Application Factories](/notes/python-full-stack/flask-application-factories/).
