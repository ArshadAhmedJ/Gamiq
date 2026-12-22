import { describe, it, expect } from 'vitest';
import { mulberry32 } from '../src/core/prng.js';
import { solveSimilarity, worldToPixel, pixelToWorld, HARBOR_CAL } from '../src/core/calibration.js';
import { dbscan } from '../src/core/dbscan.js';
import { parseCaptureCsv, toCaptureCsv, unwrapCaptureBody } from '../src/core/csv.js';
import { computeHotspots, labelFor, matchClusters, HARBOR_LANDMARKS } from '../src/core/hotspots.js';
import { evaluateEvidence } from '../src/core/evidence.js';
import { generateSeedRuns, generateNextCapture } from '../src/core/seed.js';

const EPS = 20;
const MIN_PTS = 20;
const flat = (runs) =>
  runs.flatMap(({ meta, rows }) => rows.map((r) => ({ x: r.x, y: r.y, frameMs: r.frameMs, over: r.over, captureId: meta.runId, build: meta.build })));
const caps = (runs) => runs.map((r) => ({ id: r.meta.runId, build: r.meta.build, sampleEvery: r.meta.sampleEvery }));

describe('prng', () => {
  it('is deterministic and in [0,1)', () => {
    const a = mulberry32(1);
    const b = mulberry32(1);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('calibration', () => {
  it('solves the Harbor calibration from two landmarks', () => {
    const cal = solveSimilarity({ x: 500, y: 300 }, { u: 1000, v: 600 }, { x: 250, y: 430 }, { u: 500, v: 340 }, { flipY: true });
    expect(cal.scale).toBeCloseTo(2);
    expect(cal.rot).toBeCloseTo(0);
    expect(cal.tx).toBeCloseTo(0);
    expect(cal.ty).toBeCloseTo(1200);
  });
  it('maps landmarks to the documented pixels and round-trips', () => {
    expect(worldToPixel(HARBOR_CAL, { x: 830, y: 140 })).toEqual({ u: 1660, v: 920 });
    expect(worldToPixel(HARBOR_CAL, { x: 150, y: 110 })).toEqual({ u: 300, v: 980 });
    const back = pixelToWorld(HARBOR_CAL, worldToPixel(HARBOR_CAL, { x: 123, y: 456 }));
    expect(back.x).toBeCloseTo(123);
    expect(back.y).toBeCloseTo(456);
  });
  it('round-trips a rotated, unflipped transform', () => {
    const w1 = { x: 10, y: 20 };
    const w2 = { x: 110, y: 70 };
    const cal = solveSimilarity(w1, { u: 5, v: 5 }, w2, { u: 5, v: 125 });
    const p = worldToPixel(cal, w2);
    expect(p.u).toBeCloseTo(5);
    expect(p.v).toBeCloseTo(125);
    const w = pixelToWorld(cal, { u: 5, v: 65 });
    expect(worldToPixel(cal, w).v).toBeCloseTo(65);
  });
});

describe('dbscan', () => {
  it('finds planted clusters and labels the rest as noise', () => {
    const rand = mulberry32(7);
    const pts = [];
    for (let i = 0; i < 40; i++) pts.push({ x: 100 + rand() * 10, y: 100 + rand() * 10 });
    for (let i = 0; i < 40; i++) pts.push({ x: 600 + rand() * 10, y: 400 + rand() * 10 });
    pts.push({ x: 350, y: 250 }, { x: 900, y: 50 }, { x: 10, y: 590 });
    const { labels, clusters } = dbscan(pts, { eps: 20, minPts: 10 });
    expect(clusters.length).toBe(2);
    expect(clusters.map((c) => c.length).sort()).toEqual([40, 40]);
    expect(Array.from(labels.slice(80))).toEqual([-1, -1, -1]);
  });
  it('treats a sparse set as all noise', () => {
    const pts = Array.from({ length: 30 }, (_, i) => ({ x: i * 100, y: 0 }));
    const { labels, clusters } = dbscan(pts, { eps: 20, minPts: 3 });
    expect(clusters.length).toBe(0);
    expect(labels.every((l) => l === -1)).toBe(true);
  });
});

describe('csv', () => {
  const header = 'run_id,map,build,platform,t_ms,frame_ms,x,y,z';
  it('filters a raw capture: over-budget frames plus every Nth', () => {
    const lines = [header];
    for (let i = 0; i < 100; i++) lines.push(`r1,harbor_district,511,pc,${i * 33.3},${i === 50 ? 40 : 12},${i},10,0`);
    const { meta, rows, errors } = parseCaptureCsv(lines.join('\n'), { budgetMs: 33.3 });
    expect(errors).toEqual([]);
    expect(meta).toMatchObject({ runId: 'r1', map: 'harbor_district', build: 511, platform: 'pc', framesTotal: 100, sampleEvery: 30 });
    expect(rows.length).toBe(5); // frames 0,30,60,90 + the spike at 50
    expect(rows.filter((r) => r.over).length).toBe(1);
  });
  it('reads pre-filtered input with the kept column and trailer comment', () => {
    const text = `${header},kept\nr2,m,3,pc,0,11,1,2,3,s\nr2,m,3,pc,40,47.8,2,3,4,o\n# frames_total=72000 sample_every=30\n`;
    const { meta, rows } = parseCaptureCsv(text, { budgetMs: 33.3 });
    expect(rows.map((r) => r.over)).toEqual([false, true]);
    expect(meta.framesTotal).toBe(72000);
  });
  it('reports a bad header and bad rows', () => {
    expect(parseCaptureCsv('a,b\n1,2', { budgetMs: 33.3 }).errors.length).toBe(1);
    const r = parseCaptureCsv(`${header}\nr,m,1,pc,0,x,1,2,3`, { budgetMs: 33.3 });
    expect(r.errors.length).toBeGreaterThan(0);
  });
  it('round-trips through toCaptureCsv', () => {
    const [run] = generateNextCapture();
    const back = parseCaptureCsv(toCaptureCsv(run.meta, run.rows), { budgetMs: 33.3 });
    expect(back.meta).toEqual(run.meta);
    expect(back.rows).toEqual(run.rows);
  });
});

describe('seed and hot spots', () => {
  const seed = generateSeedRuns();
  const next = generateNextCapture();
  const kept = flat(seed);
  const hs = computeHotspots(kept, { eps: EPS, minPts: MIN_PTS });

  it('is deterministic', () => {
    expect(generateSeedRuns()).toEqual(seed);
    expect(generateNextCapture()).toEqual(next);
  });
  it('has 40 runs over builds 500-511', () => {
    expect(seed.length).toBe(40);
    expect(seed[0].meta.runId).toBe('seed_r01');
    expect(seed[39].meta.runId).toBe('seed_r40');
    expect(Math.min(...seed.map((r) => r.meta.build))).toBe(500);
    expect(Math.max(...seed.map((r) => r.meta.build))).toBe(511);
  });
  it('finds exactly the three documented hot spots', () => {
    expect(hs.length).toBe(3);
    const by = Object.fromEntries(hs.map(({ summary: s }, i) => [labelFor(s, HARBOR_LANDMARKS, i + 1), s]));
    expect(Object.keys(by).sort()).toEqual(['Bridge', 'Market plaza', 'Tunnel exit']);
    expect(by['Bridge']).toMatchObject({ runsAffected: 31, worstMs: 48.2, runsVisited: 40 });
    expect(by['Market plaza']).toMatchObject({ runsAffected: 18, worstMs: 34.9, runsVisited: 40 });
    expect(by['Tunnel exit']).toMatchObject({ runsAffected: 9, worstMs: 27.3, runsVisited: 40 });
    expect(Math.hypot(by['Bridge'].cx - 500, by['Bridge'].cy - 300)).toBeLessThan(10);
  });
  it('matches re-detected clusters to existing hot spots', () => {
    const existing = hs.map(({ summary: s }, i) => ({ id: `h${i}`, cx: s.cx, cy: s.cy, radius: s.radius }));
    const again = matchClusters(hs.map((h) => h.summary), existing);
    expect(again.map((m) => m.hotspotId)).toEqual(['h0', 'h1', 'h2']);
    expect(matchClusters(hs.map((h) => h.summary), []).every((m) => m.hotspotId === null)).toBe(true);
  });
  it('labels unknown places as Hotspot N', () => {
    expect(labelFor({ cx: 600, cy: 500 }, HARBOR_LANDMARKS, 4)).toBe('Hotspot 4');
  });

  describe('evidence', () => {
    const all = kept.concat(flat(next));
    const allCaps = caps(seed).concat(caps(next));
    const spot = (name) => {
      const s = hs.map((h) => h.summary).find((x) => labelFor(x, HARBOR_LANDMARKS) === name);
      return { cx: s.cx, cy: s.cy, radius: s.radius };
    };
    it('next capture: 2 runs of build 512, bridge has at least 70 frames', () => {
      expect(next.map((r) => r.meta.runId)).toEqual(['seed_r41', 'seed_r42']);
      const ev = evaluateEvidence({ ...spot('Bridge'), fixedInBuild: 512 }, allCaps, all);
      expect(ev.perCapture.reduce((s, c) => s + c.framesInside, 0)).toBeGreaterThanOrEqual(70);
      expect(ev.perCapture.every((c) => c.overInside === 0)).toBe(true);
      for (const r of next) {
        for (const t of [{ x: 830, y: 140 }]) expect(r.rows.every((p) => Math.hypot(p.x - t.x, p.y - t.y) > 120)).toBe(true);
      }
    });
    it('bridge is verified after build 512', () => {
      const ev = evaluateEvidence({ ...spot('Bridge'), fixedInBuild: 512 }, allCaps, all, { K: 60 });
      expect(ev.state).toBe('verified');
      expect(ev.verified).toBe(true);
      expect(ev.message).toMatch(/^Verified: re-visited ~2,340 played frames \(78 sampled\) in build 512, 0 over budget\.$/);
    });
    it('plaza is still bad', () => {
      const ev = evaluateEvidence({ ...spot('Market plaza'), fixedInBuild: 512 }, allCaps, all);
      expect(ev.state).toBe('still_bad');
      expect(ev.verified).toBe(false);
      expect(ev.message).toMatch(/^Build 512 still spikes here: \d+ frames over budget\.$/);
    });
    it('tunnel is not re-visited', () => {
      const ev = evaluateEvidence({ ...spot('Tunnel exit'), fixedInBuild: 512 }, allCaps, all);
      expect(ev.state).toBe('not_revisited');
      expect(ev.message).toBe('No capture from build ≥ 512 re-visited this area (0 of 60 sampled frames needed).');
    });
    it('needs a fix build first', () => {
      const ev = evaluateEvidence({ ...spot('Bridge'), fixedInBuild: null }, allCaps, all);
      expect(ev.state).toBe('no_fix_build');
      expect(ev.message).toBe('Set "Fixed in build" in the Hotspot evidence panel first.');
    });
    it('ignores captures older than the fix build', () => {
      const ev = evaluateEvidence({ ...spot('Bridge'), fixedInBuild: 512 }, caps(seed), kept);
      expect(ev.perCapture).toEqual([]);
      expect(ev.state).toBe('not_revisited');
    });
  });
});

describe('unwrapCaptureBody', () => {
  const csv = 'run_id,map,build,platform,t_ms,frame_ms,x,y,z\nr1,m,1,pc,0,16,0,0,0\n';
  it('passes plain CSV through', () => expect(unwrapCaptureBody(csv)).toBe(csv));
  it('reads JSON {csv}', () => expect(unwrapCaptureBody(JSON.stringify({ csv }))).toBe(csv));
  it('decodes base64', () => expect(unwrapCaptureBody(Buffer.from(csv).toString('base64'))).toBe(csv));
  it('returns empty for bad JSON', () => expect(unwrapCaptureBody('{nope')).toBe(''));
});
