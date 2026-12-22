import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

const st = { issues: {}, perms: true, comments: [], kv: new Map(), fixed: [], refreshed: [], hotspot: null, calls: [] };
const hs = () => ({ id: 'hs1', mapId: 'harbor_district', label: 'Bridge', issueKey: 'GAME-12', cx: 800.4, cy: 450.6, radius: 30, runsAffected: 31, runsVisited: 42, framesOver: 380, worstMs: 48.2, p95Ms: 30, firstBuild: 500, lastBadBuild: 511, fixedInBuild: 512, verifiedBuild: null, regressedInBuild: null, status: 'verified', gateMessage: 'Verified: build 512, 0 over budget.' });

vi.mock('@forge/api', () => {
  const route = (s, ...v) => s.reduce((a, p, i) => a + p + (i < v.length ? String(v[i]) : ''), '');
  const asUser = () => ({
    requestJira: async (url, opts) => {
      st.calls.push([opts?.method || 'GET', url]);
      const m = /\/issue\/([^/?]+)(\/comment)?/.exec(url);
      if (url.includes('/mypermissions')) return { ok: true, json: async () => ({ permissions: { EDIT_ISSUES: { havePermission: st.perms } } }) };
      if (m && m[2]) { st.comments.push(JSON.parse(opts.body).body.content[0].content[0].text); return { ok: true, json: async () => ({}) }; }
      const i = m && st.issues[m[1]];
      return i ? { ok: true, json: async () => i } : { ok: false, status: 404, json: async () => ({}) };
    },
  });
  return { default: { asUser, asApp: () => { throw new Error('asApp must not be used'); } }, route };
});
vi.mock('@forge/kvs', () => ({ kvs: { get: async (k) => st.kv.get(k), set: async (k, v) => st.kv.set(k, v) } }));
vi.mock('../src/db/repo.js', () => ({
  ensureSchema: async () => {},
  getHotspotByIssue: async (k) => (st.hotspot && st.hotspot.issueKey === k ? st.hotspot : null),
  getMapRow: async () => ({ name: 'Harbor District' }),
  listMapRows: async () => [{ id: 'harbor_district' }],
  listHotspots: async () => (st.hotspot ? [st.hotspot] : []),
  setHotspotFixedBuild: async (id, n) => st.fixed.push([id, n]),
}));
vi.mock('../src/service.js', () => ({
  EVIDENCE_K: 60,
  mapBudgetMs: async () => 16.7,
  refreshEvidence: async (h) => (st.refreshed.push(h.fixedInBuild), h),
  withFirstSeen: async (l) => l.map((h) => ({ ...h, firstSeenBuild: 500 })),
}));

const mcp = await import('../src/mcp.js');
const open = { fields: { status: { statusCategory: { key: 'indeterminate' } } } };
const done = { fields: { status: { statusCategory: { key: 'done' } } } };

beforeEach(() => {
  st.issues = { 'GAME-12': open }; st.perms = true; st.comments.length = 0; st.kv.clear(); st.fixed.length = 0; st.refreshed.length = 0; st.calls.length = 0;
  st.hotspot = hs();
});

describe('input validation', () => {
  it.each(['', 'game-12x', 'GAME-0', 'GAME-', '1GAME-1', 'GAME-12; DROP', 'A'.repeat(12) + '-1', 'GAME-1234567890', 42, null])('rejects issue key %j', async (k) => {
    expect((await mcp.getHotspotBrief({ issueKey: k })).ok).toBe(false);
    expect((await mcp.requestVerification({ issueKey: k })).ok).toBe(false);
  });
  it('accepts lower-case keys after normalising', async () => {
    expect((await mcp.getHotspotBrief({ issueKey: ' game-12 ' })).ok).toBe(true);
  });
  it.each([0, -1, 1.5, 'abc', 1e10, null, undefined, {}])('rejects build %j', async (b) => {
    const r = await mcp.postFixNote({ issueKey: 'GAME-12', build: b });
    expect(r.ok).toBe(false);
    expect(st.comments).toHaveLength(0);
  });
  it('rejects a bad level id', async () => {
    expect((await mcp.listUnverifiedFixes({ mapId: '../x' })).ok).toBe(false);
  });
  it('strips control characters and caps the note', async () => {
    const r = await mcp.postFixNote({ issueKey: 'GAME-12', build: 513, note: `a\u0000b\n<b>${'x'.repeat(2000)}` });
    expect(r.ok).toBe(true);
    expect(st.comments[0]).not.toMatch(/[\u0000-\u001f]/);
    expect(st.comments[0].length).toBeLessThanOrEqual('Fix reported in build 513: '.length + 1000);
  });
  it('reads inputs nested under `inputs`', async () => {
    expect((await mcp.getHotspotBrief({ inputs: { issueKey: 'GAME-12' } })).ok).toBe(true);
  });
});

