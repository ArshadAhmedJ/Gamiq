import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {theme} from '../theme';
import {noise} from '../util';

const C = theme.comic;

/** Film frame held "on twos": the film plays at 1.5x, so three demo frames are two film frames. */
export const useStep = () => Math.floor(useCurrentFrame() / 3) * 3;

/** Stepped overshoot: big, slightly small, right size. */
const POP = [1.7, 1.25, 0.94, 1.03, 1];
export const pop = (f: number, at: number) => (f < at ? 0 : POP[Math.min(POP.length - 1, Math.floor((f - at) / 3))]);

/** Shakes for half a second after a hit. */
export const shake = (f: number, at: number, amp = 22) => {
  const n = Math.floor((f - at) / 3);
  if (n < 0 || n > 5) return 'none';
  const a = amp * (1 - n / 6);
  return `translate(${(noise(n, 5) - 0.5) * 2 * a}px, ${(noise(n, 9) - 0.5) * 2 * a}px)`;
};

/** Printed dots that fade across the frame. */
export const Halftone: React.FC<{color: string; angle?: number; size?: number; opacity?: number; reach?: number}> = ({color, angle = 45, size = 22, opacity = 1, reach = 75}) => {
  const layer = (dot: number, from: number, to: number) => (
    <AbsoluteFill
      key={dot}
      style={{
        opacity,
        backgroundImage: `radial-gradient(circle, ${color} ${dot}%, transparent ${dot + 4}%)`,
        backgroundSize: `${size}px ${size}px`,
        maskImage: `linear-gradient(${angle}deg, transparent ${from - 1}%, #000 ${from}%, #000 ${to}%, transparent ${to + 1}%)`,
      }}
    />
  );
  const band = reach / 5;
  return <>{[52, 42, 32, 22, 13].map((dot, i) => layer(dot, i * band, (i + 1) * band))}</>;
};

/** Ink wedges that point at the centre, drawn again on each step. */
export const SpeedLines: React.FC<{color: string; x?: number; y?: number; inner?: number; count?: number; opacity?: number}> = ({color, x = 960, y = 500, inner = 520, count = 70, opacity = 1}) => {
  const n = useStep() / 3;
  return (
    <svg width="1920" height="1080" style={{position: 'absolute', opacity}}>
      {Array.from({length: count}).map((_, i) => {
        const a = ((i + noise(i, n % 4)) / count) * Math.PI * 2;
        const w = 0.006 + noise(i, 40 + (n % 4)) * 0.016;
        const r = inner * (0.9 + noise(i, 80 + (n % 4)) * 0.6);
        const at = (ang: number, rad: number) => `${x + Math.cos(ang) * rad * 1.35},${y + Math.sin(ang) * rad}`;
        return <polygon key={i} points={`${at(a, r)} ${at(a - w, 1700)} ${at(a + w, 1700)}`} fill={color} />;
      })}
    </svg>
  );
};

const star = (cx: number, cy: number, rx: number, ry: number, n: number, salt: number) =>
  Array.from({length: n * 2}).map((_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const k = i % 2 ? 0.72 : 0.92 + noise(i, salt) * 0.22;
    return `${cx + Math.cos(a) * rx * k},${cy + Math.sin(a) * ry * k}`;
  }).join(' ');

/** The jagged hit shape, printed with its colour plates out of line. */
export const Burst: React.FC<{color: string; at?: number; x?: number; y?: number; rx?: number; ry?: number; salt?: number}> = ({color, at = 0, x = 960, y = 480, rx = 860, ry = 440, salt = 1}) => {
  const f = useStep();
  const s = pop(f, at);
  if (!s) return null;
  const pts = star(0, 0, rx, ry, 17, salt);
  return (
    <svg width="1920" height="1080" style={{position: 'absolute', overflow: 'visible'}}>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <polygon points={pts} fill={C.cyan} transform="translate(-20 -10)" />
        <polygon points={pts} fill={C.magenta} transform="translate(20 14)" />
        <polygon points={pts} fill={color} stroke={C.ink} strokeWidth="14" strokeLinejoin="round" />
        <polygon points={pts} fill="none" stroke={C.paper} strokeWidth="6" transform="scale(0.9)" strokeLinejoin="round" />
      </g>
    </svg>
  );
};

/** One line of kinetic type. Its words land one after the other; cyan, magenta and yellow plates sit out of register. */
export const Ink: React.FC<{
  children: string;
  size: number;
  at?: number;
  gap?: number; // demo frames between words
  color?: string;
  outline?: string;
  rot?: number;
  style?: React.CSSProperties;
}> = ({children, size, at = 0, gap = 5, color = C.paper, outline = C.ink, rot = -3, style}) => {
  const f = useStep();
  const o = size * 0.06;
  return (
    <div style={{fontFamily: theme.fontSans, fontWeight: 900, fontSize: size, lineHeight: 1.02, letterSpacing: -size * 0.03, whiteSpace: 'nowrap', transform: `rotate(${rot}deg) skewX(-7deg)`, ...style}}>
      {children.split(' ').map((w, i) => {
        const t0 = at + i * gap;
        const s = pop(f, t0);
        // The plates slam in far apart, then settle a little out of line.
        const k = o * (f < t0 + 6 ? 3 : 1 + noise(Math.floor(f / 12), i) * 0.4);
        const plate = (c: string, x: number, y: number) => <span style={{position: 'absolute', left: x, top: y, color: c, WebkitTextStroke: `${size * 0.05}px ${c}`}}>{w}</span>;
        return (
          <span key={i} style={{position: 'relative', display: 'inline-block', marginRight: size * 0.25, visibility: s ? 'visible' : 'hidden', transform: `scale(${s || 1}) rotate(${(noise(i, w.length) - 0.5) * 4}deg)`}}>
            {plate(C.yellow, k * 0.3, k * 1.5)}
            {plate(C.cyan, -k, -k * 0.5)}
            {plate(C.magenta, k, k * 0.5)}
            <span style={{position: 'relative', color, WebkitTextStroke: `${size * 0.12}px ${outline}`, paintOrder: 'stroke fill'}}>{w}</span>
          </span>
        );
      })}
    </div>
  );
};

