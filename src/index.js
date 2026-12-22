import Resolver from '@forge/resolver';
import { webTrigger } from '@forge/api';
import * as repo from './db/repo.js';
import * as jira from './jira.js';
import * as teamwork from './teamwork.js';
import { HARBOR, ensureHarborMap, ensureMap, getSetting, setSetting, getOrCreateToken, rotateToken, pushRecluster, refreshEvidence, analyzeHotspot, withFirstSeen, hotspotView, statusesFor, commentSafe } from './service.js';
import { effectiveBudgetMs, LEVELS } from './core/levels.js';
import { parseCommit, parseVcs } from './core/vcs.js';
import { fixedCommitOf } from './core/builds.js';
import { ISSUE_KEY, PROJECT_KEY, isSafeId, validateMeta } from './core/validate.js';

const resolver = new Resolver();
const HELP_URL = 'https://support.atlassian.com/jira-cloud-administration/docs/configure-advanced-issue-workflows/';

// Every resolver runs the (idempotent) migrations first and remembers the site URL for issue links.
function def(name, fn) {
  resolver.define(name, async (req) => {
    await repo.ensureSchema();
    const siteUrl = req.context && req.context.siteUrl;
    if (siteUrl) await setSetting('siteUrl', siteUrl);
    return fn(req.payload || {}, req.context || {});
  });
}

const siteUrl = async () => (await getSetting('siteUrl')) || '';

// Admin of the project Gamiq is set up for. False when none is configured yet.
async function isConfiguredAdmin() {
  const key = await getSetting('projectKey');
  return !!key && jira.isProjectAdmin(key);
}
async function requireAdmin() {
  if (!(await isConfiguredAdmin())) throw new Error('Only project admins can do this.');
}

// The issue panel's own issue: always from the Forge context, never from the payload.
function panelIssueKey(context) {
  const key = context && context.extension && context.extension.issue && context.extension.issue.key;
  if (!key || !ISSUE_KEY.test(String(key))) throw new Error('Open this from a Jira issue.');
  return String(key);
}

def('getState', async () => ({
  projectKey: (await getSetting('projectKey')) || null,
  mapId: HARBOR.id,
  seeded: !!(await getSetting('seeded')),
  nextCaptureLoaded: !!(await getSetting('nextCaptureLoaded')),
  regressionCaptureLoaded: !!(await getSetting('regressionCaptureLoaded')),
  schemaVersion: await repo.schemaVersion(),
}));

def('listProjects', () => jira.listProjects());

def('setProject', async ({ projectKey }) => {
  if (!PROJECT_KEY.test(String(projectKey))) throw new Error('That is not a valid project key.');
  if (!(await jira.isProjectAdmin(projectKey))) throw new Error('Only a project admin of that project can choose it.');
  await setSetting('projectKey', projectKey);
  const map = await repo.getMapRow(HARBOR.id);
  if (map) await repo.setMapProject(map.id, projectKey);
  return { ok: true };
});

def('listMaps', async () => {
  const maps = await repo.listMapRows();
  const out = await Promise.all(maps.map(async (m) => ({
    id: m.id, name: m.name, captures: (await repo.listCaptureRows(m.id)).length, hotspots: (await repo.listHotspots(m.id)).length,
  })));
  return out.sort((a, b) => (a.id === HARBOR.id ? -1 : b.id === HARBOR.id ? 1 : a.name.localeCompare(b.name)));
});

def('getMap', async ({ mapId }) => {
  const id = mapId || HARBOR.id;
  // Only maps that exist or are bundled: reading must not create rows for arbitrary ids.
  if (id !== HARBOR.id && !LEVELS[id] && !(isSafeId(id) && (await repo.getMapRow(id)))) throw new Error('No such map.');
  const m = await ensureMap(id);
  const platform = 'pc';
  return { id: m.id, name: m.name, imageUrl: m.imageKey, imageW: m.imageW, imageH: m.imageH, cal: m.cal, budgetMs: effectiveBudgetMs(m.budgetMs, await repo.getBudget(platform), null), eps: m.eps, minPts: m.minPts };
});

def('getHotspots', async ({ mapId }) => {
  const base = await siteUrl();
  const list = await withFirstSeen(await repo.listHotspots(mapId || HARBOR.id));
  const st = await statusesFor(list);
  return list.map((h) => hotspotView(h, base, st.get(h.issueKey)));
});

def('getPoints', async ({ mapId, limit = 4000 }) => {
  const id = mapId || HARBOR.id;
  const captures = await repo.listCaptureRows(id);
  return repo.loadHeatPoints(id, Math.min(Number(limit) || 4000, 8000), new Map(captures.map((c) => [c.id, c.build])));
});

