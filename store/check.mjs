// Checks both builds and says what is missing before launch.
//   node check.mjs            errors stop you, "before launch" lines are reminders
//   node check.mjs --launch   reminders count as errors too
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { config, here, loadProducts } from './lib/data.mjs';
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((t, v, i) => t + v * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const errors = [], todo = [], launch = process.argv.includes('--launch');
for (const build of ['dist', 'dist-preview']) {
  const root = path.join(here, build);
  if (!existsSync(root)) { errors.push(`${build} is missing. Run the build first.`); continue; }
  const files = readdirSync(root, { recursive: true }).filter(f => f.endsWith('.html'));
  const html = Object.fromEntries(files.map(f => [f, readFileSync(path.join(root, f), 'utf8')]));
  const titles = new Map();
  for (const [f, h] of Object.entries(html)) {
    const bad = m => errors.push(`${build}/${f}: ${m}`);
    const title = h.match(/<title>(.*?)<\/title>/)[1].replace(/&amp;/g, '&'), desc = h.match(/name="description" content="(.*?)"/)[1];
    if (title.length > 60) bad(`title is ${title.length} characters, the limit is 60`);
    if (titles.has(title)) bad(`same title as ${titles.get(title)}`); titles.set(title, f);
    if (desc.length < 60 || desc.length > 165) bad(`description is ${desc.length} characters, aim for 60 to 165`);
    if ((h.match(/<h1[ >]/g) || []).length !== 1) bad('needs exactly one h1');
    const levels = [...h.matchAll(/<h([1-6])[ >]/g)].map(m => +m[1]);
    levels.forEach((l, i) => { if (i && l > levels[i - 1] + 1) bad(`heading jumps from h${levels[i - 1]} to h${l}`); });
    if (/[—–]/.test(h)) bad('has an em or en dash');
    if (/>\s*(undefined|null|NaN)\s*</.test(h) || /="(undefined|null)"/.test(h)) bad('prints an empty value');
    for (const m of h.matchAll(/<img [^>]*>/g)) if (!/ width="\d+" height="\d+" alt="[^"]+"/.test(m[0])) bad('image without size or alt text');
    for (const m of h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) try { JSON.parse(m[1]); } catch { bad('broken schema'); }
    for (const [, u] of h.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      const [p, hash] = u.split('#'); let t = path.join(root, p);
      if (existsSync(t) && statSync(t).isDirectory()) t = path.join(t, 'index.html');
      if (!existsSync(t)) bad(`broken link ${u}`);
      else if (hash && !readFileSync(t, 'utf8').includes(`id="${hash}"`)) bad(`no #${hash} on ${p}`);
    }
    const names = [...h.matchAll(/view-transition-name:([\w-]+)/g)].map(m => m[1]);
    if (new Set(names).size !== names.length) bad('two elements share a transition name');
  }
}
const real = existsSync(path.join(here, 'dist')) ? readdirSync(path.join(here, 'dist'), { recursive: true }).join('\n') : '';
for (const p of loadProducts({ drafts: true })) {
  if (p.status === 'draft') { if (real.includes(p.slug + path.sep)) errors.push(`${p.slug} is a draft but it is in dist`); continue; }
  if (p.hold) { todo.push(`${p.slug}: the page is ready but on hold. Take "hold" out of product.json to put it online`); if (real.includes(p.slug + path.sep)) errors.push(`${p.slug} is on hold but it is in dist`); }
  if (p.gift && p.status !== 'free') errors.push(`${p.slug}: "gift" gives the whole file away, so it only belongs on a free product`);
  if (p.status === 'free') {
    if (!p.gift && !p.checkoutUrl) todo.push(`${p.slug}: no "gift" file, so the button opens WhatsApp`);
    if (p.price != null) errors.push(`${p.slug}: a free product must not have a price`);
    if (!p.launch?.title || !p.launch?.line) errors.push(`${p.slug}: say how people get it in "launch"`);
  }
  if (p.status === 'live') {
    if (!(p.price > 0)) errors.push(`${p.slug}: live products need a price`);
    if (!/^[A-Z]{3}$/.test(p.currency || '')) errors.push(`${p.slug}: live products need a currency, such as USD or GHS`);
    if (!/^https:\/\//.test(p.checkoutUrl || '')) errors.push(`${p.slug}: live products need an https checkout link`);
    if (!/^https:\/\/([\w-]+\.)*selar\.(com|co)\/\w/.test(p.checkoutUrl || '')) errors.push(`${p.slug}: the checkout link should be this product's Selar link`);
    if (!p.priceUsd) todo.push(`${p.slug}: set priceUsd, the dollar price you typed in Selar`);
    for (const k of Object.keys(config.policies)) if (!config.policies[k]) errors.push(`store.config.json: write the ${k} policy before selling ${p.slug}`);
  }
  for (const i of p.inside?.items || []) if (i.credit && !(p.thinkers || []).includes(i.credit.who)) errors.push(`${p.slug}: "${i.credit.who}" is credited on a card but missing from thinkers`);
  if (!p.cover) todo.push(`${p.slug}: add cover.png (the drawn cover is a stand-in)`);
  if (p.colors) for (const k of ['accent', 'accent2', 'onAccent', 'dark', 'paper', 'mute']) if (!/^#[0-9A-F]{6}$/i.test(p.colors[k] || '')) errors.push(`${p.slug}: colors.${k} must be a hex colour such as #D92B2B`);
  if (p.colors && contrast(p.colors.accent, p.colors.onAccent) < 4.5) errors.push(`${p.slug}: onAccent text is hard to read on accent, aim for 4.5:1`);
  if (!p.inside) todo.push(`${p.slug}: page has no "inside" section yet`);
}
if (config.privacy?.hold) todo.push('store.config.json: the privacy page is written but on hold. Take "hold" out to put it online');
for (const k of Object.keys(config.policies)) if (!config.policies[k]) todo.push(`store.config.json: decide the ${k} policy`);
for (const [k, v] of Object.entries(config.policies)) if (v && !(v.short && v.full?.length)) errors.push(`store.config.json: the ${k} policy needs a "short" line and a "full" list`);
for (const [k, l] of [['phone', 'a phone number'], ['address', 'a physical address'], ['status', 'your legal status, such as sole trader or registered company']]) if (!config.legal?.[k] && !(k === 'phone' && config.whatsapp)) todo.push(`store.config.json: add ${l} (Act 772, section 47)`);
if (config.whatsapp && !/^\d{9,15}$/.test(config.whatsapp)) errors.push('store.config.json: write the WhatsApp number with the country code and digits only, such as 233552203162');
if (!config.telegram) todo.push('store.config.json: add the Telegram invite link, or the thank-you page leaves that part out');
else if (!/^https:\/\/t\.me\//.test(config.telegram)) errors.push('store.config.json: the Telegram link should start with https://t.me/');
if (!config.social.length) todo.push('store.config.json: add social profile links');
if (!existsSync(path.join(here, 'src/og/store.png'))) todo.push('run node og.mjs to make share images');
console.log(errors.length ? `ERRORS\n- ${[...new Set(errors)].join('\n- ')}` : 'No errors.');
if (todo.length) console.log(`\nBEFORE LAUNCH\n- ${todo.join('\n- ')}`);
process.exit(errors.length || (launch && todo.length) ? 1 : 0);
