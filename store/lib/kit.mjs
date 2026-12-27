// Drawings for "What you get". A separate file gets a cover of its own. A tool that lives inside a book is drawn as a page, never as a separate thing.
// Every drawing uses the book's own colours, so one set works for every product.
import { esc } from './art.mjs';
const A = 'var(--k-a)', B = 'var(--k-b)', I = 'var(--k-i)', P = 'var(--k-p)'; // main, bright, ink, paper
const t = (x, y, s, size = 34, o = {}) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${o.w || 650}" fill="${o.f || I}"${o.mid ? ' text-anchor="middle"' : ''} letter-spacing="-.5">${esc(s)}</text>`;
const r = (x, y, w, h, f, rx = 18, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${o}/>`;
const line = (d, s = I, w = 10) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const soft = `color-mix(in srgb, ${I} 14%, ${P})`;
const envelope = (x, y, w, f, s) => { const h = w * .62; return `${r(x, y, w, h, f, 12, `stroke="${s}" stroke-width="6"`)}${line(`M${x + 14} ${y + 16}l${w / 2 - 14} ${h * .44}l${w / 2 - 14} ${-h * .44}`, s, 6)}`; };

// Each one fills a 480 by 440 box.
const draw = {
  bridge: () => `${line('M30 300Q240 40 450 300', B, 26)}${[80, 160, 240, 320, 400].map(x => { const u = (x - 30) / 420, y = (1 - u) ** 2 * 300 + 2 * u * (1 - u) * 40 + u * u * 300; return line(`M${x} ${y + 12}V300`, I, 7); }).join('')}${r(0, 300, 480, 26, I, 13)}<circle cx="64" cy="262" r="26" fill="${I}"/><circle cx="416" cy="262" r="26" fill="${B}"/>${line('M20 370q30-24 60 0t60 0t60 0t60 0t60 0t60 0t60 0', A === B ? I : I, 8)}`,
  swap: () => `${r(0, 10, 300, 170, soft, 40)}${line('M50 96c30-70 50 60 76-10s30 70 60 0s30 60 64-20', I, 9)}<path d="M50 170l0 50l50-44z" fill="${soft}"/>${r(150, 230, 330, 170, B, 40)}<path d="M430 390l0 50l-54-46z" fill="${B}"/>${t(315, 334, 'kinda like…', 48, { mid: 1, f: 'var(--k-bi)' })}`,
  mails: ([n]) => { const k = +n; return k > 5 ? Array.from({ length: k }, (_, i) => envelope((i % 2) * 250, Math.floor(i / 2) * 112 - 4, 164, i === k - 1 ? B : P, I) + t((i % 2) * 250 + 178, Math.floor(i / 2) * 112 + 58, String(i + 1), 40)).join('') : Array.from({ length: k }, (_, i) => envelope(i * 62, i * 76, 190, i === k - 1 ? B : soft, I)).join('') + t(330, 40, `${k} days`, 40); },
  flow: l => l.map((x, i) => `${r(0, i * 148, 480, 112, i === 2 ? B : soft, 30)}${t(36, i * 148 + 69, x, 42, i === 2 ? { f: 'var(--k-bi)' } : {})}${i < 2 ? line(`M240 ${i * 148 + 118}v22`, I, 8) : ''}`).join(''),
  call: () => `${r(0, 20, 400, 250, B, 60)}<path d="M70 250v90l90-76z" fill="${B}"/>${t(200, 220, '?', 220, { mid: 1, w: 800, f: 'var(--k-bi)' })}${r(250, 300, 230, 110, I, 40)}${[310, 365, 420].map(x => `<circle cx="${x}" cy="355" r="13" fill="${P}"/>`).join('')}`,
  equation: l => `${l.slice(0, 2).map((x, i) => `${r(i * 250, 0, 230, 180, B, 30)}${line(`M${i * 250 + 115} 100V38m-28 28l28-28l28 28`, 'var(--k-bi)', 11)}${t(i * 250 + 115, 152, x, 29, { mid: 1, f: 'var(--k-bi)' })}`).join('')}${r(0, 206, 480, 12, I, 6)}${l.slice(2).map((x, i) => `${r(i * 250, 244, 230, 180, soft, 30)}${line(`M${i * 250 + 115} 282v62m-28-28l28 28l28-28`, I, 11)}${t(i * 250 + 115, 396, x, 29, { mid: 1 })}`).join('')}`,
  letters: l => { const h = 440 / l.length; return l.map((x, i) => `${r(0, i * h, h - 14, h - 14, i === l.length - 1 ? B : A, 18)}${t((h - 14) / 2, i * h + (h - 14) / 2 + h * .19, x[0], h * .54, { mid: 1, w: 800, f: i === l.length - 1 ? 'var(--k-bi)' : 'var(--k-ai)' })}${x.length > 1 ? t(h + 14, i * h + h / 2 + 5, x, 36) : r(h + 10, i * h + h / 2 - 24, 330 - (i % 2) * 90, 26, soft, 13)}`).join(''); },
  score: l => { const h = 440 / l.length; return l.map((x, i) => `${r(0, i * h, 480, h - 16, soft, 22)}${t(28, i * h + h / 2 + 3, x, 31)}<circle cx="440" cy="${i * h + h / 2 - 8}" r="17" fill="${i % 2 ? P : B}" stroke="${I}" stroke-width="5"/>`).join(''); },
  tiles: l => l.map((x, i) => `${r((i % 2) * 248, Math.floor(i / 2) * 224, 232, 208, [B, soft, soft, A][i], 32)}${t((i % 2) * 248 + 24, Math.floor(i / 2) * 224 + 176, x, 27, { f: ['var(--k-bi)', I, I, 'var(--k-ai)'][i] })}${t((i % 2) * 248 + 24, Math.floor(i / 2) * 224 + 80, String(i + 1), 64, { w: 800, f: ['var(--k-bi)', I, I, 'var(--k-ai)'][i] })}`).join(''),
  wire: l => { const h = 440 / l.length; return l.map((x, i) => `${r(0, i * h, 480, h - 14, i === l.length - 1 ? B : i ? soft : A, 22)}${t(28, i * h + 48, x, 34, { f: i === l.length - 1 ? 'var(--k-bi)' : i ? I : 'var(--k-ai)' })}${h > 120 ? r(28, i * h + 76, 280, 14, 'currentColor', 7, `opacity=".25"`) : ''}`).join(''); },
  road: l => { const h = 440 / l.length; return `${line(`M30 ${h / 2 - 10}V${440 - h / 2 - 10}`, I, 9)}${l.map((x, i) => `<circle cx="30" cy="${i * h + h / 2 - 10}" r="28" fill="${i === l.length - 1 ? B : P}" stroke="${I}" stroke-width="8"/>${t(84, i * h + h / 2 + 2, x, 38)}`).join('')}`; },
  venn: l => `<g style="mix-blend-mode:multiply"><circle cx="160" cy="150" r="140" fill="${B}" opacity=".85"/><circle cx="320" cy="150" r="140" fill="${A}" opacity=".32"/><circle cx="240" cy="290" r="140" fill="${I}" opacity=".22"/></g>${t(92, 122, l[0], 34, { mid: 1 })}${t(388, 122, l[1], 34, { mid: 1 })}${t(240, 376, l[2], 34, { mid: 1 })}${t(240, 212, 'You', 40, { mid: 1, w: 800 })}`,
  clock: l => l.map((x, i) => `${r(0, i * 148, 120 + x * 6, 112, [soft, B, A][i], 30)}${t(28, i * 148 + 74, x, 56, { w: 800, f: [I, 'var(--k-bi)', 'var(--k-ai)'][i] })}${t(100, i * 148 + 72, 'min', 32, { f: [I, 'var(--k-bi)', 'var(--k-ai)'][i] })}`).join(''),
  ladder: l => l.map((x, i) => { const n = l.length, w = 480 / n; return `${r(0, 440 - (i + 1) * (440 / n) + 14, 480 - (n - 1 - i) * 0 - i * 70, 440 / n - 14, i === n - 1 ? B : i ? A : soft, 24)}${t(28, 440 - (i + .5) * (440 / n) + 20, x, 36, { f: i === n - 1 ? 'var(--k-bi)' : i ? 'var(--k-ai)' : I })}`; }).join('')
};
const lines = (s, max) => s.split(' ').reduce((l, w) => { const e = l.at(-1); e && (e + ' ' + w).length <= max ? l[l.length - 1] = e + ' ' + w : l.push(w); return l; }, []);
export const kinds = Object.keys(draw);
// One symbol per item, used by the big picture and its small copy.
export function kitSymbol(id, x, author) {
  const fig = draw[x.art](x.labels || []);
  if (x.file) {
    const l = lines(x.name, 13), size = l.length > 2 ? 72 : 84;
    return `<symbol id="${id}" viewBox="0 0 600 900"><rect width="600" height="900" fill="${P}"/><g font-family="Alan Sans, sans-serif" color="${I}">${t(60, 96, x.tag, 30, { w: 550 })}${l.map((s, i) => `<text x="58" y="${190 + i * size * .98}" font-size="${size}" font-weight="800" fill="${I}" letter-spacing="-3">${esc(s)}</text>`).join('')}<g transform="translate(${l.length > 2 ? 76 : 60} ${l.length > 2 ? 432 : 362}) scale(${l.length > 2 ? .84 : 1})">${fig}</g>${t(60, 856, author, 28, { w: 500 })}</g></symbol>`;
  }
  return `<symbol id="${id}" viewBox="0 0 600 780"><rect width="600" height="780" fill="${P}"/><g font-family="Alan Sans, sans-serif" color="${I}">${lines(x.name, 22).map((s, i) => t(60, 104 + i * 54, s, 50, { w: 800 })).join('')}<g transform="translate(60 232)">${fig}</g>${r(60, 710, 360, 12, soft, 6)}</g></symbol>`;
}
