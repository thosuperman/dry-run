# Deployment: public demo at https://dryrun.hayaix.tech

The public demo is the **static synthetic build** of the web app served by nginx. Dry Run needs no backend: the exposure model, statistics and evidence replay all run in the browser on precomputed synthetic packs. The analysis engine, the GRID data and anything derived from it never leave the development machine. `deploy/deploy.sh` refuses to upload a build that contains anything other than synthetic packs.

## What is running

| Item | Value |
|---|---|
| Provider, region | AWS Lightsail, `ap-northeast-1` (Tokyo), zone `ap-northeast-1a` |
| Instance | `dryrun-demo`, Ubuntu 24.04 LTS, tag `project=dry-run` |
| Bundle | `micro_3_0`: 1 GB RAM, 2 vCPU, 40 GB SSD, 2 TB transfer per month |
| Monthly cost | **USD 7.00** (Lightsail list price for `micro_3_0`, checked with `aws lightsail get-bundles` on 2026-11-22). The static IP is free while attached. |
| Static IP | `dryrun-demo-ip` |
| SSH key pair | Lightsail key pair `dryrun-demo-key`; the private key is on the owner's machine only (`~/.ssh/dryrun-demo.pem`) |
| DNS | Route 53 hosted zone `hayaix.tech`: one A record, `dryrun.hayaix.tech` → `dryrun-demo-ip`, TTL 300. No other record was changed. |
| TLS | Let's Encrypt (`certbot certonly --webroot`), registered without an email address. `certbot.timer` renews twice a day; a deploy hook reloads nginx. The apex CAA record already allows `letsencrypt.org`. |
| Web server | nginx 1.24 (Ubuntu package), HTTP/2, workers run as `www-data` |

Measured on 2026-11-22 after deployment: about 310 MB of 909 MB RAM in use, swap unused, first page load about 0.7 s from Tokyo.

## Judges-only real-data area

`https://dryrun.hayaix.tech/judges/` serves the same build plus GRID-derived packs (Cloud9 GC's 2026 opponents and Cloud9's 2025 opponents), behind HTTP basic auth.

- **Why behind a login:** the GRID licence allows showing outputs to judges and organizers (§4(b)). The organizers have since said in Discord that live demos may serve derived statistics and per-event data, so the login is a deliberate extra margin, not a requirement.
- **Where the packs live:** only in `/srv/dryrun/local` on the server (group `www-data`, mode 0640), never in git and never in the public build.
- **Credentials:** kept on the owner's machine in `~/.config/dryrun/judges-credentials.txt` (mode 600). They go in the Devpost testing instructions.
- **Publish or refresh packs:** `deploy/deploy-judges.sh`. It updates the nginx config, uploads `web/public/packs/local/*.json`, and checks for 401 without credentials, 200 with them, and 404 on the public path.
- **Rotate the password:** `DRYRUN_JUDGES_USER=judges DRYRUN_JUDGES_PASSWORD=… deploy/deploy-judges.sh --password`.
- **Responses** carry `X-Robots-Tag: noindex, nofollow`. `LIVE=1 npx playwright test e2e/live.spec.ts` checks the access control.

## Security

- **Network:** the Lightsail firewall and UFW both allow only 22, 80 and 443. Port 80 only serves the ACME challenge and redirects to HTTPS.
- **Host names:** requests for any other host name or the bare IP are dropped (`return 444`, `ssl_reject_handshake`).
- **SSH:** key only. Password and keyboard-interactive login are off, and root login is off (`/etc/ssh/sshd_config.d/60-dryrun.conf`).
- **Headers:** HSTS (without `includeSubDomains`, because other `hayaix.tech` subdomains are managed separately), a strict Content-Security-Policy (`script-src 'self'`, `connect-src 'self'`, no framing), `nosniff`, `Referrer-Policy: no-referrer` and a Permissions-Policy. `server_tokens off`.
- **Content:** dotfiles and source maps are denied. The build contains `index.html`, hashed assets and `packs/synthetic/*` only.
- **Updates:** `unattended-upgrades` installs security updates automatically.
- **Secrets:** none are stored on the server or in the repository.

## Reliability and monitoring

