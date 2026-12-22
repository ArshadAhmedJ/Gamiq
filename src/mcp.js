import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { createHash } from 'node:crypto';
import * as repo from './db/repo.js';
import { EVIDENCE_K, mapBudgetMs, refreshEvidence, withFirstSeen } from './service.js';

// Handlers for the Gamiq MCP tools. Every Jira call runs as the calling user, every input is validated,
// and nothing here moves an issue between statuses: the Done gate stays the only way to close a bug.

const KEY_RE = /^[A-Z][A-Z0-9_]{0,9}-[1-9][0-9]{0,8}$/;
const MAP_RE = /^[A-Za-z0-9_-]{1,64}$/;
const NOTE_MAX = 1000;
const DUP_WINDOW_MS = 10 * 60 * 1000;
const LIST_CAP = 50;

const inputsOf = (payload) => ({ ...(payload || {}), ...((payload && payload.inputs) || {}) });
const fail = (error) => ({ ok: false, error });

function accountOf(context) {
  const c = context || {};
  return String((c.principal && c.principal.accountId) || c.accountId || c.userAccountId || 'unknown').slice(0, 128);
}

function issueKeyOf(v) {
  const k = typeof v === 'string' ? v.trim().toUpperCase() : '';
  return KEY_RE.test(k) ? k : null;
}

// Plain text only: control characters out, trimmed, capped. Returns null when the value is not a string.
function cleanNote(v) {
  if (v === undefined || v === null || v === '') return '';
  if (typeof v !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').trim().slice(0, NOTE_MAX);
}

function buildOf(v) {
  const n = typeof v === 'string' && /^\d{1,10}$/.test(v.trim()) ? Number(v.trim()) : v;
  return Number.isInteger(n) && n >= 1 && n <= 1e9 ? n : null;
}

// ---------- Jira, as the user ----------

const asUser = () => api.asUser();

// The issue as the caller sees it, or null when they cannot see it (or it does not exist).
async function readIssue(issueKey) {
  const res = await asUser().requestJira(route`/rest/api/3/issue/${issueKey}?fields=status`);
  if (!res.ok) return null;
  const body = await res.json().catch(() => null);
  return body && body.fields ? body : null;
}

async function canEdit(issueKey) {
  const res = await asUser().requestJira(route`/rest/api/3/mypermissions?issueKey=${issueKey}&permissions=EDIT_ISSUES`);
  if (!res.ok) return false;
  const body = await res.json().catch(() => null);
  return !!(body && body.permissions && body.permissions.EDIT_ISSUES && body.permissions.EDIT_ISSUES.havePermission);
}

async function postComment(issueKey, message) {
  const res = await asUser().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: message }] }] } }),
  });
  if (!res.ok) throw new Error(`comment ${res.status}`);
}

// One identical comment per user and issue every 10 minutes, so an agent loop cannot spam.
async function claimComment(account, issueKey, message) {
  const key = `mcpdup:${account}:${issueKey}:${createHash('sha256').update(message).digest('hex').slice(0, 24)}`;
  const last = Number(await kvs.get(key)) || 0;
  if (Date.now() - last < DUP_WINDOW_MS) return false;
  await kvs.set(key, Date.now());
  return true;
}

// ---------- shapes ----------

const WORDS = { open: 'Unresolved', fixed_pending: 'Not revisited', not_revisited: 'Not revisited', still_bad: 'Still failing', verified: 'Revisited · passed', overridden: 'Overridden by an admin', regressed: 'Regressed' };

function stateWord(h, issue) {
  const done = !!(issue && issue.fields.status && issue.fields.status.statusCategory && issue.fields.status.statusCategory.key === 'done');
  if (h.status === 'verified' && done) return 'Proven fixed';
  return WORDS[h.status] || 'Unresolved';
}

const levelName = async (mapId) => {
  const m = await repo.getMapRow(mapId);
  return (m && m.name) || mapId;
};

const cover = (h) => ({ x: Math.round(h.cx), y: Math.round(h.cy), radius: Math.round(h.radius), frames: EVIDENCE_K });

// A hotspot that belongs to a Gamiq issue the caller can see, else a short refusal.
async function resolve(issueKey) {
  const issue = await readIssue(issueKey);
  if (!issue) return { err: 'Issue not found.' };
  const h = await repo.getHotspotByIssue(issueKey);
  if (!h) return { err: 'Not a Gamiq hotspot.' };
  return { issue, h };
}

const guard = (tool, fn) => async (payload, context) => {
  try {
    return await fn(inputsOf(payload), accountOf(context));
  } catch (e) {
    console.error(`mcp ${tool} failed`, e && e.name);
    return fail('Something went wrong. Try again later.');
  }
};

