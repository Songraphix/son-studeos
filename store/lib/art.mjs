// Shapes and drawn covers. A drawn cover is used only until the real cover image is added.
const TAU = Math.PI * 2;
export const esc = (s = '') => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Soft five-point star, the studio's signature shape.
export function starPath(cx = 50, cy = 50, R = 50, n = 90) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = R * (0.56 + 0.44 * Math.pow((1 + Math.cos(5 * a)) / 2, 1.25));
    p.push(`${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`);
  }
  return `M${p.join('L')}Z`;
}
export const star = (cls = '') => `<svg class="star ${cls}" viewBox="0 0 100 100" aria-hidden="true"><use href="#star"/></svg>`;
export const defs = `<svg width="0" height="0" class="defs" aria-hidden="true"><symbol id="star" viewBox="0 0 100 100"><path fill="currentColor" d="${starPath(50, 50, 50, 240)}"/></symbol></svg>`;

// The shape family. Always whole, always centred behind a product, never a lone cut corner.
const forms = {
  star: `<path d="${starPath(50, 50, 50, 240)}"/>`,
  circle: '<circle cx="50" cy="50" r="48"/>',
  clover: '<circle cx="31" cy="31" r="28"/><circle cx="69" cy="31" r="28"/><circle cx="31" cy="69" r="28"/><circle cx="69" cy="69" r="28"/>',
  arch: '<path d="M10 90V44a40 40 0 0 1 80 0V90a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8Z"/>'
};
export const shape = k => `<svg class="shape s-${k}" viewBox="0 0 100 100" aria-hidden="true"><g fill="currentColor">${forms[k] || forms.circle}</g></svg>`;

const wrap = (text, max) => text.split(' ').reduce((l, w) => {
  const last = l[l.length - 1];
  if (last && (last + ' ' + w).length <= max) l[l.length - 1] = last + ' ' + w; else l.push(w);
  return l;
}, []);

const C = { royal: '#0F45DA', midnight: '#0F111D', sky: '#CDE4FF', ivory: '#F6F2EA', electric: '#0176FD', sand: '#E9E2D4', ember: '#ED6C25' };
const patterns = {
  // Many the same, one that is not.
  star(ink, hot) {
    let s = '';
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) {
      const cx = 60 + x * 96, cy = 400 + y * 96;
      s += x === 4 && y === 1 ? `<path d="${starPath(cx, cy, 62)}" fill="${hot}"/>` : `<circle cx="${cx}" cy="${cy}" r="30" fill="${ink}"/>`;
    }
    return s;
  },
  // Two people meeting: arcs that turn toward each other.
  arcs(ink, hot) {
    let s = '';
    [260, 205, 150, 95].forEach((r, i) => { s += `<circle cx="0" cy="620" r="${r}" fill="none" stroke="${ink}" stroke-width="28"/><circle cx="600" cy="620" r="${r}" fill="none" stroke="${i === 3 ? hot : ink}" stroke-width="28"/>`; });
    return s;
  },
  // A stack that grows.
  stack(ink, hot) {
    return [0, 1, 2, 3, 4].map(i => `<path d="M${i * 120} 900V${780 - i * 92}a60 60 0 0 1 120 0V900Z" fill="${i === 4 ? hot : ink}" opacity="${i === 4 ? 1 : 0.35 + i * 0.16}"/>`).join('');
  },
  // One person, one base.
  sun(ink, hot) {
    return `<path d="M40 900a260 260 0 0 1 520 0Z" fill="${ink}"/><path d="M130 900a170 170 0 0 1 340 0Z" fill="${hot}"/><circle cx="300" cy="520" r="74" fill="${ink}"/>`;
  }
};
export function drawnCover(p) {
  const a = { bg: 'midnight', ink: 'royal', hot: 'sky', text: 'ivory', pattern: 'star', ...p.art };
  const lines = wrap(p.title, 13), size = lines.length > 3 ? 66 : 80;
  return `<svg class="cover-art" viewBox="0 0 600 900" role="img" aria-label="Draft cover for ${esc(p.title)}"><rect width="600" height="900" fill="${C[a.bg]}"/>${patterns[a.pattern](C[a.ink], C[a.hot])}<g fill="${C[a.text]}" font-family="Alan Sans, sans-serif"><g font-weight="700" font-size="${size}" letter-spacing="-2.5">${lines.map((l, i) => `<text x="44" y="${108 + i * size * 0.98}">${esc(l)}</text>`).join('')}</g></g></svg>`;
}
// Drawn sheets stand in for template previews: one layout, a different shape on each.
export function drawnSheet(i) {
  const [bg, a, b, k] = [['electric', 'sky', 'ivory', 'circle'], ['ivory', 'ember', 'midnight', 'arch'], ['ember', 'midnight', 'ivory', 'star']][i % 3].map(k => C[k] || k);
  return `<svg class="sheet-art" viewBox="0 0 500 625" aria-hidden="true"><rect width="500" height="625" fill="${bg}"/><g transform="translate(80 50) scale(3.4)" fill="${a}">${forms[k]}</g><g fill="${b}"><rect x="80" y="456" width="340" height="38" rx="19"/><rect x="150" y="520" width="200" height="20" rx="10"/></g></svg>`;
}
