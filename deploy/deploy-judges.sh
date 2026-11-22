#!/bin/bash
# Publish the GRID-derived packs to the judges-only area (https://dryrun.hayaix.tech/judges/, HTTP basic auth).
#   deploy/deploy-judges.sh            upload web/public/packs/local/*.json and update nginx
#   deploy/deploy-judges.sh --password set or rotate the judges' password (prompts, or DRYRUN_JUDGES_USER/_PASSWORD)
# The packs never go into git or into the public build; they live only in /srv/dryrun/local on the server.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
SSH_TARGET=${DRYRUN_SSH:-ubuntu@dryrun.hayaix.tech}
KEY=${DRYRUN_KEY:-$HOME/.ssh/dryrun-demo.pem}
SSH=(ssh -i "$KEY" -o IdentitiesOnly=yes "$SSH_TARGET")
SRC=$ROOT/web/public/packs/local
URL=https://dryrun.hayaix.tech

if [ "${1:-}" = --password ]; then
  # Non-interactive: DRYRUN_JUDGES_USER and DRYRUN_JUDGES_PASSWORD; otherwise prompt.
  user=${DRYRUN_JUDGES_USER:-}; pass=${DRYRUN_JUDGES_PASSWORD:-}
  [ -n "$user" ] || read -r -p "Judges' user name: " user
  [ -n "$pass" ] || { read -r -s -p "Password: " pass; echo; }
  hash=$(openssl passwd -apr1 "$pass")
  printf '%s:%s\n' "$user" "$hash" | "${SSH[@]}" 'sudo install -m 0640 -o root -g www-data /dev/stdin /etc/nginx/dryrun-judges.htpasswd && sudo nginx -t -q && sudo systemctl reload nginx'
  echo "judges' password set for user $user"; exit 0
fi

[ -f "$SRC/index.json" ] || { echo "no local packs in $SRC"; exit 1; }
"${SSH[@]}" 'test -s /etc/nginx/dryrun-judges.htpasswd' || { echo "set a password first: deploy/deploy-judges.sh --password"; exit 1; }
echo "== nginx config"
COPYFILE_DISABLE=1 tar --no-xattrs -C "$ROOT/deploy" -czf - nginx 2>/dev/null | "${SSH[@]}" 'set -e; t=$(mktemp -d); tar -xzf - -C $t; sudo install -m 0644 $t/nginx/dryrun.conf /etc/nginx/sites-available/dryrun.conf; sudo install -m 0644 $t/nginx/dryrun-headers.conf /etc/nginx/snippets/dryrun-headers.conf; sudo nginx -t -q && sudo systemctl reload nginx; rm -rf $t'
echo "== upload $(ls "$SRC"/*.json | wc -l | tr -d ' ') packs"
COPYFILE_DISABLE=1 tar --no-xattrs -C "$SRC" -czf - . 2>/dev/null | "${SSH[@]}" 'set -e; sudo install -d -o ubuntu -g www-data -m 2750 /srv/dryrun/local; rm -f /srv/dryrun/local/*.json; tar -xzf - -C /srv/dryrun/local; sudo chown ubuntu:www-data /srv/dryrun/local/*.json; sudo chmod 0640 /srv/dryrun/local/*.json'
echo "== verify"
ip=$(dig +short dryrun.hayaix.tech @1.1.1.1 | tail -n1)
code=$(curl -s -o /dev/null -w '%{http_code}' ${ip:+--resolve "dryrun.hayaix.tech:443:$ip"} "$URL/judges/packs/local/index.json")
[ "$code" = 401 ] || { echo "expected 401 without credentials, got $code"; exit 1; }
pub=$(curl -s -o /dev/null -w '%{http_code}' ${ip:+--resolve "dryrun.hayaix.tech:443:$ip"} "$URL/packs/local/index.json")
[ "$pub" = 404 ] || { echo "public path must not serve local packs (got $pub)"; exit 1; }
if [ -f "$HOME/.config/dryrun/judges-credentials.txt" ]; then
  u=$(grep ^user= "$HOME/.config/dryrun/judges-credentials.txt" | cut -d= -f2); pw=$(grep ^password= "$HOME/.config/dryrun/judges-credentials.txt" | cut -d= -f2)
  auth=$(curl -s -o /dev/null -w '%{http_code}' -K - ${ip:+--resolve "dryrun.hayaix.tech:443:$ip"} "$URL/judges/packs/local/index.json" <<<"user = \"$u:$pw\"")
  [ "$auth" = 200 ] || { echo "with credentials the packs returned $auth (expected 200)"; exit 1; }
fi
echo "== judges' area live at $URL/judges/ (401 without credentials, 200 with, public path 404)"
