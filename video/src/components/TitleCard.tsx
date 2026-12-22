import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {theme} from '../theme';

type Tone = 'hot' | 'ok' | 'warn' | 'jira';

export const TitleCard: React.FC<{
  kicker: string;
  title: string;
  sub?: string;
  titleSize?: number;
  tone: Tone;
  children?: React.ReactNode;
}> = ({kicker, title, sub, tone, titleSize = 190, children}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const color = theme[tone];
  const s = spring({frame: f, fps, config: {damping: 14, stiffness: 120}});
  const flash = Math.max(0, 1 - f / 14);
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans, alignItems: 'center', justifyContent: 'center'}}>
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 45%, ${color}33, transparent 60%)`}} />
      <AbsoluteFill style={{background: color, opacity: flash * 0.35}} />
      <div style={{textAlign: 'center', transform: `scale(${0.85 + 0.15 * s})`, opacity: Math.min(1, s * 1.5)}}>
        <div style={{fontSize: 34, letterSpacing: 0, color, fontWeight: 800, marginBottom: 20}}>{kicker}</div>
        <div style={{fontSize: titleSize, lineHeight: 1, fontWeight: 900, color: theme.ink, letterSpacing: -4}}>{title}</div>
        {sub && <div style={{fontSize: 52, color: theme.muted, marginTop: 36, maxWidth: 1500, lineHeight: 1.3}}>{sub}</div>}
        {children}
      </div>
    </AbsoluteFill>
  );
};
