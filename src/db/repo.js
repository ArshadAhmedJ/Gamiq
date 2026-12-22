import { sql, migrationRunner } from '@forge/sql';
import { MIGRATIONS } from './migrations.js';

let schemaReady = false;

// Applies pending migrations once per warm container.
export async function ensureSchema() {
  if (schemaReady) return;
  for (const [name, statement] of MIGRATIONS) migrationRunner.enqueue(name, statement);
  await migrationRunner.run();
  schemaReady = true;
}

export async function schemaVersion() {
  const done = await migrationRunner.list();
  return done.length;
}

export const ts = (d = new Date()) => d.toISOString().slice(0, 19).replace('T', ' ');

async function rows(query, ...params) {
  const res = await sql.prepare(query).bindParams(...params).execute();
  return res.rows || [];
}

async function run(query, ...params) {
  return sql.prepare(query).bindParams(...params).execute();
}

// Rows written before the rename still say "Hot spot"; show the current wording everywhere.
const currentWording = (t) => String(t).replace(/Hot spot/g, 'Hotspot');

// ---------- maps and budgets ----------

const mapOut = (r) => r && {
  id: r.id,
  name: r.name,
  imageKey: r.image_key,
  imageW: Number(r.image_w),
  imageH: Number(r.image_h),
  cal: { scale: Number(r.cal_scale), rot: Number(r.cal_rot), tx: Number(r.cal_tx), ty: Number(r.cal_ty), flipY: Number(r.cal_flip_y) === 1 },
  eps: Number(r.eps_world),
  minPts: Number(r.min_pts),
  projectKey: r.project_key,
  budgetMs: r.budget_ms == null ? null : Number(r.budget_ms),
};

export async function getMapRow(id) {
  const r = await rows('SELECT * FROM maps WHERE id = ?', id);
  return mapOut(r[0]);
}

export async function listMapRows() {
  return (await rows('SELECT * FROM maps ORDER BY id')).map(mapOut);
}

export async function upsertMap(m) {
  await run(
    `INSERT INTO maps (id, name, image_key, image_w, image_h, cal_scale, cal_rot, cal_tx, cal_ty, cal_flip_y, eps_world, min_pts, project_key)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE name = VALUES(name), image_key = VALUES(image_key), image_w = VALUES(image_w), image_h = VALUES(image_h),
       cal_scale = VALUES(cal_scale), cal_rot = VALUES(cal_rot), cal_tx = VALUES(cal_tx), cal_ty = VALUES(cal_ty), cal_flip_y = VALUES(cal_flip_y),
       eps_world = VALUES(eps_world), min_pts = VALUES(min_pts), project_key = VALUES(project_key)`,
    m.id, m.name, m.imageKey, m.imageW, m.imageH, m.cal.scale, m.cal.rot, m.cal.tx, m.cal.ty, m.cal.flipY ? 1 : 0, m.eps, m.minPts, m.projectKey,
  );
}

export async function setMapProject(id, projectKey) {
  await run('UPDATE maps SET project_key = ? WHERE id = ?', projectKey, id);
}

export async function setMapBudget(id, budgetMs) {
  await run('UPDATE maps SET budget_ms = ? WHERE id = ?', budgetMs, id);
}

export async function getBudget(platform) {
  const r = await rows('SELECT budget_ms FROM budgets WHERE platform = ?', platform);
  return r[0] ? Number(r[0].budget_ms) : null;
}

export async function upsertBudget(platform, budgetMs) {
  await run('INSERT INTO budgets (platform, budget_ms) VALUES (?, ?) ON DUPLICATE KEY UPDATE budget_ms = VALUES(budget_ms)', platform, budgetMs);
}

// ---------- captures and points ----------

const captureOut = (r) => ({
  id: r.id,
  build: Number(r.build),
  platform: r.platform,
  framesTotal: Number(r.frames_total),
  sampleEvery: Number(r.sample_every),
  isSeed: Number(r.is_seed) > 0,
  createdAt: String(r.started_at),
  commit: r.commit ?? null,
  vcs: r.vcs ?? null,
});

