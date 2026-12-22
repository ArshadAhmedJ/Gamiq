import React from 'react';
import {Burst, Cuts, Flash, Ground, Ink, Note, Panel, SpeedLines, Stack} from '../components/Comic';
import {Wordmark} from '../components/Logo';
import {theme} from '../theme';

const C = theme.comic;

const Score: React.FC<{n: string; words: string; bg: string; dots: string; hit?: boolean}> = ({n, words, bg, dots, hit}) => (
  <Ground bg={bg} dots={dots}>
    <SpeedLines color={C.ink} opacity={0.6} />
    {hit && <Burst color={theme.ok} salt={6} />}
    <Stack gap={0} hit={hit ? 0 : undefined}>
      <Ink size={440} color={C.yellow}>{n}</Ink>
      <Ink size={150} at={9} gap={4}>{words}</Ink>
    </Stack>
    {hit && <Flash at={0} />}
  </Ground>
);

const Line: React.FC<{a: string; b: string; bg: string; dots: string}> = ({a, b, bg, dots}) => (
  <Ground bg={bg} dots={dots}>
    <Stack gap={10}>
      <Ink size={230}>{a}</Ink>
      <Ink size={260} at={12} color={C.yellow} rot={2}>{b}</Ink>
    </Stack>
  </Ground>
);

const End: React.FC = () => (
  <Ground bg={C.violet} dots={C.cyan} dots2={C.magenta}>
    <SpeedLines color={C.ink} opacity={0.45} inner={640} />
    <Panel x={360} y={190} w={1200} h={400} bg={theme.bg} rot={-2}>
      <div style={{height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Wordmark size={190} /></div>
    </Panel>
    <div style={{position: 'absolute', top: 670, width: '100%', display: 'flex', justifyContent: 'center'}}><Ink size={96} at={15}>Find every stutter. Prove every fix.</Ink></div>
    <Note x={540} y={850} at={45} size={38} rot={0}>Codegeist 2026 · Apps for Software Teams</Note>
    <Flash at={0} />
  </Ground>
);

export const Beat7: React.FC = () => (
  <Cuts
    cuts={[
      [0, 2.7, <Score key="1" n="Three" words="hotspots." bg={C.violet} dots={theme.hot} />],
      [2.7, 5.5, <Score key="2" n="One" words="proven fixed." bg={C.night} dots={theme.ok} hit />],
      [5.5, 8.7, <Score key="3" n="None" words="closed on a guess." bg={C.magenta} dots={C.violet} />],
      [8.7, 11.2, <Line key="4" a="Find every" b="stutter." bg={C.cyan} dots={C.violet} />],
      [11.2, 13.7, <Line key="5" a="Prove every" b="fix." bg={C.night} dots={theme.ok} />],
      [13.7, 20, <End key="6" />],
    ]}
  />
);
