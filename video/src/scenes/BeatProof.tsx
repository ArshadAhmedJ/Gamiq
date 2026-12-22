import React from 'react';
import {Burst, Cuts, Flash, Ground, Ink, Note, Panel, SpeedLines, Stack} from '../components/Comic';
import {theme} from '../theme';

const C = theme.comic;

const Down: React.FC = () => (
  <Ground bg={C.night} dots={theme.hot} dots2={theme.ok}>
    <div style={{position: 'absolute', left: 110, top: 60}}><Ink size={120}>Slow frames, from almost</Ink></div>
    <div style={{position: 'absolute', left: 150, top: 250}}><Ink size={400} at={12} color={theme.hot}>5.8%</Ink></div>
    <div style={{position: 'absolute', left: 1080, top: 560}}><Ink size={120} at={60}>down to</Ink></div>
    <Note x={170} y={740} at={30} size={40} bg={C.paper}>bridge, before build 512</Note>
  </Ground>
);

const Zero: React.FC = () => (
  <Ground bg={C.night} dots={theme.ok}>
    <SpeedLines color={C.paper} />
    <Burst color={theme.ok} salt={8} />
    <Stack hit={0}><Ink size={420}>Zero.</Ink></Stack>
    <Note x={440} y={830} at={12} size={40} bg={C.paper} rot={0}>5.8% → 0.0% · change -5.8 pts, 95% CI -6.8 to -4.7</Note>
    <Flash at={0} />
  </Ground>
);

const Reopens: React.FC = () => (
  <Ground bg={C.yellow} dots={theme.hot} dots2={C.cyan}>
    <div style={{position: 'absolute', left: 100, top: 60}}><Ink size={150}>If it ever comes back,</Ink></div>
    <Panel x={150} y={330} w={760} h={460} at={24} bg="#fff" rot={-2}>
      <div style={{padding: '36px 44px', fontFamily: theme.fontSans, color: '#172B4D'}}>
        <div style={{fontSize: 40, color: '#5E6C84'}}>GAME-12 · Bug</div>
        <div style={{fontSize: 78, fontWeight: 800, marginTop: 8}}>Bridge stutter</div>
        <div style={{display: 'inline-block', background: theme.hot, color: '#fff', fontSize: 60, fontWeight: 800, padding: '10px 28px', marginTop: 34}}>Reopened</div>
      </div>
    </Panel>
    <div style={{position: 'absolute', left: 1000, top: 370}}>
      <Ink size={170} at={36} color={C.paper}>the same</Ink>
      <Ink size={170} at={48} color={C.paper}>bug</Ink>
      <Ink size={190} at={54} color={theme.hot}>reopens.</Ink>
    </div>
  </Ground>
);

export const BeatProof: React.FC<{dur: number}> = ({dur}) => (
  <Cuts cuts={[[0, 3, <Down key="1" />], [3, 5.4, <Zero key="2" />], [5.4, dur / 30, <Reopens key="3" />]]} />
);
