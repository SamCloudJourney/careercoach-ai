#!/usr/bin/env bash
# Installs the published packages and builds every app, in parallel.
set -uo pipefail; source "$(dirname "$0")/env.sh"; cd "$LAB"; mkdir -p run/log run/status; rm -f run/status/*
job(){ local n=$1; shift; ( "$@" >"run/log/build-$n.log" 2>&1; echo $? >"run/status/$n" ) & }
job tenant  bash -c 'cd tenant && npm ci --no-audit --no-fund'
job next    bash -c 'cd apps/next && npm ci --no-audit --no-fund && AUTH0_DOMAIN=tenant-a.test AUTH0_CLIENT_ID=lab-next AUTH0_CLIENT_SECRET=x AUTH0_SECRET=0000000000000000000000000000000000000000000000000000000000000000 APP_BASE_URL=https://app-next.test npm run build'
job browser bash -c 'cd apps/browser && npm ci --no-audit --no-fund --legacy-peer-deps && npm run build'
job php     bash -c 'cd apps/php && COMPOSER_ALLOW_SUPERUSER=1 composer install --no-interaction --no-progress'
job java    bash -c 'cd apps/java && mvn -q -B package dependency:copy-dependencies -DoutputDirectory=target/lib'
job net     bash -c 'cd apps/net && dotnet publish -c Release -o bin/out'
wait; rc=0
for f in run/status/*; do n=$(basename "$f"); if [ "$(cat "$f")" = 0 ]; then echo "ok    $n"; else echo "FAIL  $n (run/log/build-$n.log)"; rc=1; fi; done; exit $rc
