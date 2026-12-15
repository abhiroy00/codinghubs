---
title: Flask Dynamic URL Rules
description: A URL converter performs route matching and supplies a converted value to the view. A public course page accepts an integer course identifier.
---
## The idea in one sentence

**A URL converter performs route matching and supplies a converted value to the view.**

## A practical example

A public course page accepts an integer course identifier.

**Study focus** — Routing: @app.route, dynamic URLs, URL converters

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
@app.route("/courses/<int:course_id>")
def course(course_id):
    return {"id": course_id, "next": course_id + 1}
```

## How it works

Requesting /courses/6 returns six and seven as numbers. A text segment does not match this integer rule and usually returns 404. The converter alone cannot confirm a database row exists.

### A closer look

A trailing slash is part of a URL rule. A route declared as a directory-like path may redirect a missing slash, while an extra slash on another route can result in no match. Generate links through the router to keep this consistent. When testing redirects inspect the original response before enabling automatic following.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask Dynamic URL Rules** | Text fails in a numeric route | Compare converter requirements with intended identifiers |
| [Flask Application Basics](/notes/python-full-stack/flask-application-basics/) | An endpoint is missing on startup | Verify the selected app and registered rules |
| [Flask HTTP Methods](/notes/python-full-stack/flask-http-methods/) | A successful delete produces a parse error | Skip body parsing on empty 204 responses |

## Interview question

**How should links be generated?**

Use url_for with the endpoint name and named route argument to avoid duplicating paths.

## Practice exercise

Add a course lookup dictionary and return 404 for an unknown numeric ID. Compare it with an unmatched text path.

### Check your solution

An unmatched string is rejected by routing. A missing integer reaches the handler and fails the resource lookup. Both can produce 404 through different code paths.

## Key takeaways

- Compare converter requirements with intended identifiers.
- A URL converter performs route matching and supplies a converted value to the view.

## Module revision

From [Flask Blueprints](/notes/python-full-stack/flask-blueprints/)

**Is a blueprint an independent service?**

It runs within a Flask application and normally shares configuration and process resources.

**Next:** [Flask HTTP Methods](/notes/python-full-stack/flask-http-methods/).
