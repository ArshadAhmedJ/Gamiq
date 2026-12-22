import { describe, it, expect } from 'vitest';
import { computeHotspots, labelFor, HARBOR_LANDMARKS } from '../src/core/hotspots.js';
import { compareBuilds, frameHistogram } from '../src/core/compare.js';
import { buildHistory } from '../src/core/history.js';
import { detectRegression } from '../src/core/regression.js';
import { generateSeedRuns, generateNextCapture, generateRegressionCapture } from '../src/core/seed.js';

const flat = (runs) =>
  runs.flatMap(({ meta, rows }) => rows.map((r) => ({ x: r.x, y: r.y, frameMs: r.frameMs, over: r.over, captureId: meta.runId, build: meta.build })));
const caps = (runs) => runs.map((r) => ({ id: r.meta.runId, build: r.meta.build, sampleEvery: r.meta.sampleEvery }));

const seed = generateSeedRuns();
const next = generateNextCapture();
const reg = generateRegressionCapture();
const hs = computeHotspots(flat(seed), { eps: 20, minPts: 20 }).map((h) => h.summary);
const spot = (name) => {
  const s = hs.find((x) => labelFor(x, HARBOR_LANDMARKS) === name);
  return { cx: s.cx, cy: s.cy, radius: s.radius };
};
const at512 = { kept: flat(seed).concat(flat(next)), caps: caps(seed).concat(caps(next)) };
const at519 = { kept: at512.kept.concat(flat(reg)), caps: at512.caps.concat(caps(reg)) };

const fix = (name) => ({ ...spot(name), fixedInBuild: 512 });

describe('compareBuilds', () => {
  it('bridge: the p95 drop is real, CI fully below 0', () => {
    const c = compareBuilds(fix('Bridge'), at512.caps, at512.kept);
    expect(c.state).toBe('real');
    expect(c.ci95[1]).toBeLessThan(0);
    expect(c.ci95[1]).toBeLessThanOrEqual(-1);
    expect(c.deltaOverPts).toBeLessThan(0);
    expect(c.before.runs).toBe(40);
    expect(c.after.runs).toBe(2);
    expect(c.message).toMatch(/^Real improvement: over-budget frames [\d.]+% → [\d.]+% \(-[\d.]+ pts, 95% CI -[\d.]+ to -[\d.]+\); p95 [\d.]+ → [\d.]+ ms\.$/);
  });
  it('bridge stays real across seeds and iteration counts', () => {
    for (const seed of [0x5eed1e, 1, 42, 987654]) {
      for (const iterations of [1000, 2000, 5000]) {
        const c = compareBuilds(fix('Bridge'), at512.caps, at512.kept, { seed, iterations });
        expect(c.state).toBe('real');
        expect(c.ci95[1]).toBeLessThanOrEqual(-1);
      }
    }
  });
  it('bridge is still real for the fix window when build 519 is loaded', () => {
    const c = compareBuilds(fix('Bridge'), at519.caps, at519.kept, { untilBuild: 519 });
    expect(c.state).toBe('real');
    expect(c.after.runs).toBe(2);
    expect(compareBuilds(fix('Bridge'), at519.caps, at519.kept).after.runs).toBe(3);
  });
  it('a lower spike rate that still has over-budget frames is improved, not fixed (agrees with the gate)', () => {
    const c = compareBuilds(fix('Bridge'), at519.caps, at519.kept);
    expect(['improved', 'noise']).toContain(c.state);
    expect(c.state).not.toBe('real');
    if (c.state === 'improved') expect(c.message).toMatch(/^Improved, not fixed: .* frames are still over budget, so the Done gate stays closed\.$/);
  });
  it('is deterministic', () => {
    expect(compareBuilds(fix('Bridge'), at512.caps, at512.kept)).toEqual(compareBuilds(fix('Bridge'), at512.caps, at512.kept));
  });
  it('plaza still spikes, so it gets a verdict that is not real', () => {
    const c = compareBuilds(fix('Market plaza'), at512.caps, at512.kept);
    expect(['worse', 'noise']).toContain(c.state);
  });
  it('tunnel is insufficient', () => {
    const c = compareBuilds(fix('Tunnel exit'), at512.caps, at512.kept);
    expect(c.state).toBe('insufficient');
    expect(c.message).toBe('Not enough data: 0 runs from build ≥ 512 re-visited this area.');
  });
  it('needs a fix build first', () => {
    const c = compareBuilds({ ...spot('Bridge'), fixedInBuild: null }, at512.caps, at512.kept);
    expect(c.state).toBe('no_fix_build');
  });
});

