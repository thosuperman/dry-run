#!/bin/bash
# One-time (idempotent) server setup for the Dry Run public demo on Ubuntu 24.04 (Lightsail).
# Run on the instance from a copy of the deploy/ folder:  sudo bash bootstrap.sh
# Phase 1 installs and hardens; phase 2 issues the certificate once DNS points here, then enables HTTPS.
set -euo pipefail
HOST=dryrun.hayaix.tech
HERE=$(cd "$(dirname "$0")" && pwd)
[ "$(id -u)" = 0 ] || { echo "run with sudo"; exit 1; }
export DEBIAN_FRONTEND=noninteractive

echo "== packages"
apt-get update -q
apt-get upgrade -yq
apt-get install -yq nginx certbot unattended-upgrades curl openssl ufw

echo "== swap (1 GB RAM: headroom so package upgrades never run out of memory)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== automatic security updates"
dpkg-reconfigure -fnoninteractive unattended-upgrades

echo "== SSH: keys only, no root login"
cat > /etc/ssh/sshd_config.d/60-dryrun.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
X11Forwarding no
EOF
sshd -t && systemctl reload ssh

echo "== firewall (Lightsail firewall mirrors this: 22, 80, 443)"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "== web root and nginx"
install -d -o ubuntu -g www-data -m 0755 /srv/dryrun /srv/dryrun/releases
install -d -m 0755 /var/www/letsencrypt
install -m 0644 "$HERE/nginx/dryrun-headers.conf" /etc/nginx/snippets/dryrun-headers.conf
install -d /etc/systemd/system/nginx.service.d
install -m 0644 "$HERE/systemd/nginx-restart.conf" /etc/systemd/system/nginx.service.d/restart.conf
rm -f /etc/nginx/sites-enabled/default
sed -i 's/^\(\s*\)# *server_tokens off;/\1server_tokens off;/' /etc/nginx/nginx.conf

echo "== health check"
install -m 0755 "$HERE/systemd/dryrun-health.sh" /usr/local/bin/dryrun-health
for u in dryrun-health.service dryrun-health.timer dryrun-health-recover.service; do
  install -m 0644 "$HERE/systemd/$u" /etc/systemd/system/$u
done
systemctl daemon-reload

if [ ! -f /etc/letsencrypt/live/$HOST/fullchain.pem ]; then
  echo "== certificate (DNS for $HOST must already point at this server)"
  install -m 0644 "$HERE/nginx/dryrun-http-only.conf" /etc/nginx/sites-available/dryrun.conf
  ln -sfn /etc/nginx/sites-available/dryrun.conf /etc/nginx/sites-enabled/dryrun.conf
  nginx -t && systemctl restart nginx
  certbot certonly --webroot -w /var/www/letsencrypt -d $HOST \
    --agree-tos --register-unsafely-without-email --non-interactive
fi

echo "== reload nginx whenever the certificate renews (certbot.timer runs twice a day)"
install -d /etc/letsencrypt/renewal-hooks/deploy
printf '#!/bin/sh\nsystemctl reload nginx\n' > /etc/letsencrypt/renewal-hooks/deploy/reload-nginx
chmod 0755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx
systemctl enable --now certbot.timer

echo "== HTTPS site"
install -m 0644 "$HERE/nginx/dryrun.conf" /etc/nginx/sites-available/dryrun.conf
ln -sfn /etc/nginx/sites-available/dryrun.conf /etc/nginx/sites-enabled/dryrun.conf
nginx -t && systemctl restart nginx
systemctl enable --now dryrun-health.timer

echo "== done. Deploy the build with deploy/deploy.sh from your machine."
