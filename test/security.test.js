import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  store: {},
  jira: (/** path, opts, who */) => ({ ok: true, json: async () => ({}), text: async () => '' }),
  repo: {},
  defs: {},
}));

vi.mock('@forge/api', () => {
  const route = (s, ...v) => s.reduce((a, x, i) => a + x + (v[i] ?? ''), '');
  const as = (who) => ({ requestJira: async (path, opts) => h.jira(path, opts, who) });
  return { default: { asApp: () => as('app'), asUser: () => as('user') }, route, webTrigger: { getUrl: async () => 'https://trigger.example/x' } };
});
vi.mock('@forge/kvs', () => ({ kvs: { get: async (k) => h.store[k] ?? null, set: async (k, v) => { h.store[k] = v; } } }));
vi.mock('@forge/events', () => ({ Queue: class { async push() {} } }));
vi.mock('@forge/teamwork-graph', () => ({ graph: { setObjects: async () => ({}) } }));
vi.mock('@forge/resolver', () => ({ default: class { define(n, f) { h.defs[n] = f; } getDefinitions() { return h.defs; } } }));
vi.mock('../src/db/repo.js', () => ({
  ensureSchema: async () => {},
  getMapRow: async (...a) => h.repo.getMapRow(...a),
  captureExists: async (...a) => h.repo.captureExists(...a),
  insertCapture: async (...a) => h.repo.insertCapture(...a),
  insertPoints: async (...a) => h.repo.insertPoints(...a),
  upsertMap: async () => {},
  getBudget: async (...a) => h.repo.getBudget(...a),
  setMapBudget: async () => {},
  createJob: async () => {},
  getHotspotByIssue: async (...a) => h.repo.getHotspotByIssue(...a),
  setHotspotFixedBuild: async (...a) => h.repo.setHotspotFixedBuild(...a),
  listEvidence: async () => [],
  listOverrides: async () => [],
}));

const { run: validate } = await import('../src/validator.js');
const { handler } = await import('../src/index.js');
const { parseCaptureCsv } = await import('../src/core/csv.js');
const { getOrCreateToken } = await import('../src/service.js');
const { run: ingest } = await import('../src/webtrigger.js');
const { explainHotspot } = await import('../src/rovo.js');
const { buildDeploymentObjects } = await import('../src/core/builds.js');

const perms = (granted) => (path) => ({ ok: true, json: async () => ({ permissions: Object.fromEntries(granted.map((p) => [p, { havePermission: true }])) }) });
const call = (name, payload, context = {}) => handler[name]({ payload, context });

beforeEach(() => {
  h.store = {};
  h.repo = { getMapRow: async () => null, captureExists: async () => false, insertCapture: vi.fn(), insertPoints: vi.fn(), getHotspotByIssue: async () => null, setHotspotFixedBuild: vi.fn() };
  h.jira = () => ({ ok: true, json: async () => ({}), text: async () => '' });
});

describe('validator fails closed for Gamiq bugs', () => {
  const boom = () => { h.repo.getHotspotByIssue = async () => { throw new Error('db down'); }; };
  it('blocks a labelled issue when the gate errors', async () => {
    boom();
    h.jira = () => ({ ok: true, json: async () => ({ fields: { labels: ['hitchmap'] } }) });
    expect((await validate({ issue: { key: 'GAME-1' } })).result).toBe(false);
  });
  it('blocks when the label lookup itself fails', async () => {
    boom();
    h.jira = () => ({ ok: false, json: async () => ({}) });
    const r = await validate({ issue: { key: 'GAME-1' } });
    expect(r.result).toBe(false);
    expect(r.errorMessage).toContain('could not check');
  });
  it('lets an issue confirmed without the label through', async () => {
    boom();
    h.jira = () => ({ ok: true, json: async () => ({ fields: { labels: ['other'] } }) });
    expect((await validate({ issue: { key: 'GAME-1' } })).result).toBe(true);
  });
});

