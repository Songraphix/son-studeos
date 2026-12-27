// Builds the store as plain HTML.
//   node build.mjs            real site  -> dist/
//   node build.mjs --drafts   preview    -> dist-preview/  (shows drafts, blocked from search)
import { mkdirSync, writeFileSync, rmSync, copyFileSync, cpSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { config, here, loadProducts, imageSize, toWebp } from './lib/data.mjs';
import { kitSymbol } from './lib/kit.mjs';
import { esc, star, shape, starPath, defs, drawnCover, drawnSheet } from './lib/art.mjs';

const drafts = process.argv.includes('--drafts');
const out = path.join(here, drafts ? 'dist-preview' : 'dist');
const products = loadProducts({ drafts });
// The privacy page stays in the preview until "hold" comes out of store.config.json.
const privacy = config.privacy && (drafts || !config.privacy.hold) ? config.privacy : null;
const { founder } = config;
const today = new Date().toISOString().slice(0, 10);
const abs = u => new URL(u, config.siteUrl).href;
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length)));

rmSync(out, { recursive: true, force: true });
mkdirSync(path.join(out, 'assets'), { recursive: true });
cpSync(path.join(here, 'src/fonts'), path.join(out, 'assets/fonts'), { recursive: true });
// Share images only for products on this build, so a draft's title never reaches the real site.
if (existsSync(path.join(here, 'src/og'))) cpSync(path.join(here, 'src/og'), path.join(out, 'og'), { recursive: true, filter: f => !f.endsWith('.png') || ['store', ...products.map(p => p.slug)].includes(path.basename(f, '.png')) });
// Rules for the host, Cloudflare Pages: asset names change with their content, so browsers may keep them for a year.
if (!drafts) writeFileSync(path.join(out, '_headers'), `/assets/*.css
  Cache-Control: public, max-age=31536000, immutable
/assets/*.js
  Cache-Control: public, max-age=31536000, immutable
/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
https://:project.pages.dev/*
  X-Robots-Tag: noindex
https://:version.:project.pages.dev/*
  X-Robots-Tag: noindex
`);
const asset = name => {
  const body = readFileSync(path.join(here, 'src', name));
  const file = name.replace('.', `.${createHash('sha256').update(body).digest('hex').slice(0, 8)}.`);
  writeFileSync(path.join(out, 'assets', file), body);
  return `/assets/${file}`;
};
const css = asset('store.css'), js = asset('store.js');
const [coCss, coJs] = drafts ? [asset('checkout.css'), asset('checkout.js')] : []; // the sample checkout never reaches the real site
writeFileSync(path.join(out, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#0F111D"/><path fill="#ED6C25" d="${starPath(50, 52, 38)}"/></svg>`);

/* ---------- product images ---------- */
for (const p of products) {
  const dir = path.join(out, 'products', p.slug);
  mkdirSync(dir, { recursive: true });
  const place = (file, width, alt) => {
    const src = path.join(p.dir, file), base = file.replace(/\.\w+$/, '');
    let name = `${p.slug}-${base}.webp`;
    if (!toWebp(src, path.join(dir, name), width)) { name = `${p.slug}-${file}`; copyFileSync(src, path.join(dir, name)); }
    const [w, h] = imageSize(path.join(dir, name));
    return { src: p.url + name, w, h, alt };
  };
  p.img = p.cover && place(p.cover, 1000, p.type === 'book' ? `Cover of ${p.title}` : p.title);
  p.shots = p.previews.map((f, i) => place(f, 1200, `${p.title}, preview ${i + 1}`));
  p.mock = p.mockup && place(p.mockup, 1400, `${p.title}, the book by ${founder.name}`);
  p.partShots = p.partFiles.map((f, i) => place(f, 800, `Opening page of part ${i + 1}, ${p.inside?.parts?.[i]?.name || p.title}`));
  if (p.gift && p.status === 'free') { mkdirSync(path.join(out, 'gifts'), { recursive: true }); copyFileSync(path.join(p.dir, p.gift), path.join(out, 'gifts', `${p.slug}.pdf`)); }
  if (p.sample) copyFileSync(path.join(p.dir, p.sample), path.join(dir, 'sample.pdf'));
}

/* ---------- small pieces ---------- */
const money = p => p.price == null ? '' : new Intl.NumberFormat('en-US', { style: 'currency', currency: p.currency, minimumFractionDigits: Number.isInteger(p.price) ? 0 : 2 }).format(p.price);
// Buyers pay on Selar. Its links get "quickcheckout=1", which skips Selar's own product page.
const checkout = p => { if (!/^https:\/\/([\w-]+\.)*selar\.(com|co)\//.test(p.checkoutUrl || '')) return p.checkoutUrl; const u = new URL(p.checkoutUrl); u.searchParams.set('quickcheckout', '1'); return u.href; };
const abroad = p => p.priceUsd ? `Outside Ghana, it costs $${p.priceUsd}` : null;
// Both prices side by side: cedis first, dollars muted. Returns HTML.
const both = p => p.price == null ? '' : `${money(p)}${p.priceUsd ? ` <small class="usd"><span class="sr">or </span>$${p.priceUsd}</small>` : ''}`;
const priceBlock = p => `<p class="price">${both(p)}</p>${p.priceUsd ? '<p class="price-usd">The dollar price is for buyers outside Ghana.</p>' : ''}`;
const payLine = p => p.status !== 'live' ? '' : [abroad(p), "Pay with mobile money or card on Selar's secure page"].filter(Boolean).map(x => `${x}.`).join(' ');
const state = p => p.status === 'free' ? 'Free' : p.status === 'live' ? both(p) : p.status === 'coming-soon' ? (p.price == null ? 'Coming soon' : `Coming soon, ${both(p)}`) : p.price == null ? 'Draft' : `Draft, ${both(p)}`; // HTML
const mail = (subject, body = '') => `mailto:${config.contactEmail}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
// Opens WhatsApp with the message already typed. The buyer still presses send.
const wa = text => `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(text)}`;
const waLink = (text, label) => config.whatsapp ? `<a class="text-link" href="${esc(wa(text))}" target="_blank" rel="noopener">${esc(label)}</a>` : '';
const waShown = config.whatsapp?.replace(/^(233)(\d\d)(\d{3})(\d{4})$/, '+$1 $2 $3 $4');
// Dock icons. One family: 24 grid, round ends, one soft filled area that lights up on the page you are on.
const icon = (soft, line) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><g class="soft">${soft}</g><g class="line">${line}</g></svg>`;
const icons = {
  home: icon('<path d="M4 11.2 12 4l8 7.2V18a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18z"/>', '<path d="M4 11.2 12 4l8 7.2V18a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18z"/><path d="M9.8 20.3V16a2.2 2.2 0 0 1 4.4 0v4.3"/>'),
  book: icon('<path d="M5 6.5A2.5 2.5 0 0 1 7.5 4H19v13H7.5A2.5 2.5 0 0 0 5 19.5z"/>', '<path d="M5 19.2V6.5A2.5 2.5 0 0 1 7.5 4H19v16.5H6.8A1.75 1.75 0 0 1 6.8 17H19"/><path d="M9.5 8.3h5"/>'),
  canva: icon('<circle cx="8.3" cy="8.3" r="4.3"/><rect x="11.5" y="11.5" width="8.5" height="8.5" rx="2.6"/>', '<circle cx="8.3" cy="8.3" r="4.3"/><rect x="11.5" y="11.5" width="8.5" height="8.5" rx="2.6"/><path d="M17.7 4v4.4M15.5 6.2h4.4M4.5 17.8h4"/>'),
  photoshop: icon('<path d="m12 3.8 8.2 4.4-8.2 4.4-8.2-4.4z"/>', '<path d="m12 3.8 8.2 4.4-8.2 4.4-8.2-4.4z"/><path d="m4 12.4 8 4.2 8-4.2M4 16.4l8 4.2 8-4.2"/>'),
  about: icon('<circle cx="12" cy="8.2" r="4"/>', '<circle cx="12" cy="8.2" r="4"/><path d="M4.8 20.2c.6-3.7 3.5-5.7 7.2-5.7s6.6 2 7.2 5.7"/>'),
};
const arrow = `<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const btn = (href, label, cls = '') => `<a class="btn ${cls}" href="${esc(href)}">${esc(label)}${arrow}</a>`;
const img = (i, eager) => `<img src="${i.src}" width="${i.w}" height="${i.h}" alt="${esc(i.alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
const label = p => `${p.cta || (p.type === 'book' ? 'Get the book' : 'Get the templates')}${p.price == null ? '' : `, ${money(p)}`}`;
// In the preview a draft's buttons lead to its offer. The last one has nowhere to go until there is a checkout link.
// A free book goes through its sign-up link once there is one. Until then the button opens a WhatsApp message that is already typed.
const giftText = p => `Hi Joseph, please send me my free copy of ${p.title}.\n\nMy name:\nMy email:\nWhat I do:`;
const gift = p => p.checkoutUrl || (p.gift ? `${p.url}#free-copy` : null) || (config.whatsapp ? wa(giftText(p)) : mail(`My free copy of ${p.title}`, giftText(p)));
const buy = (p, cls = '', last = false) => p.status === 'free' ? btn(gift(p), p.cta || 'Get the free book', cls) : p.status === 'live'
  ? btn(checkout(p), label(p), cls)
  : p.status === 'coming-soon'
    ? btn(mail(p.launch?.subject || `Tell me when ${p.title} is out`, p.launch?.body || `Hi Joseph, please email me when ${p.title} is ready.`), p.launch?.cta || "Tell me when it's out", cls)
    : last ? `<span class="btn ${cls}">${esc(label(p))}${arrow}</span>` : btn('#get', label(p), cls);

// Every product stands on one whole shape, centred. The featured product gets the star.
const formOf = p => p.shape || (p.slug === config.featured ? 'star' : { canva: 'clover', photoshop: 'arch' }[p.type] || 'circle');
const art = (p, o = {}) => `<div class="stand">${shape(o.form || formOf(p))}<div class="lean">${object(p, o)}</div></div>`;
// Many circles, one star. The star follows the pointer.
// Each word in its own span, so a line can move word by word. Spaces stay, so search and screen readers read it as normal text.
// Marks in the text files: *words* keep the font and change colour, ==words== get a highlighter stroke.
const rich = t => esc(t).replace(/==(.+?)==/g, '<mark>$1</mark>').replace(/\*(.+?)\*/g, '<em>$1</em>');
const words = s => { const t = s.replace(/\*([^*]+)\*/g, (m, x) => x.split(' ').map(w => `*${w}*`).join(' ')); const l = t.split(' '); return l.map((w, i) => `<span class="w" style="--i:${i};--n:${l.length}"><span>${rich(w)}</span></span>`).join(' '); };
const row = `<div class="row" aria-hidden="true">${Array(12).fill(`<i>${star()}</i>`).join('')}</div>`;
function object(p, { eager = false, name = false } = {}) {
  if (p.mock) return `<div class="mock"${name ? ` style="view-transition-name:cover-${p.slug}"` : ''}>${img(p.mock, eager)}</div>`;
  const vt = name ? ` style="view-transition-name:cover-${p.slug}"` : '';
  if (p.type === 'book') return `<div class="book"${vt}><div class="book-in"><div class="book-front">${p.img ? img(p.img, eager) : drawnCover(p)}</div><div class="book-pages"></div><div class="book-back"></div></div></div>`;
  const real = [p.img, ...p.shots].filter(Boolean).slice(0, 3);
  const sheets = real.length ? real.map(i => img(i, eager)) : [0, 1, 2].map(i => drawnSheet(i, p));
  return `<div class="sheets n${sheets.length}"${vt}>${sheets.map(s => `<div class="sheet">${s}</div>`).join('')}</div>`;
}

// A product with "colors" brings its own palette. Everything inside .world picks it up.
const skin = p => p.colors ? { cls: ` world${p.colors.pop ? ' pop' : ''}`, css: ` style="${esc(Object.entries({ royal: p.colors.accent, 'accent-2': p.colors.accent2, 'on-accent': p.colors.onAccent, midnight: p.colors.dark, ivory: p.colors.paper, sand: p.colors.mute, sky: p.colors.mute, ...(p.colors.pop && { 'pop-on': p.colors.pop }), ...(p.colors.words && { 'em-on': p.colors.words }) }).map(([k, v]) => `--${k}:${v}`).join(';'))}"` } : { cls: '', css: '' };

/* ---------- schema, made from the same data as the page ---------- */
const orgId = abs('/#studio'), personId = abs('/about/#joseph');
const org = clean({ '@type': 'Organization', '@id': orgId, name: config.studio, url: abs('/'), description: config.description, logo: abs('/favicon.svg'), email: config.contactEmail, founder: { '@id': personId }, address: { '@type': 'PostalAddress', addressLocality: founder.city, addressCountry: 'GH' }, sameAs: config.social });
const person = { '@type': 'Person', '@id': personId, name: founder.name, jobTitle: founder.role, url: abs('/about/'), sameAs: [founder.portfolio] };
const crumbs = list => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(u) })) });
function productSchema(p) {
  const book = p.type === 'book', live = p.status === 'live', free = p.status === 'free';
  const type = live ? (book ? ['Product', 'Book'] : 'Product') : (book ? 'Book' : 'CreativeWork');
  return clean({
    '@type': type, '@id': abs(p.url + '#product'), name: p.title, description: p.oneLiner, url: abs(p.url),
    image: [p.img, ...p.shots].filter(Boolean).map(i => abs(i.src)),
    author: book || !live ? { '@id': personId } : null,
    bookFormat: book ? 'https://schema.org/EBook' : null, isAccessibleForFree: free || null,
    ...(live ? {
      sku: p.slug, category: p.category.label, brand: { '@type': 'Brand', name: config.studio },
      offers: { '@type': 'Offer', url: abs(p.url), price: p.price, priceCurrency: p.currency, availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition', seller: { '@id': orgId } }
    } : {})
  });
}

/* ---------- page shell ---------- */
const cats = config.categories.map(c => ({ ...c, url: `/${c.id}/`, items: products.filter(p => p.type === c.type) }));
const openCats = cats.filter(c => c.items.length);
const pages = [];
function page(url, { title, desc, body, graph = [], head = 'plain', headSkin = { cls: '', css: '' }, paper, ogImage, noindex, section, sample, bare, updated = today }) {
  const link = (href, icon, label, cls = '') => `<a href="${href}"${cls}${href === url ? ' aria-current="page"' : href === section ? ' aria-current="true"' : ''}>${icons[icon]}<span class="name">${label}</span></a>`;
  const nav = link('/', 'home', 'Home', ' class="on-phone"') + openCats.map(c => link(c.url, c.type, esc(c.label).replace(' templates', '<span class="more"> templates</span>'))).join('') + link('/about/', 'about', 'About');
  const og = ogImage && existsSync(path.join(out, ogImage)) ? ogImage : '/og/store.png';
  const hidden = drafts || noindex;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${abs(url)}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(config.name)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${abs(url)}"><meta property="og:image" content="${abs(og)}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0F111D">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/AlanSans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${css}">${bare ? `<link rel="stylesheet" href="${coCss}">` : ''}
<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': [org, person, ...graph] })}</script>
<script type="speculationrules">{"prefetch":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script>
<script src="${js}" defer></script>${bare ? `<script src="${coJs}" defer></script>` : ''}
</head>
<body${paper ? ` style="background:${paper}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
${defs}
${sample ? '<p class="draft-bar">Sample purchase. No money moves, and nothing you type is sent or saved. <a href="/">Leave the sample</a></p>' : drafts ? '<p class="draft-bar">Preview. Draft products show here and stay off the real site. <a href="/sample/book/">Try the sample purchase</a></p>' : ''}
<div class="sky t-${head}${headSkin.cls}"${headSkin.css}></div>
<header class="${bare ? 'calm-top' : 'top'} t-${head}${headSkin.cls}"${headSkin.css}><div class="bar">
  <a class="logo" href="/" aria-label="${esc(config.name)}, home"><span class="mark">${star()}<svg class="ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21.5"/><circle class="done" cx="24" cy="24" r="21.5" pathLength="1"/></svg></span><span class="word">Son Studeos</span></a>
  ${bare ? '<a class="text-link" href="/sample/book/">Back to the book</a>' : `<nav aria-label="Store">${nav}</nav>`}
</div></header>
<main id="main">
${body}
</main>
${bare ? `<footer class="co-foot wrap"><p>${esc(config.name)}, ${esc(founder.city)}</p><a href="/help/">Get help</a></footer>` : `<footer class="foot">
  ${row}
  <div class="foot-in">
    <p class="foot-line">Books and design templates by ${esc(founder.name)}, made in ${esc(founder.city)}.</p>
    <nav aria-label="Footer">${openCats.map(c => `<a href="${c.url}">${esc(c.label)}</a>`).join('')}<a href="/about/">About</a><a href="/facts/">Store facts</a><a href="/help/">Help</a>${privacy ? '<a href="/privacy/">Privacy</a>' : ''}<a href="mailto:${config.contactEmail}">Email us</a>${config.whatsapp ? `<a href="${esc(wa('Hi Joseph, I have a question about the Son Studeos Store.'))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</nav>
  </div>
  <p class="foot-mark" aria-hidden="true">${[...'Son Studeos'].map((c, i) => c === ' ' ? ' ' : `<span class="w" style="--i:${i}">${c}</span>`).join('')}</p>
</footer>`}
</body>
</html>`;
  const text = html.replace(/>([^<]+)</g, (m, t) => `>${t.replace(/(\w)'(\w)/g, '$1’$2')}<`); // real apostrophes in text
  const dir = url.endsWith('.html') ? out : path.join(out, url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(url.endsWith('.html') ? path.join(out, url) : path.join(dir, 'index.html'), text);
  if (!hidden) pages.push([url, updated]);
}

/* ---------- blocks ---------- */
const tile = (p, h) => `<article class="tile t-${p.theme || 'midnight'} k-${p.type}${skin(p).cls}"${skin(p).css}>
  <div class="tile-text">
    <${h} class="tile-title"><a href="${p.url}">${esc(p.title).replace(/\S+-\S+/g, '<span class="nb">$&</span>')}</a></${h}>
    <p>${esc(p.oneLiner)}</p>
    <p class="tile-meta"><span>${esc(p.category.label.replace(/s$/, ''))}</span><span>${state(p)}</span></p>
    <span class="btn small" aria-hidden="true">See ${p.type === 'book' ? 'the book' : 'the templates'}${arrow}</span>
  </div>
  <div class="tile-art">${art(p, { name: true })}</div>
</article>`;
const lead = products.find(p => p.slug === config.featured) || products[0];
const windowArt = { book: art(lead, { eager: true, form: 'circle' }), canva: art({ type: 'canva', title: '', shots: [] }), photoshop: art({ type: 'photoshop', title: '', shots: [] }) };
const bench = c => `<div class="tile bench t-${c.type === 'canva' ? 'sky' : 'midnight'}">
  <div class="tile-text"><h3 class="tile-title">${esc(c.label)}</h3><p>${esc(c.bench)}</p>
  <p><a class="text-link" href="${esc(mail(`Tell me when the ${c.label} are out`))}">Tell me when they're out</a></p></div>
  <div class="tile-art">${windowArt[c.type]}</div>
</div>`;
const wall = (items, benches = [], h = 'h3') => `<div class="wall count-${Math.min(items.length + benches.length, 4)}">${items.map(p => tile(p, h)).join('')}${benches.map(bench).join('')}</div>`;
const faqBlock = (items, title) => items?.length ? `<section class="faq wrap" aria-labelledby="faq-h"><h2 id="faq-h">${esc(title)}</h2><div class="faq-list">${items.map(f => `<details><summary><span>${esc(f.q)}</span>${star()}</summary><p>${esc(f.a)}</p></details>`).join('')}</div></section>` : '';
// The reader's own thought, shown big on the card. The plain list leaves it out.
// Whose idea the chapter explains. Names and book titles only: a photo on a sales page would look like an endorsement.
const credit = x => x.credit ? `<footer class="by"><i aria-hidden="true">${esc(x.credit.who.split(' ').map(w => w[0]).join(''))}</i><span><b>${esc(x.credit.who)}</b><span>${esc(x.credit.idea)}</span></span></footer>` : '';
const creditNote = (t = []) => { return t.length ? `<p class="by-note wrap">This book explains ideas from ${esc(new Intl.ListFormat('en').format(t))} in plain words and points you to their own work. They did not write, sponsor or approve it.</p>` : ''; };
const hook = x => x.hook ? `<p class="hook">“${esc(x.hook)}”</p>` : '';
// What you get. Files get covers, pages from inside the book lie on top of it.
const kitArt = (p, x, i) => {
  if (x.art === 'book') return object(p);
  const shot = /^preview-(\d+)$/.exec(x.art || '')?.[1], page = shot && p.shots[shot - 1];
  const pic = page ? img({ ...page, alt: `Page from ${p.title}: ${x.name}` }) : `<svg viewBox="0 0 600 ${x.file ? 900 : 780}" aria-hidden="true"><use href="#kit-${i}"/></svg>`;
  return x.file ? `<div class="book slim"><div class="book-in"><div class="book-front">${pic}</div><div class="book-pages"></div><div class="book-back"></div></div></div>`
    : `<div class="leaf${page ? ' is-shot' : ''}"><div class="leaf-book">${p.img ? img({ ...p.img, alt: `Cover of ${p.title}` }) : drawnCover(p)}</div><div class="leaf-page">${pic}</div></div>`;
};
const reassure = p => ['coming-soon', 'free'].includes(p.status) ? '' : `${policies.refund ? `<p class="safe">${star()}<span>${esc(policies.refund.short)} <a href="/help/#refund">How refunds work</a></span></p>` : ''}`;
const offer = p => { const items = p.stack?.items || []; let f = 0; return `<section class="offer panel t-royal" id="get"${items.length > 2 ? ' data-kit' : ''}><div class="kit-stage">
  <h2>${words(p.stack?.title || (p.includes?.length ? 'Everything you get' : `Get ${p.title}`))}</h2>
  <div class="ticket"><div class="ticket-main">
  ${items.length ? `<svg width="0" height="0" class="defs" aria-hidden="true">${items.map((x, i) => x.art && x.art !== 'book' && !x.art.startsWith('preview') ? kitSymbol(`kit-${i}`, x, founder.name) : '').join('')}</svg><ol class="kit-list">${items.map((x, i) => `<li class="${x.file ? `k-${f++ % 5}` : 'k-page'}"><div class="kit-art">${shape('circle')}${kitArt(p, x, i)}</div><div class="kit-text">${x.tag ? `<p class="kit-tag">${esc(x.tag)}</p>` : ''}<h3>${esc(x.name).replace(/\S+-\S+/g, '<span class="nb">$&</span>')}</h3><p>${esc(x.text)}</p></div></li>`).join('')}</ol>` : p.includes?.length ? list(p.includes) : `<p>${esc(p.oneLiner)}</p>`}${p.guarantee ? `<p class="promise">${esc(p.guarantee)}</p>` : ''}</div>
  <div class="ticket-stub">${p.status === 'free' ? `<p class="price">Free</p><h3>${esc(p.launch.title)}</h3><p>${esc(p.launch.line)}</p>` : p.status === 'coming-soon' ? `${p.price != null ? `${priceBlock(p)}` : ''}` + (p.launch ? `<h3>${esc(p.launch.title)}</h3><p>${esc(p.launch.line)}</p>` : '') : p.price != null ? `${priceBlock(p)}` : '<p class="price-wait">Price to be set</p>'}${buy({ ...p, price: null }, '', true)}${reassure(p)}${p.status === 'free' && !p.checkoutUrl && !p.gift ? `<p class="ask"><a class="text-link" href="${esc(mail(`My free copy of ${p.title}`, giftText(p)))}">No WhatsApp? Ask by email</a></p>` : config.whatsapp ? `<p class="ask">${waLink(`Hi Joseph, I have a question about ${p.title}.`, 'Ask a question on WhatsApp')}</p>` : ''}${p.status === 'draft' ? '<p class="kit-note">Preview only. The button works once the Selar link is added.</p>' : ''}</div>
  </div></div></section>`; };
// The sign-up form for a free book. It is a plain form, so it works without JavaScript.
const claim = p => p.status !== 'free' || !p.gift || p.checkoutUrl ? '' : `<section class="claim panel t-sky" id="free-copy" tabindex="-1" aria-labelledby="claim-h"><div class="claim-in">
  <div class="claim-say"><h2 id="claim-h">${words(p.claim?.title || 'Get your *free copy*')}</h2><p class="lede">${esc(p.claim?.line || 'Tell Joseph who you are, and the download starts.')}</p></div>
  <form class="claim-form" method="post" action="/api/free-book">
    <p class="claim-bad" id="check-details" role="alert">Please check your name and email, then try again.</p>
    <p class="claim-bad" id="try-again" role="alert">Something went wrong on our side. Please try again${config.whatsapp ? `, or <a href="${esc(wa(giftText(p)))}" target="_blank" rel="noopener">ask on WhatsApp</a>` : ''}.</p>
    <input type="hidden" name="book" value="${p.slug}">
    <label>Your name<input name="name" autocomplete="name" maxlength="120" required></label>
    <label>Your email<input name="email" type="email" inputmode="email" autocomplete="email" maxlength="200" required></label>
    <label><span>WhatsApp number <small>(if you like)</small></span><input name="phone" type="tel" autocomplete="tel" maxlength="40"></label>
    <label class="claim-hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
    <label class="claim-tick"><input type="checkbox" name="tips" value="1"><span>Send me tips and news about new books. I can stop at any time.</span></label>
    <button class="btn" type="submit"><span>Download the book</span>${arrow}</button>
    <p class="claim-note">Joseph keeps your details to know who has the book. He doesn't sell them. To have them deleted, write to <a href="mailto:${config.contactEmail}">${config.contactEmail}</a>.${privacy ? ' <a href="/privacy/">Read the privacy page</a>.' : ''}</p>
  </form>
</div></section>`;
const push = (p, x, cls) => x?.title ? `<section class="${cls} panel"><div><h2>${words(x.title)}</h2><p class="lede">${esc(x.line)}</p>${buy(p)}</div>${cls.includes('close') ? `<div class="close-art">${art(p)}</div>` : ''}</section>` : '';
// Other products stay small here, so this page keeps selling its own.
const mini = p => `<li${skin(p).css} class="mini${skin(p).cls}"><a href="${p.url}"><span class="mini-pic">${p.img ? img({ ...p.img, alt: `Cover of ${p.title}` }) : p.type === 'book' ? drawnCover(p) : drawnSheet(0, p)}</span><span><b>${esc(p.title)}</b><span>${esc(p.when || p.oneLiner)}</span></span>${arrow}</a></li>`;
const divider = `<div class="divider wrap" aria-hidden="true">${star()}</div>`;
const list = (a, f = esc) => `<ul>${a.map(x => `<li>${f(x)}</li>`).join('')}</ul>`;
const { policies } = config;
const policyRows = [['How you pay', 'payment'], ['Delivery', 'delivery'], ['Refunds', 'refund'], ['What you may do with the files', 'licence']].filter(([, k]) => policies[k]);

// Says what is free, as soon as something is.
const gifts = products.filter(p => p.status === 'free');
if (gifts.length) config.faq.splice(2, 0, { q: 'Is anything free?', a: `Yes. ${gifts.map(p => p.title).join(' and ')} is a gift from Joseph. You can get your copy today, and you don't pay anything.` });

/* ---------- home ---------- */
const H = config.home;
const chooser = products.filter(p => p.when);
page('/', {
  title: H.title, desc: H.desc, head: 'midnight', ogImage: '/og/store.png',
  graph: [{ '@type': 'WebSite', '@id': abs('/#site'), name: config.name, url: abs('/'), publisher: { '@id': orgId } },
    { '@type': 'ItemList', name: 'Products', itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.title, url: abs(p.url) })) }],
  body: `
<section class="front"><div class="front-in">
  <div class="front-text">
    <h1 class="open">${words(H.h1)}</h1>
    <p class="lede">${esc(H.lede)}</p>
    ${btn('#products', H.cta)}
  </div>
  ${cats.map(c => `<a class="win win-${c.type} t-${{ book: 'ember', canva: 'sky', photoshop: 'royal' }[c.type]}" href="${c.items.length ? c.url : '#products'}"><div class="win-art">${windowArt[c.type]}</div><div class="win-text"><h2>${esc(c.label)}${arrow}</h2><p>${esc(H.windows[c.type])}</p></div></a>`).join('')}
</div></section>
<section class="shop" id="products" aria-labelledby="shop-h">
  <div class="shop-head wrap"><h2 id="shop-h">${words(H.shopTitle)}</h2><p>${esc(H.shopLine)}</p></div>
  ${wall(products, cats.filter(c => !c.items.length))}
</section>
${chooser.length > 1 ? `<section class="pick" aria-labelledby="pick-h"><h2 id="pick-h" class="wrap">${words(H.chooserTitle)}</h2><ul>${chooser.map(p => `<li class="t-${p.theme}${skin(p).cls}"${skin(p).css}><a href="${p.url}"><span class="pick-say">${esc(p.when)}</span><span class="pick-get">${esc(p.title)}${arrow}</span></a></li>`).join('')}</ul></section>` : ''}
<section class="path panel" aria-labelledby="path-h"><div>
  <h2 id="path-h">${esc(H.stepsTitle)}</h2>
  <ol>${H.steps.map((x, i) => `<li style="--i:${i}"><span class="node${i === 2 ? ' is-star' : ''}">${i === 2 ? star() : ''}<b>${i + 1}</b></span><h3>${esc(x.name)}</h3><p>${esc(x.text)}</p></li>`).join('')}</ol>
</div></section>
<section class="maker panel t-ember"><div class="maker-in">
  <blockquote>${words(`“${H.quote}”`)}</blockquote>
  <div><p>${esc(H.maker)}</p><p><a class="text-link" href="/about/">Read about Joseph and the studio</a></p></div>
</div></section>
${faqBlock(config.faq, 'Before you buy')}`
});

/* ---------- categories ---------- */
for (const c of openCats) { const tone = { book: 'ember', canva: 'sky', photoshop: 'royal' }[c.type]; page(c.url, {
  head: tone,
  title: `${c.title}`.slice(0, 60), desc: `${c.intro}`,
  updated: c.items.map(p => p.updated).sort().at(-1),
  graph: [{ '@type': 'CollectionPage', name: c.title, url: abs(c.url), mainEntity: { '@type': 'ItemList', itemListElement: c.items.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.title, url: abs(p.url) })) } }, crumbs([['Store', '/'], [c.label, c.url]])],
  body: `<section class="cat-head t-${tone}"><div class="wrap"><h1 class="open">${words(c.label)}</h1><p class="lede">${esc(c.intro)}</p></div></section>
${wall(c.items, [], 'h2')}
${faqBlock(config.faq, 'Before you buy')}`
}); }

