import { describe, it, expect, vi } from 'vitest';
import { buildDeploymentObjects, chunk, sourceState, deploymentIdentity, deploymentIdentityKey, MAX_ASSOCIATIONS } from '../src/core/builds.js';

const { store, setObjects } = vi.hoisted(() => ({ store: {}, setObjects: vi.fn() }));

const map = { id: 'tps_level', name: 'Reactor (Godot TPS demo)' };
const caps = [
  { id: 'a', build: 1, createdAt: '2026-12-20T10:00:00Z' },
  { id: 'b', build: 1, createdAt: '2026-12-20T12:00:00Z' },
  { id: 'c', build: 2, createdAt: '2026-12-21T09:00:00Z' },
];
const perBuild = new Map([[1, { over: ['GAME-1', 'GAME-1', 'GAME-2'], clean: [] }], [2, { over: [], clean: ['GAME-1'] }]]);
const make = (over = {}) => buildDeploymentObjects({ map, siteUrl: 'https://x.atlassian.net', captures: caps, perBuild, now: 1000, ...over });

describe('buildDeploymentObjects', () => {
  const objs = make();
  const byId = new Map(objs.map((o) => [o.id, o]));
  it('writes one object per bug and build, in build order', () => {
    expect(objs.map((o) => o.id)).toEqual([
      'gamiq/tps_level/GAME-1/build/1',
      'gamiq/tps_level/GAME-2/build/1',
      'gamiq/tps_level/GAME-1/build/2',
    ]);
  });
  it('gives each bug its own outcome: FAILED when over budget, SUCCESSFUL when revisited clean', () => {
    expect(byId.get('gamiq/tps_level/GAME-1/build/1')['atlassian:deployment'].state).toBe('FAILED');
    expect(byId.get('gamiq/tps_level/GAME-2/build/1')['atlassian:deployment'].state).toBe('FAILED');
    expect(byId.get('gamiq/tps_level/GAME-1/build/2')['atlassian:deployment'].state).toBe('SUCCESSFUL');
  });
  it('never lets two objects share the graph identity (pipeline, environment, sequence)', () => {
    const keys = objs.map((o) => deploymentIdentityKey(o));
    expect(new Set(keys).size).toBe(keys.length);
    expect(deploymentIdentity(objs[0])).toEqual({ pipelineId: 'gamiq/tps_level/GAME-1', environmentId: 'playtest', deploymentSequenceNumber: 1 });
  });
  it('links only that bug, and keeps the required fields', () => {
    for (const o of objs) expect(o.associations.set).toEqual([{ associationType: 'issueIdOrKeys', values: [o.id.split('/')[2]] }]);
    const o = byId.get('gamiq/tps_level/GAME-1/build/1');
    expect(o).toMatchObject({ schemaVersion: '2.0', updateSequenceNumber: 1000, url: 'https://x.atlassian.net/browse/GAME-1' });
    expect(o['atlassian:deployment'].environment).toEqual({ id: 'playtest', displayName: 'Playtest', type: 'TESTING' });
    expect(o['atlassian:deployment'].pipeline).toMatchObject({ id: 'gamiq/tps_level/GAME-1' });
    expect(o.createdAt).toBe('2026-12-20T10:00:00.000Z');
    expect(o.lastUpdatedAt).toBe('2026-12-20T12:00:00.000Z');
    expect(o.permissions[0].accessControls[0].principals[0].type).toBe('ATLASSIAN_WORKSPACE');
    expect(o.description).toContain('2 captures');
  });
  it('a bug both over budget and clean in a build is written once, as FAILED', () => {
    const both = make({ perBuild: new Map([[1, { over: ['GAME-4'], clean: ['GAME-4'] }]]), captures: [caps[0]] });
    expect(both).toHaveLength(1);
    expect(both[0]['atlassian:deployment'].state).toBe('FAILED');
  });
  it('a clean bug next to a failing bug keeps its own SUCCESSFUL object', () => {
    const mixed = make({ perBuild: new Map([[1, { over: ['GAME-5'], clean: ['GAME-4'] }]]), captures: [caps[0]] });
    const state = Object.fromEntries(mixed.map((o) => [o.associations.set[0].values[0], o['atlassian:deployment'].state]));
    expect(state).toEqual({ 'GAME-5': 'FAILED', 'GAME-4': 'SUCCESSFUL' });
  });
  it('caps the bugs written per build at the documented association limit', () => {
    const many = new Map([[1, { over: Array.from({ length: 600 }, (_, i) => `GAME-${i + 1}`), clean: [] }]]);
    expect(make({ perBuild: many, captures: [caps[0]] })).toHaveLength(MAX_ASSOCIATIONS);
  });
  it('writes nothing without a site address, and nothing for a build that touched no bug', () => {
    expect(make({ siteUrl: '' })).toEqual([]);
    expect(make({ perBuild: new Map(), captures: [caps[2]] })).toEqual([]);
  });
});

