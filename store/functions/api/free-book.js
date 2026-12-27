// Saves a sign-up for a free book, then opens the page that starts the download. Runs on Cloudflare Pages.
// It needs one D1 database, bound to this project as DB. The table makes itself.
const table = `CREATE TABLE IF NOT EXISTS signups (id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT NOT NULL UNIQUE, book TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', tips INTEGER NOT NULL DEFAULT 0, downloads INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, UNIQUE (book, email))`;
const text = (form, k, max) => String(form.get(k) ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);

export async function onRequestPost({ request, env }) {
  const here = new URL(request.url), go = to => new Response(null, { status: 303, headers: { location: to, 'cache-control': 'no-store' } });
  const from = request.headers.get('origin');
  if (from && from !== here.origin) return new Response('Not allowed.', { status: 403 });
  if (Number(request.headers.get('content-length')) > 10000) return new Response('Too big.', { status: 413 });
  let form; try { form = await request.formData(); } catch { return new Response('Not a form.', { status: 400 }); }
  const book = text(form, 'book', 80);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(book) || !(await env.ASSETS.fetch(new URL(`/gifts/${book}.pdf`, here))).ok) return new Response('That book is not here.', { status: 404 });
  const name = text(form, 'name', 120), email = text(form, 'email', 200).toLowerCase(), phone = text(form, 'phone', 40), tips = form.get('tips') ? 1 : 0;
  // People never see the "website" box. Only bots fill it in.
  if (form.get('website')) return go(`/products/${book}/`);
  if (!name || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>".]{2,}$/.test(email)) return go(`/products/${book}/#check-details`);
  try {
    await env.DB.prepare(table).run();
    // Signing up again keeps one row per person and gives the same download.
    const row = await env.DB.prepare(`INSERT INTO signups (token, book, name, email, phone, tips, created) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (book, email) DO UPDATE SET phone = CASE WHEN signups.phone = '' THEN excluded.phone ELSE signups.phone END, tips = MAX(signups.tips, excluded.tips) RETURNING token`)
      .bind(crypto.randomUUID(), book, name, email, phone, tips, new Date().toISOString()).first();
    return go(`/free/${book}/?t=${row.token}`);
  } catch (e) { console.error('sign-up failed', e?.message); return go(`/products/${book}/#try-again`); }
}
