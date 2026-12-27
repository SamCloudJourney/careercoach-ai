import esbuild from 'esbuild'; import fs from 'node:fs';
const sdk = 'public/sdk/'; fs.mkdirSync(sdk, { recursive: true });
fs.copyFileSync('node_modules/@auth0/auth0-spa-js/dist/auth0-spa-js.production.js', sdk + 'auth0-spa-js.js');
fs.copyFileSync('node_modules/auth0-js/dist/auth0.min.js', sdk + 'auth0.min.js');
const r = await fetch('https://cdn.auth0.com/js/lock/15.0.2/lock.min.js'); if (!r.ok) throw new Error('lock CDN ' + r.status);
fs.writeFileSync(sdk + 'lock.min.js', Buffer.from(await r.arrayBuffer()));
await esbuild.build({ entryPoints: ['rnweb.jsx'], bundle: true, outfile: sdk + 'rnweb.js', alias: { 'react-native': 'react-native-web' }, jsx: 'automatic', mainFields: ['browser', 'module', 'main'],
  resolveExtensions: ['.web.tsx', '.web.ts', '.web.jsx', '.web.js', '.tsx', '.ts', '.jsx', '.js', '.json'], define: { 'process.env.NODE_ENV': '"production"', __DEV__: 'false', global: 'window' }, logLevel: 'warning' });
console.log(fs.readdirSync(sdk).join(' '));
