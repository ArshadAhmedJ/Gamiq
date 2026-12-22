// Status badges: one set of glyph paths drives both the canvas images the map uses and the SVG badges in the legend.
import { BRAND, STATUS_KEYS } from './constants.js';

export const BADGE_SIZE = 22; // css px
const RATIO = 2;
const ring = (r) => `M${r} 0 A${r} ${r} 0 1 1 ${-r} 0 A${r} ${r} 0 1 1 ${r} 0`;

export const GLYPH_PATHS = {
  check: { d: 'M-3.6 .2 L-1 2.8 L3.8 -2.6', w: 2.1 },
  cross: { d: 'M-3 -3 L3 3 M3 -3 L-3 3', w: 2.1 },
  clock: { d: `${ring(4.4)} M0 -2.4 L0 .2 L2 1.4`, w: 1.8 },
  wrench: { d: `M-3.4 3.4 L1.2 -1.2 M5 -2.4 A2.6 2.6 0 1 1 -.2 -2.4 A2.6 2.6 0 1 1 5 -2.4`, w: 1.9 },
  undo: { d: 'M-3.3 -.4 A3.4 3.4 0 1 0 -1.6 -3.4 M-3.9 -3.6 L-3.3 -.4 L-.3 -1.4', w: 1.9 },
  slash: { d: `M-3.4 3.4 L3.4 -3.4 ${ring(4.4)}`, w: 1.7 },
  dot: { d: ring(2.4), w: 0, fill: true },
};

export function badgeColours(glyph, theme) {
  const b = BRAND[theme];
  const fill = { check: b.success, cross: b.critical, clock: b.warning, wrench: b.info, slash: b.textMuted, undo: b.critical, dot: b.raised }[glyph] || b.raised;
  const ink = glyph === 'dot' ? b.textMuted : glyph === 'clock' || glyph === 'wrench' ? '#12161B' : '#FFFFFF';
  return { fill, ink, surface: b.surface, open: glyph === 'dot', muted: b.textMuted };
}

/** ImageData and options for map.addImage(). */
export function badgeImage(glyph, theme) {
  const col = badgeColours(glyph, theme);
  const px = BADGE_SIZE * RATIO;
  const c = document.createElement('canvas');
  c.width = px; c.height = px;
  const g = c.getContext('2d');
  g.scale(RATIO, RATIO);
  g.translate(BADGE_SIZE / 2, BADGE_SIZE / 2);
  g.beginPath(); g.arc(0, 0, BADGE_SIZE / 2 - 0.5, 0, Math.PI * 2); g.fillStyle = col.surface; g.fill();
  g.beginPath(); g.arc(0, 0, BADGE_SIZE / 2 - 2.4, 0, Math.PI * 2); g.fillStyle = col.fill; g.fill();
  if (col.open) { g.lineWidth = 1.6; g.strokeStyle = col.muted; g.stroke(); }
  const gl = GLYPH_PATHS[glyph];
  const p = new Path2D(gl.d);
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col.ink; g.fillStyle = col.ink; g.lineWidth = gl.w;
  if (gl.fill) g.fill(p); else g.stroke(p);
  return { data: g.getImageData(0, 0, px, px), options: { pixelRatio: RATIO } };
}

export const badgeName = (glyph, theme) => `hm-badge-${glyph}-${theme}`;
export const GLYPHS = [...new Set(Object.values(STATUS_KEYS).map((s) => s.glyph))];

export function ensureImage(map, name) {
  if (map.hasImage(name)) return;
  let m = /^hm-badge-(\w+)-(light|dark)$/.exec(name);
  if (m) { const { data, options } = badgeImage(m[1], m[2]); map.addImage(name, data, options); return; }
  m = /^hm-landmark-(light|dark)$/.exec(name);
  if (m) { const { data, options } = landmarkImage(m[1]); map.addImage(name, data, options); }
}

/** Landmark marker: an outlined diamond. */
export function landmarkImage(theme) {
  const b = BRAND[theme];
  const px = 16 * RATIO;
  const c = document.createElement('canvas'); c.width = px; c.height = px;
  const g = c.getContext('2d'); g.scale(RATIO, RATIO); g.translate(8, 8);
  g.beginPath(); g.moveTo(0, -5.2); g.lineTo(5.2, 0); g.lineTo(0, 5.2); g.lineTo(-5.2, 0); g.closePath();
  g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = b.surface; g.stroke();
  g.fillStyle = b.surface; g.fill();
  g.lineWidth = 1.7; g.strokeStyle = b.text; g.stroke();
  return { data: g.getImageData(0, 0, px, px), options: { pixelRatio: RATIO } };
}
export const landmarkName = (theme) => `hm-landmark-${theme}`;
