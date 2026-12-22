// Turns the app's data (hotspots, capture points) into the GeoJSON the map layers read.
import { HARBOR_GEO, worldToLngLat, LANDMARKS } from './geo.js';
import { severityOf, statusGlyph, statusLabel } from './constants.js';

const fc = (features) => ({ type: 'FeatureCollection', features });

export function hotspotCollection(hotspots, geo = HARBOR_GEO) {
  return fc(
    (hotspots || []).map((h) => ({
      type: 'Feature',
      id: undefined,
      geometry: { type: 'Point', coordinates: worldToLngLat(h.cx, h.cy, geo) },
      properties: {
        id: h.id,
        label: h.label || h.id,
        sev: severityOf(h),
        status: h.status || 'open',
        glyph: statusGlyph(h.status),
        statusLabel: h.status === 'verified' && h.closed === true ? 'Proven fixed' : statusLabel(h.status),
        rm: Math.max(1, (h.radius || 20) * geo.metersPerUnit),
      },
    })),
  );
}

export function pointCollection(points, geo = HARBOR_GEO) {
  return fc(
    (points || []).map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: worldToLngLat(p.x, p.y, geo) },
      properties: { over: !!p.over, build: Number(p.build) || 0 },
    })),
  );
}

/** Landmarks that have no hotspot of their own within 80 world units (hotspots carry their own label). */
export function landmarkCollection(hotspots, geo = HARBOR_GEO) {
  const free = LANDMARKS.filter((l) => !(hotspots || []).some((h) => Math.hypot(h.cx - l.x, h.cy - l.y) < 80));
  return fc(free.map((l) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: worldToLngLat(l.x, l.y, geo) }, properties: { id: l.id, name: l.name } })));
}

/** [west, south, east, north] around world circles (cx, cy, radius), grown by `grow`. */
export function worldBounds(circles, grow = 1.6, geo = HARBOR_GEO) {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const c of circles) {
    const r = Math.max(c.radius || 20, 20) * grow;
    for (const [dx, dy] of [[-r, -r], [r, -r], [r, r], [-r, r]]) {
      const [lng, lat] = worldToLngLat(c.cx + dx, c.cy + dy, geo);
      w = Math.min(w, lng); e = Math.max(e, lng); s = Math.min(s, lat); n = Math.max(n, lat);
    }
  }
  return Number.isFinite(w) ? [w, s, e, n] : null;
}
