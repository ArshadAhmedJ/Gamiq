// In-browser stand-in for the resolver API, used outside Jira. Numbers follow the demo world.
import { HARBOR_CAL } from '@core/calibration.js';
import { generateSeedRuns, generateNextCapture, generateRegressionCapture } from '@core/seed.js';
import { computeHotspots, labelFor, HARBOR_LANDMARKS } from '@core/hotspots.js';
import { evaluateEvidence } from '@core/evidence.js';
import { compareBuilds, frameHistogram } from '@core/compare.js';
import { buildHistory } from '@core/history.js';
import { detectRegression } from '@core/regression.js';

const KEY = 'hm-mock-state-v2';
const K_FRAMES = 60;
const BUDGET = 16.7;
const q = new URLSearchParams(location.search);
// ?role=member previews a non-admin: admin-only calls answer { ok: false, message }.
const MEMBER = q.get('role') === 'member';
const ADMIN_ONLY = { ok: false, message: 'Only project admins can do this.' };

const PROJECTS = [
  { key: 'GAME', name: 'Starlight Harbor' },
  { key: 'ART', name: 'Art and Environment' },
  { key: 'LIVE', name: 'Live Operations' },
];

const BASE = [
  { id: 'hs_bridge', n: 12, label: 'Bridge', cx: 500, cy: 300, radius: 45, runsAffected: 31, runsVisited: 40, framesOver: 380, worstMs: 48.2, p95Ms: 41.6, firstBuild: 500, lastBadBuild: 511 },
  { id: 'hs_market_plaza', n: 13, label: 'Market plaza', cx: 250, cy: 430, radius: 55, runsAffected: 18, runsVisited: 40, framesOver: 231, worstMs: 34.9, p95Ms: 34.2, firstBuild: 503, lastBadBuild: 511 },
  { id: 'hs_tunnel_exit', n: 14, label: 'Tunnel exit', cx: 830, cy: 140, radius: 40, runsAffected: 9, runsVisited: 40, framesOver: 126, worstMs: 27.3, p95Ms: 25.9, firstBuild: 506, lastBadBuild: 510 },
];