describe('ingest token', () => {
  it('is hidden from people who are not project admins', async () => {
    h.store.projectKey = 'GAME';
    h.jira = perms([]);
    const r = await call('getTriggerInfo');
    expect(r).toEqual({ url: 'https://trigger.example/x', token: null, canSeeToken: false });
  });
  it('is shown to project admins and can be rotated', async () => {
    h.store.projectKey = 'GAME';
    h.jira = perms(['ADMINISTER_PROJECTS']);
    const first = await call('getTriggerInfo');
    expect(first.token).toMatch(/^[0-9a-f]{48}$/);
    expect(await getOrCreateToken()).toBe(first.token);
    const { token } = await call('rotateToken');
    expect(token).toMatch(/^[0-9a-f]{48}$/);
    expect(token).not.toBe(first.token);
    expect((await call('getTriggerInfo')).token).toBe(token);
  });
  it('cannot be rotated by a non-admin', async () => {
    h.store.projectKey = 'GAME';
    h.jira = perms([]);
    await expect(call('rotateToken')).rejects.toThrow(/project admins/);
  });
});

describe('ingestChunk', () => {
  const meta = { runId: 'r_1', map: 'tps_level', build: 3, platform: 'pc' };
  const rows = [{ t: 1, frameMs: 40, x: 1, y: 2, z: 3, over: true }];
  it('refuses a non-admin', async () => {
    h.store.projectKey = 'GAME'; h.jira = perms([]);
    await expect(call('ingestChunk', { uploadId: 'up_1', meta, rows, last: true })).rejects.toThrow(/project admins/);
    expect(h.repo.insertPoints).not.toHaveBeenCalled();
  });
  it('refuses a run that already exists instead of appending to it', async () => {
    h.store.projectKey = 'GAME'; h.jira = perms(['ADMINISTER_PROJECTS']);
    h.repo.captureExists = async () => true;
    await expect(call('ingestChunk', { uploadId: 'up_1', meta, rows, last: true })).rejects.toThrow(/already uploaded/);
    expect(h.repo.insertPoints).not.toHaveBeenCalled();
  });
  it('accepts the chunks of one upload and no others', async () => {
    h.store.projectKey = 'GAME'; h.jira = perms(['ADMINISTER_PROJECTS']);
    await call('ingestChunk', { uploadId: 'up_1', meta, rows, last: false });
    h.repo.captureExists = async () => true; // the run now exists, as it would after chunk one
    await call('ingestChunk', { uploadId: 'up_1', meta, rows, last: true });
    expect(h.repo.insertPoints).toHaveBeenCalledTimes(2);
    await expect(call('ingestChunk', { uploadId: 'up_2', meta, rows, last: false })).rejects.toThrow(/already uploaded/);
  });
  it('rejects bad meta and bad rows', async () => {
    h.store.projectKey = 'GAME'; h.jira = perms(['ADMINISTER_PROJECTS']);
    await expect(call('ingestChunk', { uploadId: 'up_1', meta: { ...meta, map: '../etc' }, rows, last: true })).rejects.toThrow(/map must be/);
    await expect(call('ingestChunk', { uploadId: 'up_1', meta: { ...meta, build: 1.5 }, rows, last: true })).rejects.toThrow(/build must be/);
    await expect(call('ingestChunk', { uploadId: 'up_1', meta, rows: [{ t: 'x', frameMs: 1, x: 1, y: 1, z: 1 }], last: true })).rejects.toThrow(/non-numeric/);
  });
});

describe('capture meta validation', () => {
  const head = 'run_id,map,build,platform,t_ms,frame_ms,x,y,z,kept\n';
  const parse = (body) => parseCaptureCsv(head + body, { budgetMs: 16.7 });
  it('accepts a normal file', () => {
    expect(parse('r_1,harbor_district,5,pc,1,10,1,2,3,s\n').errors).toEqual([]);
  });
  it('rejects path characters in map and run_id', () => {
    expect(parse('r_1,../../x,5,pc,1,10,1,2,3,s\n').errors[0]).toMatch(/map must be/);
    expect(parse('a/b,harbor_district,5,pc,1,10,1,2,3,s\n').errors[0]).toMatch(/run_id must be/);
  });
  it('rejects a non-integer or missing build and a bad platform', () => {
    expect(parse('r_1,m,abc,pc,1,10,1,2,3,s\n').errors[0]).toMatch(/build must be/);
    expect(parse('r_1,m,1.5,pc,1,10,1,2,3,s\n').errors[0]).toMatch(/build must be/);
    expect(parse('r_1,m,5,p c!,1,10,1,2,3,s\n').errors[0]).toMatch(/platform must be/);
  });
  it('allows one run per file only', () => {
    expect(parse('r_1,m,5,pc,1,10,1,2,3,s\nr_2,m,5,pc,2,10,1,2,3,s\n').errors[0]).toMatch(/one run per file/);
  });
});

