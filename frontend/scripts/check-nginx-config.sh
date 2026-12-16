#!/usr/bin/env bash
# Test the same nginx template, generated redirects and envsubst used in production.
set -euo pipefail
cd "$(dirname "$0")/.."
test -s dist-nginx/lesson-days.map
WORK_DIR=$(mktemp -d)
trap 'rm -rf "$WORK_DIR"' EXIT
openssl req -x509 -nodes -newkey rsa:2048 -days 1 -subj /CN=codinghubs.in \
  -keyout "$WORK_DIR/privkey.pem" -out "$WORK_DIR/fullchain.pem" 2>/dev/null
docker run --rm \
  -v "$WORK_DIR:/etc/letsencrypt/live/codinghubs.in:ro" \
  -v "$PWD/nginx.conf:/etc/nginx/templates/default.conf.template:ro" \
  -v "$PWD/dist-nginx:/etc/nginx/redirects:ro" \
  -e BACKEND_HOST=127.0.0.1:8000 -e SERVER_NAME=codinghubs.in \
  -e ADMIN_SERVER_NAME=admin.codinghubs.in "${NGINX_TEST_IMAGE:-nginx:1.27-alpine}" nginx -t
