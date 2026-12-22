import React from 'react';
import {Burst, Ground, Ink, Note, SpeedLines, Stack} from './components/Comic';
import {Wordmark} from './components/Logo';
import {theme} from './theme';

const C = theme.comic;

/** The 3:2 cover image: drawn on a 1920x1280 page, taken at frame 90 once everything has landed. */
export const Cover: React.FC = () => (
  <>
    <div style={{position: 'absolute', width: 1920, height: 1280, transform: 'scale(0.78125)', transformOrigin: '0 0'}}>
      <Ground bg={C.violet} dots={C.cyan} dots2={C.magenta}>
        <SpeedLines color={C.ink} opacity={0.5} y={640} inner={620} />
        <Burst color={theme.hot} y={620} rx={900} ry={520} salt={3} />
        <div style={{position: 'absolute', width: 1920, height: 1080, top: 130}}><Stack gap={6}>
          <Ink size={175}>Find every stutter.</Ink>
          <Ink size={215} color={C.yellow} rot={-3}>Prove every fix.</Ink>
        </Stack></div>
        <div style={{position: 'absolute', left: 70, top: 60, background: theme.bg, padding: '22px 40px', border: `6px solid ${C.ink}`}}><Wordmark size={92} /></div>
        <Note x={790} y={1130} size={52} rot={-2}>Stutter tracking for game teams, in Jira</Note>
      </Ground>
    </div>
  </>
);
