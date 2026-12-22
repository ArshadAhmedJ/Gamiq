import { describe, it, expect } from 'vitest';
import { LEVELS, mapDefaults, needsRegistrySync } from '../src/core/levels.js';
import { summaryFor } from '../src/jira.js';
import { computeHotspots } from '../src/core/hotspots.js';
import { evaluateEvidence } from '../src/core/evidence.js';

const neutralRow = (id) => ({ id, name: id, imageKey: `maps/${id}.svg`, imageW: 1000, imageH: 1000, cal: { scale: 1, rot: 0, tx: 0, ty: 0, flipY: false }, eps: 20, minPts: 10, projectKey: 'GAME' });

describe('level registry', () => {
  it('gives a bundled level its registry settings', () => {
    const d = mapDefaults('tps_level');
    expect(d).toMatchObject({ id: 'tps_level', name: 'Reactor (Godot TPS demo)', imageKey: 'maps/tps_level.svg', imageW: 1200, imageH: 1200 });
    expect(d.cal).toEqual({ scale: 4.540583, rot: 0, tx: 583.5398, ty: 594.308, flipY: false });
  });

  it('gives an unknown map the neutral defaults named after its id', () => {
    expect(mapDefaults('my_level')).toEqual({ ...neutralRow('my_level'), projectKey: undefined });
  });

  it('does not let a caller change the registry through the returned calibration', () => {
    mapDefaults('tps_level').cal.scale = 99;
    expect(LEVELS.tps_level.cal.scale).toBe(4.540583);
  });

  it('syncs a stored bundled level that still has neutral defaults, and leaves matching or unknown rows alone', () => {
    expect(needsRegistrySync(neutralRow('tps_level'))).toBe(true);
    expect(needsRegistrySync({ ...mapDefaults('tps_level'), projectKey: 'GAME' })).toBe(false);
    expect(needsRegistrySync(neutralRow('my_level'))).toBe(false);
    expect(needsRegistrySync(null)).toBe(false);
  });
});

describe('issue summary', () => {
  const h = { label: 'Hotspot 1', runsAffected: 3, runsVisited: 4, worstMs: 80.04 };
  it('names the level when given one', () => {
    expect(summaryFor(h, 'Reactor (Godot TPS demo)')).toBe('[Gamiq] Reactor (Godot TPS demo): Hotspot 1 \u2014 3/4 runs, worst 80.0 ms');
  });
  it('keeps the short form without a level name', () => {
    expect(summaryFor(h)).toBe('[Gamiq] Hotspot 1 \u2014 3/4 runs, worst 80.0 ms');
  });
});

// Meter-scale world: a hotspot found with the registry settings must be re-visitable by a normal pass.
describe('tps_level clustering at meter scale', () => {
  const { eps, minPts } = LEVELS.tps_level;
  const spike = (i, run, x, y) => ({ x: x + (i % 3) * 0.7, y: y + (i % 2) * 0.9, z: 0, frameMs: 70, over: true, build: 1, captureId: `r${run}` });
  const kept = [];
  for (let run = 0; run < 4; run++) for (let i = 0; i < 3; i++) kept.push(spike(i, run, 20, -15));
  const [{ summary: s }] = computeHotspots(kept, { eps, minPts });

  it('finds one hotspot across runs', () => {
    expect(s.runsAffected).toBe(4);
    expect(s.cx).toBeGreaterThan(19); expect(s.cx).toBeLessThan(23);
  });

  it('draws a circle wide enough to hold a running pass (more than 3 m across)', () => {
    expect(s.radius * 2).toBeGreaterThan(6);
  });

  it('accepts a clean pass that records every frame and rejects one that records 1 in 30', () => {
    const spot = { cx: s.cx, cy: s.cy, radius: s.radius, fixedInBuild: 2 };
    const pass = (n) => Array.from({ length: n }, (_, i) => ({ x: s.cx - s.radius * 0.8 + (i / n) * s.radius * 1.6, y: s.cy, z: 0, frameMs: 10, over: false, build: 2, captureId: 'fix' }));
    const caps = [{ id: 'fix', build: 2, sampleEvery: 1 }];
    expect(evaluateEvidence(spot, caps, pass(240), { K: 60 }).verified).toBe(true);
    expect(evaluateEvidence(spot, caps, pass(8), { K: 60 }).verified).toBe(false);
  });
});

describe('per-map frame budget', () => {
  it('prefers the map value, then the platform, then the fallback', async () => {
    const { effectiveBudgetMs } = await import('../src/core/levels.js');
    expect(effectiveBudgetMs(33.3, 16.7, 16.7)).toBe(33.3);
    expect(effectiveBudgetMs(null, 16.7, 20)).toBe(16.7);
    expect(effectiveBudgetMs(null, null, 20)).toBe(20);
  });
  it('names the budget in the Jira description', async () => {
    const { describeHotspot } = await import('../src/jira.js');
    const h = { cx: 1, cy: 2, radius: 3, runsAffected: 1, runsVisited: 2, framesOver: 4, worstMs: 50, p95Ms: 40, firstBuild: 1, lastBadBuild: 2 };
    expect(JSON.stringify(describeHotspot(h, 'Reactor', 33.3))).toContain('Frames over budget (33.3 ms): 4');
    expect(JSON.stringify(describeHotspot(h, 'Reactor'))).toContain('Frames over budget: 4');
  });
});