describe('panel resolvers use the issue from the Forge context', () => {
  const ctx = { extension: { issue: { key: 'GAME-4' } } };
  it('ignores the key in the payload', async () => {
    const seen = [];
    h.repo.getHotspotByIssue = async (k) => { seen.push(k); return null; };
    await call('getIssueHotspot', { issueKey: 'GAME-99' }, ctx);
    expect(seen).toEqual(['GAME-4']);
  });
  it('rejects a call with no issue in the context', async () => {
    await expect(call('getIssueHotspot', { issueKey: 'GAME-4' }, {})).rejects.toThrow(/Jira issue/);
    await expect(call('verifyAndClose', { issueKey: 'GAME-4' }, {})).rejects.toThrow(/Jira issue/);
  });
  it('setFixedBuild needs edit permission, verifyAndClose needs transition permission', async () => {
    h.repo.getHotspotByIssue = async () => ({ id: 'hs_1', issueKey: 'GAME-4', mapId: 'm' });
    h.jira = perms([]);
    await expect(call('setFixedBuild', { build: 5 }, ctx)).rejects.toThrow(/permission to edit/);
    expect(h.repo.setHotspotFixedBuild).not.toHaveBeenCalled();
    expect(await call('verifyAndClose', {}, ctx)).toMatchObject({ ok: false, message: expect.stringContaining('permission to transition') });
  });
});

describe('admin-only resolvers', () => {
  it('setProject validates the key and needs admin of the target project', async () => {
    h.jira = perms([]);
    await expect(call('setProject', { projectKey: 'bad key' })).rejects.toThrow(/valid project key/);
    await expect(call('setProject', { projectKey: 'GAME' })).rejects.toThrow(/project admin/);
    h.jira = perms(['ADMINISTER_PROJECTS']);
    expect(await call('setProject', { projectKey: 'GAME' })).toEqual({ ok: true });
  });
  it('seed, reset and demo captures need an admin', async () => {
    h.store.projectKey = 'GAME'; h.jira = perms([]);
    for (const n of ['seedDemo', 'resetDemo', 'loadNextCapture', 'loadRegressionCapture']) {
      await expect(call(n)).rejects.toThrow(/project admins/);
    }
  });
  it('getMap does not create maps for unknown ids', async () => {
    await expect(call('getMap', { mapId: '../x' })).rejects.toThrow(/No such map/);
    await expect(call('getMap', { mapId: 'nope' })).rejects.toThrow(/No such map/);
  });
});

describe('Rovo reads', () => {
  it('explainHotspot gives the not-found answer when the user cannot see the issue', async () => {
    let asked = false;
    h.repo.getHotspotByIssue = async () => { asked = true; return { id: 'hs', issueKey: 'GAME-4' }; };
    h.jira = () => ({ ok: true, json: async () => ({ issues: [] }) });
    const r = await explainHotspot({ issueKey: 'GAME-4' });
    expect(r.error).toMatch(/not found/);
    expect(asked).toBe(false);
    expect((await explainHotspot({ issueKey: '../x' })).error).toMatch(/not found/);
  });
});

describe('optional commit and vcs columns', () => {
  const head = 'run_id,map,build,platform,t_ms,frame_ms,x,y,z,kept';
  const row = (extra = '') => `r_1,m,5,pc,1,10,1,2,3,s${extra}\n`;
  it('old files parse as before, with no revision', () => {
    const r = parseCaptureCsv(`${head}\n${row()}`, { budgetMs: 16.7 });
    expect(r.errors).toEqual([]);
    expect(r.meta).toMatchObject({ runId: 'r_1', map: 'm', build: 5, platform: 'pc' });
    expect(r.meta.commit).toBeUndefined();
    expect(r.meta.vcs).toBeUndefined();
    expect(r.rows).toHaveLength(1);
  });
  it('reads commit and vcs when present', () => {
    const r = parseCaptureCsv(`${head},commit,vcs\n${row(',a1b2c3d4e5f6,git')}`, { budgetMs: 16.7 });
    expect(r.errors).toEqual([]);
    expect(r.meta).toMatchObject({ commit: 'a1b2c3d4e5f6', vcs: 'git' });
  });
  it('refuses a bad value or a value that changes between rows', () => {
    expect(parseCaptureCsv(`${head},commit\n${row(',bad value!')}`, { budgetMs: 16.7 }).errors[0]).toMatch(/commit must be/);
    expect(parseCaptureCsv(`${head},vcs\n${row(',hg')}`, { budgetMs: 16.7 }).errors[0]).toMatch(/vcs must be/);
    expect(parseCaptureCsv(`${head},commit\n${row(',aaa')}${row(',bbb')}`, { budgetMs: 16.7 }).errors[0]).toMatch(/same on every row/);
  });
  it('browser uploads cannot smuggle an invalid commit', async () => {
    h.store.projectKey = 'GAME'; h.jira = perms(['ADMINISTER_PROJECTS']);
    const meta = { runId: 'r_9', map: 'tps_level', build: 3, platform: 'pc', commit: 'x'.repeat(200) };
    await expect(call('ingestChunk', { uploadId: 'up_9', meta, rows: [], last: true })).rejects.toThrow(/commit must be/);
  });
  it('the deployment description names the revision', async () => {
    const [o] = buildDeploymentObjects({ map: { id: 'm', name: 'M' }, siteUrl: 'https://x', captures: [{ id: 'a', build: 1, createdAt: '2026-12-20T10:00:00Z', commit: 'a1b2c3d4e5f6a7', vcs: 'git' }], perBuild: new Map([[1, { over: [], clean: ['GAME-4'] }]]), now: 1 });
    expect(o.description).toContain('Revision a1b2c3d');
  });
});

