// Local stand-in for an Auth0 tenant. Two issuers (tenant-a.test, tenant-b.test), separate keys.
// Implements what the in-scope SDKs call, with per-client faults for negative controls.
import http from 'node:http'; import fs from 'node:fs'; import crypto from 'node:crypto';
import * as jose from 'jose'; import { execFileSync } from 'node:child_process';
const here = new URL('.', import.meta.url).pathname, runDir = here + '../run/';
const clients = JSON.parse(fs.readFileSync(here + 'clients.json'));
const USERS = { alice: { sub: 'auth0|alice', email: 'alice@example.test', name: 'Alice Lab' }, bob: { sub: 'auth0|bob', email: 'bob@example.test', name: 'Bob Lab' } };
const rnd = (n = 24) => crypto.randomBytes(n).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);

// Real tenants publish x5c, and auth0-php reads its keys from there.
function x5c(privateKey, host) {
  fs.mkdirSync(runDir, { recursive: true }); const f = `${runDir}${host}.pem`;
  fs.writeFileSync(f, crypto.KeyObject.from(privateKey).export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  const pem = execFileSync('openssl', ['req', '-x509', '-key', f, '-days', '365', '-subj', `/CN=${host}`], { stdio: ['ignore', 'pipe', 'ignore'] }).toString(); fs.unlinkSync(f);
  return { x5c: [pem.replace(/-----[^-]+-----|\s/g, '')], x5t: Buffer.from(new crypto.X509Certificate(pem).fingerprint.replace(/:/g, ''), 'hex').toString('base64url') };
}
const T = {};
for (const host of ['tenant-a.test', 'tenant-b.test']) {
  const kp = await jose.generateKeyPair('RS256', { extractable: true }), rogue = await jose.generateKeyPair('RS256', { extractable: true });
  const kid = host.split('.')[0] + '-key-1';
  T[host] = { host, iss: `https://${host}/`, kid, key: kp.privateKey, rogue: rogue.privateKey, spki: await jose.exportSPKI(kp.publicKey),
    jwks: { keys: [{ ...(await jose.exportJWK(kp.publicKey)), kid, use: 'sig', alg: 'RS256', ...x5c(kp.privateKey, host) }] },
    codes: new Map(), refresh: new Map(), access: new Map(), par: new Map(), tickets: new Map(), sso: new Map() };
}
const faults = new Map();      // `${host} ${client_id}` -> { name, left }
const log = [];
const record = e => { log.push({ t: new Date().toISOString(), ...e }); if (log.length > 5000) log.shift(); };

const FAULTS = {
  none: 'valid token (positive control)', bad_sig: 'signed by a key that is not in the JWKS, same kid', alg_none: 'alg none, empty signature',
  hs256_pubkey: 'HS256 keyed with the RS256 public key PEM', hs256_secret: 'HS256 keyed with the client secret while RS256 is configured',
  wrong_iss: 'issuer is the other tenant', wrong_aud: 'audience is another client', aud_array_no_azp: 'aud array holding both clients, no azp',
  wrong_azp: 'aud array holding both clients, azp is the other client', wrong_nonce: 'nonce altered', missing_nonce: 'nonce removed',
  expired: 'exp one hour ago', missing_exp: 'exp removed', missing_iat: 'iat removed', missing_sub: 'sub removed',
  unknown_kid: 'kid not in the JWKS', missing_kid: 'kid header removed', other_tenant_key: 'signed by the other tenant',
  no_id_token: 'id_token left out of the response',
};
async function idToken(t, client_id, u, { nonce, org, extra = {}, fault = 'none', access_token } = {}) {
  const c = clients[client_id], other = Object.values(T).find(x => x !== t);
  const p = { iss: t.iss, aud: client_id, sub: u.sub, email: u.email, email_verified: true, name: u.name, nickname: u.name.split(' ')[0].toLowerCase(),
    iat: now(), exp: now() + 36000, sid: 'sid-' + u.sub.split('|')[1], ...(nonce ? { nonce } : {}), ...(org ? { org_id: org } : {}), ...extra };
  if (access_token) p.at_hash = crypto.createHash('sha256').update(access_token).digest().subarray(0, 16).toString('base64url');
  const h = { alg: 'RS256', typ: 'JWT', kid: t.kid }; let key = t.key;
  switch (fault) {
    case 'bad_sig': key = t.rogue; break;
    case 'alg_none': return b64({ alg: 'none', typ: 'JWT' }) + '.' + b64(p) + '.';
    case 'hs256_pubkey': h.alg = 'HS256'; key = Buffer.from(t.spki); break;
    case 'hs256_secret': h.alg = 'HS256'; key = Buffer.from(c.secret || 'public-client'); break;
    case 'wrong_iss': p.iss = other.iss; break;
    case 'wrong_aud': p.aud = 'lab-other'; break;
    case 'aud_array_no_azp': p.aud = [client_id, 'lab-other']; break;
    case 'wrong_azp': p.aud = [client_id, 'lab-other']; p.azp = 'lab-other'; break;
    case 'wrong_nonce': p.nonce = 'attacker-nonce'; break;
    case 'missing_nonce': delete p.nonce; break;
    case 'expired': p.iat = now() - 7200; p.exp = now() - 3600; break;
    case 'missing_exp': delete p.exp; break;
    case 'missing_iat': delete p.iat; break;
    case 'missing_sub': delete p.sub; break;
    case 'unknown_kid': h.kid = 'no-such-key'; break;
    case 'missing_kid': delete h.kid; break;
    case 'other_tenant_key': key = other.key; h.kid = other.kid; break;
  }
  const input = b64(h) + '.' + b64(p);          // built by hand: jose refuses some of the shapes above
  const sig = h.alg === 'HS256' ? crypto.createHmac('sha256', key).update(input).digest() : crypto.sign('sha256', Buffer.from(input), toNode(key));
  return input + '.' + sig.toString('base64url');
}
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const toNode = k => k instanceof crypto.KeyObject ? k : crypto.KeyObject.from(k);
function takeFault(t, client_id) {
  const k = `${t.host} ${client_id}`, f = faults.get(k); if (!f) return 'none';
  if (f.left !== '*' && --f.left <= 0) faults.delete(k);
  return f.name;
}
let ttl = 3600; // access token lifetime reported to clients, set through the control API
async function tokens(t, client_id, u, { nonce, scope = 'openid profile email', audience, org, jkt, offline } = {}) {
  const at = await new jose.SignJWT({ scope, azp: client_id, ...(jkt ? { cnf: { jkt } } : {}) }).setProtectedHeader({ alg: 'RS256', typ: 'at+jwt', kid: t.kid })
    .setIssuer(t.iss).setSubject(u.sub).setAudience([audience || `${t.iss}userinfo`]).setIssuedAt().setExpirationTime('1h').setJti(rnd(9)).sign(t.key);
  t.access.set(at, { u, client_id });
  const r = { access_token: at, scope, expires_in: ttl, token_type: jkt ? 'DPoP' : 'Bearer' };
  const fault = takeFault(t, client_id);
  if (/\bopenid\b/.test(scope) && fault !== 'no_id_token') r.id_token = await idToken(t, client_id, u, { nonce, org, fault, access_token: at });
  if (offline || /\boffline_access\b/.test(scope)) { r.refresh_token = 'rt_' + rnd(); t.refresh.set(r.refresh_token, { client_id, u, scope, audience, org, jkt }); }
  record({ ev: 'issue', tenant: t.host, client_id, sub: u.sub, fault, scope });
  return r;
}
async function dpop(req, t) {
  const p = req.headers.dpop; if (!p) return;
  const { payload, protectedHeader } = await jose.jwtVerify(p, jose.EmbeddedJWK, { typ: 'dpop+jwt' });
  if (payload.htm !== req.method || payload.htu.split('?')[0] !== `https://${t.host}${req.url.split('?')[0]}`) throw new Error('dpop htm/htu mismatch');
  return jose.calculateJwkThumbprint(protectedHeader.jwk);
}
const okRedirect = (c, uri) => c?.callbacks.includes(uri);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const body = req => new Promise(r => { let b = ''; req.on('data', d => b += d); req.on('end', () => r(b)); });
const parse = (raw, ct = '') => { if (/json/.test(ct)) { try { return JSON.parse(raw || '{}'); } catch { return {}; } } return Object.fromEntries(new URLSearchParams(raw)); };
const cookie = (req, n) => (req.headers.cookie || '').split(/;\s*/).map(x => x.split('=')).find(x => x[0] === n)?.[1];

async function respondAuthorize(res, t, q, u) {
  const types = (q.response_type || 'code').split(' '), out = {};
  if (q.state !== undefined) out.state = q.state;
  if (types.includes('code')) { out.code = rnd(); t.codes.set(out.code, { client_id: q.client_id, redirect_uri: q.redirect_uri, nonce: q.nonce, scope: q.scope, audience: q.audience, org: q.organization, cc: q.code_challenge, ccm: q.code_challenge_method, u }); }
  if (types.includes('token') || types.includes('id_token')) {
    const r = await tokens(t, q.client_id, u, { nonce: q.nonce, scope: q.scope || 'openid profile email', audience: q.audience, org: q.organization });
    if (types.includes('token')) Object.assign(out, { access_token: r.access_token, scope: r.scope, expires_in: r.expires_in, token_type: 'Bearer' });
    if (types.includes('id_token') && r.id_token) out.id_token = r.id_token;
  }
  deliver(res, t, q, out);
}
function deliver(res, t, q, out) {
  const mode = q.response_mode || (/token/.test(q.response_type || '') ? 'fragment' : 'query');
  if (mode === 'web_message') {
    const origin = q.redirect_uri ? new URL(q.redirect_uri).origin : q.web_message_uri;
    return html(res, `<script>(function(){var m={type:"authorization_response",response:${JSON.stringify(out).replace(/</g, '\\u003c')}};var w=window.opener||window.parent;w.postMessage(m,${JSON.stringify(origin)});})()</script>`);
  }
  if (mode === 'form_post') return html(res, `<form method=post action="${esc(q.redirect_uri)}">${Object.entries(out).map(([k, v]) => `<input type=hidden name="${esc(k)}" value="${esc(v)}">`).join('')}</form><script>document.forms[0].submit()</script>`);
  const u = new URL(q.redirect_uri);
  if (mode === 'fragment') u.hash = new URLSearchParams(out).toString(); else for (const [k, v] of Object.entries(out)) u.searchParams.set(k, v);
  res.writeHead(302, { location: u.href }).end();
}
const html = (res, s, code = 200, h = {}) => res.writeHead(code, { 'content-type': 'text/html; charset=utf-8', ...h }).end('<!doctype html>' + s);

http.createServer(async (req, res) => {
  const t = T[(req.headers.host || '').split(':')[0]]; if (!t) return res.writeHead(421).end();
  const raw = await body(req), url = new URL(req.url, t.iss), path = url.pathname, q = Object.fromEntries(url.searchParams), b = parse(raw, req.headers['content-type']);
  record({ ev: 'req', tenant: t.host, method: req.method, url: req.url, headers: req.headers, body: raw.slice(0, 4000) });
  const origin = req.headers.origin, cors = {};
  if (origin && Object.values(clients).some(c => c.origins?.includes(origin))) Object.assign(cors, { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type,authorization,auth0-client,dpop,x-request-language', 'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'access-control-expose-headers': 'dpop-nonce', vary: 'origin' });
  const json = (o, code = 200) => res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors }).end(JSON.stringify(o));
  const fail = (error, error_description, code = 400) => json({ error, error_description }, code);
  try {
    if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
    if (path === '/.well-known/openid-configuration' || path === '/.well-known/oauth-authorization-server') return json({
      issuer: t.iss, authorization_endpoint: t.iss + 'authorize', token_endpoint: t.iss + 'oauth/token', userinfo_endpoint: t.iss + 'userinfo', jwks_uri: t.iss + '.well-known/jwks.json',
      device_authorization_endpoint: t.iss + 'oauth/device/code', mfa_challenge_endpoint: t.iss + 'mfa/challenge', registration_endpoint: t.iss + 'oidc/register', revocation_endpoint: t.iss + 'oauth/revoke',
      pushed_authorization_request_endpoint: t.iss + 'oauth/par', backchannel_authentication_endpoint: t.iss + 'bc-authorize', end_session_endpoint: t.iss + 'oidc/logout',
      scopes_supported: ['openid', 'profile', 'email', 'offline_access'], response_types_supported: ['code', 'token', 'id_token', 'code token', 'code id_token', 'token id_token', 'code token id_token'],
      response_modes_supported: ['query', 'fragment', 'form_post', 'web_message'], subject_types_supported: ['public'], token_endpoint_auth_methods_supported: ['client_secret_basic', 'client_secret_post', 'private_key_jwt', 'none'],
      code_challenge_methods_supported: ['S256', 'plain'], id_token_signing_alg_values_supported: ['HS256', 'RS256'], dpop_signing_alg_values_supported: ['ES256'], backchannel_logout_supported: true, backchannel_logout_session_supported: true });
    if (path === '/.well-known/jwks.json') return json(t.jwks);
    if (path.startsWith('/client/')) { const id = path.slice(8).replace(/\.js$/, ''); if (!clients[id]) return res.writeHead(404).end();
      return res.writeHead(200, { 'content-type': 'application/javascript' }).end(`Auth0.setClient(${JSON.stringify({ id, tenant: t.host.split('.')[0], subscription: 'enterprise', allowedConnections: [], strategies: [{ name: 'auth0', connections: [{ name: 'Username-Password-Authentication', forgot_password_url: '', signup_url: '', passwordPolicy: 'good', showSignup: true, showForgot: true }] }, { name: 'google-oauth2', connections: [{ name: 'google-oauth2', scope: ['email', 'profile'] }] }] })});`); }
    if (path === '/authorize') {
      let a = { ...q }; if (q.request_uri) { a = t.par.get(q.request_uri) || {}; }
      const c = clients[a.client_id];
      if (!c) return html(res, 'unknown client', 400);
      if (a.redirect_uri === undefined && a.response_mode === 'web_message') a.redirect_uri = c.callbacks[0];
      if (!okRedirect(c, a.redirect_uri)) return html(res, `Callback URL mismatch: ${esc(a.redirect_uri)}`, 403);
      let who = a.login_ticket ? t.tickets.get(a.login_ticket) : t.sso.get(cookie(req, 'lab_sso'));
      if (a.login_ticket && who) { t.tickets.delete(a.login_ticket); const s = rnd(); t.sso.set(s, who); res.setHeader('set-cookie', `lab_sso=${s}; Path=/; Secure; HttpOnly; SameSite=None`); }
      if (a.prompt === 'login' && !a.login_ticket && !q._done) who = undefined;
      if (!who && a.prompt === 'none') return deliver(res, t, a, { error: 'login_required', error_description: 'Login required', ...(a.state !== undefined ? { state: a.state } : {}) });
      if (!who) return html(res, `<title>${t.host} login</title><h1>${t.host}</h1><p>client <b>${esc(a.client_id)}</b></p>${Object.keys(USERS).map(n => `<form method=post action="/u/login"><input type=hidden name=user value=${n}><input type=hidden name=q value="${esc(JSON.stringify(a))}"><button id=login-${n}>${n}</button></form>`).join('')}`);
      return respondAuthorize(res, t, a, who);
    }
    if (path === '/u/login' && req.method === 'POST') { const s = rnd(); t.sso.set(s, USERS[b.user]); const a = JSON.parse(b.q); if (!okRedirect(clients[a.client_id], a.redirect_uri)) return html(res, 'bad request', 400);
      res.setHeader('set-cookie', `lab_sso=${s}; Path=/; Secure; HttpOnly; SameSite=None`); return respondAuthorize(res, t, a, USERS[b.user]); }
    if (path === '/oauth/par') { const id = 'urn:ietf:params:oauth:request_uri:' + rnd(); t.par.set(id, b); return json({ request_uri: id, expires_in: 60 }, 201); }
    if (path === '/oauth/token') {
      let cid = b.client_id, sec = b.client_secret; const ba = /^Basic (.+)/i.exec(req.headers.authorization || '');
      if (ba) [cid, sec] = Buffer.from(ba[1], 'base64').toString().split(':').map(decodeURIComponent);
      if (!cid && b.client_assertion) cid = jose.decodeJwt(b.client_assertion).iss;
      const c = clients[cid]; if (!c) return fail('invalid_client', 'Unknown client', 401);
      if (c.secret && sec !== c.secret && !b.client_assertion && !b.code_verifier) return fail('access_denied', 'Unauthorized', 401);
      let jkt; try { jkt = await dpop(req, t); } catch (e) { return fail('invalid_dpop_proof', e.message); }
      switch (b.grant_type) {
        case 'authorization_code': { const g = t.codes.get(b.code); t.codes.delete(b.code);
          if (!g || g.client_id !== cid) return fail('invalid_grant', 'Invalid authorization code', 403);
          if (g.redirect_uri !== b.redirect_uri) return fail('invalid_grant', 'redirect_uri mismatch', 403);
          if (g.cc) { const v = g.ccm === 'S256' ? crypto.createHash('sha256').update(b.code_verifier || '').digest('base64url') : b.code_verifier; if (v !== g.cc) return fail('invalid_grant', 'Failed to verify code verifier', 403); }
          else if (c.secret && sec !== c.secret && !b.client_assertion) return fail('access_denied', 'Unauthorized', 401);
          return json(await tokens(t, cid, g.u, { ...g, jkt })); }
        case 'refresh_token': { const g = t.refresh.get(b.refresh_token); if (!g || g.client_id !== cid) return fail('invalid_grant', 'Unknown or invalid refresh token.', 403);
          if (g.jkt && g.jkt !== jkt) return fail('invalid_dpop_proof', 'refresh token is bound to another key'); t.refresh.delete(b.refresh_token);
          return json(await tokens(t, cid, g.u, { scope: b.scope || g.scope, audience: b.audience || g.audience, org: g.org, jkt, offline: true })); }
        case 'client_credentials': { const r = await tokens(t, cid, { sub: cid + '@clients', email: '', name: 'm2m x' }, { scope: 'read:users update:users', audience: b.audience }); return json(r); }
        case 'password': case 'http://auth0.com/oauth/grant-type/password-realm': { const u = USERS[(b.username || '').split('@')[0]]; if (!u || b.password !== 'lab-password') return fail('invalid_grant', 'Wrong email or password.', 403); return json(await tokens(t, cid, u, { scope: b.scope, audience: b.audience })); }
        case 'http://auth0.com/oauth/grant-type/passwordless/otp': { const u = USERS[(b.username || '').split('@')[0]]; if (!u || b.otp !== '000000') return fail('invalid_grant', 'Wrong email or verification code.', 403); return json(await tokens(t, cid, u, { scope: b.scope, audience: b.audience })); }
        case 'urn:ietf:params:oauth:grant-type:token-exchange': return json({ ...(await tokens(t, cid, USERS.alice, { scope: b.scope, audience: b.audience, org: b.organization, jkt })), issued_token_type: 'urn:ietf:params:oauth:token-type:access_token' });
        default: return fail('unsupported_grant_type', String(b.grant_type));
      }
    }
    if (path === '/userinfo') { const a = t.access.get((req.headers.authorization || '').replace(/^(Bearer|DPoP) /i, '')); return a ? json({ ...a.u, email_verified: true }) : fail('invalid_token', 'Unauthorized', 401); }
    if (path === '/v2/logout' || path === '/oidc/logout') { t.sso.delete(cookie(req, 'lab_sso')); const to = q.returnTo || q.post_logout_redirect_uri; const c = clients[q.client_id] || clients[q.id_token_hint && jose.decodeJwt(q.id_token_hint).aud];
      if (to && Object.values(c ? { c } : clients).some(x => x.logout.includes(to))) return res.writeHead(302, { location: to, 'set-cookie': 'lab_sso=; Path=/; Max-Age=0; Secure; SameSite=None' }).end();
      return html(res, to ? `returnTo not allowed: ${esc(to)}` : 'logged out', to ? 400 : 200); }
    if (path === '/oauth/revoke') { t.refresh.delete(b.token); return json({}); }
    if (path === '/co/authenticate') { const u = USERS[(b.username || '').split('@')[0]]; if (!origin || !clients[b.client_id]?.origins?.includes(origin)) return fail('unauthorized_client', 'Cross origin login not allowed.', 403);
      if (!u || (b.password ?? b.otp) !== (b.otp ? '000000' : 'lab-password')) return fail('access_denied', 'Wrong email or password.', 403);
      const lt = rnd(); t.tickets.set(lt, u); return json({ login_ticket: lt, co_verifier: rnd(), co_id: rnd(9) }); }
    if (path === '/usernamepassword/challenge' || path === '/passwordless/challenge' || path === '/dbconnections/signup/challenge' || path === '/dbconnections/challenge') return json({ required: false });
    if (path === '/dbconnections/signup') return json({ _id: rnd(12), email: b.email, email_verified: false });
    if (path === '/dbconnections/change_password') return res.writeHead(200, { 'content-type': 'text/plain', ...cors }).end("We've just sent you an email to reset your password.");
    if (path === '/passwordless/start') return json({ _id: rnd(12), email: b.email, phone_number: b.phone_number });
    if (path === '/user/ssodata/' || path === '/user/ssodata') return json({ sso: false });
    if (path.startsWith('/api/v2/')) { if (!/^Bearer ./.test(req.headers.authorization || '')) return json({ statusCode: 401, error: 'Unauthorized', message: 'Missing authentication' }, 401);
      // Echoes the exact request target: shows how a management client encodes identifiers.
      return json({ user_id: 'auth0|alice', email: 'alice@example.test', name: 'Alice Lab', user_metadata: { lab_method: req.method, lab_raw_target: req.url } }); }
    return fail('not_found', `${req.method} ${path}`, 404);
  } catch (e) { record({ ev: 'error', msg: e.stack }); return fail('lab_error', e.message, 500); }
}).listen(4000, '127.0.0.1', () => console.log('tenant up'));

