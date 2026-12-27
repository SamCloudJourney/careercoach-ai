# Scope

Read from the live brief on 2026-12-27: <https://bugcrowd.com/engagements/auth0-okta> (last changed 5 Oct 2026). Re-check with `node scripts/00-check-scope.mjs`.

## In scope: "SDK Targets"

P1 $5,000 to $15,000. P2 $2,000 to $5,000. P3 $500 to $2,000. P4 $100 to $500.

auth0.js, lock, auth0-spa-js, Auth0.Net, nextjs-auth0, auth0-java, react-native-auth0, auth0-php.

## Not in scope

- **Okta-branded SDKs** (okta-auth-js, okta-sdk-*, okta-oidc-*, the sign-in widget). The separate Okta program lists none of them, puts `github.com/oktadev` out of scope, and excludes "anything not explicitly called out".
- `auth0/passport-wsfed-saml2`, Auth0 docs and quickstarts, GitHub Actions issues.
- `express-openid-connect` and `auth0-react` appear in the brief's documentation table but are **not** listed as targets. Ask Bugcrowd support before spending time on them.
- First-party dependencies are held because in-scope SDKs ship them. Report through the SDK, with an app built on that SDK.

## What an SDK report has to show

- Exploitation of an **application built from the SDK according to the documentation**. A function call an app does not expose is rejected.
- Nothing that relies on the app passing unvalidated user input, or on incorrect use of the SDK.
- A complete proof of concept. "Could lead to" is out of scope.
- Excluded types include login and logout CSRF, clickjacking, missing headers and cookie flags, rate limits, enumeration, races that bypass limits, DoS.
- Publicly known zero-days are not eligible until more than 30 days after a patch is available.
- Reports with low-effort or AI-generated content are rejected, and repeat offenders are removed. The submitter writes and stands behind the report.
- No disclosure of any kind. Automated scanning of Auth0's systems is banned; this lab only talks to loopback.
