---
title: Flask JSON Requests and Responses
description: The request proxy exposes incoming data while jsonify produces a response with JSON encoding. A dashboard requires a count and must accept zero as a valid reading.
---
## The idea in one sentence

**The request proxy exposes incoming data while jsonify produces a response with JSON encoding.**

## A practical example

A dashboard requires a count and must accept zero as a valid reading.

**Study focus** — Request and Response objects: request.json, jsonify()

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
from flask import request, jsonify
@app.post("/preview")
def preview():
    value = request.get_json()
    if not isinstance(value, dict) or type(value.get("count")) is not int:
        return jsonify(error="integer required"), 400
    return jsonify(double=value["count"] * 2)
```

## How it works

A request with count zero returns double zero. A missing field fails validation. JSON parsing and content-type errors may happen earlier than the business check.

### A closer look

JSON objects, arrays, numbers and null are all legal top-level JSON values. A successful parse therefore does not establish that calling get is safe. Check the expected container and validate fields before computing a response. A client sending form data instead of JSON also needs the correct parser or an explicit unsupported-media response.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask JSON Requests and Responses** | A JSON array triggers an attribute error | Check the top-level shape before accessing fields |
| [Flask HTTP Methods](/notes/python-full-stack/flask-http-methods/) | A successful delete produces a parse error | Skip body parsing on empty 204 responses |
| [Flask Blueprints](/notes/python-full-stack/flask-blueprints/) | Importing a blueprint loops back to app setup | Move registration into the composition layer |

## Interview question

**Why use an exact integer test?**

Python booleans are integer subclasses and could otherwise become false readings.

## Practice exercise

Test null, true, a numeric string and a negative integer. Add a nonnegative domain rule.

### Check your solution

Null, booleans and strings should fail the strict integer contract. A negative value needs an additional domain check. Zero remains an accepted reading.

## Key takeaways

- Check the top-level shape before accessing fields.
- The request proxy exposes incoming data while jsonify produces a response with JSON encoding.

## Module revision

From [Flask Jinja2 Templates](/notes/python-full-stack/flask-jinja2-templates/)

**Why prepare data in the view?**

Templates stay easier to test when database calls and calculations finish before rendering.

**Next:** [Flask Blueprints](/notes/python-full-stack/flask-blueprints/).