// Evidence the two build-512 captures give each hotspot.
const NEXT = {
  hs_bridge: [
    { captureId: 'seed_r41', build: 512, framesInside: 38, overInside: 0, estFramesInside: 1100, verdict: 'clean' },
    { captureId: 'seed_r42', build: 512, framesInside: 42, overInside: 0, estFramesInside: 1240, verdict: 'clean' },
  ],
  hs_market_plaza: [
    { captureId: 'seed_r41', build: 512, framesInside: 34, overInside: 9, estFramesInside: 1020, verdict: 'still_bad' },
    { captureId: 'seed_r42', build: 512, framesInside: 30, overInside: 7, estFramesInside: 900, verdict: 'still_bad' },
  ],
  hs_tunnel_exit: [
    { captureId: 'seed_r41', build: 512, framesInside: 0, overInside: 0, estFramesInside: 0, verdict: 'not_revisited' },
    { captureId: 'seed_r42', build: 512, framesInside: 0, overInside: 0, estFramesInside: 0, verdict: 'not_revisited' },
  ],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const n0 = (n) => Math.round(n).toLocaleString('en-US');

function fresh() {
  return { projectKey: null, seeded: false, next: false, reg: false, fixed: {}, closed: {}, verified: {}, regressed: {}, overrides: {}, extra: [], uploads: {}, jobs: {} };
}
function sceneState(scene) {
  const s = fresh();
  if (scene === 'empty') return s;
  s.projectKey = 'GAME'; s.seeded = true;
  if (scene === 'fixed' || scene === 'after') s.fixed = { hs_bridge: 512, hs_tunnel_exit: 512, hs_market_plaza: 512 };
  if (scene === 'fixed') s.fixed = { hs_bridge: 512 };
  if (scene === 'after') s.next = true;
  if (scene === 'closed') { s.fixed = { hs_bridge: 512 }; s.next = true; s.closed = { hs_bridge: true }; s.verified = { hs_bridge: 512 }; }
  if (scene === 'regressed') { s.fixed = { hs_bridge: 512, hs_market_plaza: 512 }; s.next = true; s.reg = true; s.verified = { hs_bridge: 512 }; s.regressed = { hs_bridge: 519 }; }
  return s;
}
function load() {
  const scene = q.get('scene');
  if (scene) return sceneState(scene);
  try { return { ...fresh(), ...JSON.parse(sessionStorage.getItem(KEY)) }; } catch { return fresh(); }
}
let S = load();
const save = () => { if (!q.get('scene')) sessionStorage.setItem(KEY, JSON.stringify(S)); };

// The demo world comes from the core engine so the numbers can't drift; the hand-set
// BASE/NEXT values above are only a fallback if the engine can't run.
const CFG = { eps: 20, minPts: 20 };
let WORLD;
function world() {
  if (WORLD !== undefined) return WORLD;
  try {
    const seed = generateSeedRuns();
    const next = generateNextCapture();
    const pts = (runs) => runs.flatMap((r) => r.rows.map((p) => ({ x: p.x, y: p.y, frameMs: p.frameMs, over: p.over, captureId: r.meta.runId, build: r.meta.build })));
    const k0 = pts(seed);
    const k1 = [...k0, ...pts(next)];
    const slug = (l) => `hs_${l.toLowerCase().replace(/[^a-z]+/g, '_')}`;
    const h0 = computeHotspots(k0, CFG).map((h, i) => {
      const label = labelFor(h.summary, HARBOR_LANDMARKS, i + 1);
      return { ...h.summary, id: slug(label), label, n: 12 + i };
    });
    const byId = Object.fromEntries(h0.map((h) => [h.id, h]));
    const rematch = (k) => computeHotspots(k, CFG, h0).map((h) => ({ ...h.summary, id: h.hotspotId })).filter((h) => byId[h.id]).map((h) => ({ ...byId[h.id], ...h }));
    const reg = generateRegressionCapture();
    const k2 = [...k1, ...pts(reg)];
    const cap = (r) => ({ id: r.meta.runId, build: r.meta.build, sampleEvery: r.meta.sampleEvery || 30 });
    WORLD = {
      seed, next, reg, k0, k1, k2, h0, h1: rematch(k1), h2: rematch(k2),
      seedCaps: seed.map(cap), allCaps: [...seed, ...next].map(cap), regCaps: [...seed, ...next, ...reg].map(cap),
    };
    if (h0.length !== 3) throw new Error('unexpected hotspot count');
  } catch (e) {
    console.warn('Mock falls back to fixed numbers:', e);
    WORLD = null;
  }
  return WORLD;
}

// 0 = seed runs only, 1 = build 512 loaded, 2 = build 519 loaded.
const stage = () => (S.reg ? 2 : S.next ? 1 : 0);
function data() {
  const w = world();
  if (!w) return null;
  const t = stage();
  return { caps: [w.seedCaps, w.allCaps, w.regCaps][t], kept: [w.k0, w.k1, w.k2][t], spots: [w.h0, w.h1, w.h2][t] };
}

function baseHotspots() {
  const d = data();
  if (d) return d.spots;
  return BASE.map((b) => {
    const h = { ...b };
    if (S.next && h.id !== 'hs_tunnel_exit') h.runsVisited += 2;
    if (S.next && h.id === 'hs_market_plaza') { h.runsAffected += 2; h.framesOver += 16; h.lastBadBuild = 512; }
    return h;
  });
}

function evaluate(h) {
  const fixed = S.fixed[h.id] ?? null;
  const d = data();
  if (d) return evaluateEvidence({ cx: h.cx, cy: h.cy, radius: h.radius, fixedInBuild: fixed }, d.caps, d.kept, { K: K_FRAMES });
  if (!fixed) return { perCapture: [], state: 'no_fix_build', message: 'Set "Fixed in build" in the Hotspot evidence panel first.' };
  const ev = S.next ? NEXT[h.id].filter((c) => c.build >= fixed) : [];
  const frames = ev.reduce((a, c) => a + c.framesInside, 0);
  const over = ev.reduce((a, c) => a + c.overInside, 0);
  if (over > 0) return { perCapture: ev, state: 'still_bad', message: `Build 512 still spikes here: ${over} frames over budget.` };
  if (frames < K_FRAMES) return { perCapture: ev, state: 'not_revisited', message: `No capture from build ≥ ${fixed} re-visited this area (${frames} of ${K_FRAMES} sampled frames needed).` };
  return { perCapture: ev, state: 'verified', message: `Verified: re-visited ~${n0(ev.reduce((a, c) => a + c.estFramesInside, 0))} played frames (${frames} sampled) in build 512, 0 over budget.` };
}

const ANALYSIS_CACHE = new Map();
/** The four core results for one hotspot at the current stage (null if the engine cannot run). */
function analysis(h) {
  const d = data();
  if (!d) return null;
  const spot = { cx: h.cx, cy: h.cy, radius: h.radius, fixedInBuild: S.fixed[h.id] ?? null, verifiedBuild: S.verified[h.id] ?? null };
  const until = S.regressed[h.id] ?? null;
  const key = `${h.id}|${stage()}|${spot.fixedInBuild}|${spot.verifiedBuild}|${until}`;
  if (!ANALYSIS_CACHE.has(key)) {
    ANALYSIS_CACHE.set(key, {
      compare: compareBuilds(spot, d.caps, d.kept, { budgetMs: BUDGET, K: K_FRAMES, ...(until != null ? { untilBuild: until } : {}) }),
      histogram: frameHistogram(spot, d.caps, d.kept, { budgetMs: BUDGET, ...(until != null ? { untilBuild: until } : {}) }),
      history: buildHistory(spot, d.caps, d.kept),
      regression: detectRegression(spot, d.caps, d.kept),
    });
  }
  return ANALYSIS_CACHE.get(key);
}

function hotspots() {
  if (!S.seeded) return [];
  const proj = S.projectKey || 'GAME';
  return baseHotspots().map((b) => {
    const h = { ...b };
    const g = evaluate(h);
    const overridden = (S.overrides[h.id] || []).length > 0;
    let status = 'open';
    if (S.fixed[h.id]) {
      status = g.state === 'verified' ? 'verified' : g.state === 'still_bad' ? 'still_bad' : S.next ? 'not_revisited' : 'fixed_pending';
    }
    if (overridden) status = 'overridden';
    if (S.regressed[h.id]) status = 'regressed';
    const issueKey = `${proj}-${h.n}`;
    return {
      ...h, issueKey, issueUrl: `https://example.atlassian.net/browse/${issueKey}`,
      fixedInBuild: S.fixed[h.id] ?? null, verifiedBuild: S.verified[h.id] ?? null, regressedInBuild: S.regressed[h.id] ?? null,
      firstSeenBuild: analysis(h)?.history.firstSeenBuild ?? h.firstBuild,
      issueStatus: S.regressed[h.id] ? 'Reopened' : S.closed[h.id] ? 'Done' : 'To Do', labels: S.regressed[h.id] ? ['hitch-regressed'] : [],
      status, gateMessage: g.state === 'verified' || !overridden ? g.message : 'Overridden by a project admin.',
      closed: !!S.closed[h.id],
    };
  });
}

function rng(seed) { // mulberry32
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let POINTS;
function points() {
  if (POINTS) return POINTS;
  const w = world();
  const src = w ? w.k0.map((p) => ({ x: p.x, y: p.y, over: p.over, build: p.build })) : [];
  const over = src.filter((p) => p.over);
  const ok = src.filter((p) => !p.over);
  const stride = Math.max(1, Math.ceil(ok.length / Math.max(1, 3200 - over.length)));
  POINTS = [...over, ...ok.filter((_, i) => i % stride === 0)];
  return POINTS;
}

// A few demo runs carry a source revision so the UI can show it.
const MOCK_COMMITS = {
  seed_r42: { commit: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678', vcs: 'git' },
  seed_r41: { commit: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678', vcs: 'git' },
  seed_r40: { commit: '9f8e7d6c5b4a39281716f5e4d3c2b1a009876543', vcs: 'git' },
  seed_r39: { commit: '48213', vcs: 'perforce' },
};

function captures() {
  if (!S.seeded && !S.extra.length) return [];
  const w = world();
  const list = [];
  if (S.seeded) {
    const runs = w ? [...w.seed, ...(S.next ? w.next : []), ...(S.reg ? w.reg : [])] : [];
    for (const r of runs) {
      const over = r.rows.filter((p) => p.over).length;
      list.push({ id: r.meta.runId, build: r.meta.build, platform: r.meta.platform, framesTotal: r.meta.framesTotal, keptFrames: r.rows.length, overFrames: over, ...(MOCK_COMMITS[r.meta.runId] || {}), isSeed: true, createdAt: r.meta.build === 519 ? '2026-12-20T09:40:00Z' : r.meta.build === 512 ? '2026-12-20T09:20:00Z' : '2026-12-20T09:00:00Z' });
    }
  }
  return [...list, ...S.extra].reverse();
}

const STEPS = {
  seed: ['Generating 40 playtest runs', 'Clustering stutter by position', 'Filing Jira bugs', 'Linking evidence'],
  next: ['Reading build 512 captures', 'Re-clustering hotspots', 'Updating evidence', 'Updating bugs'],
  reg: ['Reading build 519 capture', 'Re-clustering hotspots', 'Checking verified hotspots', 'Reopening regressed bugs'],
  ingest: ['Storing frames', 'Re-clustering hotspots'],
};
const DUR = { seed: 4200, next: 3000, reg: 2600, ingest: 2000 };

function startJob(kind) {
  const jobId = `job_${kind}_${Date.now()}`;
  S.jobs[jobId] = { kind, at: Date.now(), applied: false };
  save();
  return jobId;
}
const APPLY = {
  seed: () => { S.seeded = true; S.next = false; S.reg = false; S.fixed = {}; S.closed = {}; S.verified = {}; S.regressed = {}; S.overrides = {}; },
  next: () => { S.next = true; },
  reg: () => {
    S.reg = true;
    // Same rule as the backend: a verified hotspot that spikes again is reopened and marked regressed.
    for (const h of baseHotspots()) {
      if (S.verified[h.id] == null) continue;
      const r = analysis(h)?.regression;
      if (r?.regressed) { S.regressed[h.id] = r.build; S.closed[h.id] = false; }
    }
  },
  ingest: () => {},
};

// Second demo level (Godot third-person shooter sample). World units are meters; positions are synthetic.
const TPS = {
  cal: { scale: 8, rot: 0, tx: 0, ty: 1200, flipY: true },
  spots: [
    { id: 'hs_tps_reactor_core', n: 21, label: 'Reactor core', cx: 58, cy: 79, radius: 5, runsAffected: 6, runsVisited: 7, framesOver: 142, worstMs: 41.3, p95Ms: 33.8, firstBuild: 3, lastBadBuild: 4 },
    { id: 'hs_tps_cargo_lift', n: 22, label: 'Cargo lift', cx: 52, cy: 84, radius: 4, runsAffected: 3, runsVisited: 7, framesOver: 58, worstMs: 29.6, p95Ms: 24.1, firstBuild: 3, lastBadBuild: 4 },
    { id: 'hs_tps_catwalk', n: 23, label: 'Catwalk', cx: 65, cy: 74, radius: 4, runsAffected: 2, runsVisited: 6, framesOver: 31, worstMs: 22.4, p95Ms: 20.2, firstBuild: 4, lastBadBuild: 4 },
  ],
};
const isTps = (p) => p && p.mapId === 'tps_level';
function tpsHotspots() {
  const proj = S.projectKey || 'GAME';
  return TPS.spots.map((b) => ({
    ...b, mapId: 'tps_level', issueKey: `${proj}-${b.n}`, issueUrl: `https://example.atlassian.net/browse/${proj}-${b.n}`, fixedInBuild: null, verifiedBuild: null, regressedInBuild: null,
    firstSeenBuild: b.firstBuild, issueStatus: 'To Do', labels: [], status: 'open', closed: false,
    gateMessage: 'Set "Fixed in build" in the Hotspot evidence panel first.',
  }));
}
function tpsPoints() {
  const r = rng(7); const out = [];
  for (const b of TPS.spots) for (let i = 0; i < 90; i++) out.push({ x: b.cx + (r() - 0.5) * b.radius * 2.2, y: b.cy + (r() - 0.5) * b.radius * 2.2, over: r() < 0.7, build: 3 + (i % 2) });
  for (let i = 0; i < 400; i++) out.push({ x: 44 + r() * 28, y: 68 + r() * 22, over: false, build: 3 + (i % 2) });
  return out;
}

const API = {
  listMaps: () => [{ id: 'harbor_district', name: 'Harbor District', captures: captures().length, hotspots: hotspots().length }, { id: 'tps_level', name: 'Reactor (Godot TPS demo)', captures: 0, hotspots: S.seeded ? TPS.spots.length : 0 }],
  getState: () => ({ projectKey: S.projectKey, mapId: 'harbor_district', seeded: S.seeded, nextCaptureLoaded: S.next, regressionCaptureLoaded: S.reg, schemaVersion: 3 }),
  listProjects: () => PROJECTS,
  setProject: ({ projectKey }) => { S.projectKey = projectKey; return { ok: true }; },
  getMap: (p) => isTps(p) ? { id: 'tps_level', name: 'Reactor (Godot TPS demo)', imageUrl: 'maps/tps_level.svg', imageW: 1200, imageH: 1200, cal: TPS.cal, budgetMs: BUDGET, eps: 3, minPts: 20 } : ({ id: 'harbor_district', name: 'Harbor District', imageUrl: 'maps/harbor_district.svg', imageW: 2000, imageH: 1200, cal: HARBOR_CAL, budgetMs: BUDGET, eps: 20, minPts: 20 }),
  getHotspots: (p) => (isTps(p) ? (S.seeded ? tpsHotspots() : []) : hotspots()),
  getPoints: ({ limit = 4000, mapId } = {}) => {
    if (!S.seeded) return [];
    if (mapId === 'tps_level') return tpsPoints().slice(0, limit);
    const base = points();
    const w = world();
    const runs = w ? [...(S.next ? w.next : []), ...(S.reg ? w.reg : [])] : [];
    const add = runs.flatMap((r) => r.rows.map((p) => ({ x: p.x, y: p.y, over: p.over, build: r.meta.build })));
    return [...base, ...add].slice(0, limit);
  },
  listCaptures: (p) => (isTps(p) ? [] : captures()),
  seedDemo: () => (MEMBER ? ADMIN_ONLY : { jobId: startJob('seed') }),
  loadNextCapture: () => {
    if (MEMBER) return ADMIN_ONLY;
    if (!S.seeded) throw new Error('Load the demo data first.');
    return { jobId: startJob('next') };
  },
  loadRegressionCapture: () => {
    if (MEMBER) return ADMIN_ONLY;
    if (!S.next) throw new Error('Load the build 512 capture first.');
    return { jobId: startJob('reg') };
  },
  getHotspotAnalysis: ({ hotspotId, mapId }) => {
    if (mapId === 'tps_level') throw new Error('Analysis is not available for the demo level.');
    const h = hotspots().find((x) => x.id === hotspotId);
    if (!h) throw new Error('No such hotspot.');
    return analysis(h);
  },
  resetDemo: () => {
    if (MEMBER) return ADMIN_ONLY;
    const deleted = { deletedIssues: S.seeded ? 3 : 0, deletedCaptures: captures().length };
    const p = S.projectKey;
    S = fresh(); S.projectKey = p; save();
    return deleted;
  },
  getJob: ({ jobId }) => {
    const j = S.jobs[jobId];
    if (!j) return { state: 'error', step: 'Failed', progress: 0, message: 'Job not found.' };
    const e = Date.now() - j.at;
    const p = Math.min(1, e / DUR[j.kind]);
    if (p >= 1) {
      if (!j.applied) { j.applied = true; APPLY[j.kind](); save(); }
      return { state: 'done', step: 'Done', progress: 1 };
    }
    const steps = STEPS[j.kind];
    return { state: 'running', step: steps[Math.min(steps.length - 1, Math.floor(p * steps.length))], progress: p };
  },
  ingestChunk: ({ uploadId, meta, rows, last }) => {
    if (MEMBER) return ADMIN_ONLY;
    if (last && S.extra.some((c) => c.id === meta.runId)) return { ok: false, message: 'This run was already uploaded.' };
    const u = (S.uploads[uploadId] ||= { rows: 0, over: 0 });
    u.rows += rows.length; u.over += rows.filter((r) => r.over).length;
    if (!last) return { captureId: meta.runId };
    S.extra.push({ id: meta.runId, build: meta.build, platform: meta.platform || 'pc', framesTotal: meta.framesTotal || u.rows * 30, keptFrames: u.rows, overFrames: u.over, isSeed: false, createdAt: new Date().toISOString() });
    delete S.uploads[uploadId];
    return { captureId: meta.runId, jobId: startJob('ingest') };
  },
  getIssueHotspot: ({ issueKey }) => {
    const h = hotspots().find((x) => x.issueKey === issueKey);
    if (!h) return null;
    return { hotspot: h, evidence: evaluate(h).perCapture, overrides: S.overrides[h.id] || [], mapCrop: { cx: h.cx, cy: h.cy, radius: h.radius }, analysis: analysis(h) };
  },
  setFixedBuild: ({ issueKey, build }) => {
    const h = hotspots().find((x) => x.issueKey === issueKey);
    if (!h) throw new Error('No hotspot for this issue.');
    const b = Number(build);
    if (!Number.isInteger(b) || b < 1) throw new Error('Enter the build number as a whole number.');
    S.fixed[h.id] = b;
    return { hotspot: hotspots().find((x) => x.id === h.id) };
  },
  verifyAndClose: ({ issueKey }) => {
    const h = hotspots().find((x) => x.issueKey === issueKey);
    if (!h) throw new Error('No hotspot for this issue.');
    if (h.status === 'verified' || h.status === 'overridden') {
      S.closed[h.id] = true;
      if (h.status === 'verified') S.verified[h.id] = evaluate(h).perCapture.find((c) => c.verdict === 'clean')?.build ?? h.fixedInBuild;
      return { ok: true, message: h.status === 'verified' ? h.gateMessage : 'Closed with an admin override.' };
    }
    return { ok: false, message: h.gateMessage };
  },
  overrideGate: ({ issueKey, reason }) => {
    const h = hotspots().find((x) => x.issueKey === issueKey);
    if (!h || !reason?.trim()) throw new Error('A reason is required.');
    (S.overrides[h.id] ||= []).push({ by: 'Project admin', reason: reason.trim(), at: new Date().toISOString() });
    return { ok: true };
  },
  getTriggerInfo: () => ({ url: 'https://3c1f9e7a-2b44-4d1e-9a52-7be3c8d1f0a6.hello.atlassian-dev.net/x1/Qm3Zr0vYk8Hc7xP2', token: MEMBER ? null : (S.token || 'hm_6f1c0b9a54d27e83a1c4f9d2') }),
  rotateToken: () => {
    if (MEMBER) return ADMIN_ONLY;
    S.token = `hm_${Math.random().toString(16).slice(2, 10)}${Math.random().toString(16).slice(2, 18)}`; save();
    return { token: S.token };
  },
  gateStatus: () => ({ validatorState: q.get('gate') === 'on' ? 'detected' : 'not_detected', checkable: q.get('gate') !== 'unknown', helpUrl: 'https://support.atlassian.com/jira-cloud-administration/docs/add-a-workflow-validator/' }),
};

export async function invoke(name, payload) {
  await sleep(120 + Math.random() * 200);
  if (!API[name]) throw new Error(`Unknown resolver: ${name}`);
  const out = API[name](payload || {});
  save();
  return JSON.parse(JSON.stringify(out));
}

export async function getContext() {
  return { extension: { type: 'jira:issuePanel', project: { key: S.projectKey || 'GAME' }, issue: { key: q.get('issue') || 'GAME-12' } } };
}

export function setMockTheme(mode) {
  document.documentElement.setAttribute('data-color-mode', mode);
  document.documentElement.setAttribute('data-theme', `light:light dark:dark colorMode:${mode}`);
  localStorage.setItem('hm-mock-theme', mode);
}
export async function initTheme() {
  const mode = q.get('theme') || localStorage.getItem('hm-mock-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  setMockTheme(mode);
}

/** Dev helpers used by the mock bar. */
export const mockActions = {
  async nextCapture() { const { jobId } = API.loadNextCapture(); await sleep(3200); API.getJob({ jobId }); save(); },
  async regressionCapture() { const { jobId } = API.loadRegressionCapture(); await sleep(2800); API.getJob({ jobId }); save(); },
  reset() { S = sceneState('seeded'); save(); },
};

/** Panel preview: start with the demo already loaded so an issue page works on its own. */
export function autoSeed() {
  if (!S.seeded) { S = sceneState('seeded'); save(); }
}
