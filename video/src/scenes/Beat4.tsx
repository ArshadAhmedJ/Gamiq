import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {Balloon, Burst, Cuts, Flash, Ground, Ink, Note, SpeedLines, Stack} from '../components/Comic';
import {Fade} from '../components/Fade';
import {Shots} from '../components/Shots';
import {FIX_BUILD} from '../data/demo';
import {SLOTS, sec} from '../data/timing';
import {theme} from '../theme';

const C = theme.comic;
const SAMPLED = 78;

const Says: React.FC = () => (
  <Ground bg={C.cyan} dots={C.violet} dots2={C.yellow}>
    <Balloon x={260} y={90} w={1400} h={600} size={190}>“It’s fixed, in build {FIX_BUILD}.”</Balloon>
    <Note x={210} y={800} at={12} size={54}>says a developer</Note>
  </Ground>
);

const ProveIt: React.FC = () => (
  <Ground bg={C.ink} dots={C.magenta}>
    <SpeedLines color={C.paper} />
    <Burst color={C.violet} salt={2} />
    <Stack hit={0} gap={0}>
      <Ink size={130}>Fine.</Ink>
      <Ink size={340} at={9} gap={6} color={C.yellow}>Prove it.</Ink>
    </Stack>
    <Flash at={9} />
  </Ground>
);

const Refused: React.FC = () => (
  <Cuts
    cuts={[
      [0, 2, (
        <Ground key="1" bg={C.ink} dots={theme.hot}>
          <SpeedLines color={C.paper} />
          <Burst color={theme.hot} salt={7} />
          <Stack hit={0}><Ink size={330}>Refused.</Ink></Stack>
          <Flash at={0} />
        </Ground>
      )],
      [2, 5, (
        <Ground key="2" bg={C.night} dots={theme.hot}>
          <Stack gap={30}>
            <Ink size={170} gap={4}>Nobody has played</Ink>
            <Ink size={170} at={12} gap={4}>through that spot</Ink>
            <Ink size={170} at={27} gap={4} color={C.yellow}>since the fix.</Ink>
          </Stack>
        </Ground>
      )],
    ]}
  />
);

const Verified: React.FC = () => (
  <Cuts
    cuts={[
      [0, 2.4, (
        <Ground key="1" bg={C.violet} dots={C.cyan}>
          <Stack gap={0}>
            <Ink size={420} color={C.yellow}>{String(SAMPLED)}</Ink>
            <Ink size={170} at={12}>frames measured.</Ink>
          </Stack>
        </Ground>
      )],
      [2.4, 5, (
        <Ground key="2" bg={C.night} dots={theme.ok}>
          <Stack gap={30}>
            <Ink size={240} gap={6}>Not one</Ink>
            <Ink size={240} at={15} gap={6} color={C.yellow}>of them slow.</Ink>
          </Stack>
        </Ground>
      )],
      [5, 8, (
        <Ground key="3" bg={C.ink} dots={theme.ok}>
          <SpeedLines color={C.paper} />
          <Burst color={theme.ok} salt={9} />
          <Stack hit={0} gap={0}>
            <Ink size={270}>Proven</Ink>
            <Ink size={330} at={6} color={C.yellow}>fixed.</Ink>
          </Stack>
          <Flash at={0} />
        </Ground>
      )],
      [8, 10, (
        <Ground key="4" bg={theme.ok} dots={C.yellow}>
          <Stack><Ink size={210}>Now it closes.</Ink></Stack>
        </Ground>
      )],
    ]}
  />
);

export const Beat4: React.FC = () => {
  const a = SLOTS.beat4a;
  const b = SLOTS.beat4b;
  const refusedAt = a.at + a.dur;
  const refusedDur = b.at - refusedAt;
  const verifiedAt = b.at + b.dur;
  const verifiedDur = sec(50) - verifiedAt;
  return (
    <AbsoluteFill style={{background: theme.bg}}>
      <Sequence durationInFrames={a.at + 12}><Cuts cuts={[[0, 2.1, <Says key="1" />], [2.1, a.at / 30 + 0.4, <ProveIt key="2" />]]} /></Sequence>
      <Sequence from={a.at} durationInFrames={a.dur}>
        <Fade dur={a.dur} inF={1} outF={1}>
          <Shots dur={a.dur} shots={[{img: 'panel', t: 0, click: [237, 700], zoom: [480, 590, 1.5]}, {img: 'typed', t: 3, click: [322, 700], zoom: [480, 590, 1.5]}, {img: 'saved', t: 5.5, click: [182, 598], zoom: [480, 590, 1.5]}, {img: 'refused', t: 8, zoom: [480, 580, 1.85]}]} />
        </Fade>
      </Sequence>
      <Sequence from={refusedAt} durationInFrames={refusedDur}><Refused /></Sequence>
      <Sequence from={b.at} durationInFrames={b.dur}>
        <Fade dur={b.dur} inF={1} outF={1}>
          <Shots dur={b.dur} shots={[{img: 'next', t: 0, click: [455, 400], zoom: [720, 380, 1.35]}, {img: 'loaded', t: 5, zoom: [720, 380, 1.35]}, {img: 'passed', t: 8, click: [182, 598], zoom: [480, 590, 1.5]}, {img: 'proven', t: 13}]} />
        </Fade>
      </Sequence>
      <Sequence from={verifiedAt} durationInFrames={verifiedDur}><Verified /></Sequence>
    </AbsoluteFill>
  );
};
