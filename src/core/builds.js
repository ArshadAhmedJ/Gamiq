import { shortCommit } from './vcs.js';

// Playtest builds as Teamwork Graph deployment objects: one per capture build on a map.

export const MAX_ASSOCIATIONS = 500; // documented cap on associations per object
export const BATCH = 100; // documented cap on objects per setObjects call

const iso = (t) => new Date(t).toISOString();

/**
 * Builds the deployment objects for one map.
 * captures: [{ id, build, createdAt }]; perBuild: Map(build -> { over: [issueKey], clean: [issueKey] }),
 * the bugs whose area was over budget, or revisited cleanly after the fix build, in that build.
 * One object per bug and build, in a pipeline of its own: FAILED if that bug's area was over budget in the build,
 * SUCCESSFUL if it was revisited clean, linked to that bug only.
 */
export function buildDeploymentObjects({ map, siteUrl, captures, perBuild, now = Date.now() }) {
  if (!siteUrl) return [];
  const byBuild = new Map();
  for (const c of captures) {
    if (!byBuild.has(c.build)) byBuild.set(c.build, []);
    byBuild.get(c.build).push(c);
  }
  const out = [];
  for (const build of [...byBuild.keys()].sort((a, b) => a - b)) {
    const caps = byBuild.get(build);
    const times = caps.map((c) => new Date(c.createdAt).getTime()).filter(Number.isFinite);
    const created = times.length ? Math.min(...times) : now;
    const updated = times.length ? Math.max(...times) : now;
    const seen = perBuild.get(build) || { over: [], clean: [] };
    const over = new Set(seen.over);
    const keys = [...new Set([...over, ...seen.clean])].slice(0, MAX_ASSOCIATIONS);
    const revs = [...new Set(caps.map((c) => shortCommit(c.commit, c.vcs)).filter(Boolean))];
    const rev = revs.length ? ` Revision${revs.length === 1 ? '' : 's'} ${revs.slice(0, 3).join(', ')}.` : '';
    const captionN = `${caps.length} capture${caps.length === 1 ? '' : 's'} on ${map.name}.${rev}`;
    // The graph identifies a deployment by (pipeline, environment, sequence number), so each bug gets its own
    // pipeline: one object per bug and build, with that bug's own outcome, linked to that bug only. Builds that
    // touched no bug write nothing, since an object with no bug to show it on has no use.
    for (const key of keys) {
      const bad = over.has(key);
      const pipeline = `${map.id}/${key}`;
      out.push({
        schemaVersion: '2.0',
        id: `gamiq/${pipeline}/build/${build}`,
        updateSequenceNumber: now,
        displayName: `Playtest build ${build}, ${map.name}`,
        description: `${captionN} ${bad ? 'Over budget in this bug\u2019s area.' : 'This bug\u2019s area was revisited clean.'}`,
        url: `${siteUrl}/browse/${key}`,
        createdAt: iso(created),
        lastUpdatedAt: iso(updated),
        // The build records hold no secrets and the linked bug keeps Jira's own issue permissions,
        // so the objects are visible to everyone in the workspace.
        permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
        associations: { updateSequenceNumber: now, lastUpdatedAt: iso(updated), set: [{ associationType: 'issueIdOrKeys', values: [key] }] },
        'atlassian:deployment': {
          deploymentSequenceNumber: build,
          state: bad ? 'FAILED' : 'SUCCESSFUL',
          pipeline: { id: `gamiq/${pipeline}`, displayName: `${map.name} playtests (${key})`, url: `${siteUrl}/browse/${key}` },
          environment: { id: 'playtest', displayName: 'Playtest', type: 'TESTING' },
        },
      });
    }
  }
  return out;
}

/** Splits into the batch size setObjects accepts. */
export function chunk(list, size = BATCH) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/**
 * Where the panel's build section stands.
 * connected: a connection id is stored; lastSyncAt / newestCaptureAt: epoch ms or null; rows: deployments read for the issue.
 */
export function sourceState({ connected, lastSyncAt, newestCaptureAt, rows, sentRows }) {
  if (!connected) return 'not_connected';
  if (lastSyncAt == null || (newestCaptureAt != null && lastSyncAt < newestCaptureAt)) return 'stale';
  if (rows && rows.length) return 'found';
  return sentRows && sentRows.length ? 'sent' : 'none_found';
}

/** Short source revision of the first capture made in the fix build, or null when none was recorded. */
export function fixedCommitOf(captures, fixedInBuild) {
  if (fixedInBuild == null) return null;
  const c = (captures || []).find((x) => x.build === fixedInBuild && x.commit);
  return c ? shortCommit(c.commit, c.vcs) : null;
}

/** The identity the graph keeps for a deployment: (pipeline, environment, sequence number). */
export function deploymentIdentity(o) {
  const d = o['atlassian:deployment'];
  return { pipelineId: d.pipeline.id, environmentId: d.environment.id, deploymentSequenceNumber: d.deploymentSequenceNumber };
}
/** The same identity as the string form the read API takes. */
export const deploymentIdentityKey = (o) => JSON.stringify(deploymentIdentity(o));

/**
 * The objects older versions wrote, rewritten without any bug link: same identity (pipeline gamiq/<map>,
 * environment playtest, sequence = build), so the graph upserts over them and the stale links disappear.
 */
export function legacyObjects({ map, siteUrl, captures, now = Date.now() }) {
  if (!siteUrl) return [];
  const byBuild = new Map();
  for (const c of captures) {
    const t = new Date(c.createdAt).getTime();
    const prev = byBuild.get(c.build);
    byBuild.set(c.build, { first: Math.min(prev ? prev.first : Infinity, Number.isFinite(t) ? t : now), last: Math.max(prev ? prev.last : 0, Number.isFinite(t) ? t : now) });
  }
  return [...byBuild.keys()].sort((a, b) => a - b).map((build) => ({
    schemaVersion: '2.0',
    id: `gamiq/${map.id}/build/${build}`,
    updateSequenceNumber: now,
    displayName: `Playtest build ${build}, ${map.name}`,
    description: 'Superseded by per-bug pipelines.',
    url: siteUrl,
    createdAt: iso(byBuild.get(build).first),
    lastUpdatedAt: iso(byBuild.get(build).last),
    permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
    associations: { updateSequenceNumber: now, lastUpdatedAt: iso(byBuild.get(build).last), set: [{ associationType: 'issueIdOrKeys', values: [] }] },
    'atlassian:deployment': {
      deploymentSequenceNumber: build,
      state: 'SUCCESSFUL',
      pipeline: { id: `gamiq/${map.id}`, displayName: `${map.name} playtests`, url: siteUrl },
      environment: { id: 'playtest', displayName: 'Playtest', type: 'TESTING' },
    },
  }));
}
