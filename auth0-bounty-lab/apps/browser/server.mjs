import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = new URL('./public', import.meta.url).pathname, index = { 'app-spa.test': '/spa.html', 'app-lock.test': '/lock.html', 'app-rnweb.test': '/rnweb.html' };
http.createServer((q, s) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = index[(q.headers.host || '').split(':')[0]] || '/spa.html';
  const f = path.join(root, path.normalize(p)); if (!f.startsWith(root + '/') || !fs.existsSync(f) || !fs.statSync(f).isFile()) return s.writeHead(404).end();
  s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(s); }).listen(4110, '127.0.0.1', () => console.log('browser up'));
