import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Profiler} from '../components/Profiler';
import {Wordmark} from '../components/Logo';
import {theme} from '../theme';
import {prog} from '../util';

const REPORTS = [
  {t: 'laggy near the bridge??', x: 90, y: 0, r: -3, at: 150},
  {t: 'stutters by the river idk', x: 520, y: 70, r: 2, at: 210},
  {t: 'frame drops around the bridge?', x: 120, y: 150, r: 1.5, at: 270},
  {t: 'fps tanks somewhere mid-map', x: 600, y: 215, r: -2, at: 330},
  {t: 'seemed fine this time', x: 300, y: 285, r: 2.5, at: 400},
];

export const Beat1: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const introOut = interpolate(f, [40, 70], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const bugIn = spring({frame: f - 450, fps, config: {damping: 14}});
  const secs = Math.floor(f * 1.6) + 180;
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <div style={{position: 'absolute', left: 80, top: 56, fontSize: 28, letterSpacing: 0, color: theme.hot, fontWeight: 800}}>The problem</div>
      <div style={{position: 'absolute', left: 80, top: 105, width: 1760, borderRadius: 18, overflow: 'hidden', border: `2px solid ${theme.line}`}}>
        <div style={{background: theme.panel, color: theme.muted, fontSize: 24, padding: '12px 22px', fontFamily: theme.fontMono, display: 'flex', justifyContent: 'space-between'}}>
          <span>capture_0417.csv · frame time</span>
          <span>{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')} / 40:00</span>
        </div>
        <Profiler width={1760} height={360} />
      </div>
      <div style={{position: 'absolute', left: 80, top: 535}}>
        {REPORTS.map((r) => {
          const p = prog(f, r.at, 14);
          return (
            <div
              key={r.t}
              style={{
                position: 'absolute', left: r.x, top: r.y, whiteSpace: 'nowrap',
                opacity: p, transform: `translateY(${(1 - p) * 24}px) rotate(${r.r}deg)`,
                background: '#F2E27A', color: '#2B2500', fontSize: 34, fontWeight: 700,
                padding: '12px 22px', borderRadius: 8, boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
              }}
            >
              “{r.t}”
            </div>
          );
        })}
      </div>
      <div
        style={{
          position: 'absolute', right: 80, top: 600, width: 640, opacity: Math.min(1, bugIn), transform: `translateY(${(1 - bugIn) * 40}px)`,
          background: '#fff', color: '#172B4D', borderRadius: 14, padding: '24px 28px', boxShadow: '0 16px 40px rgba(0,0,0,0.5)',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12, fontSize: 24, color: '#5E6C84'}}>
          <span style={{width: 22, height: 22, borderRadius: 4, background: '#E5493A', display: 'inline-block'}} /> QA-482 · Bug
        </div>
        <div style={{fontSize: 40, fontWeight: 700, marginTop: 12}}>laggy near the bridge??</div>
        <div style={{fontSize: 26, color: '#5E6C84', marginTop: 12}}>Reporter: tester 7 · duplicates: 9 · evidence: none</div>
      </div>
      <AbsoluteFill style={{background: theme.bg, opacity: introOut, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 24, pointerEvents: 'none'}}>
        <div style={{transform: `scale(${0.9 + 0.1 * prog(f, 0, 25)})`, opacity: prog(f, 0, 20)}}><Wordmark size={110} /></div>
        <div style={{fontSize: 40, color: theme.muted, opacity: prog(f, 15, 20)}}>{theme.tagline}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
