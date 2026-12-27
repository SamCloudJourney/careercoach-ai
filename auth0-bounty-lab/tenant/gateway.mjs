// TLS on :443, routed by SNI. Bytes are piped untouched: no HTTP parsing here,
// so nothing this process does can be mistaken for SDK or framework behaviour.
import tls from 'node:tls'; import net from 'node:net'; import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname, run = here + '../run/tls/';
const hosts = JSON.parse(fs.readFileSync(here + 'hosts.json'));
tls.createServer({ key: fs.readFileSync(run + 'lab.key'), cert: fs.readFileSync(run + 'lab.crt'), ALPNProtocols: ['http/1.1'] }, s => {
  const port = hosts[s.servername];
  if (!port) return s.destroy();
  const b = net.connect(port, '127.0.0.1');
  const end = () => { s.destroy(); b.destroy(); };
  s.on('error', end); b.on('error', end); s.on('close', end); b.on('close', end);
  s.pipe(b); b.pipe(s);
}).on('tlsClientError', () => {}).listen(443, '127.0.0.1', () => console.log('gateway up'));
