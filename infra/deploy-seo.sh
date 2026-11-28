#!/bin/bash
set -euo pipefail
SHA="${1:?release SHA required}"
[[ "$SHA" =~ ^[a-f0-9]{40}$ ]] || exit 1
SOURCE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd /opt/codinghubs
SC=(docker compose -p codinghubs-seo -f docker-compose.seo.prod.yml --env-file .seo.env)
FRONTEND_ID=$(docker compose -f docker-compose.prod.yml --env-file .env ps -q frontend)
[[ "$FRONTEND_ID" =~ ^[a-f0-9]{64}$ ]] || { echo 'Existing frontend namespace unavailable'; exit 1; }
AVAILABLE_KB=$(awk '/MemAvailable:/{print $2}' /proc/meminfo)
SWAP_FREE_KB=$(awk '/SwapFree:/{print $2}' /proc/meminfo)
DISK_FREE_KB=$(df -Pk /opt/codinghubs | awk 'NR==2{print $4}')
if (( AVAILABLE_KB + SWAP_FREE_KB < 900000 || DISK_FREE_KB < 1500000 )); then
  echo 'Insufficient host headroom for bounded SEO services; existing website preserved.'
  exit 1
fi
test ! -L /opt/codinghubs/seo
install -d -m 700 /opt/codinghubs/seo /opt/codinghubs/seo/backups
install -d -m 700 -o 10001 -g 10001 /opt/codinghubs/seo/state
cp "$SOURCE_DIR/docker-compose.seo.prod.yml" docker-compose.seo.prod.yml
install -m 644 "$SOURCE_DIR/seo-growth-ai/deploy/init-postgres.sh" /opt/codinghubs/seo/init-postgres.sh
install -m 644 "$SOURCE_DIR/seo-growth-ai/deploy/credential-public.pem" /opt/codinghubs/seo/credential-public.pem
if [ -f .seo.env ] && [ -n "$("${SC[@]}" ps -q seo-db)" ]; then
  umask 077
  ARCHIVE="/opt/codinghubs/seo/backups/before-$SHA-$(date -u +%Y%m%dT%H%M%SZ).dump"
  "${SC[@]}" exec -T seo-db pg_dump -p 55432 -U postgres -d local_seo -Fc > "$ARCHIVE.partial"
  test -s "$ARCHIVE.partial"
  "${SC[@]}" exec -T seo-db pg_restore --list < "$ARCHIVE.partial" > /dev/null
  mv "$ARCHIVE.partial" "$ARCHIVE"
  echo "Verified SEO pre-migration backup: $ARCHIVE"
fi
python3 "$SOURCE_DIR/infra/seo-env.py" /opt/codinghubs "$SHA" "$FRONTEND_ID"
"${SC[@]}" config --quiet
# Public GitHub release assets avoid adding a paid registry-storage dependency for SEO.
ASSET_DIR=$(mktemp -d /opt/codinghubs/seo/runtime-XXXXXX)
trap 'rm -rf "$ASSET_DIR"' EXIT
ASSET_URL="https://github.com/abhiroy00/codinghubs/releases/download/seo-runtime-$SHA"
curl --connect-timeout 10 --max-time 600 --retry 2 -fL "$ASSET_URL/seo-runtime.tar.gz" -o "$ASSET_DIR/seo-runtime.tar.gz"
curl --connect-timeout 10 --max-time 30 --retry 2 -fL "$ASSET_URL/seo-runtime.tar.gz.sha256" -o "$ASSET_DIR/seo-runtime.tar.gz.sha256"
(cd "$ASSET_DIR" && sha256sum -c seo-runtime.tar.gz.sha256)
docker load < "$ASSET_DIR/seo-runtime.tar.gz"
"${SC[@]}" pull seo-db
# Both services must join the current frontend namespace after a website container replacement.
"${SC[@]}" up -d --force-recreate
for i in $(seq 1 60); do
  CONTAINER_ID=$("${SC[@]}" ps -q seo)
  if [ -n "$CONTAINER_ID" ] && [ "$(docker inspect --format '{{.State.Health.Status}}' "$CONTAINER_ID")" = healthy ]; then
    "${SC[@]}" ps --format '{{.Service}} {{.State}} {{.Health}}'
    echo "SEO workspace ready $SHA at https://codinghubs.in/seo/"
    exit 0
  fi
  sleep 5
done
echo 'SEO workspace health check failed; existing website database was not changed.'
"${SC[@]}" logs --tail 35 seo
exit 1
