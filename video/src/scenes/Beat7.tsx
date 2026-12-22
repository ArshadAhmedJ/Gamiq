import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Counter} from '../components/Counter';
import {Wordmark} from '../components/Logo';
import {theme} from '../theme';
import {prog} from '../util';

const Big: React.FC<{to: number; label: string; color: string; at: number}> = ({to, label, color, at}) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 15);
  return (
    <div style={{textAlign: 'center', opacity: p, transform: `translateY(${(1 - p) * 30}px)`, width: 520}}>
      <div style={{fontSize: 260, fontWeight: 900, color, lineHeight: 1}}><Counter to={to} start={at} dur={30} /></div>
      <div style={{fontSize: 46, color: theme.ink, marginTop: 10}}>{label}</div>
    </div>
  );
};

export const Beat7: React.FC = () => {
  const f = useCurrentFrame();
  const outro = prog(f, 420, 30);
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <div style={{opacity: 1 - outro, position: 'absolute', inset: 0}}>
        <div style={{position: 'absolute', top: 150, width: '100%', display: 'flex', justifyContent: 'center', gap: 60}}>
          <Big to={3} label="hotspots" color={theme.ink} at={20} />
          <Big to={1} label="proven fixed" color={theme.ok} at={60} />
          <Big to={0} label="closed without evidence" color={theme.ink} at={100} />
        </div>
        <div style={{position: 'absolute', top: 620, width: '100%', textAlign: 'center', opacity: prog(f, 200, 20)}}>
          <div style={{fontSize: 30, letterSpacing: 0, color: theme.subtle, fontWeight: 800, marginBottom: 24}}>Next</div>
          {['Memory and streaming spikes', 'Load times per area', 'Crash positions'].map((t, i) => (
            <span key={t} style={{display: 'inline-block', margin: '0 12px', padding: '14px 30px', borderRadius: 40, border: `3px solid ${theme.line}`, fontSize: 40, color: theme.ink, opacity: prog(f, 220 + i * 20, 15)}}>{t}</span>
          ))}
        </div>
      </div>
      <AbsoluteFill style={{opacity: outro, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 30}}>
        <Wordmark size={120} />
        <div style={{fontSize: 44, color: theme.muted}}>{theme.tagline}</div>
        <div style={{fontSize: 32, color: theme.subtle, marginTop: 30, letterSpacing: 2}}>Codegeist 2026 · Apps for Software Teams</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