// ---------- tools ----------

export const getHotspotBrief = guard('get_hotspot_brief', async ({ issueKey }) => {
  const key = issueKeyOf(issueKey);
  if (!key) return fail('Invalid issue key.');
  await repo.ensureSchema();
  const { err, issue, h } = await resolve(key);
  if (err) return fail(err);
  const budgetMs = await mapBudgetMs(h.mapId);
  return {
    ok: true,
    issueKey: key,
    label: h.label,
    level: await levelName(h.mapId),
    world: { x: Math.round(h.cx), y: Math.round(h.cy), radius: Math.round(h.radius) },
    state: stateWord(h, issue),
    worstFrameMs: h.worstMs,
    runsAffected: h.runsAffected,
    runsVisited: h.runsVisited,
    framesOverBudget: h.framesOver,
    budgetMs,
    fixedInBuild: h.fixedInBuild,
    evidence: h.gateMessage,
  };
});

export const listUnverifiedFixes = guard('list_unverified_fixes', async ({ mapId }) => {
  if (mapId !== undefined && mapId !== null && mapId !== '' && !(typeof mapId === 'string' && MAP_RE.test(mapId))) return fail('Invalid level id.');
  await repo.ensureSchema();
  const ids = mapId ? [mapId] : (await repo.listMapRows()).map((m) => m.id);
  const out = [];
  for (const id of ids) {
    const name = await levelName(id);
    for (const h of await repo.listHotspots(id)) {
      if (h.fixedInBuild === null || h.status === 'verified' || h.status === 'overridden' || !h.issueKey) continue;
      out.push({ issueKey: h.issueKey, label: h.label, level: name, fixedInBuild: h.fixedInBuild, state: WORDS[h.status] || 'Unresolved', revisitMustCover: cover(h) });
    }
  }
  // The list comes from stored hotspots; each key is only shown if the caller can see that issue.
  const visible = [];
  for (const row of out.slice(0, LIST_CAP * 2)) {
    if (visible.length >= LIST_CAP) break;
    if (await readIssue(row.issueKey)) visible.push(row);
  }
  return { ok: true, count: visible.length, fixes: visible };
});

export const requestVerification = guard('request_verification', async ({ issueKey }, account) => {
  const key = issueKeyOf(issueKey);
  if (!key) return fail('Invalid issue key.');
  await repo.ensureSchema();
  const { err, h } = await resolve(key);
  if (err) return fail(err);
  const budgetMs = await mapBudgetMs(h.mapId);
  const c = cover(h);
  const lastBad = Number.isInteger(h.lastBadBuild) ? h.lastBadBuild : null;
  const from = Number.isInteger(h.fixedInBuild) ? h.fixedInBuild : lastBad !== null ? lastBad + 1 : null;
  const text = `Verification requested: the next playtest${from !== null ? ` from build >= ${from}` : ''} must cover world (${c.x}, ${c.y}), radius ${c.radius}, with at least ${c.frames} sampled frames and none over ${budgetMs} ms.`;
  if (!(await claimComment(account, key, text))) return fail('Already requested a moment ago.');
  await postComment(key, text);
  return { ok: true, comment: text };
});

export const postFixNote = guard('post_fix_note', async ({ issueKey, build, note }, account) => {
  const key = issueKeyOf(issueKey);
  if (!key) return fail('Invalid issue key.');
  const n = buildOf(build);
  if (n === null) return fail('Build must be a whole number from 1 to 1000000000.');
  const clean = cleanNote(note);
  if (clean === null) return fail('Note must be text.');
  await repo.ensureSchema();
  const { err, h } = await resolve(key);
  if (err) return fail(err);
  const text = `Fix reported in build ${n}${clean ? `: ${clean}` : ''}`;
  if (!(await claimComment(account, key, text))) return fail('Already posted a moment ago.');
  await postComment(key, text);
  let fixedInBuildSet = false;
  let reason;
  const first = (await withFirstSeen([h]))[0].firstSeenBuild;
  if (n < first) reason = `Build ${n} is before the build where this hotspot was first seen (${first}).`;
  else if (!(await canEdit(key))) reason = 'You do not have permission to edit this issue.';
  else {
    await repo.setHotspotFixedBuild(h.id, n);
    await refreshEvidence({ ...h, fixedInBuild: n });
    fixedInBuildSet = true;
  }
  return { ok: true, comment: text, fixedInBuildSet, ...(reason ? { note: reason } : {}) };
});
