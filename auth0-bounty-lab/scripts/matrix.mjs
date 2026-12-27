// Login through every in-scope SDK app, once per token fault. Fresh cookie jar / browser context per cell.
// usage: node scripts/matrix.mjs [--smoke] [--only next,php] [--faults bad_sig,wrong_iss]
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : (process.argv[i + 1] || ''); };
const ctl = async (p, b) => { const r = await fetch('http://127.0.0.1:4999' + p, { method: b ? 'POST' : 'GET', headers: { 'x-lab': '1' }, body: b && JSON.stringify(b) }); if (!r.ok) throw new Error('control ' + r.status); return r.json(); };
const { available } = await ctl('/faults'); await ctl('/clear', {});
const faults = process.argv.includes('--smoke') ? ['none', 'bad_sig'] : arg('faults') ? ['none', ...arg('faults').split(',')] : Object.keys(available);

function jar() { const c = {}; return async (url, o = {}) => { const h = new URL(url).host; const r = await fetch(url, { redirect: 'manual', ...o, headers: { ...o.headers, cookie: Object.entries(c[h] || {}).map(([k, v]) => `${k}=${v}`).join('; ') } });
  for (const s of r.headers.getSetCookie()) { const [kv] = s.split(';'), i = kv.indexOf('='), k = kv.slice(0, i), v = kv.slice(i + 1); (c[h] ??= {}); if (!v || /max-age=0|expires=thu, 01 jan 1970/i.test(s)) delete c[h][k]; else c[h][k] = v; } return r; }; }
