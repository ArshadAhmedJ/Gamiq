import { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reducedMotion } from './motion.js';
import { CHAPTERS, useChapter, registerScroller, anchors, scrollToY, setChapter } from './store.js';
import Hero from './Hero.jsx';
import Positioning from './Positioning.jsx';
import Problem from './Problem.jsx';
import Stage, { STATIC_STAGES } from './Stage.jsx';
import Evidence from './Evidence.jsx';
import Regress from './Regress.jsx';
import Plug from './Plug.jsx';
import Closing from './Closing.jsx';

gsap.registerPlugin(ScrollTrigger);

function Nav() {
  const c = useChapter();
  return (
    <header className="nav">
      <a className="nav-logo" href="#hero" onClick={(e) => { e.preventDefault(); scrollToY(0); }} aria-label="Gamiq, back to the top"><img src="./brand/logo-dark.svg" alt="" height="26" /></a>
      <span className="nav-chap mono" aria-hidden="true">{CHAPTERS[c].n} / {String(CHAPTERS.length).padStart(2, '0')} · {CHAPTERS[c].name}</span>
      <span className="chip chip-neutral nav-chip">Synthetic demo data</span>
    </header>
  );
}

function Rail() {
  const c = useChapter();
  const go = (id) => { const f = anchors[id]; if (f) scrollToY(f()); else if (id === 'hero') scrollToY(0); };
  return (
    <nav className="rail" aria-label="Chapters">
      <ol>
        {CHAPTERS.map((ch, i) => (
          <li key={ch.id}>
            <button type="button" className={i === c ? 'on' : ''} aria-current={i === c ? 'step' : undefined} onClick={() => go(ch.id)}>
              <span className="rail-n mono">{ch.n}</span><span className="rail-name">{ch.name}</span><i aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Progress() {
  useEffect(() => {
    const bar = document.querySelector('.topbar i');
    const upd = () => { const m = document.documentElement.scrollHeight - window.innerHeight; bar.style.transform = `scaleX(${m > 0 ? window.scrollY / m : 0})`; };
    window.addEventListener('scroll', upd, { passive: true }); upd();
    return () => window.removeEventListener('scroll', upd);
  }, []);
  return <div className="topbar" aria-hidden="true"><i /></div>;
}

export default function App() {
  useEffect(() => {
    document.documentElement.dataset.motion = reducedMotion ? 'reduced' : 'full';
    if (reducedMotion) { registerScroller((y) => window.scrollTo({ top: y })); return undefined; }
    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    registerScroller((y) => lenis.scrollTo(y, { duration: 1.6, easing: (t) => 1 - (1 - t) ** 4 }));
    lenis.on('scroll', ScrollTrigger.update);
    const raf = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(raf); lenis.destroy(); };
  }, []);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Progress />
      <Nav />
      <Rail />
      <main id="main">
        <Hero />
        <Positioning />
        <Problem />
        {reducedMotion
          ? STATIC_STAGES.map(([id, p, ch]) => <Stage key={id} fixedP={p} chapter={ch} sectionId={id === 'verdict' ? undefined : id} />)
          : <Stage />}
        <Evidence />
        <Regress />
        <Plug />
        <Closing />
      </main>
    </>
  );
}
