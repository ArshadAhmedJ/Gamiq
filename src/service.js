import { kvs } from '@forge/kvs';
import { Queue } from '@forge/events';
import { randomUUID, randomBytes } from 'node:crypto';
import { HARBOR_CAL } from './core/calibration.js';
import { mapDefaults, needsRegistrySync, effectiveBudgetMs } from './core/levels.js';
import { evaluateEvidence } from './core/evidence.js';
import { SEED_MAP, SEED_BUDGET_MS, SEED_PLATFORM } from './core/seed.js';
import * as repo from './db/repo.js';
import { isSafeId } from './core/validate.js';
import { compareBuilds, frameHistogram } from './core/compare.js';
import { buildHistory } from './core/history.js';
import { detectRegression } from './core/regression.js';
import { issueStatuses, addComment, reopenIssue, addLabel, addRegressionComment, REGRESSED_LABEL } from './jira.js';

export const EVIDENCE_K = 60;
export const HARBOR = { id: SEED_MAP, name: 'Harbor District', imageKey: 'maps/harbor_district.svg', imageW: 2000, imageH: 1200 };

const queue = new Queue({ key: 'recluster' });

// ---------- settings (KVS) ----------

export const getSetting = (key) => kvs.get(key);
export const setSetting = (key, value) => kvs.set(key, value);

// Write only when absent, then read back what is stored, so two first calls converge on one value.
export async function getOrCreateToken() {
  const existing = await kvs.get('trigger.token');
  if (existing) return existing;
  await kvs.set('trigger.token', randomBytes(24).toString('hex'));
  return kvs.get('trigger.token');
}

// Replaces the ingest token with a fresh 192-bit value; the old one stops working at once.
export async function rotateToken() {
  const token = randomBytes(24).toString('hex');
  await kvs.set('trigger.token', token);
  return token;
}

// ---------- maps ----------

export async function ensureHarborMap() {
  let map = await repo.getMapRow(HARBOR.id);
  if (!map) {
    const projectKey = (await getSetting('projectKey')) || '';
    await repo.upsertMap({ ...HARBOR, cal: HARBOR_CAL, eps: 20, minPts: 20, projectKey });
    await repo.upsertBudget(SEED_PLATFORM, SEED_BUDGET_MS);
    map = await repo.getMapRow(HARBOR.id);
  }
  return map;
}

// A map that arrives through an upload is set up from the bundled level registry when it has an entry there,
// otherwise it gets neutral settings the Setup tab can refine. A bundled level whose stored row has drifted is brought back to the registry.
export async function ensureMap(mapId) {
  if (mapId === HARBOR.id) return ensureHarborMap();
  if (!isSafeId(mapId)) throw new Error('Invalid map id.');
  let map = await repo.getMapRow(mapId);
  if (!map) {
    const projectKey = (await getSetting('projectKey')) || '';
    await repo.upsertMap({ ...mapDefaults(mapId), projectKey });
    map = await repo.getMapRow(mapId);
  } else if (needsRegistrySync(map)) {
    await repo.upsertMap({ ...mapDefaults(mapId), projectKey: map.projectKey });
    map = await repo.getMapRow(mapId);
  }
  return map;
}

// ---------- queue ----------

export async function pushRecluster(mapId, kind = 'recluster') {
  const jobId = randomUUID();
  await repo.createJob(jobId);
  await queue.push({ body: { kind, mapId, jobId } });
  return jobId;
}

// ---------- evidence ----------

// Maps the pure evidence state onto the hot spot status the UI shows.
function statusFor(ev) {
  if (ev.state === 'no_fix_build') return 'open';
  if (ev.state === 'not_revisited' && ev.perCapture.length === 0) return 'fixed_pending';
  return ev.state;
}

// Recomputes evidence rows and the stored gate message for one hot spot. Returns the refreshed hot spot.
export async function refreshEvidence(hotspot) {
  const captures = await repo.listCaptureRows(hotspot.mapId);
  const buildById = new Map(captures.map((c) => [c.id, c.build]));
  let ev;
  if (hotspot.fixedInBuild === null) {
    ev = evaluateEvidence(hotspot, [], [], { K: EVIDENCE_K });
  } else {
    const points = await repo.loadBoxPoints(hotspot.mapId, hotspot.cx, hotspot.cy, hotspot.radius, buildById);
    ev = evaluateEvidence(hotspot, captures, points, { K: EVIDENCE_K });
  }
  await repo.replaceEvidence(hotspot.id, ev.perCapture);
  if (hotspot.status === 'overridden') return { ...hotspot, evidenceState: ev.state };
  // A recorded regression stays until a new fix build is set; its message is kept as the gate text.
  if (hotspot.regressedInBuild !== null && hotspot.regressedInBuild !== undefined) {
    await repo.setHotspotGate(hotspot.id, 'regressed', hotspot.gateMessage);
    return { ...hotspot, status: 'regressed', evidenceState: ev.state, perCapture: ev.perCapture };
  }
  const status = statusFor(ev);
  await repo.setHotspotGate(hotspot.id, status, ev.message);
  return { ...hotspot, status, gateMessage: ev.message, evidenceState: ev.state, perCapture: ev.perCapture };
}

