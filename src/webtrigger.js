import { timingSafeEqual } from 'node:crypto';
import { parseCaptureCsv, unwrapCaptureBody } from './core/csv.js';
import * as repo from './db/repo.js';
import { ensureMap, getOrCreateToken, pushRecluster } from './service.js';

const MAX_BYTES = 5 * 1024 * 1024;

const header = (headers, name) => {
  const hit = Object.keys(headers || {}).find((k) => k.toLowerCase() === name);
  const v = hit ? headers[hit] : undefined;
  return Array.isArray(v) ? v[0] : v;
};

const sameToken = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && timingSafeEqual(x, y);
};

// First data line's platform column, needed to pick the frame budget before the full parse.
function peekPlatform(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
  if (lines.length < 2) return null;
  const col = lines[0].split(',').map((c) => c.trim().toLowerCase()).indexOf('platform');
  return col < 0 ? null : lines[1].split(',')[col]?.trim() || null;
}

// CI push: POST a capture CSV with the X-HitchMap-Token header. Static responses only, so the app stays on Atlassian.
export async function run(request) {
  const token = await getOrCreateToken();
  if (!sameToken(header(request.headers, 'x-hitchmap-token'), token)) return { outputKey: 'unauthorized' };
  const raw = typeof request.body === 'string' ? request.body : '';
  if (Buffer.byteLength(raw) > MAX_BYTES * 1.4) return { outputKey: 'too-large' };
  const body = unwrapCaptureBody(request.isBase64Encoded ? Buffer.from(raw, 'base64').toString('utf8') : raw);
  if (Buffer.byteLength(body) > MAX_BYTES) return { outputKey: 'too-large' };
  // Shape only, never content: lets a rejected push be diagnosed from the logs.
  console.log(`ingest request: keys=${Object.keys(request || {}).join(',')} bodyType=${typeof request.body} bodyLen=${body.length} b64=${!!request.isBase64Encoded}`);
  try {
    await repo.ensureSchema();
    const override = Number(request.queryParameters?.budget_ms?.[0]);
    const platform = peekPlatform(body);
    const budgetMs = override > 0 ? override : platform ? await repo.getBudget(platform) : null;
    if (!budgetMs) {
      console.error(`No frame budget known for this platform (name length ${platform ? platform.length : 0}). Pass ?budget_ms=<ms> or set one on the Setup tab.`);
      return { outputKey: 'bad-request' };
    }
    const { meta, rows, errors } = parseCaptureCsv(body, { budgetMs });
    if (errors.length || !meta || !rows.length) {
      console.error('capture rejected', errors.slice(0, 5).join('; '));
      return { outputKey: 'bad-request' };
    }
    await ensureMap(meta.map);
    if (override > 0) await repo.setMapBudget(meta.map, override);
    if (!(await repo.captureExists(meta.map, meta.runId))) {
      await repo.insertCapture(meta.map, meta, 0);
      await repo.insertPoints(meta.map, meta.runId, rows);
    }
    await pushRecluster(meta.map);
    return { outputKey: 'accepted' };
  } catch (e) {
    // An unexpected error is ours, not the sender's: 503 tells a CI pipeline to retry, where 400 says the data is bad.
    console.error('ingest failed', e.message);
    return { outputKey: 'unavailable' };
  }
}
