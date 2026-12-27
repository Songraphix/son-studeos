// Reads store.config.json and every folder in "Digital Products/".
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
export const here = path.resolve(import.meta.dirname, '..');
export const productsDir = process.env.PRODUCTS_DIR || [path.resolve(here, '../products'), path.resolve(here, '../../../Digital Products')].find(d => existsSync(d)); // the website repo first, then KraitiveOS
export const config = JSON.parse(readFileSync(path.join(here, 'store.config.json'), 'utf8'));

const IMG = /\.(png|jpe?g|webp)$/i;
const find = (files, name) => files.find(f => IMG.test(f) && f.replace(IMG, '') === name);

export function loadProducts({ drafts = false } = {}) {
  return readdirSync(productsDir, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.'))
    .filter(d => existsSync(path.join(productsDir, d.name, 'product.json')))
    .map(d => {
      const dir = path.join(productsDir, d.name);
      let p;
      try { p = JSON.parse(readFileSync(path.join(dir, 'product.json'), 'utf8')); }
      catch (e) { throw new Error(`${d.name}/product.json is not valid JSON: ${e.message}`); }
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.name)) throw new Error(`Folder "${d.name}" must use lowercase letters, numbers and hyphens.`);
      const files = readdirSync(dir);
      const category = config.categories.find(c => c.type === p.type);
      if (!category) throw new Error(`${d.name}: type "${p.type}" is not in store.config.json`);
      return {
        // "soon" swaps in wording for a book that isn't on sale yet. "priceHidden" keeps its price in the preview only.
        ...p, ...(p.status === 'coming-soon' ? p.soon : {}), faq: (p.faq || []).filter(f => p.status !== 'live' || !/when can i buy/i.test(f.q)), ...(p.priceHidden && !drafts && p.status !== 'live' ? { price: null, priceUsd: null } : {}), slug: d.name, dir, category, url: `/products/${d.name}/`,
        cover: find(files, 'cover'),
        mockup: find(files, 'mockup'),
        partFiles: files.filter(f => /^part-\d+\./.test(f) && IMG.test(f)).sort((a, b) => parseInt(a.slice(5)) - parseInt(b.slice(5))),
        previews: files.filter(f => /^preview-\d+\./.test(f) && IMG.test(f)).sort((a, b) => parseInt(a.slice(8)) - parseInt(b.slice(8))),
        gift: p.gift && existsSync(path.join(dir, p.gift)) ? p.gift : null, // the free book itself, given after a sign-up
        sample: files.includes('sample.pdf') ? 'sample.pdf' : null,
        // Newest edit of anything shown on the page.
        updated: p.updated || new Date(Math.max(...files.filter(f => f === 'product.json' || f === 'sample.pdf' || IMG.test(f)).map(f => statSync(path.join(dir, f)).mtimeMs))).toISOString().slice(0, 10)
      };
    })
    .filter(p => drafts || (!p.hold && ['live', 'free', 'coming-soon'].includes(p.status))) // "hold": true keeps a finished page in the preview only
    .sort((a, b) => (b.slug === config.featured) - (a.slug === config.featured)
      || ['live', 'free', 'coming-soon', 'draft'].indexOf(a.status) - ['live', 'free', 'coming-soon', 'draft'].indexOf(b.status)
      || a.title.localeCompare(b.title));
}

export function imageSize(file) {
  const b = readFileSync(file);
  if (b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('ascii', 8, 12) === 'WEBP') {
    const k = b.toString('ascii', 12, 16);
    if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (k === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  for (let i = 2; i < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error(`Cannot read image size: ${file}`);
}

// Shrinks to WebP when cwebp is installed, otherwise the caller copies the original.
export function toWebp(src, out, width) {
  try {
    const [w] = imageSize(src);
    execFileSync('cwebp', ['-quiet', '-q', '82', ...(w > width ? ['-resize', String(width), '0'] : []), src, '-o', out]);
    return true;
  } catch { return false; }
}
