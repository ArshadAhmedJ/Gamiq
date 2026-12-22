import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {theme} from '../theme';
import {prog} from '../util';

/** One captured screen. `t`: start second; `click`: pointer target and `zoom`: [centre x, centre y, scale], both in 1280x720 screen units. */
export type Shot = {img: string; t: number; click?: [number, number]; zoom?: [number, number, number]};

const K = 1920 / 1280;
const FULL: [number, number, number] = [640, 360, 1];

export const Shots: React.FC<{shots: Shot[]; dur: number}> = ({shots, dur}) => {
  const f = useCurrentFrame();
  const i = shots.filter((s) => f >= s.t * 30).length - 1;
  const [shot, prev] = [shots[i], shots[i - 1]];
  const start = shot.t * 30;
  const end = i + 1 < shots.length ? shots[i + 1].t * 30 : dur;
  const p = prog(f, start, 24);
  const [from, to] = [prev?.zoom ?? FULL, shot.zoom ?? FULL];
  const [cx, cy, s] = to.map((v, n) => from[n] + (v - from[n]) * p);
  // Keep the zoomed screen covering the whole frame.
  const shift = (c: number, size: number) => Math.min(0, Math.max(size - size * s, size / 2 - c * K * s));
  const lastClick = shots.slice(0, i).reverse().find((x) => x.click)?.click ?? [900, 560];
  const m = shot.click ? prog(f, end - 50, 34) : 0;
  const [px, py] = shot.click ? lastClick.map((v, n) => v + (shot.click![n] - v) * m) : lastClick;
  const ring = shot.click ? interpolate(f, [end - 12, end], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 0;
  return (
    <AbsoluteFill style={{background: theme.bg, overflow: 'hidden'}}>
      <div style={{position: 'absolute', width: 1920, height: 1080, transformOrigin: '0 0', transform: `translate(${shift(cx, 1920)}px, ${shift(cy, 1080)}px) scale(${s})`}}>
        {prev && <Img src={staticFile(`shots/${prev.img}.png`)} style={{position: 'absolute', width: '100%'}} />}
        <Img src={staticFile(`shots/${shot.img}.png`)} style={{position: 'absolute', width: '100%', opacity: prev ? prog(f, start, 8) : 1}} />
        {shot.click && (
          <div style={{position: 'absolute', left: px * K, top: py * K}}>
            <div style={{position: 'absolute', left: -40, top: -40, width: 80, height: 80, borderRadius: 40, border: `5px solid ${theme.ink}`, opacity: ring ? 1 - ring : 0, transform: `scale(${0.3 + ring})`}} />
            <svg width="40" height="48" viewBox="0 0 20 24" style={{position: 'absolute', left: -2, top: -2}}><path d="M2 2v17l4.5-4 3 7 3-1.300-3-6.700H16z" fill="#fff" stroke="#050505" strokeWidth="1.500" /></svg>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
