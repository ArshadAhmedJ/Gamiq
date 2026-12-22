import { randomUUID } from 'node:crypto';
import { computeHotspots, labelFor, HARBOR_LANDMARKS } from './core/hotspots.js';
import { generateSeedRuns, generateNextCapture, generateRegressionCapture } from './core/seed.js';
import * as repo from './db/repo.js';
import { createHotspotIssue, updateSummary } from './jira.js';
import { syncBuildsIfConnected } from './teamwork.js';
import { ensureMap, ensureHarborMap, getSetting, setSetting, refreshEvidence, applyRegression, commentSafe, HARBOR, mapBudgetMs } from './service.js';

// Material change: a different number of affected runs, or at least 10% more frames over budget.
const changedMaterially = (old, s) => s.runsAffected !== old.runsAffected || Math.abs(s.framesOver - old.framesOver) >= Math.max(5, old.framesOver * 0.1);

async function loadDemoRuns(mapId, runs, flag, job) {
  let n = 0;
  for (const { meta, rows } of runs) {
    if (!(await repo.captureExists(mapId, meta.runId))) {
      await repo.insertCapture(mapId, meta, flag);
      await repo.insertPoints(mapId, meta.runId, rows);
    }
    n += 1;
    await job(`Loading run ${n} of ${runs.length}`, 0.05 + 0.5 * (n / runs.length));
  }
}

async function recluster(mapId, demo, job) {
  const map = await repo.getMapRow(mapId);
  const captures = await repo.listCaptureRows(mapId);
  await job('Reading frames', 0.6);
  const kept = await repo.loadKeptPoints(mapId, captures);
  const existing = await repo.listHotspots(mapId);
  await job('Clustering stutter', 0.7);
  const found = computeHotspots(kept, { eps: map.eps, minPts: map.minPts }, existing.map((h) => ({ id: h.id, cx: h.cx, cy: h.cy, radius: h.radius })));
  const landmarks = mapId === HARBOR.id ? HARBOR_LANDMARKS : [];
  const byId = new Map(existing.map((h) => [h.id, h]));
  const notes = [];

  let n = existing.length;
  for (const { summary, hotspotId } of found) {
    if (hotspotId) {
      const old = byId.get(hotspotId);
      await repo.updateHotspotStats(hotspotId, summary);
      if (old.issueKey && changedMaterially(old, summary)) {
        const fresh = { ...old, ...summary };
        await commentSafe(old.issueKey, `Gamiq update: ${summary.runsAffected}/${summary.runsVisited} runs affected, ${summary.framesOver} frames over budget, worst ${summary.worstMs.toFixed(1)} ms.`);
        await updateSummary(old.issueKey, fresh, map.name).catch((e) => console.error('summary update failed', e.message));
      }
    } else {
      n += 1;
      const h = {
        id: `hs_${randomUUID().slice(0, 8)}`, mapId, label: labelFor(summary, landmarks, n), ...summary,
        issueKey: null, fixedInBuild: null, status: 'open', gateMessage: 'Set "Fixed in build" in the Hotspot evidence panel first.', isSeed: demo,
      };
      await repo.insertHotspot(h);
      byId.set(h.id, h);
    }
  }

  // Once per map: bugs filed before the rename still carry the old summary prefix, so rewrite them.
  const refreshKey = `summaries.gamiq.${mapId}`;
  if (!(await getSetting(refreshKey))) {
    let failed = false;
    for (const h of await repo.listHotspots(mapId)) {
      if (h.issueKey) await updateSummary(h.issueKey, h, map.name).catch((e) => { failed = true; console.error('summary refresh failed', e.message); });
    }
    if (!failed) await setSetting(refreshKey, true);
  }

  await job('Filing Jira bugs', 0.8);
  const projectKey = map.projectKey || (await getSetting('projectKey'));
  if (projectKey) {
    for (const h of await repo.listHotspots(mapId)) {
      if (h.issueKey) continue;
      try {
        const key = await createHotspotIssue(projectKey, h, map.name, await mapBudgetMs(mapId));
        await repo.setHotspotIssue(h.id, key);
      } catch (e) {
        notes.push(`Could not file a bug for ${h.label}: ${e.message}`);
        console.error('issue creation failed', e.message);
      }
    }
  } else {
    notes.push('No Jira project selected, so no bugs were filed. Pick one on the Setup tab and recluster.');
  }

  await job('Checking re-visit evidence', 0.9);
  for (const h of await repo.listHotspots(mapId)) {
    if (h.fixedInBuild === null) continue;
    const before = h.status;
    const after = await refreshEvidence(h);
    const reg = await applyRegression(after, captures);
    if (reg.regressed) continue;
    if (after.status === 'still_bad' && before !== 'still_bad') await commentSafe(h.issueKey, `Gamiq: ${after.gateMessage} The fix is not verified.`);
  }
  return notes;
}

export async function handler(event) {
  const { kind, mapId, jobId } = event.body || {};
  const job = (step, progress) => repo.updateJob(jobId, 'running', step, progress);
  try {
    await repo.ensureSchema();
    await job('Starting', 0.02);
    let demo = false;
    if (kind === 'seed') {
      const map = await ensureHarborMap();
      const projectKey = await getSetting('projectKey');
      if (projectKey && !map.projectKey) await repo.setMapProject(map.id, projectKey);
      await loadDemoRuns(mapId, generateSeedRuns(), 1, job);
      await setSetting('seeded', true);
      demo = true;
    } else if (kind === 'next') {
      await ensureHarborMap();
      await loadDemoRuns(mapId, generateNextCapture(), 2, job);
      await setSetting('nextCaptureLoaded', true);
      demo = true;
    } else if (kind === 'regression') {
      await ensureHarborMap();
      await loadDemoRuns(mapId, generateRegressionCapture(), 3, job);
      await setSetting('regressionCaptureLoaded', true);
      demo = true;
    } else {
      await ensureMap(mapId);
      demo = !!(await getSetting('seeded')) && mapId === HARBOR.id;
    }
    const notes = await recluster(mapId, demo, job);
    await repo.updateJob(jobId, 'done', 'Done', 1, notes.join(' ') || null);
    await syncBuildsIfConnected();
  } catch (e) {
    console.error('recluster failed', e.message);
    await repo.updateJob(jobId, 'error', 'Failed', 1, e.message).catch(() => {});
  }
}
