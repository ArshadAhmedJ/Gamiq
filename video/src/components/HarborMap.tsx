import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {HOTSPOTS, LANDMARKS} from '../data/demo';
import {theme} from '../theme';
import {prog} from '../util';

export type SpotState = 'hot' | 'fixed' | 'unvisited';
export type SpotCfg = {appearAt: number; state?: SpotState; showStats?: boolean; labelAbove?: boolean};
export type Camera = {cx: number; cy: number; scale: number};

const PATHS = [
  'M300 980 C 380 760, 420 520, 500 340',
  'M500 340 C 700 300, 850 420, 1000 600',
  'M1000 600 C 1250 640, 1500 760, 1660 920',
  'M1660 920 C 1760 700, 1820 380, 1860 160',
];

/** Stylised Harbor District. Hotspots sit on the shared demo-world landmarks. */
export const HarborMap: React.FC<{
  width: number;
  height: number;
  spots: Partial<Record<'A' | 'B' | 'C', SpotCfg>>;
  camera?: Camera;
  pathsAt?: number;
}> = ({width, height, spots, camera = {cx: 1000, cy: 600, scale: 1}, pathsAt = 0}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const vbw = 2000 / camera.scale;
  const vbh = 1200 / camera.scale;
  const vx = Math.min(2000 - vbw, Math.max(0, camera.cx - vbw / 2));
  const vy = Math.min(1200 - vbh, Math.max(0, camera.cy - vbh / 2));
  const pathP = prog(f, pathsAt, 60);
  const colorOf = (s: SpotState) => (s === 'fixed' ? theme.ok : s === 'unvisited' ? theme.warn : theme.hot);

  return (
    <svg width={width} height={height} viewBox={`${vx} ${vy} ${vbw} ${vbh}`} style={{display: 'block', fontFamily: theme.fontSans}}>
      <rect x="0" y="0" width="2000" height="1200" fill={theme.map.land} />
      {Array.from({length: 21}).map((_, i) => (
        <line key={'gx' + i} x1={i * 100} y1="0" x2={i * 100} y2="1200" stroke={theme.map.grid} strokeWidth="2" />
      ))}
      {Array.from({length: 13}).map((_, i) => (
        <line key={'gy' + i} x1="0" y1={i * 100} x2="2000" y2={i * 100} stroke={theme.map.grid} strokeWidth="2" />
      ))}
      <path d="M940 0 C 1010 300, 900 700, 1000 1200 L1060 1200 C 960 700, 1070 300, 1000 0 Z" fill={theme.map.water} />
      <path d="M940 0 C 1010 300, 900 700, 1000 1200" fill="none" stroke={theme.map.shore} strokeWidth="4" />
      {[[420, 160], [560, 190], [380, 420], [620, 460], [1250, 200], [1400, 360], [1180, 820], [1450, 1000], [200, 640], [740, 880]].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width={110 + (i % 3) * 30} height={80 + (i % 2) * 40} rx="8" fill={theme.map.block} stroke={theme.map.blockEdge} strokeWidth="3" />
      ))}
      {PATHS.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={theme.map.path} strokeWidth="16" strokeLinecap="round" strokeDasharray="1600" strokeDashoffset={1600 * (1 - pathP)} />
      ))}
      <rect x="930" y="570" width="140" height="60" rx="6" fill={theme.map.bridge} />
      {LANDMARKS.map((l) => (
        <g key={l.name} opacity={pathP}>
          <circle cx={l.u} cy={l.v} r="16" fill={theme.map.path} />
          <text x={l.u} y={l.v + 56} textAnchor="middle" fontSize="34" fill={theme.muted}>{l.name}</text>
        </g>
      ))}
      {HOTSPOTS.map((h) => {
        const cfg = spots[h.id];
        if (!cfg) return null;
        const local = f - cfg.appearAt;
        if (local < 0) return null;
        const s = spring({frame: local, fps, config: {damping: 12, stiffness: 110}});
        const state = cfg.state ?? 'hot';
        const col = colorOf(state);
        const pulse = (local % 60) / 60;
        const R = 120;
        return (
          <g key={h.id}>
            {state !== 'fixed' && (
              <circle cx={h.u} cy={h.v} r={R * (1 + pulse * 0.8)} fill="none" stroke={col} strokeWidth="5" opacity={(1 - pulse) * 0.7} />
            )}
            <circle cx={h.u} cy={h.v} r={R * s} fill={col} fillOpacity={0.28} stroke={col} strokeWidth="7" strokeDasharray={state === 'unvisited' ? '22 14' : undefined} />
            <circle cx={h.u} cy={h.v} r={14 * s} fill={col} />
            <g transform={`translate(${h.u} ${cfg.labelAbove ? h.v - R - 100 : h.v + R + 60})`} opacity={interpolate(local, [10, 24], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}>
              <rect x="-190" y="-40" width="380" height={cfg.showStats ? 100 : 62} rx="16" fill={theme.bg} stroke={col} strokeWidth="3" />
              <text x="0" y="3" textAnchor="middle" fontSize="38" fontWeight="800" fill={theme.ink}>{h.name}</text>
              {cfg.showStats && (
                <text x="0" y="46" textAnchor="middle" fontSize="30" fill={theme.muted}>{h.runs}/{h.of} runs · worst {h.worstMs} ms</text>
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
};