const web = (host, login, me = '/api/me') => async () => {
  const f = jar(), sso = (await ctl('/ticket', { user: 'alice' })).cookie; let r = await f(`https://${host}${login}`), url;
  if (!r.headers.get('location')) return { got: 'error', why: `login returned ${r.status}` };
  url = r.headers.get('location'); if (!url.startsWith('https://tenant-a.test/authorize')) return { got: 'error', why: 'unexpected login redirect ' + url };
  r = await fetch(url, { redirect: 'manual', headers: { cookie: sso } }); url = r.headers.get('location'); if (!url) return { got: 'error', why: 'tenant refused: ' + (await r.text()).slice(0, 120) };
  r = await f(url); const why = r.status >= 400 ? `${r.status} ${(await r.text()).replace(/\s+/g, ' ').slice(0, 160)}` : '';
  const m = await f(`https://${host}${me}`); const j = m.status === 200 ? await m.json().catch(() => ({})) : null;
  return j ? { got: 'accept', why: 'sub=' + j.sub } : { got: 'reject', why: why || `session status ${m.status}` };
};
let browser; const page = (host, path, act) => async () => {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true }); ctx.setDefaultTimeout(8000);
  try { const p = await ctx.newPage(); await p.goto(`https://${host}${path}`); await act(p, ctx);
    const h = await p.waitForFunction(() => { const s = document.querySelector('#sub')?.textContent, e = document.querySelector('#error')?.textContent; return s || e ? { s, e } : null; }); const { s, e } = await h.jsonValue();
    return s ? { got: 'accept', why: 'sub=' + s } : { got: 'reject', why: e.slice(0, 160) };
  } catch (e) { return { got: 'error', why: e.message.split('\n')[0].slice(0, 160) }; } finally { await ctx.close(); }
};
const viaTenant = async p => { await p.click('#login'); await p.click('#login-alice'); };
const apps = {
  next: ['nextjs-auth0', 'lab-next', web('app-next.test', '/auth/login')], php: ['auth0-php', 'lab-php', web('app-php.test', '/login')],
  java: ['auth0-java', 'lab-java', web('app-java.test', '/login')], net: ['Auth0.Net', 'lab-net', web('app-net.test', '/login')],
  spa: ['auth0-spa-js', 'lab-spa', page('app-spa.test', '/spa.html', viaTenant)], rnweb: ['react-native-auth0 (web)', 'lab-rnweb', page('app-rnweb.test', '/', viaTenant)],
  auth0js: ['auth0.js', 'lab-lock', page('app-lock.test', '/auth0js.html', viaTenant)],
  lock: ['lock', 'lab-lock', page('app-lock.test', '/lock.html', async p => { await p.click('#login'); await p.fill('.auth0-lock input[name=email]', 'alice@example.test'); await p.fill('.auth0-lock input[name=password]', 'lab-password'); await p.click('.auth0-lock-submit'); })],
};
// Extra positive flows, one each
const extra = {
  'auth0-spa-js silent (iframe)': page('app-spa.test', '/spa.html', async p => { await viaTenant(p); await p.waitForFunction(() => sub.textContent); await p.evaluate(() => { sub.textContent = ''; }); await p.click('#silent'); await p.waitForFunction(() => document.title === 'silent-ok' || error.textContent); }),
  'auth0-spa-js refresh tokens': page('app-spa.test', '/spa.html?rt=1', async p => { await viaTenant(p); await p.waitForFunction(() => sub.textContent); await p.evaluate(() => { sub.textContent = ''; }); await p.click('#silent'); await p.waitForFunction(() => document.title === 'silent-ok' || error.textContent); }),
  'auth0-spa-js DPoP': page('app-spa.test', '/spa.html?dpop=1', viaTenant),
  'auth0.js popup': page('app-lock.test', '/auth0js.html', async (p, c) => { const [w] = await Promise.all([c.waitForEvent('page'), p.click('#popup')]); await w.click('#login-alice'); }),
  'auth0.js checkSession': page('app-lock.test', '/auth0js.html', async (p, c) => { const [k, v] = (await ctl('/ticket', { user: 'bob' })).cookie.split('='); await c.addCookies([{ name: k, value: v, domain: 'tenant-a.test', path: '/', secure: true, sameSite: 'None' }]); await p.click('#silent'); }),
};
const pick = arg('only')?.split(',') || Object.keys(apps);
browser = await chromium.launch({ args: ['--no-proxy-server'] });
const out = {}, t0 = Date.now();
// lock and auth0.js share a client id, so they share a lane; every other app has its own.
const lanes = [['next'], ['php'], ['java'], ['net'], ['spa'], ['rnweb'], ['auth0js', 'lock']].map(l => l.filter(a => pick.includes(a))).filter(l => l.length);
await Promise.all(lanes.map(async lane => { for (const a of lane) { const [name, client_id, run] = apps[a]; out[name] = {};
  for (const f of faults) { if (f !== 'none') await ctl('/faults', { client_id, name: f, times: 1 }); const r = await run(); const left = (await ctl('/faults')).active['tenant-a.test ' + client_id];
    if (left) { r.got = 'error'; r.why = 'fault never consumed; ' + r.why; await ctl('/faults', { client_id, name: 'none', times: 1 }); } out[name][f] = r; } } }));
const ex = {}; if (!arg('only') && !arg('faults')) for (const [n, run] of Object.entries(extra)) ex[n] = await run();
await browser.close();
const names = Object.keys(out).sort(), pad = (s, n) => String(s).padEnd(n);
console.log(pad('fault', 18) + names.map(n => pad(n, 26)).join('')); for (const f of faults) console.log(pad(f, 18) + names.map(n => pad(out[n][f].got, 26)).join(''));
for (const [n, r] of Object.entries(ex)) console.log(`flow  ${pad(n, 32)} ${r.got}  ${r.why}`);
fs.mkdirSync('findings', { recursive: true }); fs.writeFileSync('findings/matrix.json', JSON.stringify({ at: new Date().toISOString(), faults: available, out, extra: ex }, null, 1));
const bad = [...names.filter(n => out[n].none.got !== 'accept'), ...names.flatMap(n => faults.filter(f => out[n][f].got === 'error').map(f => `${n}/${f}: ${out[n][f].why}`)), ...Object.entries(ex).filter(([, r]) => r.got !== 'accept').map(([n, r]) => n + ': ' + r.why)];
console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s, detail in findings/matrix.json`); if (bad.length) { console.log('LAB PROBLEMS:\n ' + bad.join('\n ')); process.exit(1); }