describe('chunk and sourceState', () => {
  it('splits into batches of 100', () => {
    expect(chunk(Array.from({ length: 250 }, (_, i) => i)).map((c) => c.length)).toEqual([100, 100, 50]);
  });
  it('maps the four panel states', () => {
    expect(sourceState({ connected: false, lastSyncAt: 5, newestCaptureAt: 1, rows: [{}] })).toBe('not_connected');
    expect(sourceState({ connected: true, lastSyncAt: null, newestCaptureAt: 1, rows: [] })).toBe('stale');
    expect(sourceState({ connected: true, lastSyncAt: 5, newestCaptureAt: 1, rows: [], sentRows: [{}] })).toBe('sent');
    expect(sourceState({ connected: true, lastSyncAt: 5, newestCaptureAt: 1, rows: [{}], sentRows: [{}] })).toBe('found');
    expect(sourceState({ connected: true, lastSyncAt: 1, newestCaptureAt: 5, rows: [{}] })).toBe('stale');
    expect(sourceState({ connected: true, lastSyncAt: 9, newestCaptureAt: 5, rows: [] })).toBe('none_found');
    expect(sourceState({ connected: true, lastSyncAt: 9, newestCaptureAt: 5, rows: [{}] })).toBe('found');
    expect(sourceState({ connected: true, lastSyncAt: 9, newestCaptureAt: null, rows: [{}] })).toBe('found');
  });
});

describe('syncBuilds is best effort', () => {
  vi.mock('@forge/api', () => ({ default: {}, route: (s) => s }));
  vi.mock('@forge/teamwork-graph', () => ({ graph: { setObjects: (...a) => setObjects(...a), deleteObjectsByExternalId: async () => ({ success: true }) } }));
  vi.mock('@forge/kvs', () => ({ kvs: { get: async (k) => store[k] ?? null, set: async (k, v) => { store[k] = v; } } }));
  vi.mock('@forge/events', () => ({ Queue: class { async push() {} } }));
  vi.mock('../src/jira.js', () => ({ REGRESSED_LABEL: 'x', issueStatuses: async () => new Map() }));
  vi.mock('../src/db/repo.js', () => ({
    listMapRows: async () => [{ id: 'tps_level', name: 'Reactor' }],
    listCaptureRows: async () => [{ id: 'a', build: 1, createdAt: '2026-12-20T10:00:00Z' }],
    listHotspots: async () => [{ issueKey: 'GAME-1', cx: 0, cy: 0, radius: 10, fixedInBuild: null }],
    loadBoxPoints: async () => [{ x: 0, y: 0, over: true, build: 1 }],
  }));

  it('reports not connected without calling the graph', async () => {
    const { syncBuilds } = await import('../src/teamwork.js');
    const r = await syncBuilds();
    expect(r.ok).toBe(false);
    expect(setObjects).not.toHaveBeenCalled();
  });
  it('stores the connection id, writes, and records rejected objects', async () => {
    const { onConnectionChange, syncBuilds, getLastSync } = await import('../src/teamwork.js');
    await onConnectionChange({ action: 'CREATED', connectionId: 'c-1' });
    store.siteUrl = 'https://x.atlassian.net';
    setObjects.mockResolvedValue({ success: true, results: { rejected: [{ error: 'bad environment' }] } });
    const r = await syncBuilds();
    expect(setObjects.mock.calls[0][0].connectionId).toBe('c-1');
    expect(r).toMatchObject({ ok: false, written: 0, rejected: 1 });
    expect((await getLastSync()).rejected).toBe(1);
  });
  it('swallows a graph failure', async () => {
    const { syncBuilds, syncBuildsIfConnected } = await import('../src/teamwork.js');
    setObjects.mockRejectedValue(new Error('boom'));
    expect(await syncBuilds()).toMatchObject({ ok: false, message: 'boom' });
    await expect(syncBuildsIfConnected()).resolves.toBeUndefined();
  });
  it('forgets the connection when it is deleted', async () => {
    const { onConnectionChange, getConnectionId } = await import('../src/teamwork.js');
    await onConnectionChange({ action: 'DELETED', connectionId: 'c-1' });
    expect(await getConnectionId()).toBeNull();
  });
});