def('listCaptures', async ({ mapId }) => {
  const id = mapId || HARBOR.id;
  const [captures, counts] = await Promise.all([repo.listCaptureRows(id), repo.captureCounts(id)]);
  return captures.map((c) => {
    const n = counts.get(c.id) || { kept: 0, over: 0 };
    return { id: c.id, build: c.build, platform: c.platform, framesTotal: c.framesTotal, keptFrames: n.kept, overFrames: n.over, isSeed: c.isSeed, createdAt: c.createdAt };
  });
});

def('seedDemo', async () => {
  await requireAdmin();
  await ensureHarborMap();
  return { jobId: await pushRecluster(HARBOR.id, 'seed') };
});

def('loadNextCapture', async () => {
  await requireAdmin();
  await ensureHarborMap();
  return { jobId: await pushRecluster(HARBOR.id, 'next') };
});

def('loadRegressionCapture', async () => {
  await requireAdmin();
  await ensureHarborMap();
  return { jobId: await pushRecluster(HARBOR.id, 'regression') };
});

def('getHotspotAnalysis', async ({ mapId, hotspotId }) => {
  const h = await repo.getHotspot(hotspotId);
  if (!h || h.mapId !== (mapId || HARBOR.id)) throw new Error('No such hotspot.');
  return analyzeHotspot(h);
});

def('resetDemo', async () => {
  await requireAdmin();
  const { captureIds, issueKeys } = await repo.deleteDemoData(HARBOR.id);
  let deletedIssues = 0;
  for (const key of issueKeys) {
    try {
      if (await jira.deleteIssue(key)) deletedIssues += 1;
    } catch (e) {
      console.error('issue delete failed', key, e.message);
    }
  }
  await setSetting('seeded', false);
  await setSetting('nextCaptureLoaded', false);
  await setSetting('regressionCaptureLoaded', false);
  return { deletedIssues, deletedCaptures: captureIds.length };
});

def('getJob', async ({ jobId }) => (await repo.getJobRow(jobId)) || { state: 'error', step: 'Unknown job', progress: 0, message: 'No such job' });

const MAX_CHUNK_ROWS = 20000;

// Browser upload, in chunks. Project admins only. The first chunk of an upload creates the run (and is refused
// if the run already exists); later chunks may only extend the run opened by the same upload id.
def('ingestChunk', async ({ uploadId, meta, rows, last }) => {
  await requireAdmin();
  const m = { ...(meta || {}), platform: (meta && meta.platform) || 'pc' };
  m.runId = m.runId || uploadId;
  m.map = m.map || HARBOR.id;
  const bad = validateMeta(m);
  if (bad) throw new Error(bad);
  const c = parseCommit(m.commit); const v = parseVcs(m.vcs);
  if (c.error || v.error) throw new Error(c.error || v.error);
  m.commit = c.value; m.vcs = v.value;
  if (!isSafeId(uploadId)) throw new Error('Invalid upload id.');
  if (!Array.isArray(rows) || rows.length > MAX_CHUNK_ROWS) throw new Error('Too many rows in one chunk.');
  const clean = [];
  for (const r of rows) {
    const t = Number(r && r.t); const f = Number(r && r.frameMs); const x = Number(r && r.x); const y = Number(r && r.y); const z = Number(r && r.z);
    if (![t, f, x, y, z].every(Number.isFinite)) throw new Error('A row has a non-numeric value.');
    clean.push({ t, frameMs: f, x, y, z, over: !!(r && r.over) });
  }
  const mapId = m.map;
  const sessionKey = `upload.${uploadId}`;
  const session = await getSetting(sessionKey);
  if (session) {
    if (session.mapId !== mapId || session.runId !== m.runId) throw new Error('This upload belongs to a different run.');
  } else {
    await ensureMap(mapId);
    if (await repo.captureExists(mapId, m.runId)) throw new Error('This run was already uploaded.');
    await repo.insertCapture(mapId, m, 0);
    await setSetting(sessionKey, { mapId, runId: m.runId, at: Date.now() });
  }
  await repo.insertPoints(mapId, m.runId, clean);
  if (!last) return { ok: true, captureId: m.runId };
  await setSetting(sessionKey, null);
  return { ok: true, captureId: m.runId, jobId: await pushRecluster(mapId) };
});

async function hotspotForIssue(issueKey) {
  return repo.getHotspotByIssue(issueKey);
}

def('getIssueHotspot', async (_payload, context) => {
  const h = await hotspotForIssue(panelIssueKey(context));
  if (!h) return null;
  // The source revision of the capture(s) made in the build the fix shipped in, when the engine recorded one.
  const fixedCommit = fixedCommitOf(await repo.listCaptureRows(h.mapId), h.fixedInBuild);
  return {
    fixedCommit,
    hotspot: hotspotView((await withFirstSeen([h]))[0], await siteUrl(), (await statusesFor([h])).get(h.issueKey)),
    evidence: await repo.listEvidence(h.id),
    overrides: await repo.listOverrides(h.id),
    mapId: h.mapId,
    mapCrop: { cx: h.cx, cy: h.cy, radius: h.radius },
    analysis: await analyzeHotspot(h),
  };
});

