// Gives Joseph's dashboard the new sign-ups. It answers only to the key saved in Cloudflare as SIGNUPS_KEY.
const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
export async function onRequestGet({ request, env }) {
  const say = (code, body) => new Response(JSON.stringify(body), { status: code, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  const sent = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!env.SIGNUPS_KEY || env.SIGNUPS_KEY.length < 32) return say(503, { error: 'no key yet' });
  const [a, b] = await Promise.all([hash(sent), hash(env.SIGNUPS_KEY)]); let off = 0; for (let i = 0; i < a.length; i++) off |= a[i] ^ b[i];
  if (off) return say(401, { error: 'wrong key' });
  const after = Math.max(0, parseInt(new URL(request.url).searchParams.get('after')) || 0);
  try { return say(200, { rows: (await env.DB.prepare('SELECT id, book, name, email, phone, tips, created FROM signups WHERE id > ? ORDER BY id LIMIT 500').bind(after).all()).results }); }
  catch (e) { return /no such table/i.test(e?.message) ? say(200, { rows: [] }) : say(500, { error: 'could not read' }); }
}
