import { graph } from '@forge/teamwork-graph';
import * as repo from './db/repo.js';
import { getSetting, setSetting } from './service.js';
import { buildDeploymentObjects, legacyObjects, chunk, sourceState, deploymentIdentity, deploymentIdentityKey } from './core/builds.js';

const CONN_KEY = 'tg.connectionId';
const SYNC_KEY = 'tg.lastSync';
// v2: a pause set by an earlier version (which treated a missing object as a failure) is ignored.
const READ_BLOCK_KEY = 'tg.readBlockedUntil.v2';
const CLEAN_KEY = 'tg.legacyCleaned';
const READ_BLOCK_MS = 60 * 60 * 1000; // after a failed graph read, skip reading for an hour

// Connection lifecycle: an org admin connects the app in Atlassian Administration, which hands us the connection id.
export async function onConnectionChange(event) {
  const req = (event && event.payload) || event || {};
  if (req.action === 'DELETED') {
    await setSetting(CONN_KEY, null);
    await setSetting(SYNC_KEY, null);
  } else if (req.connectionId) {
    await setSetting(CONN_KEY, req.connectionId);
  }
}

export const getConnectionId = () => getSetting(CONN_KEY);
export const getLastSync = () => getSetting(SYNC_KEY);

// Per build, the bugs whose area was over budget there, and the bugs revisited cleanly there after their fix build.
async function perBuildFor(mapId, captures, hotspots) {
  const buildById = new Map(captures.map((c) => [c.id, c.build]));
  const perBuild = new Map();
  const slot = (b) => {
    if (!perBuild.has(b)) perBuild.set(b, { over: [], clean: [] });
    return perBuild.get(b);
  };
  for (const h of hotspots) {
    if (!h.issueKey) continue;
    const points = await repo.loadBoxPoints(mapId, h.cx, h.cy, h.radius, buildById);
    const dist = (p) => Math.hypot(p.x - h.cx, p.y - h.cy);
    const inside = new Map();
    for (const p of points) {
      if (dist(p) > h.radius) continue;
      const s = inside.get(p.build) || { over: 0, n: 0 };
      s.n += 1;
      if (p.over) s.over += 1;
      inside.set(p.build, s);
    }
    for (const [build, s] of inside) {
      if (s.over > 0) slot(build).over.push(h.issueKey);
      else if (h.fixedInBuild != null && build >= h.fixedInBuild) slot(build).clean.push(h.issueKey);
    }
  }
  return perBuild;
}

async function objectsForMap(map, siteUrl) {
  const captures = await repo.listCaptureRows(map.id);
  if (!captures.length) return [];
  const hotspots = await repo.listHotspots(map.id);
  return buildDeploymentObjects({ map, siteUrl, captures, perBuild: await perBuildFor(map.id, captures, hotspots) });
}

// Earlier versions wrote one object per build in the pipeline gamiq/<map>, linked to every bug of the build (some
// of them clean bugs under a FAILED state). The graph cannot delete deployments by id, but a write upserts by identity,
// so re-write each old identity with no bug links. A validation refusal is final (flag set, logged once); a transient
// failure leaves the flag unset so the next sync tries again. Nothing here can fail the sync.
async function neutraliseLegacyObjects(connectionId, siteUrl) {
  try {
    if (await getSetting(CLEAN_KEY)) return;
    const objects = [];
    for (const map of await repo.listMapRows()) {
      objects.push(...legacyObjects({ map, siteUrl, captures: await repo.listCaptureRows(map.id) }));
    }
    let terminal = true;
    let detail = '';
    for (const part of chunk(objects)) {
      try {
        const res = await graph.setObjects({ objects: part, connectionId });
        const bad = (res && res.results && res.results.rejected) || [];
        if (bad.length || (res && res.success === false)) detail = detail || JSON.stringify(bad[0] || res.error || 'rejected').slice(0, 200);
      } catch (e) {
        const msg = String((e && e.message) || e);
        if (!/Bad Request|invalid|validation/i.test(msg)) terminal = false;
        detail = detail || msg.slice(0, 200);
      }
    }
    console.info(`tg cleanup: legacy=${objects.length} ${detail ? `problem=${detail} ` : ''}final=${terminal}`);
    if (terminal) await setSetting(CLEAN_KEY, true);
  } catch (e) {
    console.error('tg cleanup failed', String(e && e.message).slice(0, 200));
  }
}

