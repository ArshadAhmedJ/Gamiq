import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {Burst, Cuts, Flash, Ground, Ink, Note, Panel, SpeedLines, Stack} from '../components/Comic';
import {Fade} from '../components/Fade';
import {HarborMap} from '../components/HarborMap';
import {Wordmark} from '../components/Logo';
import {Shots} from '../components/Shots';
import {SLOTS} from '../data/timing';
import {theme} from '../theme';

const C = theme.comic;

const ThisIs: React.FC = () => (
  <Ground bg={C.magenta} dots={C.violet} dots2={C.yellow}>
    <SpeedLines color={C.ink} opacity={0.6} />
    <div style={{position: 'absolute', left: 330, top: 70}}><Ink size={190}>This is</Ink></div>
    <Panel x={330} y={340} w={1260} h={430} at={12} bg={theme.bg} rot={-3}>
      <div style={{height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Wordmark size={210} /></div>
    </Panel>
    <Flash at={12} />
  </Ground>
);

const Records: React.FC = () => (
  <Ground bg={C.night} dots={C.cyan} dots2={C.violet}>
    <Panel x={1010} y={80} w={830} h={790} bg={theme.map.land} rot={2}><HarborMap width={830} height={790} pathsAt={6} spots={{}} camera={{cx: 800, cy: 600, scale: 1.3}} /></Panel>
    <div style={{position: 'absolute', left: 90, top: 90}}>
      <Ink size={125}>Every playtest</Ink>
      <Ink size={125} at={12}>records</Ink>
      <Ink size={125} at={24} color={C.yellow}>how long</Ink>
      <Ink size={125} at={33} color={C.yellow}>each frame took</Ink>
      <Ink size={125} at={63} color={C.cyan}>and where</Ink>
      <Ink size={125} at={72} color={C.cyan}>you stood.</Ink>
    </div>
  </Ground>
);

const Grouped: React.FC = () => (
  <Ground bg={C.violet} dots={theme.hot}>
    <Panel x={80} y={70} w={1060} h={700} bg={theme.map.land} rot={-1}><HarborMap width={1060} height={700} pathsAt={-60} spots={{A: {appearAt: 12}, B: {appearAt: 27}, C: {appearAt: 42, labelAbove: true}}} /></Panel>
    <div style={{position: 'absolute', left: 1190, top: 110}}>
      <Ink size={150}>Slow</Ink>
      <Ink size={150} at={6}>frames,</Ink>
      <Ink size={150} at={24} color={C.yellow}>grouped</Ink>
      <Ink size={150} at={33} color={C.yellow}>by place.</Ink>
    </div>
    <Note x={130} y={800} at={48} size={46}>Harbor District · 40 playtests</Note>
  </Ground>
);

const Three: React.FC = () => (
  <Ground bg={C.night} dots={theme.hot}>
    <SpeedLines color={C.paper} />
    <Burst color={theme.hot} salt={4} />
    <Stack hit={0}>
      <Ink size={220}>Three hotspots.</Ink>
      <Ink size={190} at={27} color={C.yellow} rot={2}>Three Jira bugs.</Ink>
    </Stack>
    <Flash at={0} />
  </Ground>
);

export const Beat2: React.FC = () => {
  const slot = SLOTS.beat2;
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <Cuts cuts={[[0, 2.6, <ThisIs key="1" />], [2.6, 7.2, <Records key="2" />], [7.2, 10.8, <Grouped key="3" />], [10.8, slot.at / 30 + 0.4, <Three key="4" />]]} />
      <Sequence from={slot.at} durationInFrames={slot.dur}>
        <Fade dur={slot.dur} inF={1} outF={1}>
          <Shots dur={slot.dur} shots={[{img: 'load', t: 0, click: [304, 400], zoom: [720, 380, 1.35]}, {img: 'filing', t: 5, zoom: [720, 380, 1.35]}, {img: 'map', t: 7.5}, {img: 'bug', t: 14, zoom: [480, 230, 1.5]}]} />
        </Fade>
      </Sequence>
    </AbsoluteFill>
  );
};
