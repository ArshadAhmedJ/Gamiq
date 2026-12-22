// Local stand-in for the Forge resolver API; the shapes follow the resolver contract.
import { invoke as baseInvoke } from '@common/mockCore.js';
import { autoSeed } from '@common/mockCore.js';
export { getContext, initTheme } from '@common/mockCore.js';

autoSeed();

// Teamwork Graph builds for the preview: pick the state with ?tg=not_connected|stale|none_found|found.
const TG = new URLSearchParams(location.search).get('tg') || 'found';
const NOW = Date.now();
const ROWS = [
  { name: 'Playtest build 512, Harbor District', state: 'SUCCESSFUL', url: '#', at: new Date(NOW - 3 * 3600e3).toISOString(), source: 'Teamwork Graph' },
  { name: 'Playtest build 511, Harbor District', state: 'FAILED', url: '#', at: new Date(NOW - 30 * 3600e3).toISOString(), source: 'Teamwork Graph' },
];
export async function invoke(name, payload) {
  if (name === 'getTeamworkBuilds') {
    return { state: TG, rows: TG === 'found' || TG === 'sent' ? ROWS : [], lastSyncAt: TG === 'not_connected' ? null : NOW - 3 * 3600e3, readError: false, syncProblem: null };
  }
  return baseInvoke(name, payload);
}
