// "Real or noise": the bootstrap interval, the before/after frame-time histogram and the per-build history, all from the engine.
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Check, X, Minus, CircleDashed } from 'lucide-react';
import { world } from './engine.js';
import { brief } from './ui.jsx';
import { reducedMotion } from './motion.js';
import { setChapter, anchors } from './store.js';

gsap.registerPlugin(ScrollTrigger);

const H = world.hotspots;
const fmt = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const WORD = { improved: 'Improved, not fixed', real: 'Real improvement', worse: 'Worse after the fix', noise: 'Within noise', insufficient: 'Not enough data' };
const ICON = { improved: Minus, real: Check, worse: X, noise: Minus, insufficient: CircleDashed };

/* ---- beat 1: the interval, on one axis for all three hotspots ---- */
const AX = { min: -8, max: 5 };
const pct = (v) => ((v - AX.min) / (AX.max - AX.min)) * 100;
const TICKS = [-8, -4, 0, 4];

function CiBeat() {
  return (
    <>
      <ul className="ci-list">
        {H.map((h) => {
          const c = h.compare; const Icon = ICON[c.state]; const has = !!c.ci95;
          const [lo, hi] = c.ci95 || [0, 0];
          const origin = has ? ((pct(0) - pct(lo)) / (pct(hi) - pct(lo))) * 100 : 50;
          return (
            <li key={h.id} className={`ci-row ci-${c.state}`}>
              <div className="ci-head"><Icon size={14} strokeWidth={2} aria-hidden="true" /><b>{h.label}</b><span className="mono key">{h.issueKey}</span><span className="v-status">{WORD[c.state]}</span></div>
              <div className="ci-track" aria-hidden="true">
                {has && <i className="ci-bar" style={{ left: `${pct(lo)}%`, width: `${pct(hi) - pct(lo)}%`, transformOrigin: `${origin}% 50%` }} />}
                {has && <i className="ci-pt" style={{ left: `${pct(c.deltaOverPts)}%` }} />}
                <i className="ci-zero" style={{ left: `${pct(0)}%` }} />
                {!has && <span className="ci-na mono">no capture re-visited this area</span>}
              </div>
              <p className="v-msg">{brief(c.message)}</p>
            </li>
          );
        })}
      </ul>
      <div className="ci-axis mono" aria-hidden="true">
        {TICKS.map((t) => <span key={t} style={{ left: `${pct(t)}%` }}>{t > 0 ? `+${t}` : t < 0 ? `−${-t}` : '0'}</span>)}
      </div>
      <p className="viz-cap">Change in over-budget frames, points. Bar: 95% interval.</p>
    </>
  );
}

