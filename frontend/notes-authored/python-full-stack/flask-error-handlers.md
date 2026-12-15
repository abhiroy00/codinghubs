---
title: Flask Error Handlers
description: An error handler translates a failure into a response suitable for the current client. A React dashboard expects JSON even when a requested reading is missing.
---
## The idea in one sentence

**An error handler translates a failure into a response suitable for the current client.**

## A practical example

A React dashboard expects JSON even when a requested reading is missing.

**Study focus** — Error handling: custom error pages and JSON error responses

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
@app.errorhandler(404)
def missing(error):
    if request.path.startswith("/api/"):
        return {"error":"not_found"}, 404
    return render_template("404.html"), 404
```

## How it works

The application-level handler can cover unknown paths. Both branches preserve the status rather than returning a successful error page. Production server failures should disclose only a safe reference.

### A closer look

Preserve essential response headers when customising HTTP exceptions. A method error may need an Allow header and an authentication challenge may include scheme information. Replacing the response with an unrelated dictionary can accidentally discard these details. Use the framework's original HTTP response as a starting point for custom representations when appropriate.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask Error Handlers** | A missing route returns a success page | Return the original error status with custom content |
| [Flask RESTful Resources](/notes/python-full-stack/flask-restful-resources/) | A private model field appears in output | Explicitly select the public response fields |
| [Flask Testing with pytest](/notes/python-full-stack/flask-testing-with-pytest/) | A test passes only after another test | Isolate fixtures and remove persistent state assumptions |

## Interview question

**Why avoid catching every exception as 404?**

A failed database connection and an unknown resource require different recovery and monitoring.

## Practice exercise

Test an absent HTML page and an absent API path. Assert status and body format independently.

### Check your solution

The HTML request should render a missing page and the API request should return a structured error. Both responses should retain status 404.

## Key takeaways

- Return the original error status with custom content.
- An error handler translates a failure into a response suitable for the current client.

## Module revision

From [Flask PyMongo Integration](/notes/python-full-stack/flask-pymongo-integration/)

**Why bound the cursor before conversion?**

Turning an unbounded cursor into a list can consume memory proportional to the entire collection.

**Next:** [Flask Testing with pytest](/notes/python-full-stack/flask-testing-with-pytest/).
