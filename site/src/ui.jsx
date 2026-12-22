import { Fragment, useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reducedMotion } from './motion.js';

gsap.registerPlugin(ScrollTrigger);

/** Headline that rises word by word out of a mask when it scrolls into view. */
export function SplitText({ text, as: Tag = 'h2', className = '', delay = 0, start = 'top 82%' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (reducedMotion) return undefined;
    const words = ref.current.querySelectorAll('.wi');
    const tween = gsap.fromTo(words, { yPercent: 110 }, {
      yPercent: 0, duration: 0.9, ease: 'power4.out', stagger: 0.06, delay,
      scrollTrigger: { trigger: ref.current, start, once: true },
    });
    return () => { tween.scrollTrigger?.kill(); tween.kill(); };
  }, [delay, start]);
  return (
    <Tag ref={ref} className={`split ${className}`} aria-label={text.replace(/\n/g, ' ')}>
      {text.split('\n').map((line, i) => (
        <span className="split-line" key={i} aria-hidden="true">
          {line.split(' ').map((w, j) => <Fragment key={j}><span className="w"><span className="wi">{w}</span></span>{' '}</Fragment>)}
        </span>
      ))}
    </Tag>
  );
}

/** A number that counts up once when it enters the viewport. */
export function CountUp({ to, decimals = 0, suffix = '', prefix = '', duration = 1.6 }) {
  const ref = useRef(null);
  const fmt = (v) => `${prefix}${v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
  useEffect(() => {
    if (reducedMotion) return undefined;
    const o = { v: 0 };
    ref.current.textContent = fmt(0);
    const t = gsap.to(o, {
      v: to, duration, ease: 'power3.out', onUpdate: () => { ref.current.textContent = fmt(o.v); },
      scrollTrigger: { trigger: ref.current, start: 'top 90%', once: true },
    });
    return () => { t.scrollTrigger?.kill(); t.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to]);
  return <span ref={ref} className="tnum">{fmt(to)}</span>;
}

/** Pulls its child a few pixels toward the pointer. Hover and focus only; transform only. */
export function Magnetic({ children, strength = 0.28, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (reducedMotion || !window.matchMedia('(pointer: fine)').matches) return undefined;
    const el = ref.current;
    const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
    const move = (e) => { const r = el.getBoundingClientRect(); xTo((e.clientX - (r.left + r.width / 2)) * strength); yTo((e.clientY - (r.top + r.height / 2)) * strength); };
    const leave = () => { xTo(0); yTo(0); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [strength]);
  return <span ref={ref} className={`magnetic ${className}`}>{children}</span>;
}

/** Card that tilts a little toward the pointer. */
export function Tilt({ children, className = '', max = 5 }) {
  const ref = useRef(null);
  useEffect(() => {
    if (reducedMotion || !window.matchMedia('(pointer: fine)').matches) return undefined;
    const el = ref.current;
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3.out' });
    const move = (e) => { const r = el.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * max * 2); rx(-((e.clientY - r.top) / r.height - 0.5) * max * 2); };
    const leave = () => { rx(0); ry(0); };
    gsap.set(el, { transformPerspective: 900 });
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [max]);
  return <div ref={ref} className={`tilt ${className}`}>{children}</div>;
}

/** Fades and lifts its children in when scrolled to. */
export function Reveal({ children, className = '', delay = 0, as: Tag = 'div' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (reducedMotion) return undefined;
    const t = gsap.fromTo(ref.current, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, delay, ease: 'power3.out', scrollTrigger: { trigger: ref.current, start: 'top 88%', once: true } });
    return () => { t.scrollTrigger?.kill(); t.kill(); };
  }, [delay]);
  return <Tag ref={ref} className={className}>{children}</Tag>;
}

export const Chip = ({ tone = 'neutral', children, icon }) => <span className={`chip chip-${tone}`}>{icon}{children}</span>;

// the engine's verdict text, shortened to one line of facts
export const brief = (m) => m.replace(/^Verified: re-visited ~([\d,]+) played frames \(\d+ sampled\) in build (\d+), 0 over budget\./, 'Build $2 · ~$1 frames · 0 over budget');