- **Crash recovery:** a systemd drop-in gives nginx `Restart=on-failure`. Tested by killing the master process: systemd restarted it within 5 s.
- **Health check:** `dryrun-health.timer` runs `/usr/local/bin/dryrun-health` every 5 minutes as `nobody`. It checks `/healthz`, the page title and the synthetic pack index over HTTPS, and warns when the certificate has fewer than 14 days left. A failure triggers `dryrun-health-recover.service`, which validates the config and restarts nginx. Read it with `journalctl -u dryrun-health`.
- **Logs:** nginx writes `/var/log/nginx/dryrun.access.log` and `dryrun.error.log`, rotated daily by the stock logrotate config (14 days kept).
- **Reboot:** a full reboot was tested. nginx, the timers and the site came back without intervention.
- **Certificate renewal:** `sudo certbot renew --dry-run` succeeded on 2026-11-22.

## Deploy or update

From the repository root on the owner's machine:

```bash
deploy/deploy.sh
```

It builds the web app (`npm ci && npm run build`), checks that only synthetic packs are present, uploads a new release to `/srv/dryrun/releases/<UTC time>-<commit>`, switches the `/srv/dryrun/current` symlink atomically and reloads nginx. It then checks `/healthz`, the page and the pack index over the public URL. If that check fails, it switches back to the previous release. The last five releases are kept.

```bash
deploy/deploy.sh --rollback
```

That command switches to the previous release.

Environment overrides: `DRYRUN_SSH` (default `ubuntu@dryrun.hayaix.tech`) and `DRYRUN_KEY` (default `~/.ssh/dryrun-demo.pem`).

## Verify the live site

```bash
cd web && LIVE=1 npx playwright test e2e/live.spec.ts
```

It runs the coach journey on the public URL: choose an opponent, draw, stress-test, inspect evidence and compare. It also checks the security headers, that local packs return 404, and that the console stays clean. `LIVE_IP=<server address>` pins the host name to the server, which helps right after a DNS change; TLS is still fully verified.

## Rebuild the server from scratch

The server holds no state that is not in git, so recovery means a new instance:

1. Create an Ubuntu 24.04 Lightsail instance with the key pair, attach the static IP and open ports 22, 80 and 443. If you create a new static IP instead, update the A record.
2. Copy `deploy/` to the instance and run `sudo bash deploy/bootstrap.sh`. It is idempotent: packages, swap, SSH hardening, UFW, nginx, health check, certificate (DNS must already point at the instance), then the HTTPS site.
3. Run `deploy/deploy.sh` from your machine.

A Lightsail snapshot is optional and not needed for recovery (snapshots are billed per GB-month).

## Troubleshooting

| Symptom | Check |
|---|---|
| Site down | `ssh -i ~/.ssh/dryrun-demo.pem ubuntu@dryrun.hayaix.tech`, then `systemctl status nginx`, `sudo nginx -t`, `journalctl -u dryrun-health -n 20` |
| Certificate warning | `sudo certbot certificates`, `sudo certbot renew`, `systemctl list-timers certbot.timer` |
| Wrong content | `readlink /srv/dryrun/current`, `ls -t /srv/dryrun/releases`, then `deploy/deploy.sh --rollback` |
| DNS | `dig +short dryrun.hayaix.tech @1.1.1.1` should return the address of `dryrun-demo-ip` |

## Stop paying for it

After judging, delete the resources in this order. Deleting is permanent, and the static IP is billed if it is left unattached.

```bash
aws lightsail delete-instance --instance-name dryrun-demo --region ap-northeast-1 --profile hayaitech
aws lightsail release-static-ip --static-ip-name dryrun-demo-ip --region ap-northeast-1 --profile hayaitech
aws lightsail delete-key-pair --key-pair-name dryrun-demo-key --region ap-northeast-1 --profile hayaitech
```

Then remove the `dryrun.hayaix.tech` A record from the Route 53 zone. A stopped Lightsail instance is still billed for its bundle, so stopping alone does not save money.

The GRID licence limits use of the data to the hackathon. The public demo contains no GRID data, but delete the local packs and caches after the hackathon as `docs/DATA_POLICY.md` requires.
