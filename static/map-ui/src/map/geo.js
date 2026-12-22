// World units (engine, y up) <-> lng/lat for the OpenStreetMap stand-in basemap.
// HARBOR_GEO is a similarity transform (uniform scale, rotation, offset) anchored at the Bridge landmark.
// It places the game world on a real area for display only: the numbers are game coordinates, not GPS.
import { HARBOR_CAL, worldToPixel, pixelToWorld } from '../../../../src/core/calibration.js';

const EARTH_R = 6371008.8;

export const HARBOR_GEO = {
  // world point that anchors the transform
  anchorWorld: { x: 500, y: 300 },
  // where that point sits on the real map
  anchorLngLat: { lng: 4.44963, lat: 51.90967 },
  // metres per world unit
  metersPerUnit: 3.1149,
  // anticlockwise rotation of the world axes against east/north, degrees
  rotationDeg: 1.063,
  // basemap place name, shown in the map caption
  place: 'Rotterdam, Netherlands',
};

const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;

function frame(geo) {
  const rot = toRad(geo.rotationDeg);
  return {
    c: Math.cos(rot),
    s: Math.sin(rot),
    k: geo.metersPerUnit,
    mLat: (EARTH_R * Math.PI) / 180,
    mLng: (EARTH_R * Math.PI * Math.cos(toRad(geo.anchorLngLat.lat))) / 180,
  };
}

/** World units (x east-ish, y north-ish) to [lng, lat]. */
export function worldToLngLat(x, y, geo = HARBOR_GEO) {
  const f = frame(geo);
  const dx = x - geo.anchorWorld.x;
  const dy = y - geo.anchorWorld.y;
  const east = f.k * (f.c * dx - f.s * dy);
  const north = f.k * (f.s * dx + f.c * dy);
  return [geo.anchorLngLat.lng + east / f.mLng, geo.anchorLngLat.lat + north / f.mLat];
}

/** [lng, lat] back to world units. */
export function lngLatToWorld(lng, lat, geo = HARBOR_GEO) {
  const f = frame(geo);
  const east = (lng - geo.anchorLngLat.lng) * f.mLng;
  const north = (lat - geo.anchorLngLat.lat) * f.mLat;
  const ex = east / f.k;
  const ny = north / f.k;
  return { x: geo.anchorWorld.x + f.c * ex + f.s * ny, y: geo.anchorWorld.y - f.s * ex + f.c * ny };
}

/** Level art pixel (u, v) to [lng, lat] through the map's own calibration. */
export function pixelToLngLat(u, v, cal = HARBOR_CAL, geo = HARBOR_GEO) {
  const w = pixelToWorld(cal, { u, v });
  return worldToLngLat(w.x, w.y, geo);
}

/** Corner coordinates (tl, tr, br, bl) of the level art image on the globe, for an image source. */
export function levelArtCorners(width, height, cal = HARBOR_CAL, geo = HARBOR_GEO) {
  return [pixelToLngLat(0, 0, cal, geo), pixelToLngLat(width, 0, cal, geo), pixelToLngLat(width, height, cal, geo), pixelToLngLat(0, height, cal, geo)];
}

/** Metres on the ground per world unit (a display scale, not a measurement). */
export const metersPerUnit = (geo = HARBOR_GEO) => geo.metersPerUnit;

export { worldToPixel, toDeg };

/** World extent of the demo level. */
export const WORLD_EXTENT = { w: 1000, h: 600 };

/** The five demo landmarks in world units (same table as the demo world). */
export const LANDMARKS = [
  { id: 'bridge', name: 'Bridge', x: 500, y: 300 },
  { id: 'market', name: 'Market plaza', x: 250, y: 430 },
  { id: 'tunnel', name: 'Tunnel exit', x: 830, y: 140 },
  { id: 'docks', name: 'Docks', x: 150, y: 110 },
  { id: 'lighthouse', name: 'Lighthouse', x: 930, y: 520 },
];
