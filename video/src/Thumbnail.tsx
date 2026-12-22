import React from 'react';
import {AbsoluteFill} from 'remotion';
import {HarborMap} from './components/HarborMap';
import {Wordmark} from './components/Logo';
import {theme} from './theme';

export const Thumbnail: React.FC = () => (
  <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
    <div style={{position: 'absolute', right: -60, top: 0, opacity: 0.9}}>
      <HarborMap width={760} height={720} camera={{cx: 1100, cy: 600, scale: 1.4}} pathsAt={-60} spots={{A: {appearAt: -40}, B: {appearAt: -40}, C: {appearAt: -40, state: 'unvisited'}}} />
    </div>
    <AbsoluteFill style={{background: `linear-gradient(90deg, ${theme.bg} 55%, transparent 90%)`}} />
    <div style={{position: 'absolute', left: 60, top: 60}}><Wordmark size={44} /></div>
    <div style={{position: 'absolute', left: 60, top: 230}}>
      <div style={{fontSize: 112, fontWeight: 800, color: theme.ink, lineHeight: 1, letterSpacing: -3}}>Every frame</div>
      <div style={{fontSize: 112, fontWeight: 800, color: theme.accent, lineHeight: 1, letterSpacing: -3}}>tells a story.</div>
      <div style={{fontSize: 40, color: theme.muted, marginTop: 28, maxWidth: 600, lineHeight: 1.25}}>Find every hitch. Prove every fix.</div>
    </div>
  </AbsoluteFill>
);
