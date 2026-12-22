import * as repo from './db/repo.js';
import { HARBOR, getSetting, analyzeHotspot, hotspotView } from './service.js';
import { visibleIssueKeys } from './jira.js';
import { ISSUE_KEY } from './core/validate.js';

// Rovo action payloads carry the declared inputs at the top level; some runtimes nest them under `inputs`.
const inputsOf = (payload) => ({ ...(payload || {}), ...((payload && payload.inputs) || {}) });

const STATUSES = ['open', 'fixed_pending', 'verified', 'still_bad', 'not_revisited', 'overridden', 'regressed'];

const brief = (h) => ({
  label: h.label,
  issueKey: h.issueKey,
  status: h.status,
  runsAffected: h.runsAffected,
  runsVisited: h.runsVisited,
  framesOver: h.framesOver,
  worstMs: h.worstMs,
  fixedInBuild: h.fixedInBuild,
  verifiedBuild: h.verifiedBuild,
  regressedInBuild: h.regressedInBuild,
  gateMessage: h.gateMessage,
});

// Read-only: lists the hot spots of the demo map, optionally filtered by status.
export async function listHotspots(payload) {
  await repo.ensureSchema();
  const { status } = inputsOf(payload);
  if (status && !STATUSES.includes(String(status))) return { error: `Unknown status "${status}". Use one of: ${STATUSES.join(', ')}.` };
  const base = (await getSetting('siteUrl')) || '';
  const listed = await repo.listHotspots(HARBOR.id);
  // Only bugs the asking user can see in Jira.
  const visible = await visibleIssueKeys(listed.map((h) => h.issueKey).filter(Boolean));
  const all = listed.filter((h) => !h.issueKey || visible.has(h.issueKey)).map((h) => hotspotView(h, base));
  const hotspots = (status ? all.filter((h) => h.status === status) : all).map(brief);
  return { count: hotspots.length, hotspots };
}

// Read-only: the evidence, comparison, history and regression messages for the hot spot behind one issue.
export async function explainHotspot(payload) {
  await repo.ensureSchema();
  const { issueKey } = inputsOf(payload);
  const key = String(issueKey || '').trim().toUpperCase();
  const notFound = { error: 'That issue was not found, or it is not a Gamiq hotspot.' };
  if (!ISSUE_KEY.test(key)) return notFound;
  // Read the issue as the asking user first: no access means the same answer as no hotspot.
  if (!(await visibleIssueKeys([key])).has(key)) return notFound;
  const h = await repo.getHotspotByIssue(key);
  if (!h) return notFound;
  const a = await analyzeHotspot(h);
  const evidence = await repo.listEvidence(h.id);
  return {
    ...brief(h),
    evidence: evidence.map((e) => ({ build: e.build, framesInside: e.framesInside, overInside: e.overInside, verdict: e.verdict })),
    comparison: a.compare.message,
    history: a.history.message,
    regression: a.regression.message,
  };
}