// ---------- regression watch ----------

// Looks for over-budget frames in builds after the verified one. On a new regression it marks the hot spot,
// reopens and labels the issue and posts one comment per regression build. Returns { hotspot, regressed }.
export async function applyRegression(hotspot, captures) {
  if (hotspot.verifiedBuild === null || hotspot.verifiedBuild === undefined) return { hotspot, regressed: false };
  const buildById = new Map(captures.map((c) => [c.id, c.build]));
  const points = await repo.loadBoxPoints(hotspot.mapId, hotspot.cx, hotspot.cy, hotspot.radius, buildById);
  const r = detectRegression(hotspot, captures, points);
  if (!r.regressed) return { hotspot, regressed: false };
  if (hotspot.regressedInBuild !== r.build) {
    await repo.setHotspotRegressed(hotspot.id, r.build, r.message);
    hotspot = { ...hotspot, status: 'regressed', regressedInBuild: r.build, gateMessage: r.message };
  }
  if (hotspot.issueKey && !(await repo.regressionNoted(hotspot.id, r.build))) {
    try {
      const outcome = await reopenIssue(hotspot.issueKey);
      await addLabel(hotspot.issueKey, REGRESSED_LABEL);
      const base = (await getSetting('siteUrl')) || '';
      await addRegressionComment(hotspot.issueKey, r.message, base ? `${base}/browse/${hotspot.issueKey}` : null);
      await repo.recordRegressionNote(hotspot.id, r.build);
      if (outcome === 'no_transition') console.error('regression: no reopen transition available for', hotspot.issueKey);
    } catch (e) {
      // Not recorded, so the next recluster retries the whole step.
      console.error('regression follow-up failed', e.message);
    }
  }
  return { hotspot, regressed: true };
}

// ---------- analysis ----------

// Adds firstSeenBuild from the build history (the single source for it) to each hot spot of one map.
export async function withFirstSeen(hotspots) {
  if (!hotspots.length) return hotspots;
  const captures = await repo.listCaptureRows(hotspots[0].mapId);
  const buildById = new Map(captures.map((c) => [c.id, c.build]));
  const out = [];
  for (const h of hotspots) {
    const points = await repo.loadBoxPoints(h.mapId, h.cx, h.cy, h.radius, buildById);
    const first = buildHistory(h, captures, points).firstSeenBuild;
    out.push({ ...h, firstSeenBuild: first ?? h.firstBuild });
  }
  return out;
}

const NO_REGRESSION = { regressed: false, build: null, overInside: 0, message: null };

// The frame budget for one map: its ingest override, else the platform budget.
export async function mapBudgetMs(mapId) {
  const m = await repo.getMapRow(mapId);
  return effectiveBudgetMs(m?.budgetMs, await repo.getBudget(SEED_PLATFORM), SEED_BUDGET_MS);
}

// The four pure analysis results for one hot spot, computed from the points inside its box.
export async function analyzeHotspot(h) {
  const captures = await repo.listCaptureRows(h.mapId);
  const buildById = new Map(captures.map((c) => [c.id, c.build]));
  const points = await repo.loadBoxPoints(h.mapId, h.cx, h.cy, h.radius, buildById);
  const budgetMs = await mapBudgetMs(h.mapId);
  return {
    compare: compareBuilds(h, captures, points, { budgetMs, K: EVIDENCE_K, ...(h.regressedInBuild != null ? { untilBuild: h.regressedInBuild } : {}) }),
    histogram: frameHistogram(h, captures, points, { budgetMs, ...(h.regressedInBuild != null ? { untilBuild: h.regressedInBuild } : {}) }),
    history: buildHistory(h, captures, points),
    regression: h.verifiedBuild === null ? NO_REGRESSION : detectRegression(h, captures, points),
  };
}

// ---------- shapes returned to the UI ----------

// Jira status of each hotspot's issue, keyed by issue key. Missing entries mean the status could not be read.
export async function statusesFor(hotspots) {
  return issueStatuses(hotspots.map((h) => h.issueKey).filter(Boolean));
}

// `closed` means the issue is in a Done status after the gate passed (evidence or an admin override), the panel's "Proven fixed".
export function hotspotView(h, siteUrl, jiraStatus) {
  const { mapId, isSeed, evidenceState, perCapture, ...rest } = h;
  const closed = !!(jiraStatus && jiraStatus.done && (h.status === 'verified' || h.status === 'overridden'));
  return { ...rest, issueStatus: jiraStatus ? jiraStatus.name : null, closed, firstSeenBuild: h.firstSeenBuild ?? h.firstBuild, issueUrl: h.issueKey ? `${siteUrl || ''}/browse/${h.issueKey}` : null };
}

// ---------- notes on the issue ----------

export async function commentSafe(issueKey, message) {
  if (!issueKey) return;
  try {
    await addComment(issueKey, message);
  } catch (e) {
    console.error('comment failed', e.message);
  }
}
