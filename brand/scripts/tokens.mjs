// Single source for the colour tokens: static/shared/brand.css, the contrast table and the preview all read this.
// Gamiq palette: black, charcoal, graphite and neutral greys; semantic hues only for state.
// Raw colours come from the brand guidelines; "-text" variants are derived so every text pair meets WCAG AA (4.5:1).
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (a) => '#' + a.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
export const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const lum = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// Moves `raw` toward black (light theme) or white (dark theme) until it reaches `need` on every background.
export const derive = (raw, bgs, toward, need = 4.6) => { for (let t = 0; t <= 1.0001; t += 0.01) { const c = mix(raw, toward, t); if (bgs.every((b) => ratio(c, b) >= need)) return c; } return toward; };

export const BRAND = { black: '#050505', white: '#FFFFFF', charcoal: '#0B0D10', graphite: '#12161B', elevated: '#191F26', off: '#F4F5F6', grey: '#969DA7', border: '#2A313A',
  success: '#36A879', warning: '#E8A23A', critical: '#E45B55', info: '#6D9FE8' };

const base = {
  dark: { bg: '#0B0D10', surface: '#12161B', raised: '#191F26', sunken: '#07090B', border: '#2A313A', borderStrong: '#6B7686',
    text: '#F4F5F6', muted: '#B7BDC5', subtle: '#969DA7', onAccent: '#050505', toward: '#FFFFFF', tint: 0.84 },
  light: { bg: '#ECEEF0', surface: '#F4F5F6', raised: '#FFFFFF', sunken: '#E3E6E9', border: '#D2D7DC', borderStrong: '#7C8693',
    text: '#12161B', muted: '#3D4651', subtle: '#566070', onAccent: '#FFFFFF', toward: '#000000', tint: 0.88 },
};

export function theme(name) {
  const b = base[name], dark = name === 'dark';
  const bgs = [b.bg, b.surface, b.raised, b.sunken];
  // Monochrome accent: Soft White on the dark theme, Absolute Black on the light theme. No hue carries the brand.
  const T = { ...b, accent: dark ? BRAND.off : BRAND.black };
  T.accentHover = dark ? BRAND.white : '#2A313A';
  T.accentBg = dark ? '#232A33' : '#DCE0E4';
  T.accentText = dark ? BRAND.white : BRAND.black;
  T.focus = dark ? BRAND.white : BRAND.black;
  T.states = {};
  for (const k of ['success', 'critical', 'warning', 'info']) {
    const raw = BRAND[k], bgc = mix(raw, dark ? b.surface : '#FFFFFF', b.tint);
    T.states[k] = { raw, bg: bgc, text: derive(raw, [...bgs, bgc], b.toward) };
  }
  // severity ramp (marker fills): lightness falls as severity rises; edge = outline vs surface; ink = label on the fill
  T.sev = dark
    ? [['#F1D06B', '#F1D06B', '#12161B'], ['#E8A23A', '#E8A23A', '#12161B'], ['#E45B55', '#FF8D87', '#12161B'], ['#B8325A', '#FF8FAE', '#FFFFFF']]
    : [['#F1D06B', '#8A6A00', '#12161B'], ['#E8A23A', '#8F5C00', '#12161B'], ['#E45B55', '#B0302B', '#12161B'], ['#9B1F45', '#9B1F45', '#FFFFFF']];
  T.sev0 = ['#F7E7A8', dark ? '#F7E7A8' : '#7A6A20', '#12161B'];
  return T;
}
