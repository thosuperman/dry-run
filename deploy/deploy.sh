#!/bin/bash
# Build the synthetic production bundle and publish it to the Dry Run demo server as a new release.
#   deploy/deploy.sh                 build, upload, switch, verify (rolls back if the check fails)
#   deploy/deploy.sh --rollback      switch back to the previous release
# Environment: DRYRUN_SSH (default ubuntu@dryrun.hayaix.tech), DRYRUN_KEY (default ~/.ssh/dryrun-demo.pem)
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
SSH_TARGET=${DRYRUN_SSH:-ubuntu@dryrun.hayaix.tech}
KEY=${DRYRUN_KEY:-$HOME/.ssh/dryrun-demo.pem}
SSH=(ssh -i "$KEY" -o IdentitiesOnly=yes "$SSH_TARGET")
URL=https://dryrun.hayaix.tech

remote_switch='set -e
cd /srv/dryrun
ln -sfn "releases/$1" current.new && mv -T current.new current
sudo nginx -t -q && sudo systemctl reload nginx'

if [ "${1:-}" = --rollback ]; then
  prev=$("${SSH[@]}" 'ls -1t /srv/dryrun/releases | sed -n 2p')
  [ -n "$prev" ] || { echo "no previous release"; exit 1; }
  "${SSH[@]}" "bash -s -- $prev" <<<"$remote_switch"
  echo "rolled back to $prev"; exit 0
fi

echo "== build (synthetic packs only)"
(cd "$ROOT/web" && npm ci --silent && npm run build --silent)
DIST=$ROOT/web/dist
# The build plugin already refuses non-synthetic packs; check again what is about to leave this machine.
[ ! -e "$DIST/packs/local" ] || { echo "refusing: dist/packs/local exists"; exit 1; }
for f in "$DIST"/packs/*/*.json; do
  head -c 400 "$f" | grep -q '"mode": *"synthetic"' || { echo "refusing: $f is not synthetic"; exit 1; }
done
if find "$DIST" -name '*.map' -o -name '.*' -o -name '*.pkl' -o -name '*.zst' | grep -q .; then
  echo "refusing: unexpected files in dist"; exit 1
fi

REL=$(date -u +%Y%m%dT%H%M%SZ)-$(git -C "$ROOT" rev-parse --short HEAD)
echo "== upload release $REL"
COPYFILE_DISABLE=1 tar --no-xattrs -C "$DIST" -czf - . 2>/dev/null | "${SSH[@]}" "set -e; d=/srv/dryrun/releases/$REL; mkdir -p \$d; tar -xzf - -C \$d; chmod -R u=rwX,go=rX \$d"
prev=$("${SSH[@]}" 'readlink /srv/dryrun/current 2>/dev/null | sed "s#releases/##" || true')
"${SSH[@]}" "bash -s -- $REL" <<<"$remote_switch"

echo "== verify $URL"
# Resolve through public DNS so a stale local resolver cache cannot fail (or fake) the check.
ip=$(dig +short dryrun.hayaix.tech @1.1.1.1 | tail -n1)
get() { curl -fsS --max-time 15 ${ip:+--resolve "dryrun.hayaix.tech:443:$ip"} "$URL$1"; }
ok=1
get /healthz >/dev/null || ok=0
get / | grep -q '<title>Dry Run' || ok=0
get /packs/synthetic/index.json | grep -q '"mode": *"synthetic"' || ok=0
if [ "$ok" = 0 ]; then
  echo "verification failed"
  if [ -n "$prev" ]; then "${SSH[@]}" "bash -s -- $prev" <<<"$remote_switch"; echo "rolled back to $prev"; fi
  exit 1
fi
"${SSH[@]}" 'cd /srv/dryrun/releases && ls -1t | tail -n +6 | xargs -r rm -rf'
echo "== live: $URL ($REL)"
