import { runsInside, weightedPercentile } from './compare.js';

export function buildHistory(hotspot, captures, keptPoints) {
  const byBuild = new Map();
  for (const r of runsInside(hotspot, captures, keptPoints)) {
    if (!byBuild.has(r.build)) byBuild.set(r.build, { runs: 0, pts: [] });
    const b = byBuild.get(r.build);
    b.runs++;
    for (const p of r.pts) b.pts.push(p);
  }
  const perBuild = [...byBuild.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([build, { runs, pts }]) => {
      const estFrames = pts.reduce((s, p) => s + p.w, 0);
      const overInside = pts.filter((p) => p.over).length;
      return { build, runsVisited: runs, estFrames, overInside, overRate: estFrames ? overInside / estFrames : 0, p95: weightedPercentile(pts, 0.95) };
    });
  const bad = perBuild.filter((b) => b.overInside > 0);
  const firstSeenBuild = bad.length ? bad[0].build : null;
  const message =
    firstSeenBuild === null
      ? `Never over budget in ${perBuild.length} builds that visited.`
      : `First seen in build ${firstSeenBuild}; over budget in ${bad.length} of ${perBuild.length} builds that visited.`;
  return { perBuild, firstSeenBuild, buildsBad: bad.length, buildsVisited: perBuild.length, message };
}
