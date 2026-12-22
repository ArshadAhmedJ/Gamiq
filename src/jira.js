import api, { route } from '@forge/api';
import { ISSUE_KEY } from './core/validate.js';

export const LABEL = 'hitchmap';
export const PROPERTY = 'hitchmap.hotspot';

async function check(res, what) {
  if (res.ok) return res;
  const text = await res.text().catch(() => '');
  throw new Error(`${what} failed (${res.status}): ${text.slice(0, 300)}`);
}

// ---------- ADF helpers ----------

const text = (t, marks) => ({ type: 'text', text: t, ...(marks ? { marks } : {}) });
const para = (...c) => ({ type: 'paragraph', content: c });
const bullets = (items) => ({
  type: 'bulletList',
  content: items.map((i) => ({ type: 'listItem', content: [para(text(i))] })),
});
export const adfDoc = (...content) => ({ type: 'doc', version: 1, content });

export function describeHotspot(h, mapName, budgetMs) {
  return adfDoc(
    para(text(`Gamiq found a stutter hotspot on ${mapName}.`)),
    bullets([
      `Where: world (${h.cx.toFixed(0)}, ${h.cy.toFixed(0)}), radius ${h.radius.toFixed(0)} units`,
      `Runs affected: ${h.runsAffected} of ${h.runsVisited} runs that visited the area`,
      `Frames over budget${budgetMs ? ` (${budgetMs} ms)` : ''}: ${h.framesOver}`,
      `Worst frame: ${h.worstMs.toFixed(1)} ms (95th percentile ${h.p95Ms.toFixed(1)} ms)`,
      `First seen in build ${h.firstBuild}, last bad build ${h.lastBadBuild}`,
    ]),
    para(text('This bug closes only when a later capture re-visits the area and stays under budget. Set "Fixed in build" in the Hotspot evidence panel once a fix ships.')),
  );
}

export const summaryFor = (h, mapName) => `[Gamiq] ${mapName ? `${mapName}: ` : ''}${h.label} \u2014 ${h.runsAffected}/${h.runsVisited} runs, worst ${h.worstMs.toFixed(1)} ms`;

// ---------- issues ----------

// Bug when the project has one, else Task, else the first non-subtask type.
async function pickIssueType(projectKey) {
  const res = await check(await api.asApp().requestJira(route`/rest/api/3/project/${projectKey}`), 'read project');
  const types = (await res.json()).issueTypes || [];
  const usable = types.filter((t) => !t.subtask);
  return usable.find((t) => t.name === 'Bug') || usable.find((t) => t.name === 'Task') || usable[0];
}

export async function createHotspotIssue(projectKey, hotspot, mapName, budgetMs) {
  const type = await pickIssueType(projectKey);
  if (!type) throw new Error(`Project ${projectKey} has no usable issue type`);
  const res = await check(
    await api.asApp().requestJira(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        fields: {
          project: { key: projectKey },
          issuetype: { id: type.id },
          summary: summaryFor(hotspot, mapName),
          labels: [LABEL],
          description: describeHotspot(hotspot, mapName, budgetMs),
        },
      }),
    }),
    'create issue',
  );
  const { key } = await res.json();
  await setHotspotProperty(key, { hotspotId: hotspot.id, mapId: hotspot.mapId });
  return key;
}

export async function setHotspotProperty(issueKey, value) {
  await check(
    await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/properties/${PROPERTY}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    }),
    'set issue property',
  );
}

export async function updateSummary(issueKey, hotspot, mapName) {
  await check(
    await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { summary: summaryFor(hotspot, mapName) } }),
    }),
    'update summary',
  );
}

export async function addComment(issueKey, message) {
  await check(
    await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: adfDoc(para(text(message))) }),
    }),
    'add comment',
  );
}

