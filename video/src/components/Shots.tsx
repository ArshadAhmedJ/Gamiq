import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {theme} from '../theme';
import {prog} from '../util';

/** One captured screen. `t`: start second; `click`: pointer target and `zoom`: [centre x, centre y, scale], both in screen pixels (1518x784). */
export type Shot = {img: string; t: number; click?: [number, number]; zoom?: [number, number, number]};

const [W, H] = [1518, 784];
// The capture is a little wider than 16:9, so fit the height and keep x inside.
const K = 1080 / H;
const FULL: [number, number, number] = [W / 2, H / 2, 1];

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
  const shift = (c: number, view: number, size: number) => Math.min(0, Math.max(view - size * K * s, view / 2 - c * K * s));
  const ring = shot.click ? interpolate(f, [end - 20, end - 2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 0;
  return (
    <AbsoluteFill style={{background: '#fff', overflow: 'hidden'}}>
      <div style={{position: 'absolute', width: W * K, height: 1080, transformOrigin: '0 0', transform: `translate(${shift(cx, 1920, W)}px, ${shift(cy, 1080, H)}px) scale(${s})`}}>
        {prev && <Img src={staticFile(`shots/${prev.img}.jpg`)} style={{position: 'absolute', width: '100%'}} />}
        <Img src={staticFile(`shots/${shot.img}.jpg`)} style={{position: 'absolute', width: '100%', opacity: prev ? prog(f, start, 6) : 1}} />
        {shot.click && ring > 0 && (
          <div style={{position: 'absolute', left: shot.click[0] * K - 60, top: shot.click[1] * K - 60, width: 120, height: 120, borderRadius: 60, border: `9px solid ${theme.comic.magenta}`, background: `${theme.comic.magenta}33`, opacity: 1 - ring * 0.8, transform: `scale(${0.3 + ring})`}} />
        )}
      </div>
    </AbsoluteFill>
  );
};
