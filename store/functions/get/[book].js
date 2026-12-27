// Gives the free book to people who signed up. The link carries the code from their sign-up.
export async function onRequestGet({ request, env, params }) {
  const url = new URL(request.url), book = String(params.book), token = url.searchParams.get('t') || '';
  const back = () => new Response(null, { status: 303, headers: { location: /^[a-z0-9-]+$/.test(book) ? `/products/${book}/#free-copy` : '/', 'cache-control': 'no-store' } });
  if (!/^[0-9a-f-]{36}$/.test(token)) return back();
  let row; try { row = await env.DB.prepare('UPDATE signups SET downloads = downloads + 1 WHERE token = ? AND book = ? RETURNING id').bind(token, book).first(); } catch (e) { console.error('download failed', e?.message); }
  if (!row) return back();
  const file = await env.ASSETS.fetch(new URL(`/gifts/${book}.pdf`, url));
  if (!file.ok) return new Response('The book is missing. Please write to us.', { status: 404 });
  const name = book.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  return new Response(file.body, { headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${name}.pdf"`, 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } });
}
