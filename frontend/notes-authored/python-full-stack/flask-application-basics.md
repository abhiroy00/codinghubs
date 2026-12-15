---
title: Flask Application Basics
description: Flask supplies HTTP routing and response handling while leaving many application services optional. A classroom demonstration needs one small status endpoint.
---
## The idea in one sentence

**Flask supplies HTTP routing and response handling while leaving many application services optional.**

## A practical example

A classroom demonstration needs one small status endpoint.

**Study focus** — Flask introduction: microframework philosophy, setup

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
from flask import Flask
app = Flask(__name__)
@app.get("/status")
def status():
    return {"ready": True}
```

## How it works

Install Flask inside a virtual environment. Save as app.py and run flask --app app run locally. A GET to /status returns a JSON object. Add persistence only when a route needs it.

### A closer look

The development server is convenient for local experiments because it can reload source changes. Keep interactive debugging away from public traffic. A simple route can return a dictionary, a text body or a fully configured response. Choose one documented content type for service clients and test the response headers separately from the displayed browser output.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask Application Basics** | An endpoint is missing on startup | Verify the selected app and registered rules |
| [Flask HTTP Methods](/notes/python-full-stack/flask-http-methods/) | A successful delete produces a parse error | Skip body parsing on empty 204 responses |
| [Flask Dynamic URL Rules](/notes/python-full-stack/flask-dynamic-url-rules/) | Text fails in a numeric route | Compare converter requirements with intended identifiers |

## Interview question

**Why pass __name__?**

Flask uses the import name to locate application resources including templates and static files.

## Practice exercise

Add a second route returning the name of a module. Check status and media type in a browser.

### Check your solution

The new address should return a JSON response with the intended module label and success status. The original status endpoint must continue working without a redirect.

## Key takeaways

- Verify the selected app and registered rules.
- Flask supplies HTTP routing and response handling while leaving many application services optional.

## Module revision

From [Flask JSON Requests and Responses](/notes/python-full-stack/flask-json-requests-and-responses/)

**Why use an exact integer test?**

Python booleans are integer subclasses and could otherwise become false readings.

**Next:** [Flask Dynamic URL Rules](/notes/python-full-stack/flask-dynamic-url-rules/).
