import React from 'react';
import {useCurrentFrame} from 'remotion';
import {BUDGET_MS} from '../data/demo';
import {theme} from '../theme';
import {noise} from '../util';

const frameMs = (i: number) => {
  const n = noise(i, 7);
  if (n > 0.93) return 38 + noise(i, 9) * 90;
  return 9 + noise(i, 3) * 8;
};

/** Scrolling profiler-style frame-time strip with a budget line. */
export const Profiler: React.FC<{width: number; height: number}> = ({width, height}) => {
  const f = useCurrentFrame();
  const barW = 10;
  const count = Math.ceil(width / barW) + 2;
  const offset = Math.floor(f * 0.5);
  const maxMs = 130;
  const y = (ms: number) => height - (ms / maxMs) * (height - 20);
  return (
    <svg width={width} height={height} style={{display: 'block'}}>
      <rect width={width} height={height} fill={theme.bg} />
      {[0, 16.7, 50, 100].map((v) => (
        <line key={v} x1="0" x2={width} y1={y(v)} y2={y(v)} stroke={theme.line} strokeWidth="1" />
      ))}
      {Array.from({length: count}).map((_, k) => {
        const ms = frameMs(k + offset);
        const over = ms > BUDGET_MS;
        return <rect key={k} x={k * barW} y={y(ms)} width={barW - 2} height={height - y(ms)} fill={over ? theme.hot : '#4B5E78'} />;
      })}
      <line x1="0" x2={width} y1={y(BUDGET_MS)} y2={y(BUDGET_MS)} stroke={theme.ink} strokeWidth="2" strokeDasharray="10 8" />
      <text x="16" y={y(BUDGET_MS) - 10} fill={theme.ink} fontSize="22" fontFamily={theme.fontMono}>16.7 ms budget</text>
    </svg>
  );
};