describe('access', () => {
  it('returns not found when the user cannot see the issue', async () => {
    st.issues = {};
    const r = await mcp.getHotspotBrief({ issueKey: 'GAME-12' });
    expect(r).toEqual({ ok: false, error: 'Issue not found.' });
  });
  it('returns not a Gamiq hotspot for other issues', async () => {
    st.issues['GAME-99'] = open;
    expect((await mcp.getHotspotBrief({ issueKey: 'GAME-99' })).error).toBe('Not a Gamiq hotspot.');
    expect((await mcp.postFixNote({ issueKey: 'GAME-99', build: 513 })).error).toBe('Not a Gamiq hotspot.');
    expect(st.comments).toHaveLength(0);
  });
  it('fails quietly with no stack or detail', async () => {
    st.hotspot = null; st.issues = { 'GAME-12': { fields: {} } };
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await mcp.getHotspotBrief({ issueKey: 'GAME-12', ...{ boom: 1 } });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).not.toMatch(/at |stack|Error:/);
  });
});

describe('tools', () => {
  it('brief shows Proven fixed only when the issue is Done', async () => {
    expect((await mcp.getHotspotBrief({ issueKey: 'GAME-12' })).state).toBe('Revisited · passed');
    st.issues['GAME-12'] = done;
    const r = await mcp.getHotspotBrief({ issueKey: 'GAME-12' });
    expect(r).toMatchObject({ state: 'Proven fixed', level: 'Harbor District', budgetMs: 16.7, world: { x: 800, y: 451, radius: 30 } });
  });
  it('lists unverified fixes only', async () => {
    expect((await mcp.listUnverifiedFixes({})).count).toBe(0);
    st.hotspot = { ...hs(), status: 'still_bad' };
    const r = await mcp.listUnverifiedFixes({ mapId: 'harbor_district' });
    expect(r.fixes[0]).toMatchObject({ issueKey: 'GAME-12', state: 'Still failing', fixedInBuild: 512, revisitMustCover: { x: 800, y: 451, radius: 30, frames: 60 } });
  });
  it('request_verification posts one comment and no status change', async () => {
    const r = await mcp.requestVerification({ issueKey: 'GAME-12' });
    expect(r.comment).toBe('Verification requested: the next playtest from build >= 512 must cover world (800, 451), radius 30, with at least 60 sampled frames and none over 16.7 ms.');
    expect(st.comments).toEqual([r.comment]);
  });
  it('post_fix_note sets the build when the user can edit', async () => {
    const r = await mcp.postFixNote({ issueKey: 'GAME-12', build: 513, note: 'moved the collider' }, { principal: { accountId: 'u1' } });
    expect(r).toMatchObject({ ok: true, fixedInBuildSet: true, comment: 'Fix reported in build 513: moved the collider' });
    expect(st.fixed).toEqual([['hs1', 513]]);
    expect(st.refreshed).toEqual([513]);
  });
  it('post_fix_note comments but does not set the build without edit permission', async () => {
    st.perms = false;
    const r = await mcp.postFixNote({ issueKey: 'GAME-12', build: 513 });
    expect(r).toMatchObject({ ok: true, fixedInBuildSet: false });
    expect(st.comments).toHaveLength(1);
    expect(st.fixed).toHaveLength(0);
  });
  it('post_fix_note does not set a build before the first-seen build', async () => {
    const r = await mcp.postFixNote({ issueKey: 'GAME-12', build: 499 });
    expect(r.fixedInBuildSet).toBe(false);
    expect(st.fixed).toHaveLength(0);
  });
});

describe('duplicate comment guard', () => {
  it('refuses the same comment from the same user within 10 minutes', async () => {
    const ctx = { principal: { accountId: 'u1' } };
    expect((await mcp.requestVerification({ issueKey: 'GAME-12' }, ctx)).ok).toBe(true);
    expect((await mcp.requestVerification({ issueKey: 'GAME-12' }, ctx)).ok).toBe(false);
    expect((await mcp.requestVerification({ issueKey: 'GAME-12' }, { principal: { accountId: 'u2' } })).ok).toBe(true);
    expect(st.comments).toHaveLength(2);
  });
  it('allows it again after the window', async () => {
    const ctx = { principal: { accountId: 'u1' } };
    await mcp.postFixNote({ issueKey: 'GAME-12', build: 513 }, ctx);
    for (const k of st.kv.keys()) st.kv.set(k, Date.now() - 11 * 60 * 1000);
    expect((await mcp.postFixNote({ issueKey: 'GAME-12', build: 513 }, ctx)).ok).toBe(true);
  });
});

describe('no way to close an issue', () => {
  it('src/mcp.js never touches transitions or asApp', () => {
    const src = readFileSync(new URL('../src/mcp.js', import.meta.url), 'utf8');
    expect(src).not.toMatch(/transitions/);
    expect(src).not.toMatch(/asApp/);
    expect(src).not.toMatch(/transitionToDone|reopenIssue/);
  });
  it('makes no transition requests at runtime', async () => {
    await mcp.postFixNote({ issueKey: 'GAME-12', build: 513 });
    expect(st.calls.some(([, u]) => /transitions/.test(u))).toBe(false);
  });
});
