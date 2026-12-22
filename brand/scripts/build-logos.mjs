// Builds every Gamiq logo variant from one set of geometry (no live fonts: the wordmark is Geist outlines from wordmark.json).
// Output: brand/logo/*.svg, mirrored to static/shared/ (stable contract names) and static/panel-ui/public/icon.svg.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const out = (p, s) => { mkdirSync(dirname(resolve(root, p)), { recursive: true }); writeFileSync(resolve(root, p), s); };
const WM = JSON.parse(readFileSync(resolve(here, 'wordmark.json'), 'utf8'));

export const C = { black: '#050505', charcoal: '#0B0D10', graphite: '#12161B', border: '#2A313A', grey: '#969DA7', off: '#F4F5F6', white: '#FFFFFF' };
const f = (n) => +n.toFixed(2);

// ---------- symbol geometry, drawn on a 100 x 86 design grid ----------
// A hexagonal G folded from one ribbon: the top arm ends in a slanted cut, the lower arm folds forward
// and its inner edge cuts a play triangle out of the counter.
// Each point: [x, y, corner radius].
const OUTER = [
  [96, 0, 1.2],    // top arm, slanted end (top)
  [34, 0, 10],     // top-left shoulder
  [0, 46, 9],      // left vertex
  [31, 86, 10],    // bottom-left
  [56, 86, 8],     // bottom, start of the rising arm
  [100, 52, 5],    // right tip
  [57, 28, 0.8],   // play triangle, top
  [57, 56.6, 0.8], // play triangle, foot of the vertical edge
  [50, 62, 1.5],   // ribbon inner edge
  [18, 62, 1.5],   // inner bottom-left
  [41, 19, 4],     // inner top-left
  [83, 19, 6],     // top arm, slanted end (bottom)
];
// Cuts (negative space). FOLD separates the folded lower arm from the stem; PLAY frees the triangle.
const FOLD = [[6, 62], [50, 62]];
const PLAY = [[50, 62], [80.4, 38.9]];

function roundPoly(pts) {
  const n = pts.length, seg = [];
  for (let i = 0; i < n; i++) {
    const [px, py, r] = pts[i], [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n];
    const la = Math.hypot(ax - px, ay - py), lb = Math.hypot(bx - px, by - py);
    const u = [(ax - px) / la, (ay - py) / la], v = [(bx - px) / lb, (by - py) / lb];
    const th = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    const d = Math.min(r / Math.tan(th / 2), la / 2, lb / 2), rr = d * Math.tan(th / 2);
    const s = [px + u[0] * d, py + u[1] * d], e = [px + v[0] * d, py + v[1] * d];
    const cross = (px - ax) * (by - py) - (py - ay) * (bx - px);
    seg.push({ s, e, rr, sweep: cross > 0 ? 1 : 0 });
  }
  let p = `M${f(seg[0].e[0])} ${f(seg[0].e[1])}`;
  for (let i = 1; i <= n; i++) { const g = seg[i % n]; p += `L${f(g.s[0])} ${f(g.s[1])}`; if (g.rr > 0.05) p += `A${f(g.rr)} ${f(g.rr)} 0 0 ${g.sweep} ${f(g.e[0])} ${f(g.e[1])}`; }
  return p + 'Z';
}
const OUTLINE = roundPoly(OUTER);
const line = (pts) => 'M' + pts.map(([x, y]) => `${x} ${y}`).join('L');

// Places the 100 x 86 design centred on a 96 x 96 square; `k` is the share of the square it fills.
const place = (k) => { const s = (96 * k) / 100; return `translate(${f(48 - 50 * s)} ${f(48 - 43 * s)}) scale(${f(s * 1000) / 1000})`; };

