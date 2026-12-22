import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reducedMotion } from './motion.js';
import { setChapter, anchors } from './store.js';
import { SplitText } from './ui.jsx';

const REPORTS = [
  ["laggy near the bridge??", 6, 40, -2],
  ["stutters somewhere by the market", 46, 36, 1.5],
  ["fps tanks when i cross the water", 14, 56, 1],
  ["bridge feels bad lol", 62, 52, -1.5],
  ["hitch by the tunnel? maybe", 34, 72, 2],
  ["dropped frames at the plaza", 6, 76, -1],
  ["bridge again. 3rd time today", 60, 70, 1.5],
  ["it\'s fine now, i think", 30, 46, -2],
  ["seems fine", 72, 40, 1],
];

export default function Problem() {
  const sec = useRef(null);
  const stage = useRef(null);
  useEffect(() => {
    const el = sec.current;
    anchors.problem = () => el.getBoundingClientRect().top + window.scrollY;
    const st0 = ScrollTrigger.create({ trigger: el, start: 'top 55%', end: 'bottom 45%', onToggle: (s) => s.isActive && setChapter(1) });
    if (reducedMotion) return () => st0.kill();
    const chips = stage.current.querySelectorAll('.report');
    const verdict = stage.current.querySelector('.problem-verdict');
    const k = window.innerWidth < 700 ? 0.3 : 1;
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.6 }, defaults: { ease: 'none' } });
    chips.forEach((c, i) => {
      tl.fromTo(c, { opacity: 0, y: 46 }, { opacity: 1, y: 0, duration: 0.25 }, i * 0.07);
      tl.to(c, { x: (i % 2 ? 1 : -1) * (18 + i * 3) * k, y: (i % 3 - 1) * 22, duration: 1.2 }, 0.3 + i * 0.03);
      tl.to(c, { opacity: 0, y: '-=40', scale: 0.96, duration: 0.5 }, 1.55 + i * 0.1);
    });
    tl.fromTo(verdict, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.5 }, 2.25);
    tl.to({}, { duration: 0.5 });
    return () => { st0.kill(); tl.scrollTrigger?.kill(); tl.kill(); };
  }, []);
  return (
    <section id="problem" ref={sec} className="problem">
      <div ref={stage} className="problem-stage">
        <div className="problem-head">
          <SplitText text={'“It’s laggy near the bridge.”'} className="h2" />
          <p className="lede">Ten testers, one stutter, ten descriptions. <span className="dim">(Illustrative comments.)</span></p>
        </div>
        <ul className="reports" aria-label="Examples of tester reports">
          {REPORTS.map(([t, x, y, r]) => <li key={t} className="report" style={{ left: `${x}%`, top: `${y}%`, rotate: `${r}deg` }}>{t}</li>)}
        </ul>
        <div className="problem-verdict">
          <p className="pv-line"><span className="tnum">0</span> of {REPORTS.length} reports has a coordinate, a build or a frame time.</p>
          <p className="pv-big">A fix closes when someone says <q>seems fine</q>.</p>
        </div>
      </div>
    </section>
  );
}
