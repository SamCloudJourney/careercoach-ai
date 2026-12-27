// Renders the public brief and compares its SDK target group with scope/manifest.json. Exit 1 on drift.
import fs from 'node:fs'; import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const m = JSON.parse(fs.readFileSync(new URL('../scope/manifest.json', import.meta.url)));
const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), p = await b.newPage(); let brief;
p.on('response', async r => { if (/\/changelog\/[0-9a-f-]+\.json$/.test(r.url())) brief = await r.json().catch(() => brief); });
await p.goto(m.program, { waitUntil: 'networkidle', timeout: 45000 }); await b.close(); if (!brief) { console.log('could not read the brief'); process.exit(2); }
const groups = []; (function walk(o) { if (o && typeof o === 'object') { if (Array.isArray(o.targets)) groups.push(o); Object.values(o).forEach(walk); } })(brief);
const live = groups.filter(g => g.inScope).flatMap(g => g.targets).map(t => t.uri || '').filter(u => u.startsWith('https://github.com/')).map(u => u.slice(19).replace(/\/$/, '').toLowerCase()).sort();
const held = m.in_scope.map(x => x.repo.toLowerCase()).sort(), add = live.filter(x => !held.includes(x)), gone = held.filter(x => !live.includes(x));
console.log(`${live.length} in-scope repositories live, ${held.length} in manifest`); if (add.length || gone.length) { console.log('ADDED', add, 'REMOVED', gone); process.exit(1); }
const ver = { npm: async n => (await (await fetch(`https://registry.npmjs.org/${n.replace('/', '%2f')}/latest`)).json()).version, nuget: async n => (await (await fetch(`https://api.nuget.org/v3-flatcontainer/${n.toLowerCase()}/index.json`)).json()).versions.filter(v => !v.includes('-')).at(-1),
  packagist: async n => (await (await fetch(`https://repo.packagist.org/p2/${n}.json`)).json()).packages[n][0].version, maven: async n => { const [g, a] = n.split(':'); return /<version>([\d.]+)<\/version>\s*<\/versions>/.exec(await (await fetch(`https://repo1.maven.org/maven2/${g.replace(/\./g, '/')}/${a}/maven-metadata.xml`)).text())?.[1]; } };
let stale = 0; for (const x of m.in_scope.flatMap(x => x.worktree ? [x, x.worktree] : [x])) { const [k, ...n] = x.package.split(':'); const v = await ver[k](n.join(':')).catch(e => 'error ' + e.message), h = x.tag.replace(/^(v|mgmt-)/, ''); if (v !== h) stale = 1; console.log(v === h ? 'current' : 'CHECK  ', x.package, 'held', h, 'published', v); }
process.exit(stale);
