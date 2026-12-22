import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {Counter} from './components/Counter';
import {Fade} from './components/Fade';
import {HarborMap} from './components/HarborMap';
import {Wordmark} from './components/Logo';
import {TitleCard} from './components/TitleCard';
import {sec} from './data/timing';
import {theme} from './theme';
import {prog} from './util';
import {useCurrentFrame} from 'remotion';

const Hook: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans, alignItems: 'center', justifyContent: 'center'}}>
      <div style={{fontSize: 130, fontWeight: 900, color: theme.ink, textAlign: 'center', lineHeight: 1.1, opacity: prog(f, 0, 15)}}>“laggy near<br />the bridge??”</div>
      <div style={{fontSize: 48, color: theme.muted, marginTop: 40, opacity: prog(f, 40, 20)}}>10 testers. 40-minute captures. No proof.</div>
    </AbsoluteFill>
  );
};

const MapScene: React.FC = () => (
  <AbsoluteFill style={{background: theme.bg, alignItems: 'center', justifyContent: 'center', fontFamily: theme.fontSans}}>
    <HarborMap width={1500} height={900} pathsAt={0} spots={{A: {appearAt: 20}, B: {appearAt: 50}, C: {appearAt: 80}}} />
    <div style={{position: 'absolute', top: 40, left: 80, fontSize: 54, fontWeight: 800, color: theme.ink}}>
      <Counter to={3} start={90} dur={20} /> hotspots · <Counter to={3} start={100} dur={20} /> bugs
    </div>
  </AbsoluteFill>
);

const End: React.FC = () => (
  <AbsoluteFill style={{background: theme.bg, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 30, fontFamily: theme.fontSans}}>
    <Wordmark size={110} />
    <div style={{fontSize: 46, color: theme.muted}}>{theme.tagline}</div>
    <div style={{fontSize: 34, color: theme.subtle}}>Codegeist 2026 · Built on Forge</div>
  </AbsoluteFill>
);

const seg = (from: number, dur: number, el: React.ReactNode) => (
  <Sequence from={sec(from)} durationInFrames={sec(dur)}><Fade dur={sec(dur)} inF={8} outF={8}>{el}</Fade></Sequence>
);

export const GamiqTeaser: React.FC = () => (
  <AbsoluteFill style={{background: theme.bg}}>
    {seg(0, 4.5, <Hook />)}
    {seg(4.5, 5, <MapScene />)}
    {seg(9.5, 3.5, <TitleCard kicker="WORKFLOW VALIDATOR" title="Done transition blocked" titleSize={124} tone="hot" sub="Evidence required: no capture has revisited this area." />)}
    {seg(13, 3.5, <TitleCard kicker="BUILD 512" title="Proven fixed" titleSize={170} tone="ok" sub="re-visited ~2,340 played frames (78 sampled), 0 over budget" />)}
    {seg(16.5, 3.5, <End />)}
  </AbsoluteFill>
);