// One diagnostic line per sync, ids and key names only (the ids are ours, not secret): how the graph stored
// what setObjects accepted, and whether it reports the first object as indexed.
async function logWriteShape(objects, res, connectionId) {
  try {
    const accepted = (res && res.results && res.results.accepted) || [];
    const first = accepted[0];
    const idOf = (v) => (typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 200);
    let status = 'n/a';
    try {
      const st = await graph.getObjectIndexStatusByExternalId({ objectType: 'atlassian:deployment', externalId: deploymentIdentityKey(objects[0]), connectionId });
      status = st && st.success ? `${st.status}${st.entityId ? ` entityId=${idOf(st.entityId)}` : ''}` : `error:${String((st && st.error) || '').slice(0, 120)}`;
    } catch (e) {
      status = `threw:${String(e && e.message).slice(0, 120)}`;
    }
    console.info(`tg write: sent=${objects.length} accepted=${accepted.length} acceptedKeys=${first ? Object.keys(first).join(',') : ''} acceptedEntityId=${first ? idOf(first.entityId) : ''} ourIdentity=${idOf(deploymentIdentity(objects[0]))} indexStatus=${status}`);
  } catch (e) {
    console.error('tg write diagnostics failed', e.message);
  }
}

/**
 * Writes the build objects of every map. Best effort: never throws, so a graph problem cannot block
 * a recluster or the Done gate. Returns { ok, written, rejected, message }.
 */
export async function syncBuilds() {
  try {
    const connectionId = await getConnectionId();
    if (!connectionId) return { ok: false, written: 0, rejected: 0, message: 'Not connected to Teamwork Graph.' };
    const siteUrl = await getSetting('siteUrl');
    if (!siteUrl) return { ok: false, written: 0, rejected: 0, message: 'The site address is not known yet. Open Gamiq once in Jira, then sync again.' };
    let written = 0;
    let rejected = 0;
    let firstError = null;
    let diagDone = false;
    await neutraliseLegacyObjects(connectionId, siteUrl);
    for (const map of await repo.listMapRows()) {
      for (const objects of chunk(await objectsForMap(map, siteUrl))) {
        const res = await graph.setObjects({ objects, connectionId });
        const bad = (res && res.results && res.results.rejected) || [];
        if (!diagDone) {
          diagDone = true;
          await logWriteShape(objects, res, connectionId);
        }
        rejected += bad.length;
        written += objects.length - bad.length;
        if (!firstError && (bad.length || (res && res.success === false))) firstError = JSON.stringify(bad[0] || res.error || res.originalError || 'rejected').slice(0, 300);
      }
    }
    const result = { ok: rejected === 0, written, rejected, message: firstError };
    await setSetting(SYNC_KEY, { at: Date.now(), written, rejected, message: firstError });
    return result;
  } catch (e) {
    console.error('teamwork graph sync failed', e.message);
    return { ok: false, written: 0, rejected: 0, message: e.message };
  }
}

// Runs after a recluster when a connection exists. Silent when it is not connected.
export async function syncBuildsIfConnected() {
  try {
    if (await getConnectionId()) await syncBuilds();
  } catch (e) {
    console.error('teamwork graph sync skipped', e.message);
  }
}

const READ_CAP = 25;
const MISSING = /not found|no object/i;
// The graph says it does not accept this kind of id at all: the by-id read cannot work for deployments.
const UNSUPPORTED = /entityIds\.invalid|Invalid entity ids/i;
const READ_UNSUPPORTED_KEY = 'tg.readUnsupported.v1';
const READ_UNSUPPORTED_MS = 7 * 24 * 60 * 60 * 1000;

const rowOf = (o, source) => ({
  name: o.displayName,
  state: (o['atlassian:deployment'] && o['atlassian:deployment'].state) || o.state,
  url: o.url,
  at: o.lastUpdatedAt,
  source,
});

// The deployment objects Gamiq writes for one bug, rebuilt from our own data (same code as the sync).
async function objectsForIssue(issueKey, hotspot) {
  try {
    const siteUrl = await getSetting('siteUrl');
    const map = hotspot && (await repo.getMapRow(hotspot.mapId));
    if (!map || !siteUrl) return [];
    return (await objectsForMap(map, siteUrl)).filter((o) => o.associations.set[0].values.includes(issueKey)).reverse();
  } catch (e) {
    console.error('build objects failed', e.message);
    return [];
  }
}

