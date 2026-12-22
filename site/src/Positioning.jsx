import { useEffect, useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Crosshair, MapPinned, ShieldCheck } from 'lucide-react';
import { SplitText, Reveal } from './ui.jsx';
import { setChapter } from './store.js';

const PILLARS = [
  { icon: Crosshair, t: 'Find every hitch', d: 'Per-frame time and player position from your playtests. Slow frames cluster into hotspots on the level map.' },
  { icon: MapPinned, t: 'Track every hotspot', d: 'One Jira bug per hotspot, with its first-seen build, its history and the area it covers.' },
  { icon: ShieldCheck, t: 'Prove every fix', d: 'A bug reaches Done only when a later capture crosses the area and comes back clean.' },
];

export default function Positioning() {
  const sec = useRef(null);
  useEffect(() => {
    const st = ScrollTrigger.create({ trigger: sec.current, start: 'top 60%', end: 'bottom 55%', onToggle: (s) => s.isActive && setChapter(0) });
    return () => st.kill();
  }, []);
  return (
    <section ref={sec} className="positioning" aria-labelledby="pos-h">
      <div className="wrap">
        <SplitText text={'Performance work that\nends with proof.'} className="h2 xl" />
        <p className="lede" id="pos-h">Gamiq lives inside Jira. Issues close on evidence, not a promise.</p>
        <ul className="pillars">
          {PILLARS.map((p, i) => (
            <Reveal as="li" key={p.t} delay={i * 0.07} className="pillar">
              <span className="pipe-ico"><p.icon size={18} strokeWidth={1.75} aria-hidden="true" /></span>
              <b>{p.t}</b><span>{p.d}</span>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
