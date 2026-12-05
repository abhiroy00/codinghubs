# Coding Hub Learn backend foundation

The existing Django/DRF application serves the website, staff panel and student API. The foundation adds a database readiness endpoint, a starter OpenAPI contract that can be imported into Swagger UI, and a separate local PostgreSQL Compose service. Existing account and application API contracts continue to apply.

## Local PostgreSQL

Run the following from the repository root in PowerShell, using the existing backend virtual environment and installed requirements.

```powershell
docker compose -p codinghubs-dev -f docker-compose.dev.yml up -d --wait
$env:DATABASE_URL = 'postgresql://codinghubs_dev:codinghubs_local@127.0.0.1:5433/codinghubs_dev'
$env:DEBUG = 'true'
Set-Location backend
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

The Compose service binds PostgreSQL to loopback and uses a separate named development volume. The credentials in this example are for that local container. Stop it from the repository root with `docker compose -p codinghubs-dev -f docker-compose.dev.yml stop`. SQLite remains available when no database URL is configured. Production uses its existing Compose database and its own credentials.

## Verify

- Fetch `http://127.0.0.1:8000/api/health/ready/` for a non-cacheable readiness result. It returns 200 after a successful database query or 503 with a generic response on database errors. The backend Docker image uses this route for its health check.
- Fetch `http://127.0.0.1:8000/api/schema/` for the machine-readable OpenAPI 3.0 document. It covers readiness, JWT login and refresh, and the authenticated account profile. Extend it as new student endpoints land.
- From `backend/`, run `.\.venv\Scripts\python.exe manage.py test apps.foundation apps.accounts` to verify readiness, failure handling, route coverage and the JWT login/refresh/profile flow.

The existing console logging and DRF error format apply to this phase. Redis and Celery are deferred until a concrete background job needs them, as laid out in the architecture baseline. The existing document worker remains the path for PDF processing. Rotation revocation, logout and role-scoped policy are Phase 4 work.
