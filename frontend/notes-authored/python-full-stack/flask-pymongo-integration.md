---
title: Flask PyMongo Integration
description: Flask-PyMongo provides application-aware access to MongoDB collections. A dashboard stores varying metadata for sensors from different vendors.
---
## The idea in one sentence

**Flask-PyMongo provides application-aware access to MongoDB collections.**

## A practical example

A dashboard stores varying metadata for sensors from different vendors.

**Study focus** — Flask with MongoDB (Flask-PyMongo)

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
from flask_pymongo import PyMongo
app.config["MONGO_URI"] = "mongodb://localhost:27017/lab"
mongo = PyMongo(app)
@app.get("/sensors")
def sensors():
    rows = mongo.db.sensors.find({}, {"_id":0, "name":1}).limit(20)
    return {"items":list(rows)}
```

## How it works

With a local lab database this returns at most twenty projected names. Removing the BSON ObjectId avoids a common JSON encoding mismatch. Use stable ordering for pagination.

### A closer look

A projection that excludes the top-level object identifier may still include nested BSON dates or other values the standard JSON encoder cannot represent as intended. Define a deliberate transport format for timestamps and identifiers. Keep output stable across records with missing optional fields and document whether absent values are omitted or represented as null.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask PyMongo Integration** | A response cannot encode an identifier | Project or convert BSON-specific values deliberately |
| [Flask CRUD API Lifecycle](/notes/python-full-stack/flask-crud-api-lifecycle/) | Two edits overwrite each other | Use version-aware writes and report conflicts |
| [Flask Service Communication](/notes/python-full-stack/flask-service-communication/) | A remote failure makes a chart show zero | Represent missing data as a separate outcome |

## Interview question

**Why bound the cursor before conversion?**

Turning an unbounded cursor into a list can consume memory proportional to the entire collection.

## Practice exercise

Add a vendor filter and a stable sort. Convert identifiers explicitly if the client needs detail links.

### Check your solution

Each returned record should satisfy the selected vendor. Repeated calls against unchanged data must use the same ordering and identifiers should have a documented JSON type.

## Key takeaways

- Project or convert BSON-specific values deliberately.
- Flask-PyMongo provides application-aware access to MongoDB collections.

## Module revision

From [Flask with Gunicorn and Nginx](/notes/python-full-stack/flask-with-gunicorn-and-nginx/)

**Why do readings disappear with multiple workers?**

Separate processes have independent dictionaries. Persist shared state in a database.

**Next:** [Flask Service Communication](/notes/python-full-stack/flask-service-communication/).