/* ---------- product pages ---------- */
// The preview also gets a copy of the book page as it would look on sale, to walk through a purchase. It uses the real price once there is one.
const hero = products.find(p => p.slug === config.featured);
const onSale = drafts && hero ? { ...hero, status: 'live', price: hero.price ?? 240, currency: hero.currency || 'GHS', checkoutUrl: '/sample/checkout/', url: '/sample/book/', sampleOf: hero.slug, seoTitle: `Sample sale page: ${hero.title}`, faq: (hero.faq || []).filter(f => !/when can i buy/i.test(f.q)) } : null;
for (const p of [...products, ...(onSale ? [onSale] : [])]) {
  const related = [...products.filter(x => x !== p && x.slug !== p.slug && x.type === p.type), ...products.filter(x => x !== p && x.type !== p.type)].slice(0, 2);
  const parts = p.inside?.parts?.length ? p.inside : null;
  const inside = p.inside?.items?.length ? p.inside : null;
  const chapters = parts ? parts.parts.flatMap(x => x.items) : [];
  const change = p.change?.before?.length && p.change?.after?.length ? p.change : null;
  const reviews = (p.reviews || []).filter(r => r.quote && r.name);
  const faqs = (p.faq || []).filter(f => f.q && f.a);
  const plain = { book: 'Book', canva: 'Canva templates', photoshop: 'Photoshop templates' }[p.type];
  const facts = { ...p.facts, ...(p.status === 'free' ? { Price: 'Free' } : p.status === 'live' ? { Price: money(p) } : p.status === 'coming-soon' ? { Status: 'Coming soon', ...(p.price != null && { Price: money(p) }) } : {}) };
  const full = `${p.title}: ${plain} by ${founder.name}`;
  page(p.url, {
    section: `/${p.category.id}/`, sample: !!p.sampleOf,
    title: p.seoTitle || [full, `${p.title} by ${founder.name}`, p.title].find(t => t.length <= 60) || p.title,
    desc: p.seoDescription || `${p.title}. ${p.oneLiner}`,
    head: p.theme || 'midnight', headSkin: skin(p), paper: related.length ? null : p.colors?.paper, ogImage: `/og/${p.slug}.png`, updated: p.updated,
    graph: [productSchema(p), crumbs([['Store', '/'], [p.category.label, p.category ? `/${p.category.id}/` : '/'], [p.title, p.url]])],
    body: `<div class="page${skin(p).cls}"${skin(p).css}>
<section class="p-hero t-${p.theme || 'midnight'}"><div class="p-hero-in">
  <div class="p-text">
    <p class="crumb"><a href="/">Store</a> / <a href="/${p.category.id}/">${esc(p.category.label)}</a></p>
    <h1 class="open">${words(p.titleMarked || p.title)}</h1>
    <p class="p-head">${rich(p.headline)}</p>
    <p class="lede">${esc(p.oneLiner)}</p>
    <div class="p-act" data-buy>${buy(p)}${p.sample ? `<a class="text-link" href="${p.url}sample.pdf">Read a free sample</a>` : ''}</div>
    ${payLine(p) ? `<p class="fine">${esc(payLine(p))}</p>` : ''}
    ${policies.refund && !['coming-soon', 'free'].includes(p.status) ? `<p class="fine">${esc(policies.refund.short)} <a href="/help/#refund">See how refunds work</a></p>` : ''}
  </div>
  <div class="p-art">${art(p, { eager: true, name: true })}</div>
</div></section>
<dl class="facts wrap">${Object.entries(facts).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${k === 'Price' && p.price != null ? both(p) : esc(v)}</dd></div>`).join('')}</dl>
${claim(p)}
${p.problem?.title && p.problem.body?.length ? `<section class="problem panel"><h2>${words(p.problem.title)}</h2><div>${p.problem.body.map(x => `<p>${rich(x)}</p>`).join('')}</div></section>` : ''}
${inside ? `<section class="deck inside" data-deck><div class="deck-stage wrap"><h2>${words(inside.title || "What's inside")}</h2><ol>${inside.items.map(i => `<li>${hook(i)}<h3>${esc(i.name)}</h3><p>${esc(i.text)}</p>${credit(i)}</li>`).join('')}</ol></div></section>` : ''}
${p.rungs ? `<section class="rungs wrap"><h2>${words(p.rungs.title)}</h2>${p.rungs.line ? `<p class="lede">${esc(p.rungs.line)}</p>` : ''}<ol>${p.rungs.items.map(x => `<li><b>${esc(x.tag)}</b><h3>${esc(x.name)}</h3><p>${esc(x.text)}</p></li>`).join('')}</ol></section>` : ''}
${parts ? `${p.rungs ? divider : ''}<section class="deck parts" data-deck><div class="deck-stage wrap"><h2>${words(parts.title)}</h2>${parts.parts.map((x, i) => `<div class="part"><div class="part-pic">${p.partShots[i] ? img(p.partShots[i]) : ''}</div><div class="part-body"><div class="part-head"><h3>${esc(x.name)}</h3><p class="lede">${esc(x.line)}</p></div><ol>${x.items.map(c => `<li><span>${String(chapters.indexOf(c) + 1).padStart(2, '0')}</span><div>${hook(c)}<h4>${esc(c.name)}</h4><p>${esc(c.text)}</p></div></li>`).join('')}</ol></div></div>`).join('')}</div></section>` : ''}
${p.shots.length ? `<section class="shots panel" aria-label="Preview"><div class="shots-row" tabindex="0" role="group" aria-label="Preview images, scroll sideways">${p.shots.map(s => img(s)).join('')}</div></section>` : ''}
${push(p, p.nudge, 'nudge t-royal')}
${change ? `<section class="change panel"><div class="before"><h2>Before</h2>${list(change.before)}</div><div class="after"><h2>After</h2>${list(change.after, rich)}</div></section>` : ''}
${p.forYou?.length ? `<section class="fit wrap"><div><h2>${words("It's *for you* if you are one of these")}</h2>${`<ul>${p.forYou.map(x => `<li>${star()}${esc(x)}</li>`).join('')}</ul>`}</div>${p.notForYou?.length ? `<div class="not"><h2>${words('*Skip it* if this is you')}</h2>${list(p.notForYou)}</div>` : ''}</section>` : ''}
${p.maker ? `<section class="maker panel t-midnight"><div class="maker-in"><blockquote>${words(p.maker)}</blockquote><div><p>${esc(founder.name)}, ${esc(founder.role.toLowerCase())} in ${esc(founder.city)}.</p><p><a class="text-link" href="/about/">Read about Joseph</a></p></div></div></section>` : ''}
${reviews.length ? `<section class="reviews wrap"><h2>What readers say</h2>${reviews.map(r => `<figure><blockquote>${esc(r.quote)}</blockquote><figcaption>${esc(r.name)}${r.role ? `, ${esc(r.role)}` : ''}</figcaption></figure>`).join('')}</section>` : ''}
${offer(p)}
${p.steps?.length ? `<section class="then wrap"><h2>${words('How you *get it*')}</h2><ol>${p.steps.map((x, i) => `<li><b>${i + 1}</b><h3>${esc(x.name)}</h3><p>${esc(x.text)}</p></li>`).join('')}</ol></section>` : ''}
${!['coming-soon', 'free'].includes(p.status) && policies.payment && policies.delivery && policies.refund ? `<section class="then wrap"><h2>${words('What happens *when you buy*')}</h2><ol>${[['You pay', "Mobile money or card, on Selar's secure page. This store never sees your PIN or card number."], ['Check your email', policies.delivery.short], ['You have 30 days', policies.refund.short]].map(([n, x], i) => `<li><b>${i + 1}</b><h3>${n}</h3><p>${esc(x)}</p></li>`).join('')}</ol></section>` : ''}
${faqBlock(faqs, 'Questions people ask first')}
${push(p, p.close, 'close t-royal')}
${creditNote(p.thinkers)}
</div>
${related.length ? `<section class="related wrap"><h2>Also in the store</h2><ul>${related.map(mini).join('')}</ul></section>` : ''}
${`<div class="sticky${skin(p).cls}"${skin(p).css} data-sticky inert><p><b>${esc(p.title)}</b><span>${p.price == null ? (p.status === 'draft' ? 'Digital book' : state(p)) : both(p)}</span></p>${buy({ ...p, price: null }, 'small')}</div>`}`
  });
}

/* ---------- free book pages ----------
   The sign-up opens this page with a code in the address. The code makes the download link work. */
for (const p of products.filter(p => p.status === 'free' && p.gift && !p.checkoutUrl)) {
  const t = p.thanks || {}, next = products.find(x => x.slug === t.next);
  page(`/free/${p.slug}/`, {
    title: `Your free copy of ${p.title}`.slice(0, 60), desc: `Download your free copy of ${p.title} and see three things to do first.`, noindex: true,
    head: p.theme || 'midnight', headSkin: skin(p), paper: p.colors?.paper,
    body: `<div class="page thanks${skin(p).cls}"${skin(p).css}>
<section class="p-hero t-${p.theme || 'midnight'}"><div class="p-hero-in">
  <div class="p-text">
    <h1 class="open">${words('Here is *your book.*')}</h1>
    <p class="lede" data-got>The download starts by itself. If it doesn't, press the button.</p>
    <div class="p-act"><a class="btn" href="${p.url}#free-copy" data-get="/get/${p.slug}">Download the book${arrow}</a>${waLink(`Hi Joseph, my download of ${p.title} didn't work.`, 'Not working? Tell us on WhatsApp')}</div>
  </div>
  <div class="p-art">${art(p, { eager: true })}</div>
</div></section>
<section class="then wrap"><h2>${words('Three things *to do now*')}</h2><ol>${(t.steps || []).map((x, i) => `<li><b>${i + 1}</b><h3>${esc(x.name)}</h3><p>${esc(x.text)}</p></li>`).join('')}</ol></section>
</div>
${next ? `<div class="page${skin(next).cls}"${skin(next).css}><section class="next" aria-labelledby="next-h"><div class="next-art t-royal">${art(next)}</div><div class="next-text"><p class="kit-tag">What to read next</p><h2 id="next-h">${esc(next.title)}</h2><p class="lede">${esc(t.nextLine || next.oneLiner)}</p><p class="price">${state(next)}</p><div class="p-act"><a class="btn" href="${next.url}">See what's inside${arrow}</a></div></div></section></div>` : ''}`
  });
}

/* ---------- thank-you pages ----------
   Selar sends each buyer here after paying. Hidden from search. Never put a download link here: anyone with the address can open it. */
const thanksUrl = p => `/thank-you/${p.slug}/`;
for (const p of products.filter(p => p.status !== 'free' && (drafts || p.status === 'live'))) {
  const t = p.thanks || {}, open = x => x.slug !== p.slug && (drafts ? !['coming-soon', 'free'].includes(x.status) : x.status === 'live');
  const next = products.find(x => x.slug === t.next && open(x)) || products.find(x => open(x) && x.type === p.type);
  const lost = mail(`I bought ${p.title} but have no email`, `Hi Joseph, I paid for ${p.title} and can't find the email. I paid with this address: `);
  const steps = [['Open the email', `Selar sends ${p.title} to the email address you paid with. Check your spam or promotions folder too.`], ['Save your copy', 'Download it to your phone or computer now, so you always have it.'], ['Start here', t.start || 'Open the first page and read for ten minutes today.']];
  page(thanksUrl(p), {
    title: `Thank you: ${p.title}`.slice(0, 60), desc: `What to do after buying ${p.title}: find your email, save your copy and join the Telegram group.`, noindex: true,
    head: p.theme || 'midnight', headSkin: skin(p), paper: p.colors?.paper,
    body: `<div class="page thanks${skin(p).cls}"${skin(p).css}>
<section class="p-hero t-${p.theme || 'midnight'}"><div class="p-hero-in">
  <div class="p-text">
    <h1 class="open">${words('Thank you. Now *check your email.*')}</h1>
    <p class="lede">Your copy of ${esc(p.title)} comes to the address you paid with.</p>
    <div class="p-act"><a class="text-link" href="${esc(lost)}">No email? Write to us</a>${waLink(`Hi Joseph, I bought ${p.title} but I can't find the email. I paid with this address: `, 'Or use WhatsApp')}</div>
  </div>
  <div class="p-art">${art(p, { eager: true })}</div>
</div></section>
<section class="then wrap"><h2>${words('Three things *to do now*')}</h2><ol>${steps.map(([n, x], i) => `<li><b>${i + 1}</b><h3>${n}</h3><p>${esc(x)}</p></li>`).join('')}</ol></section>
${config.telegram || drafts ? `<section class="nudge panel t-royal"><div><h2>${words('Join the group *on Telegram*')}</h2><p class="lede">Joseph shares resources there, and you hear about new books first.</p>${config.telegram ? btn(config.telegram, 'Join on Telegram') : `<span class="btn">Join on Telegram${arrow}</span>`}</div></section>` : ''}
</div>
${next ? `<div class="page${skin(next).cls}"${skin(next).css}><section class="next" aria-labelledby="next-h"><div class="next-art t-royal">${art(next)}</div><div class="next-text"><p class="kit-tag">Goes well with your book</p><h2 id="next-h">${esc(next.title)}</h2><p class="lede">${esc(t.nextLine || next.oneLiner)}</p>${next.price != null ? `${priceBlock(next)}` : ''}<div class="p-act">${next.status === 'live' ? buy({ ...next, price: null }) : `<span class="btn">${esc(label({ ...next, price: null }))}${arrow}</span>`}<a class="text-link" href="${next.url}">See what's inside</a></div></div></section></div>` : ''}`
  });
}

/* ---------- about, facts, help, 404 ---------- */
page('/about/', {
  title: 'About Son Studeos Store | Joseph Digba, Accra',
  desc: `${config.description} See who makes them.`,
  graph: [{ '@type': 'AboutPage', url: abs('/about/'), mainEntity: { '@id': orgId } }, crumbs([['Store', '/'], ['About', '/about/']])],
  body: `<article class="prose wrap about"><h1>One designer in Accra, making things <em>you can use</em></h1>
<p class="lede">${esc(config.description)}</p>
<h2>Who is Joseph Digba?</h2>
<p>Joseph is a brand strategist and designer. Under the name KraitiveSon he helps experts build a clear brand around what they know. Son Studeos is his agency for branding and design.</p>
<p>His rule for design: “I don't just make things look good. I make the message clearer.”</p>
<p><a class="text-link" href="${founder.portfolio}">See his design work</a></p>
<h2>Why is there a star on everything?</h2>
${row}
<p>Joseph puts a star in every logo he makes for himself. In his words: “I am the star. I shine no matter where I am.” Here it marks the one that stands out in a row of things that look the same.</p>
<h2>What does the store sell?</h2>
<p>Books, Canva templates and Photoshop templates. They are digital, so you download them and nothing is shipped. <a href="/facts/">The store facts page</a> has the full list.</p>
${btn('/#products', 'See the products')}</article>`
});
page('/facts/', {
  title: 'Son Studeos Store Facts: Products, Prices, Contact',
  desc: `Plain facts about Son Studeos Store: what it sells, who runs it, where it is based, product status and prices, and how to get in touch.`,
  graph: [crumbs([['Store', '/'], ['Store facts', '/facts/']])],
  body: `<article class="prose wrap"><h1>Store facts</h1><p class="lede">${esc(config.description)}</p>
<table><caption>About the store</caption><tbody>
${[['Name', config.name], ['Run by', `${founder.name}, ${founder.role.toLowerCase()}`], ['Based in', `${founder.city}, ${founder.country}`], ['Sells', config.categories.map(c => c.label).join(', ')], ['Format', 'Digital downloads'], ['Does not sell', 'Printed books or shipped goods'], ...policyRows.map(([l, k]) => [l, policies[k].short]), ['Email', config.contactEmail], ...(config.whatsapp ? [['WhatsApp', waShown]] : []), ...[['Phone', 'phone'], ['Address', 'address'], ['Legal status', 'status']].filter(([, k]) => config.legal?.[k]).map(([l, k]) => [l, config.legal[k]])].map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}
</tbody></table>
<table><caption>Products</caption><thead><tr><th scope="col">Product</th><th scope="col">Type</th><th scope="col">Price or status</th></tr></thead><tbody>
${products.map(p => `<tr><td><a href="${p.url}">${esc(p.title)}</a></td><td>${esc(p.category.label.replace(/s$/, ''))}</td><td>${state(p)}</td></tr>`).join('')}
</tbody></table><p>Updated <time datetime="${today}">${new Date(today).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time>.</p></article>`
});
page('/help/', {
  title: 'Help with Your Order | Son Studeos Store',
  desc: 'Answers about Son Studeos Store products: what you are buying, which software you need, and how to reach Joseph if something goes wrong.',
  graph: [crumbs([['Store', '/'], ['Help', '/help/']])],
  body: `<article class="prose wrap"><h1>Help</h1><p class="lede">Something not working, or not sure what to buy? Email <a href="mailto:${config.contactEmail}">${config.contactEmail}</a> with the product name.${config.whatsapp ? ` You can also write to ${waShown} on WhatsApp.` : ''}</p>${config.whatsapp ? `<p>${waLink('Hi Joseph, I need help with an order from the Son Studeos Store. The product is: ', 'Get help on WhatsApp')}</p>` : ''}
${policyRows.map(([l, k]) => `<h2 id="${k}">${esc(l)}</h2>${policies[k].full.map(x => `<p>${esc(x)}</p>`).join('')}`).join('')}</article>${faqBlock(config.faq, 'Common questions')}`
});
if (privacy) page('/privacy/', {
  title: 'Privacy | Son Studeos Store',
  desc: 'What Son Studeos Store keeps about you, why we keep it, who else sees it, and how to have your details corrected or deleted.',
  graph: [crumbs([['Store', '/'], ['Privacy', '/privacy/']])],
  body: `<article class="prose wrap"><h1>${words('Your *privacy*')}</h1><p class="lede">${esc(privacy.lede)}</p><p>Updated <time datetime="${privacy.updated}">${new Date(privacy.updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time>.</p>
${privacy.sections.map(s => `<h2>${words(s.title)}</h2>${s.body.map(x => `<p>${esc(x).replaceAll(config.contactEmail, `<a href="mailto:${config.contactEmail}">${config.contactEmail}</a>`)}</p>`).join('')}`).join('')}</article>`
});
page('/404.html', {
  title: 'Page not found | Son Studeos Store', desc: 'This page does not exist. Go back to the store to see the books and templates.', noindex: true, head: 'midnight',
  body: `<section class="hero lost"><div class="hero-in"><div class="hero-text"><h1>This page isn't here.</h1><p class="lede">The link may be old. The products are one tap away.</p>${btn('/#products', 'See the products')}</div></div></section>`
});

/* ---------- search files ---------- */
/* ---------- sample purchase, preview only ----------
   Selar's checkout opens with the book already in the cart, then the buyer lands on our thank-you page.
   Drawn plainly on purpose: it shows the order of things, not Selar's real design. */
if (onSale) {
  const p = onSale, cost = money(p);
  const frame = (label, body) => `<div class="window" role="group" aria-label="${label}"><p class="window-bar"><i></i><i></i><i></i><span>${label}</span></p><div class="sheet-in">${body}</div></div>`;
  const step = (name, title, line, side, win, first) => { const html = `<section class="co-step co-mid" data-step="${name}"${first ? '' : ' hidden'}><div class="co-say"><${first ? 'h1' : 'h2 class="co-h"'} tabindex="-1">${title}</${first ? 'h1' : 'h2'}><p class="lede">${line}</p>${side}</div>${win}</section>`; return first ? html.replace(/<(\/?)h3/g, '<$1h2') : html; };
  const yours = list => `<div class="co-you"><h3>What you set in Selar</h3><ul>${list.map(x => `<li>${star()}${x}</li>`).join('')}</ul></div>`;
  const field = (id, label, type, auto, ph, err) => `<div class="field"><label for="co-${id}">${label}</label><input id="co-${id}" name="${id}" type="${type}" autocomplete="${auto}" placeholder="${ph}" aria-describedby="co-${id}-e"><p class="err" id="co-${id}-e" hidden>${err}</p></div>`;
  const label = "Selar's checkout (sample)";
  page('/sample/checkout/', {
    title: `Sample purchase: ${p.title}`, desc: "A sample of buying the book on Selar, from the buy button to the thank-you page. Nothing here takes money or saves what you type.", sample: true, bare: true, noindex: true,
    head: 'plain', headSkin: skin(p), paper: p.colors?.paper,
    body: `<div class="co${skin(p).cls}"${skin(p).css} data-checkout data-done="${thanksUrl(p)}">
<ol class="co-steps" aria-label="Progress">${['Details', 'Pay', 'Thank you'].map((x, i) => `<li${i ? '' : ' class="now" aria-current="step"'}><span class="dot"><b>${i + 1}</b>${star()}</span>${x}</li>`).join('')}</ol>
${step('details', 'Selar opens', 'The buy button on your store brings the buyer here, with the book already in the cart. This is where you get their details.',
  yours(['Collect the phone number: turn it on', 'The price in cedis, and your own price in dollars', 'The book file']) + '<button class="text-link co-fill" type="button">Fill in sample details for me</button>',
  frame(label, `<form class="co-form" novalidate>${field('name', 'Your name', 'text', 'name', 'Ama Mensah', 'Type your name.')}${field('email', 'Email', 'email', 'email', 'ama@example.com', 'Type your full email, like ama@example.com.')}${field('phone', 'Phone', 'tel', 'tel', '024 123 4567', 'Type a phone number.')}<p class="co-sum-line"><span>${esc(p.title)}</span><b>${cost}</b></p><button class="btn co-pay" type="submit">Review and pay${arrow}</button></form>`), true)}
${step('pay', 'Pay their way', 'Selar handles this part. Your store never sees a card number or a PIN.',
  '<p class="co-fail" role="alert" hidden><b>The payment didn\'t go through.</b> The buyer can try again or pay another way.</p>' + yours([`The redirect link: ${thanksUrl(p)}`, 'The email list this buyer joins']),
  frame(label, `<div class="pp-choose"><fieldset class="ways"><legend>Pay ${cost} with</legend>
    <label class="way"><input type="radio" name="way" value="Mobile money" checked><span><b>Mobile money</b>MTN, Telecel or AT</span></label>
    <label class="way"><input type="radio" name="way" value="Card"><span><b>Card</b>Visa or Mastercard</span></label></fieldset>
    <p class="co-note" data-for="Mobile money">The buyer types their number, then approves the payment on their phone with a PIN.</p><p class="co-note" data-for="Card" hidden>The buyer types their card details here. Their bank may ask for a code.</p>
    <p class="co-wait" role="status" hidden><span class="spin">${star()}</span>Payment received. Taking you back to your store</p>
    <button class="btn co-pay" type="button" data-yes>Pay ${cost}${arrow}</button><button class="text-link" type="button" data-no>Show me a failed payment</button></div>`))}
<noscript><p class="wrap">This sample needs JavaScript.</p></noscript>
</div>`
  });
}

if (drafts) writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
else {
  const bots = ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'Claude-SearchBot', 'Claude-User', 'ClaudeBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended'];
  writeFileSync(path.join(out, 'robots.txt'), `${['*', ...bots].map(b => `User-agent: ${b}`).join('\n')}\nAllow: /\n\nSitemap: ${abs('/sitemap.xml')}\n`);
  writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(([u, d]) => `<url><loc>${abs(u)}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`);
}
console.log(`${path.basename(out)}: ${products.length} products (${products.map(p => `${p.slug} [${p.status}]`).join(', ')}), ${pages.length} indexable pages`);
