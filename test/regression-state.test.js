import { describe, it, expect, vi, beforeEach } from 'vitest';
import { computeHotspots, labelFor, HARBOR_LANDMARKS } from '../src/core/hotspots.js';
import { generateSeedRuns, generateNextCapture, generateRegressionCapture } from '../src/core/seed.js';

const db = { notes: new Set(), regressed: [], hotspot: null };
const calls = { reopen: [], label: [], comment: [] };
let allPoints = [];

vi.mock('@forge/kvs', () => ({ kvs: { get: async (k) => (k === 'siteUrl' ? 'https://x.atlassian.net' : null), set: async () => {} } }));
vi.mock('@forge/events', () => ({ Queue: class { async push() {} } }));
vi.mock('../src/db/repo.js', () => ({
  loadBoxPoints: async (mapId, cx, cy, r, buildById) =>
    allPoints.filter((p) => buildById.has(p.captureId) && Math.abs(p.x - cx) <= r && Math.abs(p.y - cy) <= r).map((p) => ({ ...p, build: buildById.get(p.captureId) })),
  setHotspotRegressed: async (id, build, msg) => db.regressed.push({ id, build, msg }),
  regressionNoted: async (id, build) => db.notes.has(`${id}:${build}`),
  recordRegressionNote: async (id, build) => db.notes.add(`${id}:${build}`),
}));
vi.mock('../src/jira.js', () => ({
  REGRESSED_LABEL: 'hitch-regressed',
  addComment: async () => {},
  reopenIssue: async (k) => (calls.reopen.push(k), 'reopened'),
  addLabel: async (k, l) => calls.label.push([k, l]),
  addRegressionComment: async (k, msg, url) => calls.comment.push([k, msg, url]),
}));

const { applyRegression } = await import('../src/service.js');

const flat = (runs) => runs.flatMap(({ meta, rows }) => rows.map((r) => ({ x: r.x, y: r.y, frameMs: r.frameMs, over: r.over, captureId: meta.runId })));
const caps = (runs) => runs.map((r) => ({ id: r.meta.runId, build: r.meta.build, sampleEvery: r.meta.sampleEvery }));
const seed = generateSeedRuns();
const next = generateNextCapture();
const reg = generateRegressionCapture();
const s = computeHotspots(flat(seed), { eps: 20, minPts: 20 }).map((h) => h.summary).find((x) => labelFor(x, HARBOR_LANDMARKS) === 'Bridge');
const bridge = { id: 'hs_bridge', mapId: 'harbor_district', issueKey: 'HM-1', cx: s.cx, cy: s.cy, radius: s.radius, verifiedBuild: 512, regressedInBuild: null, status: 'verified', gateMessage: 'ok' };

describe('regression watch', () => {
  beforeEach(() => {
    db.notes.clear(); db.regressed.length = 0;
    calls.reopen.length = 0; calls.label.length = 0; calls.comment.length = 0;
  });

  it('does nothing before a later build spikes', async () => {
    allPoints = [...flat(seed), ...flat(next)];
    const out = await applyRegression(bridge, [...caps(seed), ...caps(next)]);
    expect(out.regressed).toBe(false);
    expect(db.regressed).toHaveLength(0);
    expect(calls.comment).toHaveLength(0);
  });

  it('does nothing for a hot spot that was never verified', async () => {
    allPoints = [...flat(seed), ...flat(next), ...flat(reg)];
    const out = await applyRegression({ ...bridge, verifiedBuild: null }, [...caps(seed), ...caps(next), ...caps(reg)]);
    expect(out.regressed).toBe(false);
  });

  it('marks regressed, reopens, labels and comments once per regression build', async () => {
    allPoints = [...flat(seed), ...flat(next), ...flat(reg)];
    const captures = [...caps(seed), ...caps(next), ...caps(reg)];
    const first = await applyRegression(bridge, captures);
    expect(first.regressed).toBe(true);
    expect(first.hotspot.status).toBe('regressed');
    expect(first.hotspot.regressedInBuild).toBe(519);
    expect(db.regressed[0].msg).toMatch(/^Regressed in build 519: \d+ frames over budget after it was verified in build 512\.$/);
    expect(calls.reopen).toEqual(['HM-1']);
    expect(calls.label).toEqual([['HM-1', 'hitch-regressed']]);
    expect(calls.comment).toHaveLength(1);
    expect(calls.comment[0][2]).toBe('https://x.atlassian.net/browse/HM-1');

    // A later recluster sees the stored regression: nothing is posted again and the state is not rewritten.
    const again = await applyRegression(first.hotspot, captures);
    expect(again.regressed).toBe(true);
    expect(calls.comment).toHaveLength(1);
    expect(calls.reopen).toHaveLength(1);
    expect(db.regressed).toHaveLength(1);
  });
});
