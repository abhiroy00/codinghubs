---
title: Flask SQLAlchemy Models
description: Flask-SQLAlchemy connects model definitions and database sessions to an active Flask application. A metrics collector persists readings across worker restarts.
---
## The idea in one sentence

**Flask-SQLAlchemy connects model definitions and database sessions to an active Flask application.**

## A practical example

A metrics collector persists readings across worker restarts.

**Study focus** — Flask-SQLAlchemy: ORM integration, models, migrations

Route fragments assume a local Flask application and the referenced imports and fixtures.

```python
from flask_sqlalchemy import SQLAlchemy
db = SQLAlchemy()
class Reading(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    count = db.Column(db.Integer, nullable=False)
```

## How it works

Set SQLALCHEMY_DATABASE_URI and call db.init_app in the factory. Apply a migration before writing data. Inside an application context add a Reading to db.session and commit.

### A closer look

An added object can receive a database-generated identifier during a flush before the surrounding transaction commits. Another session may still be unable to observe it. Publish external events only after a durable commit or through a transactional outbox. If a uniqueness error occurs, roll back before attempting any further work with that session.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flask SQLAlchemy Models** | An earlier failed insert blocks later queries | Roll back the failed session transaction |
| [Flask Jinja2 Templates](/notes/python-full-stack/flask-jinja2-templates/) | A list of zero values shows as empty | Distinguish an empty collection from a zero measurement |
| [Flask Migrate and Alembic](/notes/python-full-stack/flask-migrate-and-alembic/) | A revision appears to remove existing values | Review generated operations for a mistaken rename |

## Interview question

**Why can a failed transaction block later writes?**

The session may need a rollback before it can begin clean work again.

## Practice exercise

Save two readings in a practice database and select them in ID order. Add a database constraint excluding negative counts.

### Check your solution

The query should return two durable rows. An attempted negative record should fail the database check and leave the previous two rows intact after rollback.

## Key takeaways

- Roll back the failed session transaction.
- Flask-SQLAlchemy connects model definitions and database sessions to an active Flask application.

## Module revision

From [Flask JWT Extended](/notes/python-full-stack/flask-jwt-extended/)

**Why separate refresh from access?**

The longer-lived credential should only obtain new access credentials under a controlled renewal policy.

**Next:** [Flask Migrate and Alembic](/notes/python-full-stack/flask-migrate-and-alembic/).
