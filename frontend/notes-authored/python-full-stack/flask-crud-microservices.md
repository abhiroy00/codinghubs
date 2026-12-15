---
title: Flask CRUD APIs and Microservices
description: Build a Flask dashboard API using blueprints and an application factory. Test CRUD behaviour and plan a move from memory to PostgreSQL.
---
A dashboard tracks the number of open support requests. A team wants a small service to store readings while the existing Django app owns users. Flask supplies routing and request handling. Choose persistence and validation explicitly. If both features always change and deploy together, a Django app may be easier to operate.

## Run an isolated practice API

Install Flask and pytest in a virtual environment. Save this as readings.py and run `flask --app readings:create_app run` locally. Each factory call creates fresh practice data. This example deliberately uses memory and has no public access controls.

```python
from flask import Blueprint, Flask, jsonify, request

def create_app():
    app = Flask(__name__)
    api = Blueprint("readings", __name__)
    rows = {}
    ids = iter(range(1, 10001))

    @api.route("/", methods=["GET", "POST"])
    def collection():
        if request.method == "GET":
            return jsonify(list(rows.values()))
        return write(next(ids), 201)

    def write(key, status):
        data = request.get_json(silent=True)
        value = data.get("count") if isinstance(data, dict) else None
        if type(value) is not int or value < 0:
            return jsonify(error="Expected a non-negative integer"), 400
        rows[key] = {"id": key, "count": value}
        return jsonify(rows[key]), status

    @api.route("/<int:key>", methods=["GET", "PUT", "DELETE"])
    def item(key):
        if key not in rows:
            return jsonify(error="Missing reading"), 404
        if request.method == "DELETE":
            del rows[key]
            return "", 204
        if request.method == "PUT":
            return write(key, 200)
        return jsonify(rows[key])

    app.register_blueprint(api, url_prefix="/readings")
    return app
```

The integer converter rejects malformed paths before the view. The request object represents the incoming message. get_json lets the example handle parsing failures explicitly, while request.json uses the framework's standard error behaviour. jsonify creates a JSON response. The exact type test rejects true, which Python otherwise treats as an integer in some comparisons.

## Exercise the lifecycle with pytest

```python
from readings import create_app

def test_reading():
    client = create_app().test_client()
    result = client.post("/readings/", json={"count": 4})
    assert result.status_code == 201
    path = f"/readings/{result.json['id']}"
    assert client.put(path, json={"count": 0}).json["count"] == 0
    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404
```

Save as test_readings.py and run `python -m pytest`. pytest-flask can provide a client fixture from an app fixture. Add a negative reading and verify the previous value survives. Invalid creates consume practice IDs and the finite iterator eventually runs out. Production IDs belong in persistent storage.

## Move beyond a single process

Two Gunicorn workers hold different dictionaries. A GET can therefore miss a successful POST. Use Flask-SQLAlchemy with a Reading model, a primary key and a database check constraint. Bind the extension with init_app. Review the Alembic migration generated through Flask-Migrate before upgrading. Flask-PyMongo is another option when measurement fields vary substantially.

Use Flask-Marshmallow schemas for validation and output shaping. Flask-RESTful groups HTTP methods in resource classes. Register JSON error handlers for the API and Jinja2 error templates for HTML pages. Flask-Login manages browser login sessions. Flask-JWT-Extended can validate API tokens. Check access to each dashboard after authentication.

**Dashboard lab** Put Nginx in front of Gunicorn, configure Flask-Limiter with shared storage and define a timeout for calls to the support service. Record time-stamped readings in PostgreSQL. Load a chart in React, then add WebSocket updates through a compatible server. Simulate a disconnect and backfill missing timestamps before resuming live updates.

## Lessons in this module

1. [Flask Application Basics](/notes/python-full-stack/flask-application-basics/)
2. [Flask Dynamic URL Rules](/notes/python-full-stack/flask-dynamic-url-rules/)
3. [Flask HTTP Methods](/notes/python-full-stack/flask-http-methods/)
4. [Flask JSON Requests and Responses](/notes/python-full-stack/flask-json-requests-and-responses/)
5. [Flask Blueprints](/notes/python-full-stack/flask-blueprints/)
6. [Flask Application Factories](/notes/python-full-stack/flask-application-factories/)
7. [Flask Jinja2 Templates](/notes/python-full-stack/flask-jinja2-templates/)
8. [Flask SQLAlchemy Models](/notes/python-full-stack/flask-sqlalchemy-models/)
9. [Flask Migrate and Alembic](/notes/python-full-stack/flask-migrate-and-alembic/)
10. [Flask Login Sessions](/notes/python-full-stack/flask-login-sessions/)
11. [Flask JWT Extended](/notes/python-full-stack/flask-jwt-extended/)
12. [Marshmallow Validation in Flask](/notes/python-full-stack/marshmallow-validation-in-flask/)
13. [Flask RESTful Resources](/notes/python-full-stack/flask-restful-resources/)
14. [Flask Error Handlers](/notes/python-full-stack/flask-error-handlers/)
15. [Flask Testing with pytest](/notes/python-full-stack/flask-testing-with-pytest/)
16. [Flask CRUD API Lifecycle](/notes/python-full-stack/flask-crud-api-lifecycle/)
17. [Flask PyMongo Integration](/notes/python-full-stack/flask-pymongo-integration/)
18. [Flask Service Communication](/notes/python-full-stack/flask-service-communication/)
19. [Flask Limiter Rate Policies](/notes/python-full-stack/flask-limiter-rate-policies/)
20. [Flask with Gunicorn and Nginx](/notes/python-full-stack/flask-with-gunicorn-and-nginx/)

**Next:** [Flask Application Basics](/notes/python-full-stack/flask-application-basics/).
