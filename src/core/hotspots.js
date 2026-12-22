import { dbscan } from './dbscan.js';

export const HARBOR_LANDMARKS = [
  { name: 'Bridge', x: 500, y: 300 },
  { name: 'Market plaza', x: 250, y: 430 },
  { name: 'Tunnel exit', x: 830, y: 140 },
  { name: 'Docks', x: 150, y: 110 },
  { name: 'Lighthouse', x: 930, y: 520 },
];

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function percentile(sorted, q) {
  // nearest rank
  const k = Math.max(0, Math.ceil(q * sorted.length) - 1);
  return sorted[k];
}

// radius = 90th percentile distance from the centroid + eps/2
export function summarizeCluster(overPoints, indices, keptPoints, { eps = 20 } = {}) {
  const pts = indices.map((i) => overPoints[i]);
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const dists = pts.map((p) => dist(p, { x: cx, y: cy })).sort((a, b) => a - b);
  const radius = percentile(dists, 0.9) + eps / 2;
  const ms = pts.map((p) => p.frameMs).sort((a, b) => a - b);
  const builds = pts.map((p) => p.build);
  const visited = new Set();
  for (const p of keptPoints) if (dist(p, { x: cx, y: cy }) <= radius) visited.add(p.captureId);
  return {
    cx,
    cy,
    radius,
    runsAffected: new Set(pts.map((p) => p.captureId)).size,
    runsVisited: visited.size,
    framesOver: pts.length,
    worstMs: ms[ms.length - 1],
    p95Ms: percentile(ms, 0.95),
    firstBuild: Math.min(...builds),
    lastBadBuild: Math.max(...builds),
  };
}

// Each summary takes the nearest unclaimed existing hot spot whose centroid is within max(old radius, new radius).
export function matchClusters(summaries, existingHotspots) {
  const pairs = [];
  summaries.forEach((s, si) => {
    existingHotspots.forEach((h, hi) => {
      const d = dist({ x: s.cx, y: s.cy }, { x: h.cx, y: h.cy });
      if (d <= Math.max(s.radius, h.radius)) pairs.push({ si, hi, d });
    });
  });
  pairs.sort((a, b) => a.d - b.d);
  const result = summaries.map((summary) => ({ summary, hotspotId: null }));
  const taken = new Set();
  for (const { si, hi } of pairs) {
    if (result[si].hotspotId !== null || taken.has(hi)) continue;
    result[si].hotspotId = String(existingHotspots[hi].id);
    taken.add(hi);
  }
  return result;
}

export function computeHotspots(keptPoints, { eps, minPts }, existingHotspots = []) {
  const over = keptPoints.filter((p) => p.over);
  const { clusters } = dbscan(over, { eps, minPts });
  const summaries = clusters
    .map((idx) => summarizeCluster(over, idx, keptPoints, { eps }))
    .sort((a, b) => b.runsAffected - a.runsAffected || b.framesOver - a.framesOver);
  return matchClusters(summaries, existingHotspots);
}

// Nearest landmark within 80 units, else "Hotspot N" (n is the 1-based position of the cluster).
export function labelFor(summary, landmarks, n = 1) {
  let best = null;
  let bestD = 80;
  for (const l of landmarks) {
    const d = dist({ x: summary.cx, y: summary.cy }, l);
    if (d <= bestD) { best = l; bestD = d; }
  }
  return best ? best.name : `Hotspot ${n}`;
}
