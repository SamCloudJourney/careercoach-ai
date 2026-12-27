#!/usr/bin/env bash
# Local CA, one leaf for every lab host, trust bundles, /etc/hosts entries.
set -euo pipefail; cd "$(dirname "$0")/.."; mkdir -p run/tls; cd run/tls
base_ca="${BASE_CA:-$( [ -f /root/.ccr/ca-bundle.crt ] && echo /root/.ccr/ca-bundle.crt || echo /etc/ssl/certs/ca-certificates.crt)}"
hosts=$(node -p "Object.keys(require('../../tenant/hosts.json')).join(' ')")
if [ ! -f lab.crt ]; then
  openssl req -x509 -newkey rsa:2048 -nodes -days 365 -keyout ca.key -out ca.crt -subj "/CN=Auth0 Lab Local CA" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
  openssl req -newkey rsa:2048 -nodes -keyout lab.key -out lab.csr -subj "/CN=tenant-a.test" 2>/dev/null
  printf 'subjectAltName=%s\nextendedKeyUsage=serverAuth\n' "$(for h in $hosts; do printf 'DNS:%s,' "$h"; done | sed 's/,$//')" > ext.cnf
  openssl x509 -req -in lab.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 365 -extfile ext.cnf -out lab.crt 2>/dev/null
  chmod 600 ca.key lab.key
fi
cat "$base_ca" ca.crt > bundle.crt
cacerts=/etc/ssl/certs/java/cacerts; [ -f "$cacerts" ] || cacerts="$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")/lib/security/cacerts"
cp -f "$cacerts" java.jks; chmod 600 java.jks
JAVA_TOOL_OPTIONS= keytool -importcert -noprompt -alias auth0-lab -file ca.crt -keystore java.jks -storepass changeit 2>/dev/null
for h in $hosts; do grep -qE "^127\.0\.0\.1[[:space:]]+$h\$" /etc/hosts || echo "127.0.0.1 $h" >> /etc/hosts; done
echo "tls ready: $(openssl x509 -in lab.crt -noout -enddate)"
