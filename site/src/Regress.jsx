// "Keeps it fixed": build 519 arrives, the Bridge flips from Proven fixed to Regressed and the Jira issue reopens.
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Bug, Check, TriangleAlert, GitCommitHorizontal } from 'lucide-react';
import { world } from './engine.js';
import { reducedMotion } from './motion.js';
import { setChapter, anchors } from './store.js';

gsap.registerPlugin(ScrollTrigger);

const bridge = world.hotspots[0];
const reg = world.regression;
const R = bridge.regression;

// the capture's path, cropped around the run and drawn north-up
const xs = reg.path.map((p) => p[0]); const ys = reg.path.map((p) => p[1]);
const pad = 36;
const box = { x: Math.min(...xs) - pad, y: -(Math.max(...ys) + pad), w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
const PATH = reg.path.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${(-p[1]).toFixed(1)}`).join('');
const SPIKES = reg.path.filter((p) => p[2] && Math.hypot(p[0] - bridge.cx, p[1] - bridge.cy) <= bridge.radius);

export default function Regress() {
  const sec = useRef(null);
  useLayoutEffect(() => {
    const el = sec.current;
    anchors.regress = () => el.getBoundingClientRect().top + window.scrollY;
    const st0 = ScrollTrigger.create({ trigger: el, start: 'top 55%', end: 'bottom 55%', onToggle: (s) => s.isActive && setChapter(6) });
    if (reducedMotion) return () => st0.kill();
    const q = (s) => el.querySelector(s); const qa = (s) => el.querySelectorAll(s);
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.6 }, defaults: { ease: 'none' } });
    tl.fromTo(qa('.rg-copy > :not(.rg-end)'), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.12 }, 0);
    tl.fromTo(q('.rg-line'), { scaleX: 0 }, { scaleX: 1, duration: 0.6 }, 0.6);
    tl.fromTo(qa('.rg-node'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.5 }, 0.5);
    tl.fromTo(q('.rg-map'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, 1.7);
    tl.fromTo(q('.rg-path'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.5 }, 2.1);
    tl.fromTo(qa('.rg-spike'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, stagger: 0.15 }, 3.3);
    tl.fromTo(q('.rg-ring-bad'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, 3.9);
    tl.to(q('.rg-ring-ok'), { autoAlpha: 0, duration: 0.4 }, 3.9);
    tl.to(q('.rg-st-ok'), { autoAlpha: 0, y: -6, duration: 0.3 }, 3.9);
    tl.fromTo(q('.rg-st-bad'), { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 4.1);
    tl.fromTo(q('.rg-card'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 4.5);
    tl.to(q('.jc-done'), { autoAlpha: 0, y: -6, duration: 0.3 }, 5.3);
    tl.fromTo(q('.jc-todo'), { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 5.5);
    tl.fromTo(q('.jc-label'), { autoAlpha: 0, scale: 0.8 }, { autoAlpha: 1, scale: 1, duration: 0.35 }, 5.9);
    tl.fromTo(q('.jc-comment'), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45 }, 6.3);
    tl.fromTo(q('.rg-end'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 7.1);
    tl.to({}, { duration: 1.2 }, 7.7);
    return () => { st0.kill(); tl.scrollTrigger?.kill(); tl.kill(); };
  }, []);

  return (
    <section id="regress" ref={sec} className={`pin-sec regress ${reducedMotion ? 'is-static' : ''}`} style={reducedMotion ? undefined : { height: '430svh' }} aria-label="Keeps it fixed: build 519 regresses the Bridge and the Jira issue reopens">
      <div className="pin-stage">
        <div className="rg-grid">
          <div className="rg-copy">
            <h2>Proven once is not proven for good.</h2>
            <p className="lede">Build {reg.build} crosses the bridge again. Every proven hotspot is re-checked.</p>
            <p className="rg-end">Fixed stays fixed — or the ticket comes back.</p>
          </div>

          <div className="rg-viz">
            <div className="rg-tl" aria-label="Builds">
              <div className="rg-node rg-n1"><Check size={14} strokeWidth={2} aria-hidden="true" /><b className="mono">Build {world.fixedBuild}</b><span>Proven fixed, 0 over budget</span></div>
              <i className="rg-line" aria-hidden="true" />
              <div className="rg-node rg-n2"><GitCommitHorizontal size={14} strokeWidth={1.75} aria-hidden="true" /><b className="mono">Build {reg.build}</b><span>1 new run, {reg.runId}</span></div>
            </div>

            <figure className="rg-map">
              <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} role="img" aria-label={`Run ${reg.runId}, build ${reg.build}, crossing the ${bridge.label}: ${R.overInside} frames over budget inside the hotspot.`} preserveAspectRatio="xMidYMid meet">
                {!reducedMotion && <circle className="rg-ring rg-ring-ok" cx={bridge.cx} cy={-bridge.cy} r={bridge.radius} />}
                <circle className="rg-ring rg-ring-bad" cx={bridge.cx} cy={-bridge.cy} r={bridge.radius} />
                <path className="rg-path" d={PATH} pathLength="1" />
                {SPIKES.map((p, i) => <circle key={i} className="rg-spike" cx={p[0]} cy={-p[1]} r="5" />)}
              </svg>
              <figcaption>
                <b>{bridge.label}</b>
                <span className="rg-st">
                  {!reducedMotion && <span className="rg-st-ok chip chip-success"><Check size={12} strokeWidth={2} aria-hidden="true" />Proven fixed</span>}
                  <span className="rg-st-bad chip chip-critical"><TriangleAlert size={12} strokeWidth={2} aria-hidden="true" />Regressed</span>
                </span>
                <span className="mono dim">{SPIKES.length} slow frames, 22–31 ms</span>
              </figcaption>
            </figure>

            <div className="rg-card jc">
              <div className="jc-top"><Bug size={14} strokeWidth={1.75} aria-hidden="true" /><span className="mono key">{bridge.issueKey}</span>
                <span className="jc-status">{!reducedMotion && <span className="jc-done chip chip-success">Done</span>}<span className="jc-todo chip chip-neutral">To Do · reopened</span></span>
              </div>
              <b className="jc-title">{bridge.label}: frames over {world.budgetMs} ms</b>
              <div className="jc-labels"><span className="jc-label chip chip-critical mono">hitch-regressed</span></div>
              <p className="jc-comment"><span className="mono dim">Gamiq</span>{R.message}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
