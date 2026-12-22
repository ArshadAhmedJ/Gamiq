import { BASEMAP, BRAND } from './constants.js';
import { BASEMAP_META, assetUrl } from './basemapMeta.js';
import { buildBasemapLayers } from './basemapStyle.js';
import { buildOverlayLayers, sourceSpecs } from './overlay.js';

/** Ids of the layers that belong to the OSM basemap (hidden when the level art is shown). */
export function osmLayerIds(theme = 'light') {
  return buildBasemapLayers(theme).filter((l) => l.source === 'osm').map((l) => l.id);
}

/**
 * Complete style for one theme. `ctx` carries the live data so a theme switch keeps what is on screen.
 * ctx: { basemap, layer, clusters, selectedId, buildRange, lat, data: {hotspots, points, landmarks}, levelUrl, levelCoords, tilesUrl }
 */
export function buildStyle(theme, ctx) {
  const osmOn = ctx.basemap === 'osm';
  const osmLayers = buildBasemapLayers(theme).map((l) => (l.type === 'background' ? l : { ...l, layout: { ...(l.layout || {}), visibility: osmOn ? 'visible' : 'none' } }));
  const tiles = ctx.tilesUrl || `${assetUrl('tiles/')}{z}/{x}/{y}.mvt`;
  return {
    version: 8,
    name: `hitch-map-${theme}`,
    glyphs: `${assetUrl('fonts/')}{fontstack}/{range}.pbf`,
    transition: { duration: 0, delay: 0 },
    sources: {
      osm: { type: 'vector', tiles: [tiles], minzoom: BASEMAP_META.minzoom, maxzoom: BASEMAP_META.maxzoom, bounds: BASEMAP_META.bounds, attribution: BASEMAP_META.attribution },
      ...sourceSpecs({ hotspots: ctx.data.hotspots, points: ctx.data.points, landmarks: ctx.data.landmarks }),
    },
    layers: [...osmLayers, ...buildOverlayLayers(theme, ctx)],
  };
}

export const surfaceFor = (theme) => BRAND[theme].surface;
export const landFor = (theme) => BASEMAP[theme].land;