// Moves the issue to the first transition that lands in a Done status category.
export async function transitionToDone(issueKey) {
  const res = await check(await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`), 'list transitions');
  const done = ((await res.json()).transitions || []).find((t) => t.to && t.to.statusCategory && t.to.statusCategory.key === 'done');
  if (!done) throw new Error('No transition into a Done status is available from the current status');
  const send = (fields) => api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transition: { id: done.id }, ...(fields ? { fields } : {}) }),
  });
  // Set the resolution when the transition screen allows it; if Jira says it does not, move without it.
  let r = await send({ resolution: { name: 'Done' } });
  let body = '';
  if (!r.ok) {
    body = await r.text().catch(() => '');
    if (/resolution/i.test(body)) {
      r = await send(null);
      body = r.ok ? '' : await r.text().catch(() => '');
    }
  }
  if (!r.ok) {
    throw new Error(`Transition refused (${r.status}): ${body.slice(0, 300)}`);
  }
}

export const REGRESSED_LABEL = 'hitch-regressed';

// Moves a Done issue to the first available transition that lands outside Done. Returns 'reopened',
// 'already_open' (the issue is not Done) or 'no_transition' (none available, nothing changed).
export async function reopenIssue(issueKey) {
  const st = await check(await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}?fields=status`), 'read issue status');
  const cat = ((await st.json()).fields || {}).status;
  if (cat && cat.statusCategory && cat.statusCategory.key !== 'done') return 'already_open';
  const res = await check(await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`), 'list transitions');
  const open = ((await res.json()).transitions || []).find((t) => t.to && t.to.statusCategory && t.to.statusCategory.key !== 'done');
  if (!open) return 'no_transition';
  const r = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transition: { id: open.id } }),
  });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    throw new Error(`Reopen refused (${r.status}): ${body.slice(0, 300)}`);
  }
  return 'reopened';
}

export async function addLabel(issueKey, label) {
  await check(
    await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ update: { labels: [{ add: label }] } }),
    }),
    'add label',
  );
}

// Comment with a link back to the issue (where the evidence panel lives). Throws on failure so the caller can retry later.
export async function addRegressionComment(issueKey, message, linkUrl) {
  const content = [text(`${message} `)];
  if (linkUrl) content.push(text('Open the hotspot evidence', [{ type: 'link', attrs: { href: linkUrl } }]));
  await check(
    await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: adfDoc(para(...content)) }),
    }),
    'add comment',
  );
}

// Used by reset: only issues the app created are ever passed in. Returns true when deleted.
export async function deleteIssue(issueKey) {
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}`, { method: 'DELETE' });
  return res.ok || res.status === 404;
}

// Jira status of each issue key, for the hotspot views. One search for the whole batch; empty when it cannot be read.
export async function issueStatuses(keys) {
  const out = new Map();
  const valid = [...new Set(keys)].filter((k) => /^[A-Z][A-Z0-9_]*-\d+$/.test(k)).slice(0, 100);
  if (!valid.length) return out;
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jql: `issuekey in (${valid.join(',')})`, fields: ['status'], maxResults: 100 }),
    });
    if (!res.ok) return out;
    for (const i of (await res.json()).issues || []) {
      const s = i.fields && i.fields.status;
      if (s) out.set(i.key, { name: s.name, done: !!(s.statusCategory && s.statusCategory.key === 'done') });
    }
  } catch (e) {
    console.error('issue status lookup failed', e.message);
  }
  return out;
}

// ---------- projects ----------

export async function listProjects() {
  const res = await check(await api.asUser().requestJira(route`/rest/api/3/project/search?maxResults=100&orderBy=name`), 'list projects');
  return ((await res.json()).values || []).map((p) => ({ key: p.key, name: p.name }));
}

// True when the signed-in user holds the permission on the issue. Fails closed.
export async function userCan(issueKey, permission) {
  if (!ISSUE_KEY.test(String(issueKey))) return false;
  try {
    const res = await api.asUser().requestJira(route`/rest/api/3/mypermissions?issueKey=${issueKey}&permissions=${permission}`);
    if (!res.ok) return false;
    const body = await res.json();
    return !!(body.permissions && body.permissions[permission] && body.permissions[permission].havePermission);
  } catch {
    return false;
  }
}

// Of these issue keys, the ones the signed-in user can see. Fails closed (empty set).
export async function visibleIssueKeys(keys) {
  const out = new Set();
  const valid = [...new Set(keys)].filter((k) => ISSUE_KEY.test(String(k))).slice(0, 100);
  if (!valid.length) return out;
  try {
    const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jql: `issuekey in (${valid.join(',')})`, fields: ['summary'], maxResults: 100 }),
    });
    if (!res.ok) return out;
    for (const i of (await res.json()).issues || []) out.add(i.key);
  } catch (e) {
    console.error('visible issues lookup failed', e.message);
  }
  return out;
}

// Does the issue carry the Gamiq label? true or false; null when it cannot be told (the caller must fail closed).
export async function hasGamiqLabel(issueKey) {
  if (!ISSUE_KEY.test(String(issueKey))) return null;
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}?fields=labels`);
    if (!res.ok) return null;
    const labels = ((await res.json()).fields || {}).labels || [];
    return labels.includes(LABEL);
  } catch {
    return null;
  }
}

// Admins only: the user administers the project (ADMINISTER_PROJECTS) or the whole site (ADMINISTER, which
// is the only admin right in a team-managed project). Asked as the user; false on any error.
export async function isProjectAdmin(projectKey) {
  try {
    const res = await api.asUser().requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER_PROJECTS,ADMINISTER&projectKey=${projectKey}`);
    if (!res.ok) return false;
    const p = (await res.json()).permissions || {};
    return !!((p.ADMINISTER_PROJECTS && p.ADMINISTER_PROJECTS.havePermission) || (p.ADMINISTER && p.ADMINISTER.havePermission));
  } catch {
    return false;
  }
}

// True when any workflow in the site has the validator attached. Null when it cannot be checked.
export async function detectValidator() {
  try {
    const res = await api.asUser().requestJira(route`/rest/api/3/workflow/search?expand=transitions.rules&maxResults=50`);
    if (!res.ok) return null;
    return JSON.stringify(await res.json()).includes('hitchmap-revisit-validator');
  } catch {
    return null;
  }
}
