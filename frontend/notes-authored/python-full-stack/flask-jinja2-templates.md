---
title: Flask Jinja2 Templates
description: Jinja renders a template against a context supplied by the Flask view. A daily report should show an empty message when there are no readings.
---
## The idea in one sentence

**Jinja renders a template against a context supplied by the Flask view.**

## A practical example

A daily report should show an empty message when there are no readings.

**Study focus** — Jinja2 templates with Flask

Route fragments assume a local Flask application and the referenced imports and fixtures.

```html
<ul>
{% for value in readings %}
 <li>{{ value }}</li>
{% else %}
 <li>No readings yet</li>
{% endfor %}
</ul>
```

## How it works

Save in templates/report.html and call render_template with readings as a named argument. The loop's else branch handles an empty sequence. A zero inside a nonempty list still renders as a reading.

### A closer look

A template expression that reads a lazy database relationship can perform an unexpected query when the page renders. Prepare the report values in the view before calling render_template. For long tables paginate the source data and include the reporting period in the context. Label a missing metric distinctly from a genuine numeric zero.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask Jinja2 Templates** | A list of zero values shows as empty | Distinguish an empty collection from a zero measurement |
| [Flask Application Factories](/notes/python-full-stack/flask-application-factories/) | Tests inherit production configuration | Apply isolated settings before extension initialisation |
| [Flask SQLAlchemy Models](/notes/python-full-stack/flask-sqlalchemy-models/) | An earlier failed insert blocks later queries | Roll back the failed session transaction |

## Interview question

**Why prepare data in the view?**

Templates stay easier to test when database calls and calculations finish before rendering.

## Practice exercise

Use a shared base template and render empty, single-zero and three-value reports. Confirm text is escaped.

### Check your solution

The empty collection shows a message once. A single zero appears as a valid list item. Three supplied readings produce exactly three items in order.

## Key takeaways

- Distinguish an empty collection from a zero measurement.
- Jinja renders a template against a context supplied by the Flask view.

## Module revision

From [Flask Login Sessions](/notes/python-full-stack/flask-login-sessions/)

**Does a login check imply ownership?**

Filter report queries using the authenticated user and check permissions for the selected action.

**Next:** [Flask SQLAlchemy Models](/notes/python-full-stack/flask-sqlalchemy-models/).