/* ---- beat 2: before and after frame times at the Bridge ---- */
const HW = 620; const HH = 210; const MAXMS = 50;
function HistBeat() {
  const h = H[0]; const bins = h.histogram.bins.filter((b) => b.lo < MAXMS);
  const bw = HW / bins.length; const peak = Math.sqrt(Math.max(...bins.flatMap((b) => [b.before, b.after])));
  const y = (v) => (v > 0 ? Math.max(1.5, (Math.sqrt(v) / peak) * HH) : 0);
  const bx = (HW / MAXMS) * h.histogram.budgetMs;
  const c = h.compare;
  return (
    <div className="hist">
      <svg viewBox={`0 0 ${HW} ${HH + 44}`} role="img" aria-label={`Frame times inside ${h.label}, builds before ${world.fixedBuild} against build ${world.fixedBuild} onward. Before: ${fmt(c.before.overRate * 100, 1)}% of frames over budget. After: ${fmt(c.after.overRate * 100, 1)}%.`}>
        <rect className="h-over" x={bx} y="0" width={HW - bx} height={HH} />
        <line className="h-base" x1="0" x2={HW} y1={HH} y2={HH} />
        {bins.map((b, i) => (
          <g key={b.lo} transform={`translate(${i * bw},0)`}>
            {b.before > 0 && <rect className="h-bar h-before" x="1.5" y={HH - y(b.before)} width={bw / 2 - 2} height={y(b.before)} />}
            {b.after > 0 && <rect className="h-bar h-after" x={bw / 2 + 0.5} y={HH - y(b.after)} width={bw / 2 - 2} height={y(b.after)} />}
          </g>
        ))}
        <g className="h-budget">
          <line x1={bx} x2={bx} y1="-2" y2={HH + 6} />
          <text x={bx + 8} y="14">{h.histogram.budgetMs} ms budget</text>
        </g>
        {[0, 10, 20, 30, 40, 50].map((t) => <text key={t} className="h-tick" x={(HW / MAXMS) * t} y={HH + 22} textAnchor={t === 0 ? 'start' : t === 50 ? 'end' : 'middle'}>{t}{t === 50 ? ' ms' : ''}</text>)}
        <text className="h-tail" x={(HW / MAXMS) * 39} y={HH - 56} textAnchor="middle">the tail</text>
      </svg>
      <div className="hist-legend">
        <span><i className="lg-sq lg-before" />Before: builds {h.firstBuild}–{world.fixedBuild - 1}, {c.before.runs} runs</span>
        <span><i className="lg-sq lg-after" />After: build {world.fixedBuild}, {c.after.runs} runs</span>
      </div>
      <dl className="stats hist-stats">
        <div><dt>Frames over budget</dt><dd className="mono">{fmt(c.before.overRate * 100, 1)}% → {fmt(c.after.overRate * 100, 1)}%</dd></div>
        <div><dt>p95</dt><dd className="mono">{fmt(c.before.p95, 1)} → {fmt(c.after.p95, 1)} ms</dd></div>
      </dl>
      <p className="viz-cap">{h.label}, share of frames per 2 ms bin.</p>
    </div>
  );
}

/* ---- beat 3: build history, one cell per build that visited ---- */
const BUILDS = Array.from({ length: world.fixedBuild - 500 + 1 }, (_, i) => 500 + i);
const tint = (rate) => `color-mix(in srgb, var(--hm-critical) ${Math.round(20 + 60 * Math.min(rate / 0.12, 1))}%, var(--hm-surface-raised))`;

function HistoryBeat() {
  return (
    <>
      <ul className="bh-list">
        {H.map((h) => {
          const by = new Map(h.history.perBuild.map((b) => [b.build, b]));
          return (
            <li key={h.id} className="bh-row">
              <div className="bh-head"><b>{h.label}</b><span className="mono key">{h.issueKey}</span>{h.history.firstSeenBuild !== null && <span className="bh-flag mono"><i aria-hidden="true" />first seen: build {h.history.firstSeenBuild}</span>}</div>
              <ol className="bh-strip" aria-label={`${h.label}: frames over budget per build`}>
                {BUILDS.map((b) => {
                  const r = by.get(b); const first = h.history.firstSeenBuild === b;
                  const cls = !r ? 'bh-none' : r.overInside ? 'bh-bad' : 'bh-ok';
                  return (
                    <li key={b} className={`bh-cell ${cls} ${first ? 'bh-first' : ''}`} style={r?.overInside ? { background: tint(r.overRate) } : undefined} title={r ? `Build ${b}: ${r.overInside} frames over budget in ${r.runsVisited} runs` : `Build ${b}: not visited`}>
                      <span className="mono">{r ? r.overInside : '–'}</span>
                    </li>
                  );
                })}
              </ol>
              <p className="v-msg">{h.history.message}</p>
            </li>
          );
        })}
      </ul>
      <div className="bh-axis mono" aria-hidden="true"><span>build 500</span><span>build {world.fixedBuild}</span></div>
      <p className="viz-cap">Frames over budget per build. A dash: nobody went there.</p>
    </>
  );
}

