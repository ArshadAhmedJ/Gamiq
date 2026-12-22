import { describe, it, expect, vi, beforeEach } from 'vitest';

const g = vi.hoisted(() => ({ store: {}, get: vi.fn(), set: vi.fn(), status: vi.fn() }));

vi.mock('@forge/kvs', () => ({ kvs: { get: async (k) => g.store[k] ?? null, set: async (k, v) => { g.store[k] = v; } } }));
vi.mock('@forge/events', () => ({ Queue: class { async push() {} } }));
vi.mock('@forge/api', () => ({ default: {}, route: (s) => s }));
vi.mock('@forge/teamwork-graph', () => ({ graph: { setObjects: (...a) => g.set(...a), getObjectByExternalId: (...a) => g.get(...a), getObjectIndexStatusByExternalId: (...a) => g.status(...a) } }));
vi.mock('../src/jira.js', () => ({ REGRESSED_LABEL: 'x', issueStatuses: async () => new Map() }));
vi.mock('../src/db/repo.js', () => ({
  getMapRow: async () => ({ id: 'm', name: 'Reactor' }),
  listMapRows: async () => [{ id: 'm', name: 'Reactor' }],
  listCaptureRows: async () => [{ id: 'c1', build: 512, createdAt: '2026-12-21T10:00:00Z' }],
  listHotspots: async () => [{ issueKey: 'GAME-4', cx: 0, cy: 0, radius: 10, fixedInBuild: 511 }],
  loadBoxPoints: async () => [{ x: 0, y: 0, over: false, build: 512 }],
}));

const { builds, syncBuilds } = await import('../src/teamwork.js');
const hotspot = { mapId: 'm' };

beforeEach(() => {
  g.store = { 'tg.connectionId': 'conn1', siteUrl: 'https://x.atlassian.net', 'tg.lastSync': { at: Date.now() + 1000, written: 1, rejected: 0 } };
  g.get.mockReset();
});

describe('graph read by external id', () => {
  it('shows "Found" with the graph\'s own state when the object comes back linked to the bug', async () => {
    g.get.mockResolvedValue({ success: true, object: { displayName: 'Playtest build 512, Reactor', url: 'u', lastUpdatedAt: 'T', 'atlassian:deployment': { state: 'SUCCESSFUL' }, associations: { set: [{ values: ['GAME-4'] }] } } });
    const r = await builds('GAME-4', 'cloud', hotspot);
    expect(g.get).toHaveBeenCalledWith({ objectType: 'atlassian:deployment', externalId: JSON.stringify({ pipelineId: 'gamiq/m/GAME-4', environmentId: 'playtest', deploymentSequenceNumber: 512 }), connectionId: 'conn1' });
    expect(r.state).toBe('found');
    expect(r.rows[0]).toMatchObject({ name: 'Playtest build 512, Reactor', state: 'SUCCESSFUL', source: 'Teamwork Graph' });
  });
  it('keeps an object whatever shape its association data has, and logs the shape only', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    g.get.mockResolvedValue({ success: true, object: { displayName: 'x', 'atlassian:deployment': { state: 'FAILED' }, associations: { set: [{ values: ['ari:cloud:jira:1:issue/10001'] }] } } });
    const r = await builds('GAME-4', 'cloud', hotspot);
    expect(r.state).toBe('found');
    const line = info.mock.calls.map((c) => c[0]).find((l) => String(l).startsWith('tg read:'));
    expect(line).toContain('ids=1 found=1 missing=0 kept=1');
    expect(line).toContain('keys=displayName,atlassian:deployment,associations');
    expect(line).toContain('assoc=set');
    expect(line).not.toContain('ari:cloud');
    info.mockRestore();
  });
  it('falls back to "Sent" and backs off for an hour when the graph itself fails', async () => {
    g.get.mockResolvedValue({ success: false, error: 'Internal Server Error' });
    const r = await builds('GAME-4', 'cloud', hotspot);
    expect(r.state).toBe('sent');
    expect(r.rows).toHaveLength(1);
    expect(r.readError).toBe(false);
    expect(g.store['tg.readBlockedUntil.v2']).toBeGreaterThan(Date.now());
    await builds('GAME-4', 'cloud', hotspot);
    expect(g.get).toHaveBeenCalledTimes(1);
  });
  it('never throws when the client throws', async () => {
    g.get.mockRejectedValue(new Error('network'));
    const r = await builds('GAME-4', 'cloud', hotspot);
    expect(r.state).toBe('sent');
  });
});

describe('fixed-in build revision', () => {
  it('is the short revision of a capture from that build, or null', async () => {
    const { fixedCommitOf } = await import('../src/core/builds.js');
    const caps = [{ build: 511, commit: null }, { build: 512, commit: 'a1b2c3d4e5f6a7', vcs: 'git' }, { build: 513, commit: 'ffff' }];
    expect(fixedCommitOf(caps, 512)).toBe('a1b2c3d');
    expect(fixedCommitOf(caps, 511)).toBeNull();
    expect(fixedCommitOf(caps, null)).toBeNull();
    expect(fixedCommitOf(caps, 999)).toBeNull();
  });
});