// Admin action: push every map's playtest builds to Teamwork Graph now (also covers builds captured before the connection existed).
def('syncBuildsToTeamworkGraph', async () => {
  const projectKey = await getSetting('projectKey');
  if (!projectKey) return { ok: false, written: 0, rejected: 0, message: 'Pick a Jira project on the Setup tab first.' };
  if (!(await jira.isProjectAdmin(projectKey))) return { ok: false, written: 0, rejected: 0, message: 'Only project admins can sync builds.' };
  return teamwork.syncBuilds();
});

def('getTeamworkStatus', async () => {
  const last = await teamwork.getLastSync();
  return { connected: !!(await teamwork.getConnectionId()), lastSyncAt: last ? last.at : null, written: last ? last.written : 0, rejected: last ? last.rejected : 0, message: last ? last.message : null };
});

def('getTeamworkBuilds', async (_payload, context) => {
  const issueKey = panelIssueKey(context);
  const h = await hotspotForIssue(issueKey);
  return teamwork.builds(issueKey, context.cloudId, h);
});

def('setFixedBuild', async ({ build }, context) => {
  const issueKey = panelIssueKey(context);
  const h = await hotspotForIssue(issueKey);
  if (!h) throw new Error('This issue is not a Gamiq hotspot.');
  if (!(await jira.userCan(issueKey, 'EDIT_ISSUES'))) throw new Error('You need permission to edit this issue.');
  const n = Number(build);
  if (!Number.isInteger(n) || n < 0) throw new Error('Build must be a whole number.');
  await repo.setHotspotFixedBuild(h.id, n);
  const fresh = await refreshEvidence({ ...h, fixedInBuild: n });
  await commentSafe(h.issueKey, `Gamiq: fixed in build ${n} recorded. ${fresh.gateMessage}`);
  return { hotspot: hotspotView((await withFirstSeen([fresh]))[0], await siteUrl()) };
});

def('verifyAndClose', async (_payload, context) => {
  const issueKey = panelIssueKey(context);
  const h = await hotspotForIssue(issueKey);
  if (!h) return { ok: false, message: 'This issue is not a Gamiq hotspot.' };
  if (!(await jira.userCan(issueKey, 'TRANSITION_ISSUES'))) return { ok: false, message: 'You need permission to transition this issue.' };
  const fresh = await refreshEvidence(h);
  if (fresh.status !== 'verified' && fresh.status !== 'overridden') return { ok: false, message: fresh.gateMessage };
  if (fresh.status === 'verified') {
    const clean = (fresh.perCapture || []).filter((e) => e.verdict === 'clean').map((e) => e.build);
    if (clean.length) await repo.setHotspotVerifiedBuild(h.id, Math.max(...clean));
  }
  try {
    await jira.transitionToDone(issueKey);
    await commentSafe(issueKey, `Gamiq closed this bug. ${fresh.gateMessage}`);
    return { ok: true, message: fresh.gateMessage };
  } catch (e) {
    return { ok: false, message: e.message };
  }
});

def('overrideGate', async ({ reason }, context) => {
  const issueKey = panelIssueKey(context);
  const h = await hotspotForIssue(issueKey);
  if (!h) return { ok: false, message: 'This issue is not a Gamiq hotspot.' };
  if (!reason || !String(reason).trim()) return { ok: false, message: 'A reason is required.' };
  if (!(await jira.isProjectAdmin(issueKey.split('-')[0]))) return { ok: false, message: 'Only project admins can override the gate.' };
  await repo.insertOverride(h.id, String(reason).trim());
  await repo.setHotspotGate(h.id, 'overridden', `Overridden by a project admin: ${String(reason).trim()}`);
  await commentSafe(issueKey, `Gamiq gate overridden by a project admin. Reason: ${String(reason).trim()}`);
  return { ok: true };
});

// The URL is shown to everyone; the token only to project admins ({ token: null, canSeeToken: false } for the rest).
def('getTriggerInfo', async () => {
  const url = await webTrigger.getUrl('capture-ingest');
  if (!(await isConfiguredAdmin())) return { url, token: null, canSeeToken: false };
  return { url, token: await getOrCreateToken(), canSeeToken: true };
});

def('rotateToken', async () => {
  await requireAdmin();
  return { token: await rotateToken() };
});

// validatorDetected is true, false, or null when the site's workflows cannot be listed (needs Jira admin rights and
// does not cover team-managed projects). The UI should show null as "Not detected" with the setup steps.
def('gateStatus', async () => {
  const detected = await jira.detectValidator();
  return { validatorDetected: detected, validatorState: detected === true ? 'detected' : 'not_detected', checkable: detected !== null, helpUrl: HELP_URL };
});

export const handler = resolver.getDefinitions();

// Install and upgrade trigger: create the tables before anyone opens the app.
export async function migrate() {
  await repo.ensureSchema();
}
