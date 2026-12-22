import { Check, Circle, X } from 'lucide-react';
import { EVIDENCE_FRAMES } from './format.js';

const STEPS = ['Problem detected', 'Issue created', 'Fix reported', 'New build captured', 'Hotspot revisited', 'Evidence evaluated', 'Eligible for Done'];

/**
 * Derives the seven evidence steps from what the resolver returns.
 * Each step is done, current (the next thing needed), blocked (failed) or pending.
 */
export function evidenceSteps(h, evidence, closed) {
  const rows = evidence || [];
  const frames = rows.reduce((a, r) => a + r.framesInside, 0);
  const over = rows.reduce((a, r) => a + r.overInside, 0);
  const fixed = h.fixedInBuild != null;
  const captured = fixed && rows.length > 0;
  const revisited = fixed && rows.some((r) => r.verdict !== 'not_revisited');
  const failed = revisited && over > 0;
  const verified = h.status === 'verified' || closed;
  const s = [];
  s.push({ state: 'done', detail: `${h.runsAffected} of ${h.runsVisited} runs, builds ${h.firstBuild}–${h.lastBadBuild}` });
  s.push(h.issueKey ? { state: 'done', detail: h.issueKey } : { state: 'current', detail: 'No issue filed yet' });
  s.push(fixed ? { state: 'done', detail: `Fixed in build ${h.fixedInBuild}` } : { state: 'current', detail: 'Set “Fixed in build”' });
  s.push(captured ? { state: 'done', detail: `${rows.length} capture${rows.length === 1 ? '' : 's'} from build ${h.fixedInBuild} or later` } : { state: fixed ? 'current' : 'pending', detail: fixed ? `No capture from build ${h.fixedInBuild} or later` : null });
  s.push(revisited ? { state: 'done', detail: `${frames} sampled frames inside` } : captured ? { state: 'blocked', detail: `${frames} of ${EVIDENCE_FRAMES} sampled frames needed` } : { state: 'pending', detail: null });
  s.push(revisited ? (failed ? { state: 'blocked', detail: `${over} frames over budget` } : { state: 'done', detail: '0 frames over budget' }) : { state: 'pending', detail: null });
  s.push(verified ? { state: 'done', detail: closed ? 'Moved to Done' : 'Done transition allowed' } : failed || captured ? { state: 'blocked', detail: 'Done transition blocked' } : { state: 'pending', detail: null });
  return STEPS.map((title, i) => ({ title, ...s[i] }));
}

const MARK = { done: Check, blocked: X, current: Circle, pending: Circle };
const SR = { done: 'complete', blocked: 'blocked', current: 'next', pending: 'not reached' };

export default function Timeline({ steps }) {
  return (
    <ol className="timeline" aria-label="Evidence timeline">
      {steps.map((s, i) => {
        const M = MARK[s.state];
        return (
          <li key={s.title} className={`tl ${s.state}`}>
            <span className="tl-mark" aria-hidden="true"><M size={11} strokeWidth={3} /></span>
            <div className="tl-body">
              <div className="tl-title">{i + 1}. {s.title}<span className="sr-only"> ({SR[s.state]})</span></div>
              {s.detail && <div className="tl-detail num">{s.detail}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
