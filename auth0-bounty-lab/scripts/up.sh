#!/usr/bin/env bash
# Starts the tenant, gateway and all apps on loopback. Pids in run/pids.
set -uo pipefail; source "$(dirname "$0")/env.sh"; cd "$LAB"; mkdir -p run/pids run/log notes/private/evil
[ -f run/secret ] || openssl rand -hex 32 > run/secret
sec(){ node -p "require('$LAB/tenant/clients.json')['$1'].secret"; }
start(){ local n=$1; shift; if [ -f "run/pids/$n" ] && kill -0 "$(cat "run/pids/$n")" 2>/dev/null; then echo "already up: $n"; return; fi
  setsid "$@" >"run/log/$n.log" 2>&1 </dev/null & echo $! >"run/pids/$n"; }
start tenant  node tenant/tenant.mjs
start gateway node tenant/gateway.mjs
start browser node apps/browser/server.mjs
app(){ export AUTH0_DOMAIN=tenant-a.test AUTH0_CLIENT_ID=lab-$1 AUTH0_CLIENT_SECRET="$(sec lab-$1)" APP_BASE_URL=https://app-$1.test; }
( app next; export AUTH0_SECRET="$(cat run/secret)"; cd apps/next; exec setsid node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 4101 ) >run/log/next.log 2>&1 </dev/null & echo $! >run/pids/next
( app php; export AUTH0_COOKIE_SECRET="$(cat run/secret)" PHP_CLI_SERVER_WORKERS=4; exec setsid php -d curl.cainfo="$LAB/run/tls/bundle.crt" -d openssl.cafile="$LAB/run/tls/bundle.crt" -S 127.0.0.1:4102 apps/php/public/index.php ) >run/log/php.log 2>&1 </dev/null & echo $! >run/pids/php
( app java; export JAVA_TOOL_OPTIONS=; exec setsid java -Djavax.net.ssl.trustStore="$LAB/run/tls/java.jks" -cp "apps/java/target/java-1.jar:apps/java/target/lib/*" lab.App ) >run/log/java.log 2>&1 </dev/null & echo $! >run/pids/java
( app net; exec setsid apps/net/bin/out/Lab.Net ) >run/log/net.log 2>&1 </dev/null & echo $! >run/pids/net
for u in https://tenant-a.test/.well-known/jwks.json https://app-next.test/ https://app-php.test/ https://app-java.test/ https://app-net.test/ https://app-spa.test/ https://app-lock.test/ https://app-rnweb.test/; do
  ok=; for _ in $(seq 60); do curl -sf --noproxy '*' --cacert run/tls/ca.crt -o /dev/null "$u" && { ok=1; break; }; sleep 0.5; done; echo "${ok:+up  }${ok:-DOWN} $u" | sed 's/up  1/up  /'; done
