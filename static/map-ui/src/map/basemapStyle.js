// Hand-tuned MapLibre layers for the bundled Protomaps/OpenMapTiles-style OSM extract.
// buildBasemapLayers(theme) returns the layer array for one theme; the vector source is named 'osm'.
import { BASEMAP } from './constants.js';

const SRC = 'osm';
const FONT = ['Noto Sans Regular'];
const FONT_MED = ['Noto Sans Medium'];
const FONT_IT = ['Noto Sans Italic'];

const zoomW = (stops) => ['interpolate', ['exponential', 1.55], ['zoom'], ...stops.flatMap(([z, w]) => [z, w])];
const kindIn = (...kinds) => ['in', ['get', 'kind'], ['literal', kinds]];
const detailIn = (...k) => ['in', ['get', 'kind_detail'], ['literal', k]];
const notBridge = ['!=', ['get', 'is_bridge'], true];
const notTunnel = ['!=', ['get', 'is_tunnel'], true];
const atGrade = ['all', notBridge, notTunnel];
const line = ['==', ['geometry-type'], 'LineString'];
const poly = ['==', ['geometry-type'], 'Polygon'];

export function buildBasemapLayers(theme) {
  const c = BASEMAP[theme];
  const L = [];
  const add = (l) => L.push({ source: SRC, ...l });

  L.push({ id: 'bg', type: 'background', paint: { 'background-color': c.land } });

  add({ id: 'earth', type: 'fill', 'source-layer': 'earth', filter: poly, paint: { 'fill-color': c.land } });

  // Land use
  add({ id: 'lu-residential', type: 'fill', 'source-layer': 'landuse', filter: kindIn('residential'), paint: { 'fill-color': c.residential } });
  add({ id: 'lu-commercial', type: 'fill', 'source-layer': 'landuse', filter: kindIn('commercial', 'retail'), paint: { 'fill-color': c.commercial } });
  add({ id: 'lu-industrial', type: 'fill', 'source-layer': 'landuse', filter: kindIn('industrial', 'railway', 'quarry', 'bare_rock'), paint: { 'fill-color': c.industrial } });
  add({ id: 'lu-institution', type: 'fill', 'source-layer': 'landuse', filter: kindIn('school', 'college', 'university', 'hospital', 'military', 'stadium'), paint: { 'fill-color': c.institution } });
  add({ id: 'lu-pedestrian', type: 'fill', 'source-layer': 'landuse', filter: kindIn('pedestrian'), paint: { 'fill-color': c.pedestrian } });
  add({ id: 'lu-sand', type: 'fill', 'source-layer': 'landuse', filter: kindIn('beach', 'sand'), paint: { 'fill-color': c.sand } });
  add({ id: 'lu-park', type: 'fill', 'source-layer': 'landuse', filter: kindIn('park', 'garden', 'grass', 'grassland', 'meadow', 'recreation_ground', 'allotments', 'dog_park', 'village_green', 'zoo', 'wetland', 'nature_reserve', 'national_park'), paint: { 'fill-color': c.park } });
  add({ id: 'lu-wood', type: 'fill', 'source-layer': 'landuse', filter: kindIn('forest', 'wood', 'scrub'), paint: { 'fill-color': c.wood } });
  add({ id: 'lu-pitch', type: 'fill', 'source-layer': 'landuse', filter: kindIn('pitch', 'playground'), paint: { 'fill-color': c.pitch } });
  add({ id: 'lu-cemetery', type: 'fill', 'source-layer': 'landuse', filter: kindIn('cemetery'), paint: { 'fill-color': c.cemetery } });

  // Water
  add({ id: 'water', type: 'fill', 'source-layer': 'water', filter: poly, paint: { 'fill-color': c.water } });
  add({
    id: 'water-edge', type: 'line', 'source-layer': 'water', filter: poly, minzoom: 13,
    paint: { 'line-color': c.waterLine, 'line-width': zoomW([[13, 0.4], [17, 1.2]]), 'line-opacity': 0.9 },
  });
  add({
    id: 'waterway', type: 'line', 'source-layer': 'water', filter: ['all', line, ['in', ['get', 'kind'], ['literal', ['river', 'canal', 'stream']]]],
    layout: { 'line-cap': 'round' },
    paint: { 'line-color': c.water, 'line-width': zoomW([[12, 1], [15, 3], [18, 14]]) },
  });
  add({ id: 'lu-pier', type: 'fill', 'source-layer': 'landuse', filter: kindIn('pier', 'platform'), paint: { 'fill-color': c.pier } });

  // Buildings: flat footprints only
  add({
    id: 'buildings', type: 'fill', 'source-layer': 'buildings', minzoom: 13.5, filter: ['!=', ['get', 'kind'], 'building_part'],
    paint: {
      'fill-color': c.building,
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.5, 0.85, 16, 1],
      'fill-outline-color': c.buildingEdge,
    },
  });
  add({
    id: 'building-edge', type: 'line', 'source-layer': 'buildings', minzoom: 15.5, filter: ['!=', ['get', 'kind'], 'building_part'],
    paint: { 'line-color': c.buildingEdge, 'line-width': 0.6, 'line-opacity': 0.9 },
  });

  // Roads. Order: tunnels, rail, at-grade (small to large), bridges.
  const classes = [
    { id: 'path', filter: ['all', kindIn('path'), ['!', detailIn('sidewalk', 'crossing', 'corridor')]], minzoom: 14.5, fill: c.path, fw: [[14.5, 0.4], [17, 1.1], [19, 2.4]], dash: [2, 1.5], cw: null },
    { id: 'other', filter: kindIn('other'), minzoom: 14, fill: c.roadMinor, fw: [[14, 0.5], [17, 3], [19, 8]], cw: [[14, 1.5], [17, 4.6], [19, 11]], case: c.roadMinorCase },
    { id: 'minor', filter: kindIn('minor_road'), minzoom: 12.5, fill: c.roadMinor, fw: [[12.5, 0.4], [15, 1.6], [17, 5], [19, 14]], cw: [[13.5, 0.4], [15, 2.6], [17, 6.6], [19, 17]], case: c.roadMinorCase },
    { id: 'medium', filter: kindIn('medium_road'), minzoom: 12, fill: c.roadMedium, fw: [[12, 0.6], [15, 2.6], [17, 7], [19, 18]], cw: [[12, 1.2], [15, 3.8], [17, 8.6], [19, 21]], case: c.roadMediumCase },
    { id: 'major', filter: kindIn('major_road'), minzoom: 11, fill: c.roadMajor, fw: [[11, 0.8], [14, 2.6], [16, 6.5], [19, 22]], cw: [[11, 1.6], [14, 3.8], [16, 8], [19, 25]], case: c.roadMajorCase },
    { id: 'highway', filter: kindIn('highway'), minzoom: 10, fill: c.roadHighway, fw: [[10, 1], [14, 3.4], [16, 8], [19, 26]], cw: [[10, 2], [14, 4.8], [16, 9.6], [19, 29]], case: c.roadHighwayCase },
  ];

  // tunnels first
  for (const k of classes) {
    if (!k.cw) continue;
    add({
      id: `tunnel-${k.id}`, type: 'line', 'source-layer': 'roads', minzoom: k.minzoom, filter: ['all', line, k.filter, ['==', ['get', 'is_tunnel'], true]],
      layout: { 'line-join': 'round' },
      paint: { 'line-color': c.tunnel, 'line-width': zoomW(k.fw), 'line-dasharray': [1.6, 1.1], 'line-opacity': 0.9 },
    });
  }

  // rail
  const railFilter = ['all', line, kindIn('rail'), ['!', detailIn('disused', 'abandoned', 'subway', 'tram')]];
  add({ id: 'rail-case', type: 'line', 'source-layer': 'roads', minzoom: 13, filter: ['all', railFilter, notTunnel], paint: { 'line-color': c.railCase, 'line-width': zoomW([[13, 1.4], [17, 4]]) } });
  add({ id: 'rail', type: 'line', 'source-layer': 'roads', minzoom: 12, filter: ['all', railFilter, notTunnel], paint: { 'line-color': c.rail, 'line-width': zoomW([[12, 0.6], [17, 1.6]]) } });
  add({ id: 'rail-ties', type: 'line', 'source-layer': 'roads', minzoom: 14.5, filter: ['all', railFilter, notTunnel], paint: { 'line-color': c.rail, 'line-width': zoomW([[14.5, 2.4], [17, 5]]), 'line-dasharray': [0.2, 3] } });
  add({ id: 'tram', type: 'line', 'source-layer': 'roads', minzoom: 14, filter: ['all', line, kindIn('rail'), detailIn('tram'), notTunnel], paint: { 'line-color': c.rail, 'line-width': zoomW([[14, 0.5], [17, 1.2]]), 'line-dasharray': [3, 2] } });

  // at-grade roads (casing for all, then fills so junctions merge cleanly)
  for (const k of classes) {
    if (!k.cw) continue;
    add({
      id: `road-case-${k.id}`, type: 'line', 'source-layer': 'roads', minzoom: Math.max(k.minzoom, 12.5), filter: ['all', line, k.filter, atGrade],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': k.case, 'line-width': zoomW(k.cw) },
    });
  }
  for (const k of classes) {
    add({
      id: `road-${k.id}`, type: 'line', 'source-layer': 'roads', minzoom: k.minzoom, filter: ['all', line, k.filter, atGrade],
      layout: { 'line-cap': k.dash ? 'butt' : 'round', 'line-join': 'round' },
      paint: { 'line-color': k.fill, 'line-width': zoomW(k.fw), ...(k.dash ? { 'line-dasharray': k.dash } : {}) },
    });
  }

  // bridges: dark edge so the span reads as a structure, lighter deck
  for (const k of classes) {
    if (!k.cw) continue;
    add({
      id: `bridge-case-${k.id}`, type: 'line', 'source-layer': 'roads', minzoom: k.minzoom, filter: ['all', line, k.filter, ['==', ['get', 'is_bridge'], true]],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': c.bridgeCase, 'line-width': zoomW(k.cw.map(([z, w]) => [z, w + (z >= 15 ? w * 0.22 + 1 : 0.6)])) },
    });
  }
  for (const k of classes) {
    if (!k.cw) continue;
    add({
      id: `bridge-${k.id}`, type: 'line', 'source-layer': 'roads', minzoom: k.minzoom, filter: ['all', line, k.filter, ['==', ['get', 'is_bridge'], true]],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': k.id === 'highway' ? c.roadHighway : k.fill === '#FFFFFF' ? '#FFFFFF' : k.fill, 'line-width': zoomW(k.fw) },
    });
  }
  add({
    id: 'bridge-path', type: 'line', 'source-layer': 'roads', minzoom: 15, filter: ['all', line, kindIn('path'), ['==', ['get', 'is_bridge'], true]],
    paint: { 'line-color': c.path, 'line-width': zoomW([[15, 0.8], [17, 2]]) },
  });

  // ---- labels ----
  add({
    id: 'water-label', type: 'symbol', 'source-layer': 'pois', minzoom: 12.5, filter: ['in', ['get', 'kind'], ['literal', ['water', 'bay', 'strait', 'sea']]],
    layout: { 'text-field': ['get', 'name'], 'text-font': FONT_IT, 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 10, 17, 14], 'text-letter-spacing': 0.1, 'text-max-width': 8 },
    paint: { 'text-color': c.waterLabel, 'text-halo-color': c.water, 'text-halo-width': 1.2 },
  });
  add({
    id: 'road-label-major', type: 'symbol', 'source-layer': 'roads', minzoom: 13, filter: ['all', line, kindIn('highway', 'major_road', 'medium_road'), ['has', 'name']],
    layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 10, 17, 13], 'symbol-spacing': 320, 'text-letter-spacing': 0.02, 'text-padding': 4 },
    paint: { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 1.6 },
  });
  add({
    id: 'road-label-minor', type: 'symbol', 'source-layer': 'roads', minzoom: 15, filter: ['all', line, kindIn('minor_road', 'other'), ['has', 'name']],
    layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 9.5, 18, 12], 'symbol-spacing': 280, 'text-padding': 4 },
    paint: { 'text-color': c.labelMuted, 'text-halo-color': c.halo, 'text-halo-width': 1.4 },
  });

  const poiFilter = ['all', ['has', 'name'], ['in', ['get', 'kind'], ['literal', ['marketplace', 'museum', 'attraction', 'monument', 'viewpoint', 'station', 'ferry_terminal', 'marina', 'park', 'theatre', 'hospital', 'library', 'townhall', 'university', 'stadium', 'lighthouse', 'castle', 'exhibition_centre', 'place_of_worship']]]];
  add({
    id: 'poi-dot', type: 'circle', 'source-layer': 'pois', minzoom: 15, filter: poiFilter,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 15, 2, 18, 3.5], 'circle-color': c.labelMuted, 'circle-stroke-color': c.halo, 'circle-stroke-width': 1 },
  });
  add({
    id: 'poi-label', type: 'symbol', 'source-layer': 'pois', minzoom: 15, filter: poiFilter,
    layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 10, 18, 12.5], 'text-anchor': 'top', 'text-offset': [0, 0.6], 'text-max-width': 7, 'symbol-sort-key': ['coalesce', ['get', 'sort_key'], 9999] },
    paint: { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 1.4 },
  });
  add({
    id: 'place-neighbourhood', type: 'symbol', 'source-layer': 'places', minzoom: 12.5, maxzoom: 16.5, filter: ['in', ['get', 'kind'], ['literal', ['neighbourhood', 'macrohood']]],
    layout: { 'text-field': ['get', 'name'], 'text-font': FONT_MED, 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 10, 16, 13], 'text-transform': 'uppercase', 'text-letter-spacing': 0.12, 'text-max-width': 8 },
    paint: { 'text-color': c.labelMuted, 'text-halo-color': c.halo, 'text-halo-width': 1.4 },
  });
  add({
    id: 'place-locality', type: 'symbol', 'source-layer': 'places', filter: ['in', ['get', 'kind'], ['literal', ['locality']]],
    layout: { 'text-field': ['get', 'name'], 'text-font': FONT_MED, 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 13, 15, 17], 'text-max-width': 8 },
    paint: { 'text-color': c.labelStrong, 'text-halo-color': c.halo, 'text-halo-width': 1.8 },
  });
  return L;
}