// evil.test: attacker origin. Serves notes/private/evil (gitignored) and records every hit.
http.createServer(async (req, res) => {
  const raw = await body(req); record({ ev: 'evil', method: req.method, url: req.url, headers: req.headers, body: raw.slice(0, 4000) });
  const root = fs.realpathSync(here + '../notes/private/evil'); let f; try { f = fs.realpathSync(root + '/' + decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch {}
  if (f && f.startsWith(root + '/') && fs.statSync(f).isFile()) return res.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }).end(fs.readFileSync(f));
  html(res, 'evil.test');
}).listen(4001, '127.0.0.1');

// Control API. Needs a custom header so no page in the lab browser can reach it.
http.createServer(async (req, res) => {
  if (req.headers['x-lab'] !== '1') return res.writeHead(403).end();
  const b = parse(await body(req), 'application/json'), url = new URL(req.url, 'http://c'), t = T[b.tenant || url.searchParams.get('tenant') || 'tenant-a.test'];
  const json = o => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(o));
  switch (url.pathname) {
    case '/faults': if (req.method === 'POST') { if (!(b.name in FAULTS)) return res.writeHead(400).end('unknown fault'); faults.set(`${t.host} ${b.client_id}`, { name: b.name, left: b.times ?? 1 }); } return json({ available: FAULTS, active: Object.fromEntries(faults) });
    case '/clear': faults.clear(); ttl = 3600; return json({});
    case '/ttl': if (Number.isInteger(b.seconds) && b.seconds > 0) ttl = b.seconds; return json({ ttl });
    case '/log': { const n = +url.searchParams.get('n') || 50, ev = url.searchParams.get('ev'); return json(log.filter(e => !ev || e.ev === ev).slice(-n)); }
    case '/mint': return json({ token: await idToken(t, b.client_id, USERS[b.user || 'alice'], b) });
    case '/logout-token': { const p = { iss: t.iss, aud: b.client_id, sub: USERS[b.user || 'alice'].sub, sid: 'sid-' + (b.user || 'alice'), iat: now(), exp: now() + 120, jti: rnd(9), events: { 'http://schemas.openid.net/event/backchannel-logout': {} }, ...b.claims };
      return json({ token: await new jose.SignJWT(p).setProtectedHeader({ alg: 'RS256', typ: 'logout+jwt', kid: t.kid }).sign(b.rogue ? t.rogue : t.key) }); }
    case '/ticket': { const s = rnd(); t.sso.set(s, USERS[b.user || 'alice']); return json({ cookie: `lab_sso=${s}` }); }
    default: res.writeHead(404).end();
  }
}).listen(4999, '127.0.0.1', () => console.log('control up'));
