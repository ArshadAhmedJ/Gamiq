import { CircleAlert, CircleCheck, CircleDashed, CircleX, Lock, ShieldCheck } from 'lucide-react';

/**
 * The five evidence states. Each one is a tone, an icon, a treatment (solid, dashed, outline)
 * and words, so none of them relies on colour alone.
 */
export const STATES = {
  unresolved: { key: 'unresolved', label: 'Unresolved', tone: 'critical', icon: CircleAlert, look: 'solid', short: 'Open, no fix reported' },
  notRevisited: { key: 'notRevisited', label: 'Not revisited', tone: 'warning', icon: CircleDashed, look: 'dashed', short: 'Fix reported, area not crossed since' },
  failing: { key: 'failing', label: 'Still failing', tone: 'critical', icon: CircleX, look: 'solid', short: 'Crossed again and still slow' },
  passed: { key: 'passed', label: 'Revisited · passed', tone: 'success', icon: CircleCheck, look: 'outline', short: 'Crossed again and clean' },
  proven: { key: 'proven', label: 'Proven fixed', tone: 'success', icon: ShieldCheck, look: 'filled', short: 'Gate passed, issue is Done' },
};
export const STATE_ORDER = ['unresolved', 'notRevisited', 'failing', 'passed', 'proven'];

/** Closed with an admin override: not evidence, so it sits outside the five. */
export const OVERRIDE_STATE = { key: 'overridden', label: 'Closed by override', tone: 'neutral', icon: Lock, look: 'outline', short: 'Closed by an admin without proof' };

export function stateOf(h, closed) {
  if (h.status === 'overridden') return OVERRIDE_STATE;
  if (closed) return STATES.proven;
  switch (h.status) {
    case 'verified': return STATES.passed;
    case 'still_bad':
    case 'regressed': return STATES.failing;
    case 'not_revisited':
    case 'fixed_pending': return STATES.notRevisited;
    default: return STATES.unresolved;
  }
}

/** One line on what happens next, per state. */
export function unlockLine(st, h, rows, closed) {
  const clean = [...rows].reverse().find((r) => r.verdict === 'clean');
  const bad = [...rows].reverse().find((r) => r.verdict === 'still_bad');
  switch (st.key) {
    case 'unresolved': return 'Report a fix to start verification.';
    case 'notRevisited': return 'Done unlocks after a capture crosses this area cleanly.';
    case 'failing': return `Build ${bad?.build ?? h.regressedInBuild ?? h.fixedInBuild ?? ''} still hitches here. Issue stays open.`.replace('  ', ' ');
    case 'passed': return `Clean revisit in build ${clean?.build ?? h.fixedInBuild}. Ready for Done.`;
    case 'proven': return `Moved to Done on evidence from build ${h.verifiedBuild ?? clean?.build ?? h.fixedInBuild}.`;
    default: return closed ? 'Done by admin override. No capture proved the area clean.' : 'An admin approved closing without evidence.';
  }
}
