// Small local server. `node serve.mjs` serves the preview build, `node serve.mjs dist` the real one.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { runFunction } from './lib/local-functions.mjs';
const root = path.resolve(import.meta.dirname, process.argv.slice(2).find(a => !a.startsWith('-')) || 'dist-preview');
const port = Number(process.env.PORT || 4321);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.pdf': 'application/pdf' };
http.createServer(async (req, res) => {
  try { const r = await runFunction(req, root); if (r) { res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer())); return; } } catch (e) { console.error(e); res.writeHead(500).end('Error'); return; }
  let file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  try {
    if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404, { 'content-type': types['.html'] }).end(await readFile(path.join(root, '404.html')).catch(() => 'Not found'));
  }
}).on('error', e => console.log(e.code === 'EADDRINUSE' ? `Port ${port} is already in use, so the preview is probably running.` : e.message)).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port} serving ${root}`));
