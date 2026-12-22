// Facts about the bundled extract in public/basemap. Update together with tools/extract.mjs.
export const BASEMAP_META = {
  place: 'Rotterdam (Delfshaven), Netherlands',
  bounds: [4.418, 51.8945, 4.481, 51.9245],
  minzoom: 12,
  maxzoom: 15,
  // OSMF attribution guideline: "© OpenStreetMap contributors" linked to the copyright page, ODbL named and linked.
  // Protomaps: the tiles are an ODbL Produced Work of OSM; naming Protomaps is requested for its styles, not required.
  attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a> · <a href="https://opendatacommons.org/licenses/odbl/" target="_blank" rel="noopener noreferrer">ODbL</a> · Tiles: <a href="https://protomaps.com" target="_blank" rel="noopener noreferrer">Protomaps</a>',
  caption: 'Basemap: OpenStreetMap (Rotterdam) as a stand-in for the Harbor District level. Game coordinates, not GPS.',
};

/** Absolute URL of a bundled basemap asset, resolved against the page so it works from any Custom UI resource path. */
export function assetUrl(path) {
  const base = typeof document !== 'undefined' ? document.baseURI : 'http://localhost/';
  return new URL(`basemap/${path}`, base).href;
}