const BEATS = [
  { id: 'ci', h: 'Proven fixed is a rule. Real is a measurement.', p: 'A 95% interval on the change. If it holds zero, it is noise.', body: <CiBeat /> },
  { id: 'hist', h: 'The tail is what moved.', p: `${H[0].label}: builds before ${world.fixedBuild} against build ${world.fixedBuild}.`, body: <HistBeat /> },
  { id: 'bh', h: 'Every build that walked here, in order.', p: `Over budget in ${H[0].history.buildsBad} of ${H[0].history.buildsVisited} builds, then clean.`, body: <HistoryBeat /> },
];

export default function Evidence() {
  const sec = useRef(null);
  useLayoutEffect(() => {
    const el = sec.current;
    anchors.evidence = () => el.getBoundingClientRect().top + window.scrollY;
    const st0 = ScrollTrigger.create({ trigger: el, start: 'top 55%', end: 'bottom 55%', onToggle: (s) => s.isActive && setChapter(5) });
    if (reducedMotion) return () => st0.kill();
    const q = (s) => el.querySelectorAll(s);
    const [b1, b2, b3] = q('.beat');
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.6 }, defaults: { ease: 'none' } });
    const show = (b, t) => tl.fromTo(b, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.5 }, t);
    const hide = (b, t) => tl.to(b, { autoAlpha: 0, y: -18, duration: 0.4 }, t);

    // beat 1
    show(b1, 0);
    tl.fromTo(b1.querySelectorAll('.ci-zero'), { scaleY: 0 }, { scaleY: 1, duration: 0.4 }, 0.5);
    tl.fromTo(b1.querySelectorAll('.ci-row'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.28 }, 0.6);
    tl.fromTo(b1.querySelectorAll('.ci-bar'), { scaleX: 0 }, { scaleX: 1, duration: 0.7, stagger: 0.28 }, 1.1);
    tl.fromTo(b1.querySelectorAll('.ci-pt'), { scale: 0, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.25, stagger: 0.28 }, 1.7);
    tl.fromTo(b1.querySelectorAll('.v-msg'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, stagger: 0.28 }, 1.9);
    tl.to({}, { duration: 0.9 }, 2.6);
    hide(b1, 3.5);

    // beat 2
    show(b2, 3.9);
    tl.fromTo(b2.querySelectorAll('.h-before'), { scaleY: 0 }, { scaleY: 1, duration: 0.9, stagger: 0.03 }, 4.4);
    tl.fromTo(b2.querySelectorAll('.h-budget'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, 4.4);
    tl.fromTo(b2.querySelectorAll('.h-after'), { scaleY: 0 }, { scaleY: 1, duration: 0.9, stagger: 0.03 }, 5.4);
    tl.fromTo(b2.querySelectorAll('.h-tail, .hist-stats, .hist-legend'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, stagger: 0.12 }, 5.9);
    tl.to({}, { duration: 0.8 }, 6.6);
    hide(b2, 7.3);

    // beat 3
    show(b3, 7.7);
    tl.fromTo(b3.querySelectorAll('.bh-row'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.2 }, 8.2);
    b3.querySelectorAll('.bh-strip').forEach((s, r) => tl.fromTo(s.querySelectorAll('.bh-cell'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.16, stagger: 0.07 }, 8.5 + r * 0.25));
    tl.fromTo(b3.querySelectorAll('.bh-flag'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, stagger: 0.2 }, 10.0);
    tl.fromTo(b3.querySelectorAll('.v-msg'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, stagger: 0.15 }, 10.2);
    tl.to({}, { duration: 1.0 }, 10.8);
    return () => { st0.kill(); tl.scrollTrigger?.kill(); tl.kill(); };
  }, []);

  return (
    <section id="evidence" ref={sec} className={`pin-sec evid ${reducedMotion ? 'is-static' : ''}`} style={reducedMotion ? undefined : { height: '460svh' }} aria-label="Real improvement or noise: confidence interval, frame-time histogram and build history">
      <div className="pin-stage">
        <div className="beats">
          {BEATS.map((b) => (
            <div key={b.id} className={`beat beat-${b.id}`}>
              <div className="beat-copy">
                <h2>{b.h}</h2>
                <p className="lede">{b.p}</p>
              </div>
              <div className="beat-viz">{b.body}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
