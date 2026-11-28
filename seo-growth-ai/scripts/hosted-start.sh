#!/bin/sh
set -eu
.venv/bin/alembic upgrade head
.venv/bin/python -m app.hosted initialize
exec .venv/bin/uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8765 --root-path /seo --proxy-headers --forwarded-allow-ips 127.0.0.1 --no-access-log --limit-concurrency 20 --timeout-keep-alive 5
