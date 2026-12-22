// Optional source-revision columns on a capture: `commit` (git SHA, Perforce changelist, ...) and `vcs`.
// Pure and defensive: a value is either valid and normalised, absent (null), or an error string.

const COMMIT = /^[A-Za-z0-9._-]{1,64}$/;
export const VCS_KINDS = Object.freeze(['git', 'perforce', 'plastic', 'svn', 'other']);

// Returns { value, error }. Empty or missing input is "not provided", never an error.
export function parseCommit(raw) {
  const v = typeof raw === 'string' ? raw.trim() : '';
  if (!v) return { value: null, error: null };
  if (!COMMIT.test(v)) return { value: null, error: 'commit must be 1-64 of A-Z a-z 0-9 . _ -' };
  return { value: v, error: null };
}

export function parseVcs(raw) {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!v) return { value: null, error: null };
  if (!VCS_KINDS.includes(v)) return { value: null, error: `vcs must be one of ${VCS_KINDS.join(', ')}` };
  return { value: v, error: null };
}

// Short display form: git SHAs show 7 characters; other systems show the value as stored.
export function shortCommit(commit, vcs) {
  if (typeof commit !== 'string' || !commit) return '';
  return (vcs === 'git' || (!vcs && /^[0-9a-f]{8,40}$/i.test(commit))) ? commit.slice(0, 7) : commit;
}

/**
 * Reads the optional columns of one capture. `col` maps lower-cased header names to indexes; `rows` are the
 * split data rows (string arrays). Every row of a run must carry the same value, so a file cannot attribute
 * frames to two revisions. Returns { commit, vcs, error }.
 */
export function readRevision(col, rows) {
  const out = { commit: null, vcs: null, error: null };
  for (const [name, parse] of [['commit', parseCommit], ['vcs', parseVcs]]) {
    if (!col || !(name in col)) continue;
    let first;
    for (const cells of rows) {
      const raw = cells[col[name]];
      if (first === undefined) first = raw;
      else if ((raw || '').trim() !== (first || '').trim()) {
        out.error = `${name} must be the same on every row`;
        return out;
      }
    }
    const { value, error } = parse(first);
    if (error) {
      out.error = error;
      return out;
    }
    out[name] = value;
  }
  return out;
}
