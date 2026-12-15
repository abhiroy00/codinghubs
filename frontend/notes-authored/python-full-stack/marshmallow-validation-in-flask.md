---
title: Marshmallow Validation in Flask
description: A Marshmallow schema describes accepted inputs and serialised outputs. A dashboard accepts an integer reading but assigns its own database identifier.
---
## The idea in one sentence

**A Marshmallow schema describes accepted inputs and serialised outputs.**

## A practical example

A dashboard accepts an integer reading but assigns its own database identifier.

**Study focus** — Flask-Marshmallow: serialization / validation

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
from marshmallow import Schema, fields, validate
class ReadingSchema(Schema):
    id = fields.Integer(dump_only=True)
    count = fields.Integer(required=True, validate=validate.Range(min=0))
print(ReadingSchema().load({"count": "4"}))
```

## How it works

The loaded count becomes integer four. A negative value raises ValidationError. Dump converts stored data into output fields. Flask-Marshmallow can integrate schemas with the application lifecycle.

### A closer look

Partial validation is useful for PATCH because a client may supply just one property. It should not enable an otherwise forbidden field or bypass a cross-field rule. Combine the accepted changes with the stored values when validating relationships such as an end timestamp after a start timestamp. Return errors against the field the learner can correct.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Marshmallow Validation in Flask** | A required field disappears during partial update | Validate the combined final record |
| [Flask JWT Extended](/notes/python-full-stack/flask-jwt-extended/) | An old role still grants access | Verify membership at the protected operation |
| [Flask RESTful Resources](/notes/python-full-stack/flask-restful-resources/) | A private model field appears in output | Explicitly select the public response fields |

## Interview question

**Why use dump_only for ID?**

It describes an output field controlled by the service. Decide explicitly how unknown input fields are treated.

## Practice exercise

Return field-level errors for missing and negative values. Compare ordinary integer conversion with strict integer validation.

### Check your solution

An absent count needs a required-field error. A negative count needs a range error. Strict mode can reject the numeric string that ordinary conversion accepts.

## Key takeaways

- Validate the combined final record.
- A Marshmallow schema describes accepted inputs and serialised outputs.

## Module revision

From [Flask Testing with pytest](/notes/python-full-stack/flask-testing-with-pytest/)

**Why check the body as well as status?**

An HTML login redirect followed automatically could finish on a successful page with the wrong representation.

**Next:** [Flask RESTful Resources](/notes/python-full-stack/flask-restful-resources/).
