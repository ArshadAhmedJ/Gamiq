/** Hotspot status vocabulary: label, state tone and the Done-gate wording used across both apps. */
export const STATUS = {
  open: { label: 'Unresolved', tone: 'critical', gate: 'Evidence required', icon: 'alert' },
  fixed_pending: { label: 'Not revisited', tone: 'warning', gate: 'Evidence required', icon: 'dashed' },
  verified: { label: 'Revisited · passed', tone: 'success', gate: 'Eligible for Done', icon: 'passed' },
  still_bad: { label: 'Still failing', tone: 'critical', gate: 'Done transition blocked', icon: 'failing' },
  not_revisited: { label: 'Not revisited', tone: 'warning', gate: 'Done transition blocked', icon: 'dashed' },
  overridden: { label: 'Closed by override', tone: 'neutral', gate: 'Admin override', icon: 'lock' },
  regressed: { label: 'Regressed', tone: 'critical', gate: 'Done transition blocked', icon: 'undo' },
};

/** Real-or-noise verdicts from compareBuilds, in the brand evidence language. */
export const ANALYSIS = {
  real: { label: 'Real improvement', tone: 'success', icon: 'check' },
  improved: { label: 'Improved, not fixed', tone: 'warning', icon: 'trend' },
  noise: { label: 'Within noise', tone: 'warning', icon: 'equal' },
  worse: { label: 'Worse after the fix', tone: 'critical', icon: 'trend' },
  insufficient: { label: 'Not enough data', tone: 'neutral', icon: 'dashed' },
  no_fix_build: { label: 'No fix build yet', tone: 'neutral', icon: 'dashed' },
};

export const VERDICT = {
  clean: { label: 'Clean', tone: 'success', icon: 'check' },
  still_bad: { label: 'Still failing', tone: 'critical', icon: 'x' },
  not_revisited: { label: 'Not revisited', tone: 'warning', icon: 'dashed' },
};

export const statusMeta = (s) => STATUS[s] || STATUS.open;

/** Proven fixed: the Done gate passed and the issue was moved to Done on that evidence. */
export const PROVEN = { label: 'Proven fixed', tone: 'success', gate: 'Moved to Done', icon: 'shield' };
export const isProven = (h) => !!h && h.status === 'verified' && h.closed === true;

/** The five evidence states for one hotspot (unresolved, not revisited, still failing, revisited passed, proven fixed). */
export const evidenceMeta = (h) => (isProven(h) ? PROVEN : statusMeta(h?.status));

/** Evidence frames (sampled) a re-visit must contain before it counts. */
export const EVIDENCE_FRAMES = 60;

/** Severity 1..4 from the share of runs that hit the spot (the existing rule). */
export function severity(h) {
  const f = h.runsVisited ? h.runsAffected / h.runsVisited : 0;
  return f >= 0.85 ? 4 : f >= 0.55 ? 3 : f >= 0.35 ? 2 : 1;
}
export const SEVERITY_LABEL = { 1: 'Low', 2: 'Moderate', 3: 'High', 4: 'Critical' };

/** Token colour for a hotspot's severity marker. */
export const sevColor = (h) => `var(--hm-sev-${severity(h)})`;

/** Statuses that count as unresolved on the overview. */
export const isUnresolved = (h) => h.status === 'open' || h.status === 'fixed_pending' || h.status === 'still_bad' || h.status === 'not_revisited' || h.status === 'regressed';

export const fmtInt = (n) => (n == null ? '–' : Math.round(n).toLocaleString('en-US'));
export const fmtMs = (n) => (n == null ? '–' : `${Number(n).toFixed(1)} ms`);
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const fmtDate = (iso) => {
  if (!iso) return '–';
  const d = new Date(iso);
  return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

export function errText(e) {
  return (e && (e.message || e.error)) || 'Something went wrong. Try again.';
}

/** Stored text can predate the rename; show the current wording. */
export const modern = (t) => (typeof t === 'string' ? t.replace(/Hitch Map/g, 'Gamiq').replace(/\bHot spot/g, 'Hotspot').replace(/\bhot spot/g, 'hotspot') : t);

/** Short display form of a capture's source revision: git SHAs show 7 characters, other systems as stored. */
export const shortCommit = (commit, vcs) => {
  if (typeof commit !== 'string' || !commit) return '';
  return (vcs === 'git' || (!vcs && /^[0-9a-f]{8,40}$/i.test(commit))) ? commit.slice(0, 7) : commit;
};
