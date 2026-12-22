// Runs the real Gamiq engine once, in the browser, and shapes the result for the page.
import { generateSeedRuns, generateNextCapture, generateRegressionCapture } from '@core/seed.js';
import { compareBuilds, frameHistogram } from '@core/compare.js';
import { buildHistory } from '@core/history.js';
import { detectRegression } from '@core/regression.js';
import { computeHotspots, labelFor, HARBOR_LANDMARKS } from '@core/hotspots.js';
import { dbscan } from '@core/dbscan.js';
import { evaluateEvidence } from '@core/evidence.js';
import { SEED_BUDGET_MS } from '@core/seed.js';

const PARAMS = { eps: 20, minPts: 20 };
const FIXED_BUILD = 512;

const toPoints = (runs) =>
  runs.flatMap((r) => r.rows.map((p) => ({ x: p.x, y: p.y, frameMs: p.frameMs, over: p.over, captureId: r.meta.runId, build: r.meta.build })));

export function runEngine() {
  const seed = generateSeedRuns();
  const next = generateNextCapture();
  const seedPts = toPoints(seed);
  const nextPts = toPoints(next);
  const allPts = [...seedPts, ...nextPts];
  const capsBefore = seed.map((r) => ({ id: r.meta.runId, build: r.meta.build, sampleEvery: r.meta.sampleEvery }));
  const capsAfter = [...seed, ...next].map((r) => ({ id: r.meta.runId, build: r.meta.build, sampleEvery: r.meta.sampleEvery }));

  const found = computeHotspots(seedPts, PARAMS);
  // v1.1: the regression capture (build 519) and the evidence loop over every capture
  const reg = generateRegressionCapture();
  const regPts = toPoints(reg);
  const capsAll = [...seed, ...next, ...reg].map((r) => ({ id: r.meta.runId, build: r.meta.build, sampleEvery: r.meta.sampleEvery }));
  const everyPt = [...allPts, ...regPts];
  const hotspots = found.map((h, i) => {
    const s = h.summary;
    const label = labelFor(s, HARBOR_LANDMARKS, i + 1);
    const hs = { ...s, label, issueKey: `GAME-${12 + i}`, id: label.toLowerCase().replace(/[^a-z]+/g, '_') };
    const probe = { cx: s.cx, cy: s.cy, radius: s.radius, fixedInBuild: FIXED_BUILD };
    hs.before = evaluateEvidence(probe, capsBefore, seedPts);
    hs.after = evaluateEvidence(probe, capsAfter, allPts);
    hs.compare = compareBuilds(probe, capsAfter, allPts);
    hs.histogram = frameHistogram(probe, capsAfter, allPts);
    hs.history = buildHistory(probe, capsAfter, allPts);
    hs.regression = detectRegression({ ...probe, verifiedBuild: hs.after.state === 'verified' ? FIXED_BUILD : null }, capsAll, everyPt);
    return hs;
  });

  // over-budget frames in run/row order, labelled by DBSCAN exactly as the engine does
  const over = []; const meta = [];
  seed.forEach((r, ri) => r.rows.forEach((p, j) => { if (p.over) { over.push({ x: p.x, y: p.y }); meta.push([ri, j, p.frameMs]); } }));
  const { labels } = dbscan(over, PARAMS);
  const overPoints = over.map((p, i) => ({ x: p.x, y: p.y, run: meta[i][0], idx: meta[i][1], ms: meta[i][2], label: labels[i], cluster: owner(hotspots, p, labels[i]) }));

  // run build 512 through the matcher with the three filed issues known: nothing new may be filed
  const rematch = computeHotspots(allPts, PARAMS, hotspots.map((h) => ({ id: h.id, cx: h.cx, cy: h.cy, radius: h.radius })));
  const dedupe = { matched: rematch.filter((m) => m.hotspotId).length, created: rematch.filter((m) => !m.hotspotId).length };

  const paths = seed.map((r) => ({ id: r.meta.runId, build: r.meta.build, pts: r.rows.map((p) => [p.x, p.y, p.over ? 1 : 0, p.frameMs]) }));
  const nextPaths = next.map((r) => ({ id: r.meta.runId, build: r.meta.build, pts: r.rows.map((p) => [p.x, p.y, p.over ? 1 : 0, p.frameMs]) }));
  const nextBuild = next[0].meta.build;

  const rowsOver = seedPts.length;
  const traceRun = seed.reduce((a, b) => (b.rows.filter((r) => r.over).length > a.rows.filter((r) => r.over).length ? b : a));
  const regRun = reg[0];
  const bridge = hotspots[0];
  const regression = {
    runId: regRun.meta.runId, build: regRun.meta.build,
    path: regRun.rows.map((p) => [p.x, p.y, p.over ? 1 : 0]),
    inside: regRun.rows.filter((p) => p.over && Math.hypot(p.x - bridge.cx, p.y - bridge.cy) <= bridge.radius).length,
  };
  return {
    regression,
    budgetMs: SEED_BUDGET_MS, params: PARAMS, fixedBuild: FIXED_BUILD, nextBuild,
    runs: seed.length, framesKept: rowsOver, framesOver: over.length,
    hotspots, overPoints, paths, nextPaths, dedupe,
    trace: { runId: traceRun.meta.runId, build: traceRun.meta.build, rows: traceRun.rows.map((r) => [r.t, r.frameMs, r.over ? 1 : 0]) },
  };
}

// which hot spot a clustered frame belongs to: nearest centroid among the engine's clusters
function owner(hotspots, p, label) {
  if (label < 0) return -1;
  let best = -1; let bd = Infinity;
  hotspots.forEach((h, i) => { const d = Math.hypot(h.cx - p.x, h.cy - p.y); if (d < bd) { bd = d; best = i; } });
  return best;
}

export const world = runEngine();
