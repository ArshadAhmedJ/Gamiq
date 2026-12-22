import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { world } from './engine.js';
import { reducedMotion, clamp } from './motion.js';
import { SplitText, Magnetic, CountUp } from './ui.jsx';
import { scrollToY, anchors, setChapter } from './store.js';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown } from 'lucide-react';

/** The Gamiq symbol, from the shared brand assets. It rises in once; the mark itself is never recoloured or redrawn. */
function Mark() {
  const ref = useRef(null);
  useEffect(() => {
    if (reducedMotion) return undefined;
    const tw = gsap.fromTo(ref.current, { opacity: 0, y: 18, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 1.1, delay: 0.2, ease: 'power3.out' });
    return () => tw.kill();
  }, []);
  return <img ref={ref} className="mark" src="./brand/logo-mark-dark.svg" alt="Gamiq symbol" width="96" height="96" />;
}

/** A real synthetic run: kept frames over time. Frames over the budget stand up as stems. */
function Trace() {
  const cv = useRef(null);
  const out = useRef(null);
  const rows = world.trace.rows;
  const over = rows.filter((r) => r[2]);
  const worst = rows.reduce((a, r) => (r[1] > a[1] ? r : a), rows[0]);

  useEffect(() => {
    const el = cv.current; const ctx = el.getContext('2d');
    const t0 = rows[0][0]; const t1 = rows[rows.length - 1][0];
    const maxMs = Math.ceil((worst[1] + 6) / 10) * 10;
    const S = { prog: reducedMotion ? 1 : 0, px: null, W: 0, H: 0, dpr: 1, scan: 0, dirty: true };
    const L = 46; const Rr = 14; const Tp = 14; const B = 26;
    const X = (t) => L + ((t - t0) / (t1 - t0)) * (S.W - L - Rr);
    const Y = (ms) => Tp + (1 - ms / maxMs) * (S.H - Tp - B);
    const size = () => { const r = el.getBoundingClientRect(); S.W = r.width; S.H = r.height; S.dpr = Math.min(devicePixelRatio || 1, 2); el.width = S.W * S.dpr; el.height = S.H * S.dpr; S.dirty = true; };
    const ro = new ResizeObserver(size); ro.observe(el); size();

    const draw = () => {
      const { W, H, dpr } = S;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.font = '500 11px "Geist Mono", monospace'; ctx.textBaseline = 'middle';
      // grid
      ctx.lineWidth = 1;
      for (const ms of [0, 33.3]) { ctx.strokeStyle = 'rgba(150,157,167,.28)'; ctx.beginPath(); ctx.moveTo(L, Y(ms)); ctx.lineTo(W - Rr, Y(ms)); ctx.stroke(); ctx.fillStyle = '#969DA7'; ctx.textAlign = 'right'; ctx.fillText(ms === 0 ? '0' : '33.3', L - 8, Y(ms)); }
      ctx.setLineDash([6, 5]); ctx.strokeStyle = '#F4F5F6'; ctx.lineWidth = 1.25; ctx.beginPath(); ctx.moveTo(L, Y(16.7)); ctx.lineTo(W - Rr, Y(16.7)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#F4F5F6'; ctx.textAlign = 'right'; ctx.fillText('16.7', L - 8, Y(16.7));
      ctx.textAlign = 'left'; ctx.fillStyle = '#F4F5F6'; ctx.fillText('budget 16.7 ms', L + 6, Y(16.7) - 9);
      const cut = L + S.prog * (W - L - Rr);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cut, H); ctx.clip();
      // normal sampled frames
      ctx.beginPath(); let first = true;
      for (const r of rows) { if (r[2]) continue; const x = X(r[0]); const y = Y(r[1]); if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y); }
      ctx.strokeStyle = '#B7BDC5'; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
      // frames over budget
      for (const r of over) { const x = X(r[0]); ctx.strokeStyle = '#E45B55'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, Y(0)); ctx.lineTo(x, Y(r[1])); ctx.stroke(); ctx.fillStyle = '#E45B55'; ctx.beginPath(); ctx.arc(x, Y(r[1]), 2.6, 0, 6.283); ctx.fill(); }
      ctx.restore();
      // worst frame label
      if (S.prog >= (X(worst[0]) - L) / (W - L - Rr)) { const x = X(worst[0]); ctx.fillStyle = '#F4F5F6'; ctx.textAlign = x > W - 90 ? 'right' : 'left'; ctx.fillText(`${worst[1].toFixed(1)} ms`, x + (x > W - 90 ? -8 : 8), Y(worst[1]) + 4); }
      // axis
      ctx.fillStyle = '#969DA7'; ctx.textAlign = 'left'; ctx.fillText('0 s', L, H - 8); ctx.textAlign = 'right'; ctx.fillText(`${((t1 - t0) / 1000).toFixed(0)} s`, W - Rr, H - 8);
      // scan cursor
      if (S.prog >= 1) {
        const x = S.px ?? L + S.scan * (W - L - Rr);
        const t = t0 + ((x - L) / (W - L - Rr)) * (t1 - t0);
        let best = rows[0]; for (const r of rows) if (Math.abs(r[0] - t) < Math.abs(best[0] - t)) best = r;
        ctx.strokeStyle = 'rgba(244,245,246,.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, Tp); ctx.lineTo(x, H - B); ctx.stroke();
        ctx.fillStyle = best[2] ? '#E45B55' : '#F4F5F6'; ctx.beginPath(); ctx.arc(X(best[0]), Y(best[1]), 4, 0, 6.283); ctx.fill();
        if (out.current) out.current.textContent = `${(best[0] / 1000).toFixed(1)} s · ${best[1].toFixed(1)} ms${best[2] ? ' · over budget' : ''}`;
      }
    };
    const tick = (_t, dt) => { if (S.prog >= 1 && !reducedMotion && S.px == null) { S.scan = (S.scan + dt / 9000) % 1; S.dirty = true; } if (S.dirty) { draw(); S.dirty = false; } };
    gsap.ticker.add(tick);
    const tw = reducedMotion ? null : gsap.to(S, { prog: 1, duration: 3.2, delay: 0.7, ease: 'power2.inOut', onUpdate: () => { S.dirty = true; } });
    if (reducedMotion) { S.scan = (X(worst[0]) - L) / (S.W - L - Rr); S.px = X(worst[0]); }
    const move = (e) => { const r = el.getBoundingClientRect(); S.px = clamp(e.clientX - r.left, L, S.W - Rr); S.dirty = true; };
    const leave = () => { if (!reducedMotion) S.px = null; S.dirty = true; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    return () => { gsap.ticker.remove(tick); tw?.kill(); ro.disconnect(); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <figure className="trace">
      <figcaption className="trace-cap">
        <span className="eyebrow">Frame time, one synthetic run</span>
        <span className="mono dim">{world.trace.runId} · build {world.trace.build}</span>
        <span className="mono trace-out" ref={out} aria-live="off" />
      </figcaption>
      <canvas ref={cv} className="trace-cv" role="img" aria-label={`Frame time trace of synthetic run ${world.trace.runId}: ${over.length} kept frames are over the ${world.budgetMs} millisecond budget, the worst at ${worst[1].toFixed(1)} milliseconds.`} />
      <p className="trace-foot dim">Kept frames: every one over budget, plus 1 in 30 of the rest. {over.length} of {rows.length} kept frames in this run cross the line.</p>
    </figure>
  );
}

export default function Hero() {
  useEffect(() => {
    const st = ScrollTrigger.create({ trigger: '#hero', start: 'top 60%', end: 'bottom 55%', onToggle: (s) => s.isActive && setChapter(0) });
    return () => st.kill();
  }, []);
  const go = (id) => { const f = anchors[id]; if (f) scrollToY(f()); };
  return (
    <section id="hero" className="hero" data-chapter="0">
      <div className="hero-top">
        <div className="hero-copy">
          <SplitText as="h1" className="h1" text={'Every frame\ntells a story.'} start="top 100%" delay={0.2} />
          <p className="lede lg">Gamiq is a game performance intelligence platform that helps development teams identify, track, and verify performance issues across game builds. <span className="hero-lines">Find every hitch. Prove every fix.</span></p>
          <div className="cta-row">
            <Magnetic><button type="button" className="btn btn-primary" onClick={() => go('capture')}>Follow one hotspot to Done <ArrowDown size={16} strokeWidth={1.75} aria-hidden="true" /></button></Magnetic>
            <Magnetic><button type="button" className="btn" onClick={() => go('plug')}>Engines and integrations</button></Magnetic>
          </div>
          <dl className="hero-stats">
            <div><dt>Playtest runs</dt><dd><CountUp to={world.runs} /></dd></div>
            <div><dt>Frames over {world.budgetMs} ms</dt><dd><CountUp to={world.framesOver} /></dd></div>
            <div><dt>Hotspots found</dt><dd><CountUp to={world.hotspots.length} /></dd></div>
          </dl>
        </div>
        <Mark />
      </div>
      <Trace />
    </section>
  );
}