let uid = 0;
// c = { a: stem and top arm, b: folded lower arm, t: play triangle }. Full detail at 32 px and up; `small` drops the fold cut and widens the play cut.
function symbol(c, { k = 0.92, small = false } = {}) {
  const id = `gq${++uid}`, gap = small ? 5 : 2.6;
  const cuts = small ? `<path d="${line(PLAY)}" stroke-width="${gap}"/>` : `<path d="${line(FOLD)}" stroke-width="${gap}"/><path d="${line(PLAY)}" stroke-width="${gap}"/>`;
  // Tonal pieces are clipped from the outline: lower arm = below the fold line, triangle = between the play cut and the vertical edge.
  const lower = `M-10 62L50 62L${f(50 + 60 * 0.7727)} ${f(62 - 60)}L120 ${f(62 - 60)}L120 120L-10 120Z`;
  const tri = 'M57 20L57 62L50 62L82 37.4L82 20Z';
  const two = c.a !== c.b || c.a !== c.t;
  return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="110"><rect x="-10" y="-10" width="120" height="110" fill="#fff"/><g fill="none" stroke="#000" stroke-linecap="butt">${cuts}</g></mask>${two ? `<clipPath id="${id}o"><path d="${OUTLINE}"/></clipPath>` : ''}</defs>
<g transform="${place(k)}" mask="url(#${id})">${two
    ? `<path d="${OUTLINE}" fill="${c.a}"/><g clip-path="url(#${id}o)"><path d="${lower}" fill="${c.b}"/><path d="${tri}" fill="${c.t}"/></g>`
    : `<path d="${OUTLINE}" fill="${c.a}"/>`}</g>`;
}

const svg = (w, h, body, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="t">\n<title id="t">${title}</title>\n${body}\n</svg>\n`;

// ---------- wordmark: Geist SemiBold "GamÄ±q" with an angled tittle echoing the symbol's slanted cut ----------
const WCAP = 36, WK = WCAP / 71;
const wordW = WM.word.width * WK;
const I = WM.word.i;
const tittle = `M${f(I.x0)} -59L${f(I.x1)} -59L${f(I.x1 + 6)} -75L${f(I.x0 + 6)} -75Z`;
const word = (fill) => `<path transform="scale(${f(WK * 1000) / 1000})" d="${WM.word.d}${tittle}" fill="${fill}"/>`;

const TONE = {
  dark: { a: C.white, b: '#C9CDD2', t: '#E4E6E9', word: C.white, rule: C.border },       // primary: on #050505..#191F26
  light: { a: C.black, b: '#3A414A', t: '#20252B', word: C.black, rule: '#D2D7DC' },     // on #FFFFFF..#ECEEF0
  white: { a: C.white, b: C.white, t: C.white, word: C.white, rule: C.white },
  black: { a: C.black, b: C.black, t: C.black, word: C.black, rule: C.black },
  mono: { a: 'currentColor', b: 'currentColor', t: 'currentColor', word: 'currentColor', rule: 'currentColor' },
};

// Horizontal lockup: symbol | hairline | wordmark (proportions from the master artwork).
const PAD = 2, G1 = 16, G2 = 18;
function lockup(c, title) {
  const x1 = PAD + 96 + G1, x2 = x1 + 1.5 + G2, w = x2 + wordW + PAD;
  return svg(f(w), 96, `<g transform="translate(${PAD} 0)">${symbol(c)}</g>
<rect x="${x1}" y="26" width="1.5" height="44" fill="${c.rule}"${c.rule === c.word ? ' opacity=".35"' : ''}/>
<g transform="translate(${f(x2)} ${48 + WCAP / 2})">${word(c.word)}</g>`, title);
}
const wordmark = (c) => svg(f(wordW + 4), 56, `<g transform="translate(2 ${28 + WCAP / 2 + 3})">${word(c.word)}</g>`, 'Gamiq');
const mark = (c, o) => svg(96, 96, symbol(c, o), 'Gamiq');
const tile = (o, title = 'Gamiq') => svg(96, 96, `<rect width="96" height="96" rx="22" fill="${C.black}"/>
<rect x=".75" y=".75" width="94.5" height="94.5" rx="21.25" fill="none" stroke="${C.border}" stroke-width="1.5"/>
${symbol(TONE.white, o)}`, title);

const files = {
  'gamiq-logo-primary.svg': lockup(TONE.dark, 'Gamiq'),
  'gamiq-logo-primary-light.svg': lockup(TONE.light, 'Gamiq'),
  'gamiq-logo-white.svg': lockup(TONE.white, 'Gamiq'),
  'gamiq-logo-black.svg': lockup(TONE.black, 'Gamiq'),
  'gamiq-logo-mono.svg': lockup(TONE.mono, 'Gamiq'),
  'gamiq-symbol.svg': mark(TONE.dark),
  'gamiq-symbol-light.svg': mark(TONE.light),
  'gamiq-symbol-white.svg': mark(TONE.white),
  'gamiq-symbol-black.svg': mark(TONE.black),
  'gamiq-symbol-mono.svg': mark(TONE.mono),
  'gamiq-symbol-small.svg': mark(TONE.mono, { k: 0.96, small: true }),
  'gamiq-symbol-small-white.svg': mark(TONE.white, { k: 0.96, small: true }),
  'gamiq-symbol-small-black.svg': mark(TONE.black, { k: 0.96, small: true }),
  'gamiq-wordmark.svg': wordmark(TONE.white),
  'gamiq-wordmark-black.svg': wordmark(TONE.black),
  'gamiq-app-icon.svg': tile({ k: 0.66 }),
  'gamiq-favicon.svg': tile({ k: 0.84, small: true }),
};
for (const [n, s] of Object.entries(files)) out(`brand/logo/${n}`, s);

// Mirror to static/shared under the stable contract names the apps import.
const shared = {
  'logo.svg': files['gamiq-logo-primary-light.svg'],
  'logo-dark.svg': files['gamiq-logo-primary.svg'],
  'logo-mono.svg': files['gamiq-logo-mono.svg'],
  'logo-primary.svg': files['gamiq-logo-primary-light.svg'],
  'logo-primary-dark.svg': files['gamiq-logo-primary.svg'],
  'logo-mark.svg': files['gamiq-symbol-light.svg'],
  'logo-mark-dark.svg': files['gamiq-symbol.svg'],
  'logo-mark-mono.svg': files['gamiq-symbol-mono.svg'],
  'logo-mark-white.svg': files['gamiq-symbol-white.svg'],
  'logo-mark-small.svg': files['gamiq-symbol-small.svg'],
  'logo-mark-tile.svg': files['gamiq-app-icon.svg'],
  'wordmark.svg': files['gamiq-wordmark.svg'],
  'wordmark-black.svg': files['gamiq-wordmark-black.svg'],
  'favicon.svg': files['gamiq-favicon.svg'],
};
for (const [n, s] of Object.entries(shared)) out(`static/shared/${n}`, s);
out('static/panel-ui/public/icon.svg', files['gamiq-app-icon.svg']);
console.log('logos written:', Object.keys(files).length, '+', Object.keys(shared).length, 'mirrors');
