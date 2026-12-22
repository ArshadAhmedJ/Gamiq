import React from 'react';
import {AbsoluteFill, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Fade} from '../components/Fade';
import {theme} from '../theme';
import {prog} from '../util';

const Kicker: React.FC<{children: React.ReactNode; color: string}> = ({children, color}) => (
  <div style={{fontSize: 30, letterSpacing: 0, color, fontWeight: 800}}>{children}</div>
);

const Chip: React.FC<{children: React.ReactNode; color: string; at: number}> = ({children, color, at}) => {
  const f = useCurrentFrame();
  return (
    <span style={{display: 'inline-block', opacity: prog(f, at, 12), padding: '10px 26px', borderRadius: 40, border: `3px solid ${color}`, color: theme.ink, fontSize: 36, fontWeight: 700, fontFamily: theme.fontSans}}>{children}</span>
  );
};

// Axis for the 95% CI of the change in over-budget share, in percentage points.
const AX0 = 260;
const AXW = 1400;
const MIN = -8;
const MAX = 2;
const xOf = (v: number) => AX0 + ((v - MIN) / (MAX - MIN)) * AXW;

const Real: React.FC = () => {
  const f = useCurrentFrame();
  const p = prog(f, 50, 40);
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <div style={{position: 'absolute', left: 120, top: 70, opacity: prog(f, 0, 15)}}>
        <Kicker color={theme.ok}>Real, not luck</Kicker>
        <div style={{fontSize: 120, fontWeight: 800, color: theme.ink, lineHeight: 1.05, marginTop: 8, letterSpacing: -2}}>Real improvement</div>
        <div style={{fontSize: 40, color: theme.muted, fontFamily: theme.fontMono, marginTop: 18, opacity: prog(f, 15, 15)}}>
          over-budget frames <b style={{color: theme.hot}}>5.8%</b> → <b style={{color: theme.ok}}>0.0%</b> (-5.8 pts, 95% CI -6.8 to -4.7)
        </div>
        <div style={{marginTop: 26, display: 'flex', gap: 18}}>
          <Chip color={theme.ok} at={30}>Bridge · build 512</Chip>
          <Chip color={theme.warn} at={40}>First seen in build 500</Chip>
        </div>
      </div>
      <svg width="1920" height="1080" style={{position: 'absolute', left: 0, top: 0}}>
        <line x1={AX0} x2={AX0 + AXW} y1={640} y2={640} stroke={theme.line} strokeWidth="3" />
        {[-8, -6, -4, -2, 0, 2].map((t) => (
          <g key={t}>
            <line x1={xOf(t)} x2={xOf(t)} y1={630} y2={650} stroke={theme.subtle} strokeWidth="3" />
            <text x={xOf(t)} y={690} textAnchor="middle" fontSize="28" fill={theme.subtle} fontFamily={theme.fontMono}>{t}</text>
          </g>
        ))}
        <line x1={xOf(0)} x2={xOf(0)} y1={520} y2={640} stroke={theme.hot} strokeWidth="4" strokeDasharray="10 8" />
        <text x={xOf(0)} y={500} textAnchor="middle" fontSize="30" fill={theme.hot} fontFamily={theme.fontSans}>no change</text>
        <rect x={xOf(-6.8)} y={590} width={(xOf(-4.7) - xOf(-6.8)) * p} height={34} rx={8} fill={theme.ok} opacity={0.85} />
        <circle cx={xOf(-5.8)} cy={607} r={14 * p} fill={theme.ink} />
        <text x={xOf(-5.8)} y={560} textAnchor="middle" fontSize="32" fill={theme.ink} fontWeight="700" fontFamily={theme.fontMono} opacity={p}>-5.8 pts</text>
        <text x={AX0 + AXW / 2} y={750} textAnchor="middle" fontSize="30" fill={theme.muted} fontFamily={theme.fontSans}>change in over-budget frame share, percentage points · 95% CI excludes 0</text>
      </svg>
    </AbsoluteFill>
  );
};

const Cell: React.FC<{build: number; label: string; color: string; at: number; note: string}> = ({build, label, color, at, note}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - at, fps, config: {damping: 14}});
  return (
    <div style={{opacity: Math.min(1, s), transform: `translateY(${(1 - s) * 30}px)`, width: 380, background: theme.panel, border: `4px solid ${color}`, borderRadius: 20, padding: '24px 30px'}}>
      <div style={{fontSize: 30, color: theme.muted}}>Build</div>
      <div style={{fontSize: 100, fontWeight: 800, color: theme.ink, fontFamily: theme.fontMono, lineHeight: 1}}>{build}</div>
      <div style={{fontSize: 40, fontWeight: 800, color, marginTop: 10}}>{label}</div>
      <div style={{fontSize: 28, color: theme.muted, marginTop: 6}}>{note}</div>
    </div>
  );
};

const Keeps: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const issue = spring({frame: f - 80, fps, config: {damping: 14}});
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <div style={{position: 'absolute', left: 120, top: 70, opacity: prog(f, 0, 15)}}>
        <Kicker color={theme.hot}>Later builds</Kicker>
        <div style={{fontSize: 120, fontWeight: 800, color: theme.ink, lineHeight: 1.05, marginTop: 8, letterSpacing: -2}}>Keeps it fixed</div>
      </div>
      <div style={{position: 'absolute', left: 120, top: 400, display: 'flex', alignItems: 'center', gap: 40}}>
        <Cell build={512} label="Proven fixed" color={theme.ok} at={10} note="Bridge · 0.0% over budget" />
        <div style={{fontSize: 70, color: theme.hot, opacity: prog(f, 40, 15)}}>→</div>
        <div style={{opacity: f > 50 ? 1 : 0}}>
          <Cell build={519} label={f > 75 ? 'Regressed' : 'Spikes at the Bridge'} color={f > 75 ? theme.hot : theme.warn} at={50} note="spikes 22–31 ms" />
        </div>
      </div>
      <div style={{position: 'absolute', left: 1130, top: 400, width: 680, opacity: Math.min(1, issue), transform: `translateX(${(1 - issue) * 60}px)`, background: '#fff', color: '#172B4D', borderRadius: 14, padding: '28px 32px', boxShadow: '0 16px 40px rgba(0,0,0,0.5)'}}>
        <div style={{fontSize: 26, color: '#5E6C84'}}>GAME-12 · Bug</div>
        <div style={{fontSize: 42, fontWeight: 700, marginTop: 10}}>Bridge stutter</div>
        <div style={{display: 'flex', gap: 14, marginTop: 20, flexWrap: 'wrap'}}>
          <span style={{background: '#FFEBE6', color: '#BF2600', padding: '8px 18px', borderRadius: 6, fontSize: 30, fontWeight: 700}}>Reopened</span>
          <span style={{background: '#DFE1E6', color: '#42526E', padding: '8px 18px', borderRadius: 6, fontSize: 30, fontFamily: theme.fontMono}}>hitch-regressed</span>
        </div>
        <div style={{fontSize: 26, color: '#5E6C84', marginTop: 18}}>Done → reopened by Gamiq with the evidence</div>
      </div>
    </AbsoluteFill>
  );
};

export const BeatProof: React.FC<{dur: number}> = ({dur}) => {
  const half = Math.round(dur / 2);
  return (
    <AbsoluteFill style={{background: theme.bg}}>
      <Sequence durationInFrames={half}><Fade dur={half} inF={10} outF={10}><Real /></Fade></Sequence>
      <Sequence from={half} durationInFrames={dur - half}><Fade dur={dur - half} inF={10} outF={12}><Keeps /></Fade></Sequence>
    </AbsoluteFill>
  );
};
