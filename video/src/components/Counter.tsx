import React from 'react';
import {useCurrentFrame} from 'remotion';
import {prog} from '../util';

/** Ticks from 0 to `to` between `start` and `start + dur` (local frames). */
export const Counter: React.FC<{to: number; start?: number; dur?: number; decimals?: number}> = ({
  to,
  start = 0,
  dur = 45,
  decimals = 0,
}) => {
  const f = useCurrentFrame();
  const v = to * prog(f, start, dur);
  return <>{v.toLocaleString('en-US', {minimumFractionDigits: decimals, maximumFractionDigits: decimals})}</>;
};
