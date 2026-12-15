---
title: Flask HTTP Methods
description: A route can accept specific verbs and map each to a separate resource operation. A reading can be fetched or removed at the same address.
---
## The idea in one sentence

**A route can accept specific verbs and map each to a separate resource operation.**

## A practical example

A reading can be fetched or removed at the same address.

**Study focus** — HTTP methods: GET, POST, PUT, DELETE in Flask

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
@app.route("/readings/<int:key>", methods=["GET", "DELETE"])
def item(key):
    if key not in rows:
        return {"error":"missing"}, 404
    if request.method == "DELETE":
        del rows[key]
        return "", 204
    return rows[key]
```

## How it works

Assume a local dictionary of JSON-ready readings and an imported request proxy. A GET leaves state unchanged. DELETE removes one item. A PUT receives 405 until explicitly supported.

### A closer look

A DELETE returning 204 has no JSON body. A generic client that parses every response as JSON can report a failure even after deletion succeeds. Check status first and handle empty responses explicitly. If a deletion needs asynchronous work, a 202 response with a status link may describe the operation more accurately.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask HTTP Methods** | A successful delete produces a parse error | Skip body parsing on empty 204 responses |
| [Flask Dynamic URL Rules](/notes/python-full-stack/flask-dynamic-url-rules/) | Text fails in a numeric route | Compare converter requirements with intended identifiers |
| [Flask JSON Requests and Responses](/notes/python-full-stack/flask-json-requests-and-responses/) | A JSON array triggers an attribute error | Check the top-level shape before accessing fields |

## Interview question

**Where should creation live?**

POST usually targets the collection. PUT supplies the desired representation at a known resource address.

## Practice exercise

Use a disposable fixture to test two deletes and a final GET. Explain the different status codes.

### Check your solution

The first removal should return 204. A later removal and read should both report the missing resource. The original state must stay deleted throughout.

## Key takeaways

- Skip body parsing on empty 204 responses.
- A route can accept specific verbs and map each to a separate resource operation.

## Module revision

From [Flask Application Factories](/notes/python-full-stack/flask-application-factories/)

**Why avoid binding every extension at import time?**

Import-time configuration can couple tests to one environment and create circular imports.

**Next:** [Flask JSON Requests and Responses](/notes/python-full-stack/flask-json-requests-and-responses/).
