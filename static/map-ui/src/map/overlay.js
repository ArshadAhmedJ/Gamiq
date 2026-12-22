// Gamiq layers drawn over the basemap: level art, heat, hotspot areas, markers, clusters, landmarks.
import { BRAND, BASEMAP } from './constants.js';
import { landmarkName } from './icons.js';

export const SRC = { level: 'level', heat: 'pts', hot: 'hs', landmarks: 'lm' };
const FONT = ['Noto Sans Medium'];
const FONT_REG = ['Noto Sans Regular'];

// Marker radius (css px) by severity level 1..4.
export const DOT_R = [0, 7, 9, 11, 13];
const dotRadius = ['match', ['get', 'sev'], 1, DOT_R[1], 2, DOT_R[2], 3, DOT_R[3], DOT_R[4]];
const sevColour = (arr) => ['match', ['get', 'sev'], 1, arr[1], 2, arr[2], 3, arr[3], arr[4]];
const unclustered = ['!', ['has', 'point_count']];

/** Pixel radius of a ground circle of `rm` metres, as a zoom expression, at latitude `lat`. */
function groundRadius(lat, key = 'rm') {
  const m0 = 78271.51696 * Math.cos((lat * Math.PI) / 180);
  const k = (z) => Math.pow(2, z) / m0;
  return ['interpolate', ['exponential', 2], ['zoom'], 8, ['*', ['get', key], k(8)], 20, ['*', ['get', key], k(20)]];
}

export function sourceSpecs({ hotspots, points, landmarks, levelUrl, levelCoords }) {
  return {
    [SRC.hot]: {
      type: 'geojson', data: hotspots, cluster: true, clusterRadius: 90, clusterMaxZoom: 13,
      clusterProperties: { maxSev: ['max', ['get', 'sev']] },
    },
    [SRC.heat]: { type: 'geojson', data: points },
    [SRC.landmarks]: { type: 'geojson', data: landmarks },
  };
}