// Reads back, from the graph, the objects we wrote for this bug (by external id, no raw GraphQL).
// Skipped for an hour after the graph endpoint failed. Keeps only objects still linked to this bug.
async function readDeployments(issueKey, connectionId, mine) {
  try {
    const unsupported = await getSetting(READ_UNSUPPORTED_KEY);
    if (unsupported && Date.now() < unsupported) return { rows: [], readError: false };
    const until = await getSetting(READ_BLOCK_KEY);
    if (until && Date.now() < until) return { rows: [], readError: false };
    if (!mine.length) return { rows: [], readError: false };
    const got = [];
    let hardFailures = 0;
    let tried = 0;
    let firstError = '';
    let sample = null;
    let missing = 0;
    let unsupportedCount = 0;
    for (const o of mine.slice(0, READ_CAP)) {
      tried += 1;
      let res = null;
      let msg = '';
      try {
        res = await graph.getObjectByExternalId({ objectType: 'atlassian:deployment', externalId: deploymentIdentityKey(o), connectionId });
      } catch (e) {
        msg = String((e && e.message) || e);
      }
      if (res && res.success && res.object) {
        // The ids were derived for this bug, so an object that exists is kept. Its association data is not
        // checked: the graph may return it in another shape (or not at all).
        if (!sample) sample = res.object;
        got.push(rowOf(res.object, 'Teamwork Graph'));
        continue;
      }
      msg = msg || String((res && (res.error || (res.originalError && res.originalError.message))) || (res && res.success ? '' : 'no answer'));
      // An id the graph does not know (not written yet, or an outcome object that no longer applies) is just missing.
      if (res && res.success && !res.object) { missing += 1; continue; }
      if (UNSUPPORTED.test(msg)) { unsupportedCount += 1; missing += 1; continue; }
      if (MISSING.test(msg)) { missing += 1; continue; }
      hardFailures += 1;
      if (!firstError) firstError = msg.slice(0, 300);
    }
    // Shape only, no values: lets a quiet "Sent" be told apart from an empty read.
    const keysOf = (v) => (v && typeof v === 'object' ? Object.keys(v).join(',') : typeof v);
    console.info(`tg read: ids=${Math.min(mine.length, READ_CAP)} found=${got.length} missing=${missing} kept=${got.length} keys=${keysOf(sample)}${sample && sample.associations !== undefined ? ` assoc=${keysOf(sample.associations)}` : ''}`);
    // Every id refused as an invalid entity id: this endpoint does not take deployment ids. Stop asking for a week.
    if (!got.length && unsupportedCount > 0 && unsupportedCount === tried) {
      await setSetting(READ_UNSUPPORTED_KEY, Date.now() + READ_UNSUPPORTED_MS).catch(() => {});
      return { rows: [], readError: false };
    }
    // Pause graph reads only when the graph itself failed (server or network errors), never for a missing object.
    if (hardFailures > 0 && !got.length && hardFailures === tried) {
      console.error(`teamwork graph read failed: ${firstError}`);
      await setSetting(READ_BLOCK_KEY, Date.now() + READ_BLOCK_MS).catch(() => {});
      return { rows: [], readError: true };
    }
    return { rows: got, readError: false };
  } catch (e) {
    console.error('teamwork graph read failed', e.message);
    await setSetting(READ_BLOCK_KEY, Date.now() + READ_BLOCK_MS).catch(() => {});
    return { rows: [], readError: true };
  }
}

/** What the panel's builds section shows for one bug. */
export async function builds(issueKey, cloudId, hotspot) {
  const connectionId = await getConnectionId();
  const connected = !!connectionId;
  const lastSync = await getLastSync();
  const captures = hotspot ? await repo.listCaptureRows(hotspot.mapId) : [];
  const times = captures.map((c) => new Date(c.createdAt).getTime()).filter(Number.isFinite);
  const newestCaptureAt = times.length ? Math.max(...times) : null;
  const synced = !!(connected && lastSync && lastSync.written > 0 && !lastSync.rejected);
  const mine = connected ? await objectsForIssue(issueKey, hotspot) : [];
  const read = connected ? await readDeployments(issueKey, connectionId, mine) : { rows: [], readError: false };
  const lastSyncAt = lastSync ? lastSync.at : null;
  // The graph read gave nothing, but the last sync wrote objects without rejections: list this bug's builds from our own data.
  const sentRows = synced && !read.rows.length ? mine.map((o) => rowOf(o, 'Gamiq')) : [];
  return {
    state: sourceState({ connected, lastSyncAt, newestCaptureAt, rows: read.rows, sentRows }),
    rows: read.rows.length ? read.rows : sentRows,
    lastSyncAt,
    // The own-data list is the display when the read gave nothing, so a read failure is not shown then.
    readError: read.readError && !sentRows.length,
    syncProblem: lastSync && lastSync.rejected ? lastSync.message : null,
  };
}
