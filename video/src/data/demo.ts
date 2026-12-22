// Demo world: harbor_district, pixel space of a 2000x1200 map (u = 2x, v = 1200 - 2y).
export type HotSpot = {
  id: 'A' | 'B' | 'C';
  name: string;
  u: number;
  v: number;
  runs: number;
  of: number;
  worstMs: number;
};

export const HOTSPOTS: HotSpot[] = [
  {id: 'A', name: 'Bridge', u: 1000, v: 600, runs: 31, of: 40, worstMs: 48.2},
  {id: 'B', name: 'Market plaza', u: 500, v: 340, runs: 18, of: 40, worstMs: 34.9},
  {id: 'C', name: 'Tunnel exit', u: 1660, v: 920, runs: 9, of: 40, worstMs: 27.3},
];

export const LANDMARKS = [
  {name: 'Docks', u: 300, v: 980},
  {name: 'Lighthouse', u: 1860, v: 160},
];

export const BRIDGE_FRAMES_OVER_BUDGET = 380;
export const REVISIT_FRAMES = 2340;
export const FIX_BUILD = 512;
export const BUDGET_MS = 16.7;
