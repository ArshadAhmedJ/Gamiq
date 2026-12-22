import { mulberry32 } from './prng.js';

const fmt = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const r1 = (v) => Math.round(v * 10) / 10;

// Kept points inside the hot spot, grouped by capture, as { ms, w } pairs.
// A kept point stands for `over ? 1 : sampleEvery` real frames.
export function runsInside(hotspot, captures, keptPoints) {
  const byId = new Map(captures.map((c) => [c.id, { build: c.build, every: c.sampleEvery ?? 30, pts: [] }]));
  for (const p of keptPoints) {
    const c = byId.get(p.captureId);
    if (!c) continue;
    if (Math.hypot(p.x - hotspot.cx, p.y - hotspot.cy) > hotspot.radius) continue;
    c.pts.push({ ms: p.frameMs, w: p.over ? 1 : c.every, over: !!p.over });
  }
  return [...byId.entries()].filter(([, c]) => c.pts.length > 0).map(([id, c]) => ({ id, build: c.build, pts: c.pts }));
}

// Weighted nearest-rank percentile of { ms, w } pairs. Null when empty.
export function weightedPercentile(pts, q) {
  if (pts.length === 0) return null;
  const sorted = pts.slice().sort((a, b) => a.ms - b.ms);
  const total = sorted.reduce((s, p) => s + p.w, 0);
  const target = q * total;
  let acc = 0;
  for (const p of sorted) {
    acc += p.w;
    if (acc >= target) return p.ms;
  }
  return sorted[sorted.length - 1].ms;
}

function sideStats(runs, budgetMs) {
  const pts = runs.flatMap((r) => r.pts);
  const estFrames = pts.reduce((s, p) => s + p.w, 0);
  const overW = pts.reduce((s, p) => s + (p.ms > budgetMs ? p.w : 0), 0);
  return {
    runs: runs.length,
    estFrames,
    p50: pts.length ? r1(weightedPercentile(pts, 0.5)) : null,
    p95: pts.length ? r1(weightedPercentile(pts, 0.95)) : null,
    overRate: estFrames ? overW / estFrames : 0,
  };
}

// Weighted over-budget share (0..1) of a set of runs, resampled with replacement.
function resampleShare(runs, rand) {
  let over = 0;
  let total = 0;
  for (let i = 0; i < runs.length; i++) {
    const r = runs[Math.floor(rand() * runs.length)];
    over += r.overW;
    total += r.totalW;
  }
  return total ? over / total : 0;
}

export function compareBuilds(hotspot, captures, keptPoints, { budgetMs = 16.7, iterations = 2000, seed = 0x5eed1e, minRunsAfter = 1, K = 60, untilBuild = null } = {}) {
  const B = hotspot.fixedInBuild;
  const runs = runsInside(hotspot, captures, keptPoints);
  if (B === null || B === undefined) {
    return {
      state: 'no_fix_build',
      before: sideStats(runs, budgetMs),
      after: sideStats([], budgetMs),
      deltaP95: null,
      deltaOverPts: null,
      ci95: null,
      message: 'Set "Fixed in build" in the Hotspot evidence panel first.',
    };
  }
  const beforeRuns = runs.filter((r) => r.build < B);
  const afterRuns = runs.filter((r) => r.build >= B && (untilBuild === null || untilBuild === undefined || r.build < untilBuild));
  const before = sideStats(beforeRuns, budgetMs);
  const after = sideStats(afterRuns, budgetMs);
  const keptAfter = afterRuns.reduce((s, r) => s + r.pts.length, 0);
  const overAfter = afterRuns.reduce((s, r) => s + r.pts.filter((p) => p.ms > budgetMs).length, 0);
  if (afterRuns.length < minRunsAfter || (keptAfter < K && overAfter === 0) || beforeRuns.length === 0) {
    return {
      state: 'insufficient',
      before,
      after,
      deltaP95: null,
      deltaOverPts: null,
      ci95: null,
      message: `Not enough data: ${afterRuns.length} runs from build ≥ ${B} re-visited this area.`,
    };
  }

  const tally = (rs) =>
    rs.map((r) => ({
      overW: r.pts.reduce((s, p) => s + (p.ms > budgetMs ? p.w : 0), 0),
      totalW: r.pts.reduce((s, p) => s + p.w, 0),
    }));
  const bT = tally(beforeRuns);
  const aT = tally(afterRuns);
  const rand = mulberry32(seed);
  const deltas = new Array(iterations);
  for (let i = 0; i < iterations; i++) {
    const a = resampleShare(aT, rand);
    deltas[i] = (a - resampleShare(bT, rand)) * 100;
  }
  deltas.sort((x, y) => x - y);
  const lo = deltas[Math.floor(0.025 * (iterations - 1))];
  const hi = deltas[Math.ceil(0.975 * (iterations - 1))];
  const deltaP95 = r1(after.p95 - before.p95);
  const deltaOverPts = r1((after.overRate - before.overRate) * 100);
  const ci95 = [r1(lo), r1(hi)];
  let state = 'noise';
  if (hi < 0) state = overAfter > 0 ? 'improved' : 'real';
  else if (lo > 0) state = 'worse';
  const ci = `${fmt(ci95[0])} to ${fmt(ci95[1])}`;
  const pb = fmt(before.overRate * 100);
  const pa = fmt(after.overRate * 100);
  const message =
    state === 'improved'
      ? `Improved, not fixed: over-budget frames ${pb}% → ${pa}% (${fmt(deltaOverPts)} pts, 95% CI ${ci}), but ${overAfter} frames are still over budget, so the Done gate stays closed.`
      : state === 'real'
      ? `Real improvement: over-budget frames ${pb}% → ${pa}% (${fmt(deltaOverPts)} pts, 95% CI ${ci}); p95 ${fmt(before.p95)} → ${fmt(after.p95)} ms.`
      : state === 'worse'
        ? `Worse after the fix: over-budget frames ${pb}% → ${pa}% (+${fmt(deltaOverPts)} pts, 95% CI ${ci}).`
        : `Within noise: the change in over-budget frames (${fmt(deltaOverPts)} pts) sits inside the 95% CI (${ci}).`;
  return { state, before, after, deltaP95, deltaOverPts, ci95, message };
}

export function frameHistogram(hotspot, captures, keptPoints, { binMs = 2, maxMs = 60, budgetMs = 16.7, untilBuild = null } = {}) {
  const B = hotspot.fixedInBuild;
  const runs = runsInside(hotspot, captures, keptPoints);
  const n = Math.ceil(maxMs / binMs);
  const bins = Array.from({ length: n }, (_, i) => ({ lo: i * binMs, hi: Math.min((i + 1) * binMs, maxMs), before: 0, after: 0 }));
  const totals = { before: 0, after: 0 };
  for (const r of runs) {
    if (untilBuild !== null && untilBuild !== undefined && B !== null && B !== undefined && r.build >= untilBuild) continue;
    const side = B === null || B === undefined || r.build < B ? 'before' : 'after';
    for (const p of r.pts) {
      const k = Math.min(n - 1, Math.max(0, Math.floor(p.ms / binMs)));
      bins[k][side] += p.w;
      totals[side] += p.w;
    }
  }
  for (const b of bins) {
    b.before = totals.before ? b.before / totals.before : 0;
    b.after = totals.after ? b.after / totals.after : 0;
  }
  return { bins, budgetMs };
}
