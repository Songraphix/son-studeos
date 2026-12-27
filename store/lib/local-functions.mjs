// Runs the website's functions on this Mac, with a small test database, so the sign-up can be tried before it goes online.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { here } from './data.mjs';
const data = process.env.DASH_DATA || path.join(here, 'dashboard/data');
let db;
const open = () => { if (!db) { mkdirSync(data, { recursive: true, mode: 0o700 }); db = new DatabaseSync(process.env.SIGNUPS_DB || path.join(data, 'test-signups.sqlite')); } return db; };
const DB = { prepare: sql => { let v = []; const q = { bind: (...a) => (v = a, q), run: async () => open().prepare(sql).run(...v), first: async () => open().prepare(sql).get(...v) ?? null, all: async () => ({ results: open().prepare(sql).all(...v) }) }; return q; } };
const key = () => { try { return JSON.parse(readFileSync(path.join(data, 'private.json'), 'utf8')).key; } catch { return ''; } };
const routes = [[/^\/api\/free-book$/, 'api/free-book.js'], [/^\/api\/signups$/, 'api/signups.js'], [/^\/get\/([^/]+)$/, 'get/[book].js'], [/^\/gifts\//, 'gifts/[[path]].js']];
export async function runFunction(req, root) {
  const url = new URL(req.url, `http://${req.headers.host}`), r = routes.find(([m]) => m.test(url.pathname)); if (!r) return null;
  const parts = []; let size = 0; for await (const c of req) { if ((size += c.length) > 20000) return new Response('Too big.', { status: 413 }); parts.push(c); }
  const f = await import(path.join(here, 'functions', r[1])), run = f[`onRequest${req.method[0]}${req.method.slice(1).toLowerCase()}`] || f.onRequest;
  if (!run) return new Response('Not allowed.', { status: 405 });
  const ASSETS = { fetch: async u => { const p = path.join(root, decodeURIComponent(new URL(u).pathname)); return existsSync(p) ? new Response(readFileSync(p)) : new Response('', { status: 404 }); } };
  return run({ request: new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(parts) }), env: { DB, ASSETS, SIGNUPS_KEY: key() }, params: { book: r[0].exec(url.pathname)[1] } });
}