export async function insertCapture(mapId, meta, isSeed = 0) {
  await run(
    'INSERT IGNORE INTO captures (id, map_id, build, platform, started_at, frames_total, sample_every, is_seed, `commit`, vcs) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    meta.runId, mapId, meta.build, meta.platform, ts(), meta.framesTotal ?? 0, meta.sampleEvery ?? 30, isSeed, meta.commit ?? null, meta.vcs ?? null,
  );
}

export async function captureExists(mapId, id) {
  const r = await rows('SELECT id FROM captures WHERE map_id = ? AND id = ?', mapId, id);
  return r.length > 0;
}

export async function listCaptureRows(mapId) {
  const r = await rows('SELECT * FROM captures WHERE map_id = ? ORDER BY build, id', mapId);
  return r.map(captureOut);
}

export async function captureCounts(mapId) {
  const r = await rows('SELECT capture_id, COUNT(*) AS kept, SUM(over_budget) AS over_n FROM points WHERE map_id = ? GROUP BY capture_id', mapId);
  const out = new Map();
  for (const x of r) out.set(x.capture_id, { kept: Number(x.kept), over: Number(x.over_n) });
  return out;
}

// Batched multi-row insert; 400 rows x 7 columns stays well under the placeholder limit.
export async function insertPoints(mapId, captureId, pts) {
  const BATCH = 400;
  for (let i = 0; i < pts.length; i += BATCH) {
    const chunk = pts.slice(i, i + BATCH);
    const params = [];
    for (const p of chunk) params.push(captureId, mapId, p.x, p.y, p.z ?? 0, p.frameMs, p.over ? 1 : 0);
    await run(
      `INSERT INTO points (capture_id, map_id, x, y, z, frame_ms, over_budget) VALUES ${chunk.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ')}`,
      ...params,
    );
  }
}

const pointOut = (r, build) => ({
  x: Number(r.x),
  y: Number(r.y),
  frameMs: Number(r.frame_ms),
  over: Number(r.over_budget) === 1,
  captureId: r.capture_id,
  build,
});

// All kept points of a map, loaded capture by capture so each query stays small and fast.
export async function loadKeptPoints(mapId, captures) {
  const all = [];
  for (const c of captures) {
    const r = await rows('SELECT x, y, frame_ms, over_budget, capture_id FROM points WHERE map_id = ? AND capture_id = ?', mapId, c.id);
    for (const row of r) all.push(pointOut(row, c.build));
  }
  return all;
}

// Points inside a bounding box (uses the x,y index); the caller applies the exact radius test.
export async function loadBoxPoints(mapId, cx, cy, radius, buildById) {
  const r = await rows(
    'SELECT x, y, frame_ms, over_budget, capture_id FROM points WHERE map_id = ? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ?',
    mapId, cx - radius, cx + radius, cy - radius, cy + radius,
  );
  return r.filter((row) => buildById.has(row.capture_id)).map((row) => pointOut(row, buildById.get(row.capture_id)));
}

// Forge SQL rejects a bound parameter in LIMIT, so it is inlined as a checked integer.
const sqlInt = (n) => Math.max(0, Math.min(1_000_000, Math.floor(Number(n) || 0)));

export async function loadHeatPoints(mapId, limit, buildById) {
  const over = await rows(`SELECT x, y, over_budget, capture_id FROM points WHERE map_id = ? AND over_budget = 1 LIMIT ${sqlInt(limit)}`, mapId);
  const rest = Math.max(0, limit - over.length);
  const kept = rest ? await rows(`SELECT x, y, over_budget, capture_id FROM points WHERE map_id = ? AND over_budget = 0 LIMIT ${sqlInt(rest)}`, mapId) : [];
  return [...over, ...kept].map((r) => ({ x: Number(r.x), y: Number(r.y), over: Number(r.over_budget) === 1, build: buildById.get(r.capture_id) ?? 0 }));
}

// ---------- hotspots, evidence, overrides ----------

