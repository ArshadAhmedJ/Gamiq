import { describe, it, expect, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: { get: async () => null, set: async () => {} } }));
vi.mock('@forge/events', () => ({ Queue: class { async push() {} } }));
vi.mock('../src/db/repo.js', () => ({}));
vi.mock('../src/jira.js', () => ({ issueStatuses: async () => new Map(), REGRESSED_LABEL: 'hitch-regressed' }));

const { hotspotView } = await import('../src/service.js');
const base = { id: 'hs_a', mapId: 'harbor_district', issueKey: 'GAME-1', firstBuild: 500, status: 'verified' };

describe('hotspotView closed and issueStatus', () => {
  it('is closed when the issue is Done and the gate passed', () => {
    const v = hotspotView(base, 'https://x', { name: 'Done', done: true });
    expect(v.closed).toBe(true);
    expect(v.issueStatus).toBe('Done');
    expect(v.issueUrl).toBe('https://x/browse/GAME-1');
    expect(v.mapId).toBeUndefined();
  });
  it('is closed after an admin override too', () => {
    expect(hotspotView({ ...base, status: 'overridden' }, '', { name: 'Done', done: true }).closed).toBe(true);
  });
  it('is not closed when the issue is Done without a passed gate', () => {
    expect(hotspotView({ ...base, status: 'open' }, '', { name: 'Done', done: true }).closed).toBe(false);
  });
  it('is not closed while the issue is still open', () => {
    const v = hotspotView(base, '', { name: 'In Progress', done: false });
    expect(v.closed).toBe(false);
    expect(v.issueStatus).toBe('In Progress');
  });
  it('falls back to not closed with no status when Jira could not be read', () => {
    const v = hotspotView(base, '');
    expect(v.closed).toBe(false);
    expect(v.issueStatus).toBeNull();
  });
});