describe('ids that do not exist in the graph', () => {
  it('ignores a pause that an earlier version stored under the old key', async () => {
    g.store['tg.readBlockedUntil'] = Date.now() + 3600e3;
    g.get.mockResolvedValue({ success: true, object: { displayName: 'b', 'atlassian:deployment': { state: 'SUCCESSFUL' } } });
    const r = await builds('GAME-4', 'cloud', hotspot);
    expect(r.state).toBe('found');
  });
  it('a network error pauses reads', async () => {
    g.get.mockRejectedValue(new Error('fetch failed'));
    await builds('GAME-4', 'cloud', hotspot);
    expect(g.store['tg.readBlockedUntil.v2']).toBeGreaterThan(Date.now());
  });
});

describe('ids come from the objects we write', () => {
  it('reads each build by the graph identity (pipeline, environment, sequence) of the object we wrote', async () => {
    g.get.mockResolvedValue({ success: true, object: { displayName: 'b', 'atlassian:deployment': { state: 'SUCCESSFUL' } } });
    await builds('GAME-4', 'cloud', hotspot);
    expect(g.get.mock.calls.map((c) => JSON.parse(c[0].externalId))).toEqual([{ pipelineId: 'gamiq/m/GAME-4', environmentId: 'playtest', deploymentSequenceNumber: 512 }]);
  });
});

describe('write diagnostics', () => {
  it('logs how the graph stored the first object and its index status, once per sync, ids only', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    g.set.mockResolvedValue({ success: true, results: { accepted: [{ entityType: 'atlassian:deployment', entityId: 'ari:cloud:graph::deployment/abc' }], rejected: [] } });
    g.status.mockResolvedValue({ success: true, status: 'NOT_INDEXED', entityId: 'ari:cloud:graph::deployment/abc' });
    const r = await syncBuilds();
    expect(r.ok).toBe(true);
    const lines = info.mock.calls.map((c) => String(c[0])).filter((l) => l.startsWith('tg write:'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('accepted=1');
    expect(lines[0]).toContain('acceptedKeys=entityType,entityId');
    expect(lines[0]).toContain('ourIdentity={"pipelineId":"gamiq/m/GAME-4"');
    expect(lines[0]).toContain('indexStatus=NOT_INDEXED');
    info.mockRestore();
  });
  it('a failing status call never breaks the sync', async () => {
    g.set.mockResolvedValue({ success: true, results: { accepted: [], rejected: [] } });
    g.status.mockRejectedValue(new Error('nope'));
    expect((await syncBuilds()).ok).toBe(true);
  });
});

describe('legacy object neutralising', () => {
  beforeEach(() => { g.set.mockReset(); g.status.mockReset(); g.status.mockResolvedValue({ success: true, status: 'INDEXED' }); });
  const legacyCalls = () => g.set.mock.calls.map((c) => c[0].objects).filter((o) => o.some((x) => x.description === 'Superseded by per-bug pipelines.'));
  it('rewrites each old identity with no bug links, once, and sets the flag', async () => {
    g.set.mockResolvedValue({ success: true, results: { accepted: [], rejected: [] } });
    await syncBuilds();
    const [objs] = legacyCalls();
    expect(objs).toHaveLength(1);
    expect(objs[0]['atlassian:deployment']).toMatchObject({ deploymentSequenceNumber: 512, pipeline: { id: 'gamiq/m' }, environment: { id: 'playtest' } });
    expect(objs[0].associations.set[0].values).toEqual([]);
    expect(g.store['tg.legacyCleaned']).toBe(true);
    await syncBuilds();
    expect(legacyCalls()).toHaveLength(1);
  });
  it('treats a validation refusal as final, but retries after a transient failure', async () => {
    g.set.mockRejectedValue(new Error('Bad Request - Failed while instantiating the entity'));
    expect((await syncBuilds()).ok).toBe(false);
    expect(g.store['tg.legacyCleaned']).toBe(true);
    g.store['tg.legacyCleaned'] = null;
    g.set.mockRejectedValue(new Error('fetch failed'));
    await syncBuilds();
    expect(g.store['tg.legacyCleaned']).toBeNull();
  });
});

describe('by-id read is unsupported', () => {
  it('stops asking for a week once every id is refused as an invalid entity id, and stays on Sent', async () => {
    g.get.mockRejectedValue(new Error('Bad Request - {"errors":[{"key":"entityIds.invalid"}]}'));
    const r = await builds('GAME-4', 'cloud', hotspot);
    expect(r.state).toBe('sent');
    expect(r.readError).toBe(false);
    expect(g.store['tg.readUnsupported.v1']).toBeGreaterThan(Date.now() + 6 * 24 * 3600e3);
    g.get.mockClear();
    await builds('GAME-4', 'cloud', hotspot);
    expect(g.get).not.toHaveBeenCalled();
  });
});