const hotspotOut = (r) => ({
  id: r.id,
  mapId: r.map_id,
  label: currentWording(r.label),
  cx: Number(r.cx),
  cy: Number(r.cy),
  radius: Number(r.radius),
  runsAffected: Number(r.runs_affected),
  runsVisited: Number(r.runs_visited),
  framesOver: Number(r.frames_over),
  worstMs: Number(r.worst_ms),
  p95Ms: Number(r.p95_ms),
  firstBuild: Number(r.first_build),
  lastBadBuild: Number(r.last_bad_build),
  issueKey: r.issue_key || null,
  fixedInBuild: r.fixed_in_build === null || r.fixed_in_build === undefined ? null : Number(r.fixed_in_build),
  verifiedBuild: r.verified_build === null || r.verified_build === undefined ? null : Number(r.verified_build),
  regressedInBuild: r.regressed_in_build === null || r.regressed_in_build === undefined ? null : Number(r.regressed_in_build),
  status: r.status,
  gateMessage: currentWording(r.gate_message || ''),
  isSeed: Number(r.is_seed) > 0,
});

export async function listHotspots(mapId) {
  return (await rows('SELECT * FROM hotspots WHERE map_id = ? ORDER BY runs_affected DESC, frames_over DESC', mapId)).map(hotspotOut);
}

export async function getHotspot(id) {
  const r = await rows('SELECT * FROM hotspots WHERE id = ?', id);
  return r[0] ? hotspotOut(r[0]) : null;
}

export async function getHotspotByIssue(issueKey) {
  const r = await rows('SELECT * FROM hotspots WHERE issue_key = ?', issueKey);
  return r[0] ? hotspotOut(r[0]) : null;
}

