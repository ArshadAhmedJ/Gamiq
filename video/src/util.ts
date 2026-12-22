import {Easing, interpolate} from 'remotion';

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
export const easeOut = Easing.out(Easing.cubic);

/** 0..1 progress between two frames with ease-out. */
export const prog = (frame: number, start: number, dur: number) =>
  interpolate(frame, [start, start + dur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: easeOut,
  });

/** Deterministic hash noise in [0,1). */
export const noise = (i: number, salt = 0) => {
  let t = (i * 374761393 + salt * 668265263) | 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177);
  t = t ^ (t >>> 16);
  return (t >>> 0) / 4294967296;
};
