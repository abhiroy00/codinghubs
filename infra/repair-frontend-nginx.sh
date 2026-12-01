#!/usr/bin/env bash
# Recovery for a deployed frontend that cannot start because map hash settings
# follow the first map. Validate a separate container before changing the live one.
set -euo pipefail
SHA="${1:?Expected deployed release SHA is required}"
[[ "$SHA" =~ ^[a-f0-9]{40}$ ]] || exit 1
CONTAINER=codinghubs-frontend-1
IMAGE=$(docker inspect --format '{{.Config.Image}}' "$CONTAINER")
[[ "$IMAGE" == *"/codinghubs-frontend:$SHA" ]] || { echo 'Frontend release differs; refusing repair'; exit 1; }
WORK_DIR=$(mktemp -d /tmp/codinghubs-nginx-repair.XXXXXX)
trap 'rm -rf "$WORK_DIR"' EXIT
docker cp "$CONTAINER:/etc/nginx/templates/default.conf.template" "$WORK_DIR/original.conf"
python3 - "$WORK_DIR" <<'PY'
from pathlib import Path
import sys
root = Path(sys.argv[1])
source = (root / 'original.conf').read_text()
directives = ('map_hash_max_size 4096;', 'map_hash_bucket_size 256;')
for directive in directives:
    if source.count(directive) != 1:
        raise SystemExit('Unexpected nginx template; refusing repair')
    source = source.replace(directive + '\n', '')
if 'map $args $query_robots {' not in source:
    raise SystemExit('Expected robots map is missing; refusing repair')
(root / 'default.conf.template').write_text('\n'.join(directives) + '\n' + source)
PY
# Reuse the deployed certificate volumes read-only and expose no ports.
docker run --rm --network codinghubs_default --volumes-from "$CONTAINER:ro" \
  -v "$WORK_DIR/default.conf.template:/etc/nginx/templates/default.conf.template:ro" \
  -e BACKEND_HOST=backend:8000 -e SERVER_NAME=codinghubs.in \
  -e ADMIN_SERVER_NAME=admin.codinghubs.in "$IMAGE" nginx -t
umask 077
mkdir -p /opt/codinghubs/backups
cp "$WORK_DIR/original.conf" "/opt/codinghubs/backups/nginx-template-before-$SHA-$(date -u +%Y%m%dT%H%M%SZ).conf"
docker cp "$WORK_DIR/default.conf.template" "$CONTAINER:/etc/nginx/templates/default.conf.template"
docker restart "$CONTAINER"
for attempt in $(seq 1 15); do
  if curl --connect-timeout 2 --max-time 3 --fail --silent --show-error \
      --resolve codinghubs.in:443:127.0.0.1 \
      "https://codinghubs.in/api/learning/release/?expected=$SHA" > "$WORK_DIR/release.json"; then
    python3 - "$WORK_DIR/release.json" "$SHA" <<'PY'
import json, sys
from pathlib import Path
data = json.loads(Path(sys.argv[1]).read_text())
assert data.get('release') == sys.argv[2] and data.get('catalog_ready') is True, data
print('Verified recovered HTTPS release:', data['release'])
PY
    docker exec "$CONTAINER" nginx -t
    exit 0
  fi
  sleep 2
done
echo 'Frontend recovery did not become healthy'
docker logs --tail 30 "$CONTAINER"
exit 1