export function buildOverlayLayers(theme, { lat, selectedId, layer, buildRange, clusters, basemap }) {
  const b = BRAND[theme];
  const c = BASEMAP[theme];
  const showMarkers = layer !== 'heat';
  const showHeat = layer !== 'markers';
  const vis = (on) => ({ visibility: on ? 'visible' : 'none' });
  const selFilter = ['==', ['get', 'id'], selectedId || ''];
  const buildFilter = buildRange
    ? ['all', ['>=', ['get', 'build'], buildRange.min ?? -Infinity], ['<=', ['get', 'build'], buildRange.max ?? Infinity]]
    : true;
  const L = [];

  L.push({
    id: 'heat', type: 'heatmap', source: SRC.heat, filter: buildFilter, layout: vis(showHeat),
    paint: {
      'heatmap-weight': ['case', ['==', ['get', 'over'], true], 1, 0.015],
      'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 11, 0.18, 14, 0.3, 17, 0.9],
      'heatmap-radius': ['interpolate', ['exponential', 2], ['zoom'], 11, 7, 14, 22, 17, 70],
      'heatmap-opacity': Math.min(0.92, b.heatAlpha * 1.7),
      'heatmap-color': [
        'interpolate', ['linear'], ['heatmap-density'],
        0, 'rgba(0,0,0,0)', 0.2, hexA(b.heatLow, 0.0), 0.35, hexA(b.heatLow, 0.5), 0.7, hexA(b.heatHigh, 0.8), 1, b.heatHigh,
      ],
    },
  });

  L.push({
    id: 'lm-dot', type: 'symbol', source: SRC.landmarks, layout: {
      ...vis(true), 'icon-image': landmarkName(theme), 'icon-allow-overlap': true, 'icon-size': 0.9,
      'text-field': ['get', 'name'], 'text-font': FONT_REG, 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 10, 17, 12.5],
      'text-anchor': 'top', 'text-offset': [0, 0.9], 'text-optional': true, 'text-letter-spacing': 0.04,
    },
    paint: { 'text-color': c.landmark, 'text-halo-color': c.landmarkHalo, 'text-halo-width': 1.7 },
  });

  // hotspot areas: true ground circles around each cluster centre
  L.push({
    id: 'hs-area', type: 'circle', source: SRC.hot, filter: unclustered, layout: vis(showMarkers),
    paint: {
      'circle-radius': groundRadius(lat),
      'circle-color': sevColour(b.sev), 'circle-opacity': theme === 'dark' ? 0.2 : 0.24,
      'circle-stroke-color': sevColour(b.sevEdge), 'circle-stroke-width': 1.5, 'circle-stroke-opacity': 0.85,
      'circle-pitch-alignment': 'map', 'circle-pitch-scale': 'map',
    },
  });
  L.push({
    id: 'hs-selected-area', type: 'circle', source: SRC.hot, filter: ['all', unclustered, selFilter], layout: vis(showMarkers),
    paint: {
      'circle-radius': groundRadius(lat), 'circle-color': b.selected, 'circle-opacity': 0.08,
      'circle-stroke-color': b.selected, 'circle-stroke-width': 2.5,
      'circle-pitch-alignment': 'map', 'circle-pitch-scale': 'map',
    },
  });
  L.push({
    id: 'hs-selected-halo', type: 'circle', source: SRC.hot, filter: ['all', unclustered, selFilter], layout: vis(showMarkers),
    paint: {
      'circle-radius': ['+', dotRadius, 4.5], 'circle-color': 'rgba(0,0,0,0)',
      'circle-stroke-color': b.selected, 'circle-stroke-width': 2.5,
    },
  });
  L.push({
    id: 'hs-dot', type: 'circle', source: SRC.hot, filter: unclustered, layout: vis(showMarkers),
    paint: {
      'circle-radius': dotRadius, 'circle-color': sevColour(b.sev),
      'circle-stroke-color': b.hotspotStroke, 'circle-stroke-width': 2,
    },
  });
  L.push({
    id: 'hs-sev-text', type: 'symbol', source: SRC.hot, filter: unclustered, layout: {
      ...vis(showMarkers), 'text-field': ['to-string', ['get', 'sev']], 'text-font': FONT, 'text-size': 11, 'text-allow-overlap': true, 'text-ignore-placement': true,
    },
    paint: { 'text-color': ['match', ['get', 'sev'], 4, b.sevInk[4], b.sevInk[1]] },
  });
  L.push({
    id: 'hs-badge', type: 'symbol', source: SRC.hot, filter: unclustered, layout: {
      ...vis(showMarkers),
      'icon-image': ['concat', 'hm-badge-', ['get', 'glyph'], '-', theme], 'icon-size': 0.8,
      // icon-offset is scaled by icon-size, so these are (marker radius + 15 px) / 0.8: the badge sits beside the dot, never on it
      'icon-offset': ['match', ['get', 'sev'], 1, ['literal', [27.5, 0]], 2, ['literal', [30, 0]], 3, ['literal', [32.5, 0]], ['literal', [35, 0]]],
    },
  });
  L.push({
    id: 'hs-label', type: 'symbol', source: SRC.hot, filter: unclustered, layout: {
      ...vis(showMarkers), 'text-field': ['format', ['get', 'label'], { 'font-scale': 1, 'text-font': ['literal', FONT] }, '\n', {}, ['get', 'statusLabel'], { 'font-scale': 0.84, 'text-font': ['literal', FONT_REG] }],
      'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 17, 13.5], 'text-anchor': 'top',
      'text-offset': ['match', ['get', 'sev'], 1, ['literal', [0, 1.1]], 2, ['literal', [0, 1.3]], 3, ['literal', [0, 1.5]], ['literal', [0, 1.7]]],
      'text-max-width': 12, 'symbol-sort-key': ['-', 0, ['get', 'sev']],
    },
    paint: { 'text-color': c.landmark, 'text-halo-color': c.landmarkHalo, 'text-halo-width': 2 },
  });

  // clusters
  const clustered = ['has', 'point_count'];
  L.push({
    id: 'hs-cluster', type: 'circle', source: SRC.hot, filter: clustered, layout: vis(showMarkers && clusters),
    paint: {
      'circle-radius': ['step', ['get', 'point_count'], 17, 3, 20, 10, 24],
      'circle-color': ['match', ['get', 'maxSev'], 1, b.sev[1], 2, b.sev[2], 3, b.sev[3], b.sev[4]],
      'circle-stroke-color': b.hotspotStroke, 'circle-stroke-width': 2.5,
    },
  });
  L.push({
    id: 'hs-cluster-ring', type: 'circle', source: SRC.hot, filter: clustered, layout: vis(showMarkers && clusters),
    paint: { 'circle-radius': ['+', ['step', ['get', 'point_count'], 17, 3, 20, 10, 24], 5], 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': b.hotspotStroke, 'circle-stroke-width': 1, 'circle-stroke-opacity': 0.6 },
  });
  L.push({
    id: 'hs-cluster-count', type: 'symbol', source: SRC.hot, filter: clustered, layout: {
      ...vis(showMarkers && clusters), 'text-field': ['get', 'point_count_abbreviated'], 'text-font': FONT, 'text-size': 13, 'text-allow-overlap': true,
    },
    paint: { 'text-color': ['match', ['get', 'maxSev'], 4, b.sevInk[4], b.sevInk[1]] },
  });
  return L;
}

// '#RRGGBB' + alpha -> rgba string
export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

