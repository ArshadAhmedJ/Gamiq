import React from 'react';
import {theme} from '../theme';
import {Burst, Flash, Ground, Ink, Note, SpeedLines, Stack} from './Comic';

type Tone = 'hot' | 'ok' | 'warn' | 'jira';

export const TitleCard: React.FC<{
  kicker: string;
  title: string;
  sub?: string;
  titleSize?: number;
  tone: Tone;
  children?: React.ReactNode;
}> = ({kicker, title, sub, tone, titleSize = 190, children}) => (
  <Ground bg={theme.comic.night} dots={theme[tone]}>
    <SpeedLines color={theme.comic.ink} />
    <Burst color={theme[tone]} />
    <Note x={120} y={70} size={40}>{kicker}</Note>
    <Stack hit={0}>
      <Ink size={titleSize}>{title}</Ink>
      {children}
    </Stack>
    {sub && <div style={{position: 'absolute', bottom: 150, width: '100%', textAlign: 'center', fontFamily: theme.fontSans, fontSize: 46, fontWeight: 700}}><span style={{background: theme.comic.paper, color: theme.comic.ink, padding: '12px 28px', border: `6px solid ${theme.comic.ink}`}}>{sub}</span></div>}
    <Flash at={0} />
  </Ground>
);