export async function insertHotspot(h) {
  await run(
    `INSERT INTO hotspots (id, map_id, label, cx, cy, radius, runs_affected, runs_visited, frames_over, worst_ms, p95_ms, first_build, last_bad_build,
       issue_key, fixed_in_build, status, gate_message, is_seed, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    h.id, h.mapId, h.label, h.cx, h.cy, h.radius, h.runsAffected, h.runsVisited, h.framesOver, h.worstMs, h.p95Ms, h.firstBuild, h.lastBadBuild,
    h.issueKey ?? null, h.fixedInBuild ?? null, h.status, h.gateMessage ?? '', h.isSeed ? 1 : 0, ts(),
  );
}

export async function updateHotspotStats(id, s) {
  await run(
    `UPDATE hotspots SET cx = ?, cy = ?, radius = ?, runs_affected = ?, runs_visited = ?, frames_over = ?, worst_ms = ?, p95_ms = ?,
       first_build = ?, last_bad_build = ?, updated_at = ? WHERE id = ?`,
    s.cx, s.cy, s.radius, s.runsAffected, s.runsVisited, s.framesOver, s.worstMs, s.p95Ms, s.firstBuild, s.lastBadBuild, ts(), id,
  );
}

export async function setHotspotIssue(id, issueKey) {
  await run('UPDATE hotspots SET issue_key = ? WHERE id = ?', issueKey, id);
}

// A new fix build starts a new verify cycle, so the earlier verification and regression marks are cleared.
export async function setHotspotFixedBuild(id, build) {
  await run('UPDATE hotspots SET fixed_in_build = ?, verified_build = NULL, regressed_in_build = NULL, updated_at = ? WHERE id = ?', build, ts(), id);
}

export async function setHotspotVerifiedBuild(id, build) {
  await run('UPDATE hotspots SET verified_build = ?, updated_at = ? WHERE id = ?', build, ts(), id);
}

export async function setHotspotRegressed(id, build, gateMessage) {
  await run('UPDATE hotspots SET status = ?, regressed_in_build = ?, gate_message = ?, updated_at = ? WHERE id = ?', 'regressed', build, gateMessage, ts(), id);
}

export async function regressionNoted(hotspotId, build) {
  return (await rows('SELECT hotspot_id FROM regression_notes WHERE hotspot_id = ? AND build = ?', hotspotId, build)).length > 0;
}

export async function recordRegressionNote(hotspotId, build) {
  await run('INSERT IGNORE INTO regression_notes (hotspot_id, build, noted_at) VALUES (?, ?, ?)', hotspotId, build, ts());
}

export async function setHotspotGate(id, status, gateMessage) {
  await run('UPDATE hotspots SET status = ?, gate_message = ?, updated_at = ? WHERE id = ?', status, gateMessage, ts(), id);
}

export async function replaceEvidence(hotspotId, perCapture) {
  await run('DELETE FROM evidence WHERE hotspot_id = ?', hotspotId);
  if (!perCapture.length) return;
  const params = [];
  for (const e of perCapture) params.push(hotspotId, e.captureId, e.build, e.framesInside, e.overInside, e.estFramesInside, e.verdict);
  await run(
    `INSERT INTO evidence (hotspot_id, capture_id, build, frames_inside, over_inside, est_frames, verdict) VALUES ${perCapture.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ')}`,
    ...params,
  );
}

export async function listEvidence(hotspotId) {
  const r = await rows('SELECT * FROM evidence WHERE hotspot_id = ? ORDER BY build, capture_id', hotspotId);
  return r.map((e) => ({
    captureId: e.capture_id,
    build: Number(e.build),
    framesInside: Number(e.frames_inside),
    overInside: Number(e.over_inside),
    estFramesInside: Number(e.est_frames),
    verdict: e.verdict,
  }));
}

// Stores a role label, never the Atlassian account ID, so the app keeps no personal data.
export async function insertOverride(hotspotId, reason) {
  await run('INSERT INTO overrides (hotspot_id, account_id, reason, at) VALUES (?, ?, ?, ?)', hotspotId, 'project-admin', reason, ts());
}

export async function listOverrides(hotspotId) {
  const r = await rows('SELECT reason, at FROM overrides WHERE hotspot_id = ? ORDER BY at', hotspotId);
  return r.map((o) => ({ by: 'Project admin', reason: o.reason, at: String(o.at) }));
}

// ---------- jobs ----------

export async function createJob(id) {
  await run('INSERT INTO jobs (id, state, step, progress, message, updated_at) VALUES (?, ?, ?, ?, ?, ?)', id, 'queued', 'Queued', 0, null, ts());
}

export async function updateJob(id, state, step, progress, message = null) {
  await run('UPDATE jobs SET state = ?, step = ?, progress = ?, message = ?, updated_at = ? WHERE id = ?', state, step, progress, message, ts(), id);
}

export async function getJobRow(id) {
  const r = await rows('SELECT * FROM jobs WHERE id = ?', id);
  return r[0] ? { state: r[0].state, step: r[0].step, progress: Number(r[0].progress), ...(r[0].message ? { message: r[0].message } : {}) } : null;
}

// ---------- reset ----------

// Removes demo captures, their points and the demo hot spots. Returns the issue keys the caller must delete.
export async function deleteDemoData(mapId) {
  const caps = (await rows('SELECT id FROM captures WHERE map_id = ? AND is_seed > 0', mapId)).map((c) => c.id);
  for (const id of caps) {
    await run('DELETE FROM points WHERE map_id = ? AND capture_id = ?', mapId, id);
    await run('DELETE FROM captures WHERE map_id = ? AND id = ?', mapId, id);
  }
  const hs = await rows('SELECT id, issue_key FROM hotspots WHERE map_id = ? AND is_seed > 0', mapId);
  for (const h of hs) {
    await run('DELETE FROM evidence WHERE hotspot_id = ?', h.id);
    await run('DELETE FROM overrides WHERE hotspot_id = ?', h.id);
    await run('DELETE FROM regression_notes WHERE hotspot_id = ?', h.id);
    await run('DELETE FROM hotspots WHERE id = ?', h.id);
  }
  return { captureIds: caps, issueKeys: hs.map((h) => h.issue_key).filter(Boolean) };
}
