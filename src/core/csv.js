// Capture CSV: run_id,map,build,platform,t_ms,frame_ms,x,y,z[,kept]
// Raw input (no kept column) is filtered here: keep every over-budget frame and every Nth other frame.

import { validateMeta } from './validate.js';
import { readRevision } from './vcs.js';

const REQUIRED = ['run_id', 'map', 'build', 'platform', 't_ms', 'frame_ms', 'x', 'y', 'z'];

// The web trigger receives the request body with its line breaks removed, so a push may carry the
// CSV as JSON {"csv": "..."} or as base64. Plain CSV with line breaks still passes through untouched.
export function unwrapCaptureBody(body) {
  const text = String(body || '').trim();
  if (text.startsWith('{')) {
    try {
      const csv = JSON.parse(text)?.csv;
      return typeof csv === 'string' ? csv : '';
    } catch {
      return '';
    }
  }
  if (text && !/[\r\n,]/.test(text) && /^[A-Za-z0-9+/=_-]+$/.test(text)) {
    return Buffer.from(text, 'base64').toString('utf8');
  }
  return String(body || '');
}

export function parseCaptureCsv(text, { budgetMs, hitchFactor = 1.0, sampleEvery = 30 }) {
  const errors = [];
  const rows = [];
  let meta = null;
  let framesTotal = null;
  let commentEvery = null;
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  let col = null;
  let rawCount = 0;
  const limit = budgetMs * hitchFactor;
  const dataRows = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      const ft = /frames_total=(\d+)/.exec(line);
      const se = /sample_every=(\d+)/.exec(line);
      if (ft) framesTotal = Number(ft[1]);
      if (se) commentEvery = Number(se[1]);
      continue;
    }
    const cells = line.split(',').map((c) => c.trim());
    if (!col) {
      col = {};
      cells.forEach((name, k) => { col[name.toLowerCase()] = k; });
      const missing = REQUIRED.filter((n) => !(n in col));
      if (missing.length) {
        errors.push(`Missing column(s): ${missing.join(', ')}`);
        return { meta: null, rows: [], errors };
      }
      continue;
    }
    const get = (n) => cells[col[n]];
    dataRows.push(cells);
    const t = Number(get('t_ms'));
    const frameMs = Number(get('frame_ms'));
    const x = Number(get('x'));
    const y = Number(get('y'));
    const z = Number(get('z'));
    if (![t, frameMs, x, y, z].every(Number.isFinite)) {
      errors.push(`Line ${i + 1}: non-numeric value`);
      continue;
    }
    if (!meta) {
      const rawBuild = get('build');
      meta = { runId: get('run_id'), map: get('map'), build: /^\d{1,10}$/.test(rawBuild || '') ? Number(rawBuild) : NaN, platform: get('platform') };
      const bad = validateMeta(meta);
      if (bad) {
        errors.push(`Line ${i + 1}: ${bad}`);
        return { meta: null, rows: [], errors };
      }
    } else if (get('run_id') !== meta.runId || get('map') !== meta.map) {
      errors.push(`Line ${i + 1}: one run per file (run_id and map must match the first row)`);
      return { meta: null, rows: [], errors };
    }
    const kept = 'kept' in col ? get('kept') : null;
    if (kept === null) {
      const over = frameMs > limit;
      if (over || rawCount % sampleEvery === 0) rows.push({ t, frameMs, x, y, z, over });
      rawCount++;
    } else if (kept === 'o' || kept === 's') {
      rows.push({ t, frameMs, x, y, z, over: kept === 'o' });
    } else {
      errors.push(`Line ${i + 1}: kept must be o or s`);
    }
  }
  if (!meta) {
    if (!errors.length) errors.push('No data rows');
    return { meta: null, rows: [], errors };
  }
  // Optional source revision: the same value on every row, or the file is refused.
  const rev = readRevision(col, dataRows);
  if (rev.error) {
    errors.push(rev.error);
    return { meta: null, rows: [], errors };
  }
  if (rev.commit) meta.commit = rev.commit;
  if (rev.vcs) meta.vcs = rev.vcs;
  const every = commentEvery ?? sampleEvery;
  meta.framesTotal = framesTotal ?? (col && !('kept' in col) ? rawCount : rows.length * every);
  meta.sampleEvery = every;
  return { meta, rows, errors };
}

export function toCaptureCsv(meta, rows) {
  const out = ['run_id,map,build,platform,t_ms,frame_ms,x,y,z,kept'];
  for (const r of rows) {
    out.push([meta.runId, meta.map, meta.build, meta.platform, r.t, r.frameMs, r.x, r.y, r.z, r.over ? 'o' : 's'].join(','));
  }
  out.push(`# frames_total=${meta.framesTotal} sample_every=${meta.sampleEvery}`);
  return out.join('\n') + '\n';
}