describe('frameHistogram', () => {
  it('each side sums to 1', () => {
    const h = frameHistogram(fix('Bridge'), at512.caps, at512.kept);
    expect(h.budgetMs).toBe(16.7);
    expect(h.bins.length).toBe(30);
    expect(h.bins.reduce((s, b) => s + b.before, 0)).toBeCloseTo(1, 9);
    expect(h.bins.reduce((s, b) => s + b.after, 0)).toBeCloseTo(1, 9);
  });
  it('puts everything in before without a fix build', () => {
    const h = frameHistogram({ ...spot('Bridge'), fixedInBuild: null }, at512.caps, at512.kept);
    expect(h.bins.reduce((s, b) => s + b.before, 0)).toBeCloseTo(1, 9);
    expect(h.bins.reduce((s, b) => s + b.after, 0)).toBe(0);
  });
});

describe('buildHistory', () => {
  it('bridge: first seen and rows for builds 500-512', () => {
    const h = buildHistory(spot('Bridge'), at512.caps, at512.kept);
    expect(h.firstSeenBuild).toBe(500);
    expect(h.perBuild.map((b) => b.build)).toEqual(Array.from({ length: 13 }, (_, i) => 500 + i));
    expect(h.perBuild[12].overInside).toBe(0);
    expect(h.buildsVisited).toBe(13);
    expect(h.message).toBe(`First seen in build 500; over budget in ${h.buildsBad} of 13 builds that visited.`);
  });
  it('reports a spot that was never over budget', () => {
    const h = buildHistory({ cx: 100, cy: 550, radius: 10 }, at512.caps, at512.kept);
    expect(h.firstSeenBuild).toBeNull();
    expect(h.message).toMatch(/^Never over budget in \d+ builds that visited\.$/);
  });
});

describe('detectRegression', () => {
  const bridge = { ...spot('Bridge'), verifiedBuild: 512 };
  it('is false before build 519 is loaded', () => {
    const r = detectRegression(bridge, at512.caps, at512.kept);
    expect(r).toEqual({ regressed: false, build: null, overInside: 0, message: null });
  });
  it('is true with build 519', () => {
    const r = detectRegression(bridge, at519.caps, at519.kept);
    expect(r.regressed).toBe(true);
    expect(r.build).toBe(519);
    expect(r.overInside).toBeGreaterThanOrEqual(3);
    expect(r.message).toBe(`Regressed in build 519: ${r.overInside} frames over budget after it was verified in build 512.`);
  });
  it('ignores a hot spot that was never verified', () => {
    expect(detectRegression({ ...bridge, verifiedBuild: null }, at519.caps, at519.kept).regressed).toBe(false);
  });
  it('regression capture is one run, seed_r43, spikes 22-31 ms', () => {
    expect(reg.length).toBe(1);
    expect(reg[0].meta).toMatchObject({ runId: 'seed_r43', build: 519 });
    const spikes = reg[0].rows.filter((r) => r.over && Math.hypot(r.x - 500, r.y - 300) < 30);
    expect(spikes.length).toBeGreaterThanOrEqual(3);
    expect(spikes.every((r) => r.frameMs >= 22 && r.frameMs <= 31)).toBe(true);
  });
});
