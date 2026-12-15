---
title: SQL Parameters and Safe Queries
description: Bound parameters keep database values separate from the SQL statement's structure. A student named O'Neil needs to find a registration without special handling for punctuation.
---
## The idea in one sentence

**Bound parameters keep database values separate from the SQL statement's structure.**

## A practical example

A student named O'Neil needs to find a registration without special handling for punctuation.

**Study focus** — SQL injection prevention in raw queries

Use fictional accounts and local test fixtures for the following review.

```python
from django.db import connection
with connection.cursor() as cursor:
    cursor.execute("SELECT id FROM learner WHERE name = %s", [name])
    matches = cursor.fetchall()
```

## How it works

The Django cursor passes name as one value using its placeholder convention. Keep the placeholder unquoted and never interpolate user input into raw SQL. Use ordinary ORM filters when possible.

### A closer look

Parameter syntax differs across database libraries. Keep the placeholder convention of the actual driver and let the driver handle quoting and conversion. In Django the one-value list is still needed for one parameter. When constructing a variable number of conditions, build the expression structure from controlled code and keep every supplied value in the parameter collection.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **SQL Parameters and Safe Queries** | Names containing punctuation break lookup | Pass the name through a database parameter |
| [CSRF Protection in Django](/notes/python-full-stack/csrf-protection-in-django/) | A form breaks after login | Refresh the current CSRF context |
| [XSS Prevention and Output Encoding](/notes/python-full-stack/xss-prevention-and-output-encoding/) | A code lesson is interpreted as markup | Render plain learner content with text APIs |

## Interview question

**Can a parameter select a column name?**

Identifiers are part of the statement structure. Map approved sort choices to known field names.

## Practice exercise

Create local fixtures containing apostrophes, Unicode and a blank name. Verify exact matches and deterministic ordering.

### Check your solution

A name containing an apostrophe should match literally. Unicode names should retain their original characters and an empty value should follow the application's stated validation policy.

## Key takeaways

- Pass the name through a database parameter.
- Bound parameters keep database values separate from the SQL statement's structure.

Further reading: [OWASP guidance on SQL Parameters and Safe Queries](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html).

## Module revision

From [Validation and Sanitization](/notes/python-full-stack/validation-and-sanitization/)

**Should every text field strip punctuation?**

Legitimate names and code examples need punctuation. Define rules per field and encode at the output boundary.

**Next:** [XSS Prevention and Output Encoding](/notes/python-full-stack/xss-prevention-and-output-encoding/).
