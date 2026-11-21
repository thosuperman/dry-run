#!/bin/sh
# Health check for the Dry Run demo (run by dryrun-health.timer as an unprivileged user).
# Checks the live site through the local nginx and the certificate lifetime; logs to the journal.
# A failing check exits non-zero, which triggers dryrun-health-recover.service via OnFailure=.
set -u
HOST=dryrun.hayaix.tech
fail=0

code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 --resolve "$HOST:443:127.0.0.1" "https://$HOST/healthz")
[ "$code" = 200 ] || { echo "healthz returned $code"; fail=1; }

page=$(curl -s --max-time 10 --resolve "$HOST:443:127.0.0.1" "https://$HOST/")
echo "$page" | grep -q '<title>Dry Run' || { echo "index.html missing or wrong"; fail=1; }

pack=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 --resolve "$HOST:443:127.0.0.1" "https://$HOST/packs/synthetic/index.json")
[ "$pack" = 200 ] || { echo "synthetic pack index returned $pack"; fail=1; }

end=$(echo | openssl s_client -connect 127.0.0.1:443 -servername "$HOST" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
if [ -n "$end" ]; then
  days=$(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 ))
  [ "$days" -ge 14 ] || echo "WARNING: certificate expires in $days days"
else
  echo "could not read certificate"; fail=1
fi

[ "$fail" = 0 ] && echo "ok (cert ${days:-?} days left)"
exit "$fail"