describe('who counts as an admin', () => {
  const only = (granted) => (path) => ({ ok: true, json: async () => ({ permissions: { ADMINISTER_PROJECTS: { havePermission: granted.includes('ADMINISTER_PROJECTS') }, ADMINISTER: { havePermission: granted.includes('ADMINISTER') } } }) });
  it('a global admin counts, and the request asks for both permissions', async () => {
    const jira = await import('../src/jira.js');
    let asked = '';
    h.jira = (path, opts, who) => { asked = `${who} ${path}`; return only(['ADMINISTER'])(path); };
    expect(await jira.isProjectAdmin('GAME')).toBe(true);
    expect(asked).toContain('user ');
    expect(asked).toContain('permissions=ADMINISTER_PROJECTS,ADMINISTER');
  });
  it('a project admin counts, a plain user does not, and errors mean no', async () => {
    const jira = await import('../src/jira.js');
    h.jira = only(['ADMINISTER_PROJECTS']);
    expect(await jira.isProjectAdmin('GAME')).toBe(true);
    h.jira = only([]);
    expect(await jira.isProjectAdmin('GAME')).toBe(false);
    h.jira = () => ({ ok: false, json: async () => ({}) });
    expect(await jira.isProjectAdmin('GAME')).toBe(false);
    h.jira = () => { throw new Error('boom'); };
    expect(await jira.isProjectAdmin('GAME')).toBe(false);
  });
  it('a global admin gets the token', async () => {
    h.store.projectKey = 'GAME';
    h.jira = only(['ADMINISTER']);
    expect((await call('getTriggerInfo')).canSeeToken).toBe(true);
  });
});

describe('web trigger status mapping', () => {
  const csv = (extra = 's') => `run_id,map,build,platform,t_ms,frame_ms,x,y,z,kept\nr_1,tps_level,5,pc,1,10,1,2,3,${extra}\n`;
  const req = (body, token = 'tok') => ({ headers: { 'x-hitchmap-token': token }, body: Buffer.from(body).toString('base64'), queryParameters: {} });
  beforeEach(() => { h.store['trigger.token'] = 'tok'; h.repo.getBudget = async () => 16.7; });
  it('answers 202 for a good capture', async () => {
    expect((await ingest(req(csv()))).outputKey).toBe('accepted');
  });
  it('keeps 400 for validation failures, 401 for the token, 413 for size', async () => {
    expect((await ingest(req(csv('x')))).outputKey).toBe('bad-request');
    expect((await ingest(req(csv().replace('tps_level', '../x')))).outputKey).toBe('bad-request');
    h.repo.getBudget = async () => null;
    expect((await ingest(req(csv()))).outputKey).toBe('bad-request');
    expect((await ingest(req(csv(), 'wrong'))).outputKey).toBe('unauthorized');
    expect((await ingest({ headers: { 'x-hitchmap-token': 'tok' }, body: 'a'.repeat(8 * 1024 * 1024), queryParameters: {} })).outputKey).toBe('too-large');
  });
  it('answers 503 (retry) for an unexpected error, not 400', async () => {
    h.repo.insertCapture = async () => { throw new Error('db down'); };
    expect((await ingest(req(csv()))).outputKey).toBe('unavailable');
  });
});
