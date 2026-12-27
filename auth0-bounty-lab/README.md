# Auth0 SDK Bounty Lab

Source and running apps for the eight SDKs in the Auth0 by Okta program. Everything runs on loopback; no Auth0 tenant is contacted. Scope and rules: [SCOPE.md](SCOPE.md).

This repository is public. `findings/` and `notes/private/` are ignored on purpose: keep every lead, proof of concept and result there.

## Run

```bash
node scripts/00-check-scope.mjs   # live brief and registries against scope/manifest.json
bash scripts/01-fetch-source.sh   # src/: clones pinned to the published releases, shipped dependencies, .NET SDK
bash scripts/02-tls.sh            # local CA, certificate, /etc/hosts (needs root)
bash scripts/03-build.sh          # installs the published packages and builds every app
bash scripts/up.sh                # start (down.sh stops)
source scripts/env.sh && node scripts/matrix.mjs --smoke   # logins and one bad token; drop --smoke for all faults
node scripts/known-issues.mjs     # refresh scope/KNOWN-ISSUES.md
```

Needs Node 22, PHP 8.2+, Composer, JDK 21, Maven, OpenSSL and Playwright with Chromium.

## What runs

| SDK | App | Built on |
|---|---|---|
| nextjs-auth0 | https://app-next.test | Next.js 16, README setup with `proxy.ts`, production build |
| auth0-php | https://app-php.test | README login flow; `/mgmt?id=` |
| auth0-java | https://app-java.test | `AuthAPI` + `IdTokenVerifier` + `JwkProvider`; `/mgmt?id=` |
| Auth0.Net | https://app-net.test | `GetTokenAsync` with nonce; `/mgmt?id=` |
| auth0-spa-js | https://app-spa.test | `?rt=1` refresh tokens, `?ls=1` localStorage, `?dpop=1` DPoP |
| lock | https://app-lock.test | embedded login, shipped CDN build |
| auth0.js | https://app-lock.test/auth0js.html | redirect, popup, `checkSession` |
| react-native-auth0 | https://app-rnweb.test | web target only |

`tenant-a.test` and `tenant-b.test` are two separate issuers. `evil.test` is the attacker origin: it serves `notes/private/evil/` and logs every hit. Each host is its own site, so cookies and SameSite behave as they would between real domains. The gateway on 443 only unwraps TLS and pipes bytes. Users: `alice@example.test`, `bob@example.test`, password `lab-password`, code `000000`.

## Control API

`http://127.0.0.1:4999`, header `x-lab: 1`.

| Call | Does |
|---|---|
| `POST /faults {client_id, name, times}` | break the next ID token; `GET /faults` lists them |
| `GET /log?n=50&ev=req` | exact requests the tenant (`req`) or attacker (`evil`) saw |
| `POST /mint`, `POST /logout-token` | mint an ID token or a back-channel logout token |
| `POST /ticket {user}` | tenant session cookie, to skip the login page |

## Reading the matrix

An accepted fault is not a finding by itself: every fault needs control of the tenant's token endpoint. Results and notes stay in `findings/` and `notes/private/`.

## Limits

- React Native: native Android needs an emulator with KVM and iOS needs macOS. Native source is in `src/` and `src/_deps/` for reading only.
- The tenant is a stand-in. Anything that depends on how Auth0's servers behave must be confirmed on the researcher tenant from the program page.
- `/mgmt?id=` passes raw input on purpose, to show how identifiers are encoded. On its own that is excluded as unvalidated input.
