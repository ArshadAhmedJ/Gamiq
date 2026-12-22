import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {Burst, Cuts, Flash, Ground, Ink, Note, Panel, SpeedLines, Stack} from '../components/Comic';
import {Fade} from '../components/Fade';
import {HarborMap} from '../components/HarborMap';
import {Shots} from '../components/Shots';
import {SLOTS, sec} from '../data/timing';
import {theme} from '../theme';

const C = theme.comic;

const Tunnel: React.FC = () => (
  <Ground bg={C.night} dots={theme.warn}>
    <Panel x={90} y={60} w={1740} h={560} bg={theme.map.land} rot={1}><HarborMap width={1740} height={560} camera={{cx: 1600, cy: 900, scale: 2}} pathsAt={-60} spots={{C: {appearAt: -30, state: 'unvisited', labelAbove: true}}} /></Panel>
    <div style={{position: 'absolute', top: 690, width: '100%', display: 'flex', justifyContent: 'center'}}><Ink size={145}>Nobody went back there.</Ink></div>
  </Ground>
);

const Easy: React.FC = () => (
  <Ground bg={C.cyan} dots={C.paper} dots2={C.violet}>
    <Stack gap={30}>
      <Ink size={190}>Easy to call that</Ink>
      <Ink size={300} at={21} color={C.yellow} rot={2}>a pass.</Ink>
    </Stack>
  </Ground>
);

const NotChecked: React.FC = () => (
  <Ground bg={C.ink} dots={theme.warn}>
    <SpeedLines color={C.paper} />
    <Burst color={theme.warn} salt={11} />
    <Stack hit={0}><Ink size={250}>Not checked.</Ink></Stack>
    <Note x={130} y={60} size={48}>Gamiq calls it what it is</Note>
    <Flash at={0} />
  </Ground>
);

const NoNews: React.FC = () => (
  <Ground bg={C.magenta} dots={C.violet} dots2={C.yellow}>
    <Stack gap={30}>
      <Ink size={260}>No news</Ink>
      <Ink size={190} at={18} gap={6} color={C.yellow} rot={2}>is not good news.</Ink>
    </Stack>
  </Ground>
);

const Open: React.FC = () => (
  <Ground bg={C.night} dots={theme.warn}>
    <Stack gap={30}>
      <Ink size={200}>So the bug</Ink>
      <Ink size={270} at={15} color={theme.warn}>stays open.</Ink>
    </Stack>
  </Ground>
);

const Scene: React.FC = () => (
  <Cuts cuts={[[0, 2.8, <Tunnel key="1" />], [2.8, 5.2, <Easy key="2" />], [5.2, 7.8, <NotChecked key="3" />], [7.8, 10.6, <NoNews key="4" />], [10.6, 13, <Open key="5" />]]} />
);

export const Beat5: React.FC = () => {
  const s = SLOTS.beat5;
  const rest = sec(25) - s.dur;
  return (
    <AbsoluteFill style={{background: theme.bg}}>
      <Sequence durationInFrames={s.dur}>
        <Fade dur={s.dur} inF={1} outF={1}>
          <Shots dur={s.dur} shots={[{img: 'tunnel', t: 0, click: [182, 580], zoom: [480, 590, 1.5]}, {img: 'tunnel-refused', t: 5, zoom: [480, 580, 1.85]}]} />
        </Fade>
      </Sequence>
      <Sequence from={s.dur} durationInFrames={rest}><Scene /></Sequence>
    </AbsoluteFill>
  );
};
