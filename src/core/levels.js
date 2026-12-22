// Bundled level maps other than the Harbor District demo. A map id found here gets these settings the first
// time a capture names it; any other id gets neutral defaults the Setup tab can refine.
export const LEVELS = {
  tps_level: {
    id: 'tps_level',
    name: 'Reactor (Godot TPS demo)',
    imageKey: 'maps/tps_level.svg',
    imageW: 1200,
    imageH: 1200,
    // world x = engine x, world y = engine z, in meters
    cal: { scale: 4.540583, rot: 0, tx: 583.5398, ty: 594.308, flipY: false },
    // A hotspot circle is about the 90th percentile spread plus eps/2, so eps has to be a few meters for a
    // player running past to land enough sampled frames inside it. 2.5 m would leave a circle under 3 m wide.
    eps: 6,
    minPts: 3,
  },
};

export const NEUTRAL_DEFAULTS = { imageW: 1000, imageH: 1000, cal: { scale: 1, rot: 0, tx: 0, ty: 0, flipY: false }, eps: 20, minPts: 10 };

/** The settings a new map row gets: the registry entry when there is one, else neutral defaults named after the id. */
export function mapDefaults(mapId) {
  const entry = LEVELS[mapId];
  if (entry) return { ...entry, cal: { ...entry.cal } };
  return { id: mapId, name: mapId, imageKey: `maps/${mapId}.svg`, ...NEUTRAL_DEFAULTS, cal: { ...NEUTRAL_DEFAULTS.cal } };
}

/** True when a stored row of a bundled level no longer matches the registry (for example neutral defaults from an early upload). */
export function needsRegistrySync(row) {
  const entry = row && LEVELS[row.id];
  if (!entry) return false;
  const same = (a, b) => Math.abs(a - b) < 1e-9;
  return row.name !== entry.name || row.imageKey !== entry.imageKey || row.imageW !== entry.imageW || row.imageH !== entry.imageH
    || row.eps !== entry.eps || row.minPts !== entry.minPts || row.cal.flipY !== entry.cal.flipY
    || !same(row.cal.scale, entry.cal.scale) || !same(row.cal.rot, entry.cal.rot) || !same(row.cal.tx, entry.cal.tx) || !same(row.cal.ty, entry.cal.ty);
}

// Frame budget shown and used for a map's analysis: the map's own value, else the platform's, else the seed default.
export const effectiveBudgetMs = (mapBudget, platformBudget, fallback) => mapBudget || platformBudget || fallback;
