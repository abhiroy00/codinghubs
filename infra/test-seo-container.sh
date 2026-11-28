#!/bin/bash
set -euo pipefail
# Disposable CI services use the actual production namespace and memory configuration.
ROOT=$(pwd)
TEMP=$(mktemp -d)
cleanup() {
  (cd "$TEMP" && docker compose -p seo-fixture -f docker-compose.seo.prod.yml --env-file .seo.env down --remove-orphans) >/dev/null 2>&1 || true
  docker rm -f seo-fixture-proxy >/dev/null 2>&1 || true
  sudo rm -rf "$TEMP"
}
trap cleanup EXIT
NAMESPACE=$(docker run -d --name seo-fixture-proxy nginx:1.27-alpine)
cp docker-compose.seo.prod.yml "$TEMP/"
mkdir -p "$TEMP/seo"
sudo install -d -m 700 -o 10001 -g 10001 "$TEMP/seo/state"
cp seo-growth-ai/deploy/init-postgres.sh "$TEMP/seo/init-postgres.sh"
cp seo-growth-ai/deploy/credential-public.pem "$TEMP/seo/credential-public.pem"
python3 infra/seo-env.py "$TEMP" aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa "$NAMESPACE" 123456789012.dkr.ecr.ap-southeast-2.amazonaws.com
sed -i 's|^SEO_IMAGE=.*|SEO_IMAGE=seo-workspace:fixture|' "$TEMP/.seo.env"
cd "$TEMP"
DC=(docker compose -p seo-fixture -f docker-compose.seo.prod.yml --env-file .seo.env)
"${DC[@]}" up -d
for i in $(seq 1 90); do
  ID=$("${DC[@]}" ps -q seo)
  if [ -n "$ID" ] && [ "$(docker inspect --format '{{.State.Health.Status}}' "$ID")" = healthy ]; then
    docker cp "$ROOT/seo-growth-ai/scripts/verify-container.py" "$ID:/tmp/verify-container.py"
    "${DC[@]}" exec -T seo .venv/bin/python /tmp/verify-container.py
    docker inspect --format 'SEO OOM killed: {{.State.OOMKilled}}' "$ID"
    exit 0
  fi
  sleep 3
done
"${DC[@]}" logs --tail 40 seo
exit 1
