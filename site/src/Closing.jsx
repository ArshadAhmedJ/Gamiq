import { useEffect, useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUp, RotateCcw } from 'lucide-react';
import { CountUp, Magnetic, Reveal } from './ui.jsx';
import { setChapter, anchors, scrollToY } from './store.js';
import { world } from './engine.js';

export default function Closing() {
  const sec = useRef(null);
  useEffect(() => {
    const el = sec.current;
    anchors.proof = () => el.getBoundingClientRect().top + window.scrollY;
    const st = ScrollTrigger.create({ trigger: el, start: 'top 55%', end: 'bottom top', onToggle: (s) => s.isActive && setChapter(8) });
    return () => st.kill();
  }, []);
  const caught = world.hotspots.filter((h) => h.regression?.regressed).length;
  const verified = world.hotspots.filter((h) => h.after.state === 'verified').length;
  return (
    <section id="proof" ref={sec} className="closing">
      <div className="wrap">
        <h2 className="proof-line" aria-label={`${world.hotspots.length} hotspots. ${verified} proven fixed. ${caught} regression caught. 0 closed without evidence.`}>
          <span><b><CountUp to={world.hotspots.length} /></b> hotspots.</span>
          <span><b><CountUp to={verified} /></b> proven fixed.</span>
          <span><b className="c-reg"><CountUp to={caught} /></b> regression caught.</span>
          <span><b><CountUp to={0} /></b> closed without evidence.</span>
        </h2>
        <Reveal className="closing-sub">
          <p className="lede lg">Find every hitch. Prove every fix.</p>
          <div className="cta-row">
            <Magnetic><button type="button" className="btn btn-primary" onClick={() => anchors.gate && scrollToY(anchors.gate())}><RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" /> Replay the Done gate</button></Magnetic>
            <Magnetic><button type="button" className="btn" onClick={() => scrollToY(0)}><ArrowUp size={16} strokeWidth={1.75} aria-hidden="true" /> Back to the top</button></Magnetic>
          </div>
        </Reveal>
        <footer className="foot">
          <span>Gamiq · Every frame tells a story.</span>
          <span>Codegeist 2026 · Apps for Software Teams</span>
          <span>All data on this page is synthetic, computed live in your browser by the Gamiq engine.</span>
        </footer>
      </div>
    </section>
  );
}