/** A comic panel: thick ink edge, slanted sides, drops in on its frame. */
export const Panel: React.FC<{x: number; y: number; w: number; h: number; at?: number; bg?: string; rot?: number; children?: React.ReactNode}> = ({x, y, w, h, at = 0, bg = C.night, rot = 0, children}) => {
  const f = useStep();
  const s = pop(f, at);
  if (!s) return null;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, transform: `scale(${1 + (s - 1) * 0.35}) rotate(${rot}deg)`}}>
      <div style={{position: 'absolute', inset: 0, background: C.cyan, transform: 'translate(-12px, 8px)'}} />
      <div style={{position: 'absolute', inset: 0, background: C.magenta, transform: 'translate(12px, 14px)'}} />
      <div style={{position: 'absolute', inset: 0, background: bg, border: `10px solid ${C.ink}`, outline: `5px solid ${C.paper}`, overflow: 'hidden'}}>{children}</div>
    </div>
  );
};

/** Caption box, as in a comic. */
export const Note: React.FC<{children: React.ReactNode; at?: number; x: number; y: number; size?: number; bg?: string; color?: string; rot?: number}> = ({children, at = 0, x, y, size = 46, bg = C.yellow, color = C.ink, rot = -2}) => {
  const s = pop(useStep(), at);
  if (!s) return null;
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `scale(${s}) rotate(${rot}deg)`, background: bg, color, fontFamily: theme.fontSans, fontWeight: 800, fontSize: size, lineHeight: 1.15, padding: '14px 28px', border: `7px solid ${C.ink}`, boxShadow: `10px 10px 0 ${C.ink}`, whiteSpace: 'nowrap'}}>{children}</div>
  );
};

/** Speech balloon with its tail at the lower left. */
export const Balloon: React.FC<{x: number; y: number; w: number; h: number; at?: number; children: React.ReactNode; size?: number; flip?: boolean}> = ({x, y, w, h, at = 0, children, size = 84, flip}) => {
  const s = pop(useStep(), at);
  if (!s) return null;
  const body = `M${w * 0.5} 0 C${w * 0.95} 0 ${w} ${h * 0.2} ${w} ${h * 0.5} C${w} ${h * 0.85} ${w * 0.9} ${h} ${w * 0.5} ${h} L${w * 0.3} ${h} L${w * 0.12} ${h + 110} L${w * 0.17} ${h * 0.95} C${w * 0.03} ${h * 0.88} 0 ${h * 0.75} 0 ${h * 0.5} C0 ${h * 0.15} ${w * 0.08} 0 ${w * 0.5} 0 Z`;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, transform: `scale(${s})`, transformOrigin: flip ? '85% 110%' : '15% 110%'}}>
      <svg width={w} height={h} style={{position: 'absolute', overflow: 'visible', transform: flip ? 'scaleX(-1)' : undefined}}>
        <path d={body} fill={C.cyan} transform="translate(-14 10)" />
        <path d={body} fill={C.magenta} transform="translate(14 14)" />
        <path d={body} fill={C.paper} stroke={C.ink} strokeWidth="12" strokeLinejoin="round" />
      </svg>
      <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: C.ink, fontFamily: theme.fontSans, fontWeight: 900, fontSize: size, lineHeight: 1.08, letterSpacing: -2, padding: '0 60px'}}><div>{children}</div></div>
    </div>
  );
};

/** Solid ground with dots in one or two corners. */
export const Ground: React.FC<{bg: string; dots: string; dots2?: string; children?: React.ReactNode}> = ({bg, dots, dots2, children}) => (
  <AbsoluteFill style={{background: bg, overflow: 'hidden'}}>
    <Halftone color={dots} angle={35} />
    {dots2 && <Halftone color={dots2} angle={215} reach={55} />}
    {children}
  </AbsoluteFill>
);

/** Centred stack for the big words. Leaves the caption strip at the bottom free. */
export const Stack: React.FC<{children: React.ReactNode; gap?: number; hit?: number}> = ({children, gap = 20, hit}) => {
  const f = useStep();
  return <AbsoluteFill style={{height: 950, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap, transform: hit === undefined ? undefined : shake(f, hit)}}>{children}</AbsoluteFill>;
};

/** Two frames of flat colour on a hit. */
export const Flash: React.FC<{at: number; color?: string}> = ({at, color = C.paper}) => {
  const f = useStep();
  return f >= at && f < at + 3 ? <AbsoluteFill style={{background: color}} /> : null;
};

/** Hard cuts: each entry is [start second, end second, picture]. */
export const Cuts: React.FC<{cuts: [number, number, React.ReactNode][]}> = ({cuts}) => (
  <>
    {cuts.map(([a, b, node]) => (
      <Sequence key={a} from={Math.round(a * 30)} durationInFrames={Math.round((b - a) * 30)}>{node}</Sequence>
    ))}
  </>
);
