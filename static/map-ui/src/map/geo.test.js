import { describe, it, expect } from 'vitest';
import { HARBOR_GEO, worldToLngLat, lngLatToWorld, levelArtCorners, LANDMARKS } from './geo.js';
import { HARBOR_CAL, worldToPixel } from '../../../../src/core/calibration.js';

describe('HARBOR_GEO', () => {
  it('round-trips world -> lng/lat -> world across the whole level', () => {
    for (let x = 0; x <= 1000; x += 125) {
      for (let y = 0; y <= 600; y += 100) {
        const [lng, lat] = worldToLngLat(x, y);
        const w = lngLatToWorld(lng, lat);
        expect(w.x).toBeCloseTo(x, 6);
        expect(w.y).toBeCloseTo(y, 6);
      }
    }
  });

  it('puts the anchor exactly on its real position', () => {
    const [lng, lat] = worldToLngLat(HARBOR_GEO.anchorWorld.x, HARBOR_GEO.anchorWorld.y);
    expect(lng).toBeCloseTo(HARBOR_GEO.anchorLngLat.lng, 9);
    expect(lat).toBeCloseTo(HARBOR_GEO.anchorLngLat.lat, 9);
  });

  it('is a similarity: distances scale by metersPerUnit everywhere', () => {
    const R = 6371008.8;
    const m = (a, b) => {
      const dLat = ((b[1] - a[1]) * Math.PI) / 180;
      const dLng = ((b[0] - a[0]) * Math.PI) / 180;
      const x = dLng * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
      return R * Math.hypot(dLat, x);
    };
    const pairs = [[[0, 0], [1000, 0]], [[0, 0], [0, 600]], [[100, 500], [900, 100]]];
    for (const [a, b] of pairs) {
      const units = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const metres = m(worldToLngLat(a[0], a[1]), worldToLngLat(b[0], b[1]));
      expect(metres / units).toBeCloseTo(HARBOR_GEO.metersPerUnit, 2);
    }
  });

  it('keeps the world orientation: east of the anchor stays east, north stays north (small rotation)', () => {
    const a = worldToLngLat(500, 300);
    const e = worldToLngLat(600, 300);
    const n = worldToLngLat(500, 400);
    expect(e[0]).toBeGreaterThan(a[0]);
    expect(n[1]).toBeGreaterThan(a[1]);
  });

  it('level art corners agree with the calibration for every landmark', () => {
    const [tl, tr, , bl] = levelArtCorners(2000, 1200);
    for (const l of LANDMARKS) {
      const { u, v } = worldToPixel(HARBOR_CAL, l);
      // bilinear position inside the image quad must equal the landmark on the globe
      const fu = u / 2000;
      const fv = v / 1200;
      const lng = tl[0] + fu * (tr[0] - tl[0]) + fv * (bl[0] - tl[0]);
      const lat = tl[1] + fu * (tr[1] - tl[1]) + fv * (bl[1] - tl[1]);
      const [gl, gt] = worldToLngLat(l.x, l.y);
      expect(lng).toBeCloseTo(gl, 8);
      expect(lat).toBeCloseTo(gt, 8);
    }
  });
});
