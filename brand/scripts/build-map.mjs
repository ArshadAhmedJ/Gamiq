// Draws the Harbor District level map (2000x1200) in a light and a dark palette.
// World -> pixel: u = 2x, v = 1200 - 2y. Landmarks sit at the exact pixels below.
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = resolve(root, 'static/map-ui/public/maps');

const LM = { bridge: [1000, 600], market: [500, 340], tunnel: [1660, 920], docks: [300, 980], lighthouse: [1860, 160] };

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(0x4a52b0);
const f = (n) => +n.toFixed(1);

// Catmull-Rom spline through points -> cubic bezier path
function spline(pts, closed = false) {
  const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${f(p[1][0])} ${f(p[1][1])}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
const poly = (pts) => `M${pts.map((q) => `${f(q[0])} ${f(q[1])}`).join('L')}Z`;

// ---------- geometry ----------
const riverC = [[985, -20], [1030, 150], [1000, 330], [985, 470], [1000, 600], [1012, 760], [990, 930], [1000, 1100]];
const riverHW = [48, 56, 62, 58, 60, 62, 70, 90];
const riverL = riverC.map((c, i) => [c[0] - riverHW[i], c[1]]);
const riverR = riverC.map((c, i) => [c[0] + riverHW[i], c[1]]);
const riverPath = spline(riverL) + 'L' + spline([...riverR].reverse()).slice(1) + 'Z';
const riverHalfAt = (v) => { for (let i = 0; i < riverC.length - 1; i++) if (v >= riverC[i][1] && v <= riverC[i + 1][1]) { const t = (v - riverC[i][1]) / (riverC[i + 1][1] - riverC[i][1]); return [riverC[i][0] + (riverC[i + 1][0] - riverC[i][0]) * t, riverHW[i] + (riverHW[i + 1] - riverHW[i]) * t]; } return [1000, 60]; };

const shore = [[-20, 1090], [200, 1074], [420, 1070], [620, 1092], [820, 1074], [1000, 1102], [1200, 1084], [1450, 1106], [1700, 1090], [2020, 1100]];
const shoreV = (u) => { for (let i = 0; i < shore.length - 1; i++) if (u >= shore[i][0] && u <= shore[i + 1][0]) { const t = (u - shore[i][0]) / (shore[i + 1][0] - shore[i][0]); return shore[i][1] + (shore[i + 1][1] - shore[i][1]) * t; } return 1090; };
const seaPath = spline(shore) + 'L2020 1220L-20 1220Z';
const neWater = 'M1936 -20L2020 -20L2020 440C1980 370 1952 320 1948 250C1944 150 1948 60 1936 -20Z';

const hill = [[1640, 1110], [1628, 1010], [1642, 940], [1625, 860], [1668, 770], [1770, 722], [1890, 738], [1990, 770], [2030, 800], [2030, 1110]];
const hillC = [1860, 930];
const scaleAbout = (pts, k) => pts.map((q) => [hillC[0] + (q[0] - hillC[0]) * k, hillC[1] + (q[1] - hillC[1]) * k]);
const inPoly = (pt, pg) => { let c = false; for (let i = 0, j = pg.length - 1; i < pg.length; j = i++) { const [xi, yi] = pg[i], [xj, yj] = pg[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };

const paths = {
  main: [
    [[300, 980], [312, 860], [362, 742], [430, 612], [478, 500], [492, 440]],
    [[668, 372], [760, 452], [856, 556], [900, 600]],
    [[1100, 600], [1200, 612], [1330, 684], [1450, 818], [1556, 898], [1640, 920]],
    [[1230, 616], [1300, 540], [1420, 432], [1560, 330], [1700, 244], [1830, 178], [1860, 160]],
  ],
  minor: [
    [[332, 340], [200, 380], [90, 452], [-20, 480]],
    [[500, 232], [516, 110], [556, -20]],
    [[300, 980], [150, 960], [60, 930]],
    [[1100, 600], [1160, 500], [1220, 400], [1210, 250], [1240, 120], [1236, -20]],
    [[300, 1020], [560, 1034], [780, 1022]],
  ],
};

// buildings: [x, y, w, h, tone]
const B = [
  // north of plaza
  [352, 128, 90, 70, 0], [454, 140, 64, 58, 1], [532, 126, 78, 74, 2], [624, 144, 66, 56, 0],
  // west of plaza
  [236, 262, 62, 56, 1], [226, 332, 74, 50, 2], [244, 396, 58, 52, 0],
  // east of plaza
  [712, 250, 64, 64, 2], [722, 328, 56, 46, 0], [706, 392, 70, 52, 1],
  // south of plaza
  [352, 478, 70, 54, 2], [596, 480, 78, 56, 1],
  // river-side houses, north-west bank
  [780, 70, 60, 54, 1], [850, 110, 54, 48, 2], [770, 190, 64, 52, 0], [846, 250, 56, 52, 1], [776, 316, 62, 50, 2],
  // docks warehouses
  [100, 846, 130, 70, 1], [262, 836, 96, 60, 0], [380, 840, 120, 64, 2],
  // east of bridge
  [1140, 676, 74, 54, 0], [1232, 700, 60, 48, 1], [1170, 760, 70, 52, 2],
  // quay offices
  [500, 940, 70, 56, 0], [586, 952, 60, 52, 1],
  // south of river
  [1070, 790, 62, 50, 2], [1160, 860, 74, 54, 0],
];
const tones = ['b0', 'b1', 'b2'];

// ---------- avoid tests for scatter (trees) ----------
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const nearPath = (p, m) => [...paths.main, ...paths.minor].some((pl) => pl.some((_, i) => i < pl.length - 1 && segDist(p, pl[i], pl[i + 1]) < m));
function blocked(p) {
  const [u, v] = p;
  if (u < 14 || u > 1986 || v < 14 || v > 1186) return true;
  if (v > shoreV(u) - 26) return true;
  if (u > 1890 && v < 470) return true;
  const [rc, hw] = riverHalfAt(v); if (Math.abs(u - rc) < hw + 26) return true;
  if (nearPath(p, 44)) return true;
  if (u > 322 && u < 678 && v > 222 && v < 458) return true;
  if (B.some(([x, y, w, h]) => u > x - 18 && u < x + w + 18 && v > y - 18 && v < y + h + 18)) return true;
  if (u > 80 && u < 500 && v > 905 && v < 1085) return true;
  if (Math.hypot(u - 160, (v - 140) * 1.9) < 130) return true;           // pond
  if (Math.hypot(u - 1860, v - 160) < 70) return true;                   // lighthouse
  if (inPoly(p, scaleAbout(hill, 1.04))) return true;
  if (Math.abs(u - 1000) < 150 && Math.abs(v - 600) < 70) return true;
  return false;
}
const trees = [];
function scatter(n, x0, y0, x1, y1, rmin, rmax) {
  let placed = 0, tries = 0;
  while (placed < n && tries < n * 14) { tries++; const p = [x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0)]; if (blocked(p)) continue; if (trees.some((q) => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 < 17 * 17)) continue; trees.push([f(p[0]), f(p[1]), f(rmin + rnd() * (rmax - rmin)), rnd() < 0.5 ? 1 : 2]); placed++; }
}
scatter(150, 20, 20, 330, 300, 8, 15);          // park
scatter(240, 1200, 40, 1900, 540, 9, 17);       // north-east forest
scatter(60, 700, 30, 930, 420, 8, 13);
scatter(50, 60, 520, 420, 880, 8, 13);
scatter(70, 560, 720, 940, 1040, 8, 14);
scatter(55, 1140, 780, 1560, 1050, 8, 14);
scatter(40, 1100, 640, 1500, 780, 8, 12);
scatter(30, 560, 560, 860, 720, 8, 12);

// ---------- palettes ----------
const PAL = {
  light: { land: '#D8DFDA', land2: '#CFD9D1', water: '#A9C3D1', shore: '#C8DCE5', wave: '#BCD3DE', path: '#F0EEE7', pcase: '#BFC4BC', plaza: '#E7E4DB', pline: '#D6D3C8', ring: '#C9C6BA',
    b0: '#C6CBD3', b1: '#BBC2CC', b2: '#C9C3BB', rg: '#A8AFBB', sh: '#7A8590', st0: '#C8B6A2', st1: '#B3C2AF', st2: '#B6BDD0', t1: '#A9BFAE', t2: '#9BB4A2',
    rock: '#BAC0BC', hill: '#CBCFC5', hill2: '#BFC4B9', cont: '#AEB4A8', face: '#9DA39C', dark: '#6F7872', quay: '#CED3CF', qline: '#BAC0BC', pier: '#B5A998', plank: '#A2977F', boat: '#EDEBE5', boat2: '#B9A58F',
    c0: '#B9AAA0', c1: '#A5B4B2', c2: '#B8B49A', c3: '#A4A9BC', stone: '#D9D6CB', rail: '#8C9490', txt: '#5D6975', grid: '#35505F', gridA: 0.07, lh: '#F2F0EA', lhb: '#B98B86', sg: 0.18 },
  dark: { land: '#232B2D', land2: '#273033', water: '#1B3140', shore: '#2A4B5E', wave: '#26475A', path: '#3C4448', pcase: '#181D1F', plaza: '#30383B', pline: '#3A4246', ring: '#454D50',
    b0: '#3C4651', b1: '#36404B', b2: '#443F3D', rg: '#2B333C', sh: '#0C1012', st0: '#5C5148', st1: '#4B5A4C', st2: '#4B5266', t1: '#2D4334', t2: '#34503E',
    rock: '#3A4143', hill: '#2D3534', hill2: '#343C3B', cont: '#424A48', face: '#1D2324', dark: '#14191A', quay: '#2F3739', qline: '#3B4345', pier: '#4A4540', plank: '#3B3732', boat: '#58606A', boat2: '#6A5B4C',
    c0: '#5C4F49', c1: '#47575A', c2: '#5A5743', c3: '#474B5C', stone: '#454C4F', rail: '#6B7378', txt: '#8E9BA6', grid: '#FFFFFF', gridA: 0.05, lh: '#C7C9C6', lhb: '#7C5A57', sg: 0.45 },
};
const css = (p) => `.land{fill:${p.land}}.land2{fill:${p.land2}}.water{fill:${p.water}}.shore{fill:none;stroke:${p.shore};stroke-width:10;stroke-linejoin:round}.wv{fill:none;stroke:${p.wave};stroke-width:3;stroke-linecap:round}` +
`.pc{fill:none;stroke:${p.pcase};stroke-linecap:round;stroke-linejoin:round}.pt{fill:none;stroke:${p.path};stroke-linecap:round;stroke-linejoin:round}.plaza{fill:${p.plaza};stroke:${p.pcase};stroke-width:5}.pl{fill:none;stroke:${p.pline};stroke-width:2}.ring{fill:none;stroke:${p.ring};stroke-width:4}.ringf{fill:${p.pline}}` +
`.b0{fill:${p.b0}}.b1{fill:${p.b1}}.b2{fill:${p.b2}}.rg{fill:none;stroke:${p.rg};stroke-width:3}.sh{fill:${p.sh};opacity:${p.sg}}.st0{fill:${p.st0}}.st1{fill:${p.st1}}.st2{fill:${p.st2}}.t1{fill:${p.t1}}.t2{fill:${p.t2}}` +
`.rock{fill:${p.rock}}.hill{fill:${p.hill}}.hill2{fill:${p.hill2}}.cont{fill:none;stroke:${p.cont};stroke-width:2.5}.face{fill:${p.face}}.dk{fill:${p.dark}}.quay{fill:${p.quay};stroke:${p.qline};stroke-width:3}.ql{fill:none;stroke:${p.qline};stroke-width:2}` +
`.pier{fill:${p.pier}}.plank{fill:none;stroke:${p.plank};stroke-width:2}.boat{fill:${p.boat};stroke:${p.boat2};stroke-width:3}.c0{fill:${p.c0}}.c1{fill:${p.c1}}.c2{fill:${p.c2}}.c3{fill:${p.c3}}` +
`.stone{fill:${p.stone};stroke:${p.rail};stroke-width:3}.rail{fill:none;stroke:${p.rail};stroke-width:4;stroke-linecap:round}.lh{fill:${p.lh}}.lhb{fill:${p.lhb}}` +
`.grid{fill:none;stroke:${p.grid};stroke-opacity:${p.gridA};stroke-width:2}.txt{fill:${p.txt};font:600 19px "Segoe UI",system-ui,sans-serif;letter-spacing:.16em}.txs{fill:${p.txt};font:500 15px "Segoe UI",system-ui,sans-serif;letter-spacing:.08em}.tit{fill:${p.txt};font:700 26px "Segoe UI",system-ui,sans-serif;letter-spacing:.22em}.tin{fill:none;stroke:${p.txt};stroke-width:3}`;

function build(theme) {
  const P = PAL[theme]; const o = [];
  const add = (s) => o.push(s);
  add(`<rect class="land" width="2000" height="1200"/>`);
  // grass variation
  [[220, 560, 260, 130], [760, 880, 200, 110], [1320, 250, 280, 150], [1500, 620, 190, 90], [640, 130, 150, 80], [90, 700, 130, 100]].forEach(([x, y, rx, ry]) => add(`<ellipse class="land2" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`));
  // grid (every 100 world units)
  let g = ''; for (let u = 200; u < 2000; u += 200) g += `M${u} 0V1200`; for (let v = 200; v < 1200; v += 200) g += `M0 ${v}H2000`;
  add(`<path class="grid" d="${g}"/>`);
  // hill
  add(`<path class="hill" d="${spline(hill, true)}"/>`);
  [0.82, 0.64, 0.46, 0.28].forEach((k) => add(`<path class="cont" d="${spline(scaleAbout(hill, k), true)}"/>`));
  add(`<path class="hill2" d="${spline(scaleAbout(hill, 0.15), true)}"/>`);
  // pond
  add(`<ellipse class="water" cx="160" cy="140" rx="92" ry="46"/><ellipse class="shore" cx="160" cy="140" rx="92" ry="46" style="stroke-width:6"/>`);
  // river + banks
  add(`<path class="water" d="${riverPath}"/>`);
  add(`<path class="shore" d="${spline(riverL)}" style="stroke-width:7"/><path class="shore" d="${spline(riverR)}" style="stroke-width:7"/>`);
  // paths
  paths.minor.forEach((pl) => add(`<path class="pc" d="${spline(pl)}" style="stroke-width:20"/>`));
  paths.main.forEach((pl) => add(`<path class="pc" d="${spline(pl)}" style="stroke-width:34"/>`));
  paths.minor.forEach((pl) => add(`<path class="pt" d="${spline(pl)}" style="stroke-width:14"/>`));
  paths.main.forEach((pl) => add(`<path class="pt" d="${spline(pl)}" style="stroke-width:26"/>`));
  // plaza (centre 500,340)
  add(`<rect class="plaza" x="330" y="230" width="340" height="220" rx="26"/>`);
  let pg = ''; for (let u = 370; u < 670; u += 40) pg += `M${u} 236V444`; for (let v = 260; v < 450; v += 40) pg += `M336 ${v}H664`;
  add(`<path class="pl" d="${pg}"/>`);
  add(`<circle class="ring" cx="500" cy="340" r="64"/><circle class="ring" cx="500" cy="340" r="42" style="stroke-width:3"/><circle class="ringf" cx="500" cy="340" r="14"/>`);
  // stalls
  const stalls = [];
  for (let i = 0; i < 5; i++) { stalls.push([368 + i * 22 * 1.0, 258, 18, 26]); }
  let s = '';
  [[356, 262], [392, 262], [428, 262], [572, 262], [608, 262], [644 - 20, 262], [356, 408], [392, 408], [428, 408], [572, 408], [608, 408], [624, 408]].forEach(([x, y], i) => { s += `<rect class="st${i % 3}" x="${x}" y="${y}" width="26" height="22" rx="3"/>`; });
  [[352, 316], [352, 346], [624, 316], [624, 346]].forEach(([x, y], i) => { s += `<rect class="st${(i + 1) % 3}" x="${x}" y="${y}" width="22" height="26" rx="3"/>`; });
  add(s);
  // buildings
  B.forEach(([x, y, w, h, t]) => { const horiz = w >= h; add(`<rect class="sh" x="${x + 6}" y="${y + 7}" width="${w}" height="${h}" rx="3"/><rect class="${tones[t]}" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/><path class="rg" d="${horiz ? `M${x + 4} ${y + h / 2}H${x + w - 4}` : `M${x + w / 2} ${y + 4}V${y + h - 4}`}"/>`); });
  // docks quay (centre 300,980)
  add(`<rect class="quay" x="120" y="930" width="360" height="100" rx="8"/>`);
  let ql = ''; for (let u = 160; u < 480; u += 40) ql += `M${u} 934V1026`; add(`<path class="ql" d="${ql}"/>`);
  // containers on quay
  [[134, 942, 'c0'], [160, 942, 'c1'], [186, 942, 'c2'], [134, 972, 'c3'], [160, 972, 'c0'], [434, 944, 'c1'], [434, 974, 'c2'], [408, 944, 'c0']].forEach(([x, y, c]) => add(`<rect class="${c}" x="${x}" y="${y}" width="22" height="26" rx="2"/>`));
  // gantry crane
  add(`<path class="rail" d="M262 940V1030M262 940H340M340 940V1030" style="stroke-width:5"/><rect class="dk" x="255" y="934" width="16" height="12" rx="2"/>`);
  // bridge deck (centre 1000,600)
  add(`<rect class="stone" x="898" y="574" width="204" height="52" rx="4"/>`);
  let bp = ''; for (let u = 914; u < 1100; u += 14) bp += `M${u} 580V620`; add(`<path class="ql" d="${bp}" style="stroke-width:1.5"/>`);
  add(`<path class="rail" d="M898 574H1102M898 626H1102"/>`);
  [[940, 574], [1060, 574], [940, 626], [1060, 626]].forEach(([x, y]) => add(`<circle class="dk" cx="${x}" cy="${y}" r="5"/>`));
  // tunnel portal (centre 1660,920): cliff face band with arch
  add(`<rect class="face" x="1628" y="884" width="96" height="72" rx="10"/><path class="dk" d="M1630 956V926A30 30 0 0 1 1690 926V956Z" transform="translate(0 0)"/><path class="ql" d="M1622 876H1730M1622 964H1730" style="stroke:${P.cont}"/>`);
  add(`<path class="rail" d="M1618 906V934M1618 906H1640" style="stroke-width:4"/>`);
  [[1700, 1000, 14], [1730, 1020, 10], [1590, 1040, 12], [1760, 860, 9], [1580, 830, 11]].forEach(([x, y, r]) => add(`<circle class="rock" cx="${x}" cy="${y}" r="${r}"/>`));
  // lighthouse (centre 1860,160) on a rocky headland
  [[1830, 214, 22], [1900, 196, 26], [1900, 120, 20], [1812, 118, 18], [1880, 232, 16]].forEach(([x, y, r]) => add(`<circle class="rock" cx="${x}" cy="${y}" r="${r}"/>`));
  add(`<circle class="sh" cx="1866" cy="167" r="30"/><circle class="lh" cx="1860" cy="160" r="30"/><circle class="lhb" cx="1860" cy="160" r="21"/><circle class="lh" cx="1860" cy="160" r="12"/><circle class="dk" cx="1860" cy="160" r="4"/>`);
  // trees
  add(trees.map(([x, y, r, k]) => `<circle class="t${k}" cx="${x}" cy="${y}" r="${r}"/>`).join(''));
  // water on top of land
  add(`<path class="water" d="${seaPath}"/><path class="shore" d="${spline(shore)}"/>`);
  add(`<path class="water" d="${neWater}"/><path class="shore" d="M1936 -20C1948 60 1944 150 1948 250C1952 320 1980 370 2020 440"/>`);
  // piers into the bay
  [[150, 1030, 26, 120], [236, 1030, 26, 140], [372, 1030, 26, 130], [454, 1030, 26, 110]].forEach(([x, y, w, h]) => { let pl = ''; for (let k = y + 12; k < y + h; k += 12) pl += `M${x + 2} ${k}H${x + w - 2}`; add(`<rect class="pier" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/><path class="plank" d="${pl}"/>`); });
  // boats
  [[212, 1118, 0], [336, 1110, 0], [424, 1128, 0]].forEach(([x, y]) => add(`<path class="boat" d="M${x - 9} ${y - 26}Q${x} ${y - 38} ${x + 9} ${y - 26}V${y + 20}Q${x} ${y + 28} ${x - 9} ${y + 20}Z"/>`));
  // sea waves
  let w = ''; for (let i = 0; i < 70; i++) { const u = 40 + rnd() * 1920, v = shoreV(u) + 22 + rnd() * (1190 - shoreV(u) - 24); if (v > 1190) continue; if (u > 140 && u < 480 && v < 1190 && v > 1030) continue; w += `M${f(u)} ${f(v)}q9 -6 18 0t18 0`; }
  for (let i = 0; i < 14; i++) { const u = 1960 + rnd() * 30, v = 40 + rnd() * 330; w += `M${f(u)} ${f(v)}q6 -5 12 0t12 0`; }
  add(`<path class="wv" d="${w}"/>`);
  // labels
  add(`<text class="tit" x="44" y="1160">HARBOR DISTRICT</text>`);
  add(`<text class="txt" x="300" y="918" text-anchor="middle">DOCKS</text>`);
  add(`<text class="txt" x="560" y="472">MARKET PLAZA</text>`);
  add(`<text class="txt" x="1000" y="548" text-anchor="middle">BRIDGE</text>`);
  add(`<text class="txt" x="1660" y="1010" text-anchor="middle">TUNNEL</text>`);
  add(`<text class="txt" x="1860" y="262" text-anchor="middle">LIGHTHOUSE</text>`);
  add(`<text class="txs" x="1250" y="1150">HARBOR BAY</text>`);
  add(`<text class="txs" transform="translate(1066 250) rotate(90)">ASH RIVER</text>`);
  // scale bar (100 world units = 200 px) and north mark
  add(`<path class="tin" d="M1740 1140H1940M1740 1130V1150M1840 1135V1145M1940 1130V1150"/><text class="txs" x="1840" y="1172" text-anchor="middle">100 units</text>`);
  add(`<path class="tin" d="M1958 1050V1100M1958 1050L1948 1068M1958 1050L1968 1068"/><text class="txs" x="1958" y="1038" text-anchor="middle">N</text>`);
  // hidden anchors for tooling: exact landmark pixels
  add(`<g id="landmarks" display="none">${Object.entries(LM).map(([k, [u, v]]) => `<circle id="lm-${k}" cx="${u}" cy="${v}" r="1" data-world="${u / 2},${(1200 - v) / 2}"/>`).join('')}</g>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 1200" width="2000" height="1200" role="img" aria-label="Harbor District level map, top-down">\n<title>Harbor District</title>\n<style>${css(P)}</style>\n${o.join('\n')}\n</svg>\n`;
}
writeFileSync(resolve(OUT, 'harbor_district.svg'), build('light'));
writeFileSync(resolve(OUT, 'harbor_district_dark.svg'), build('dark'));
console.log('map written', trees.length, 'trees');
