import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {theme} from '../theme';

const fade = (f: number, a: number, b: number) =>
  interpolate(f, [a * 30, a * 30 + 12, b * 30 - 12, b * 30], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

// Corner badges drawn over the whole demo (absolute seconds).
export const Overlays: React.FC = () => {
  const f = useCurrentFrame();
  const base: React.CSSProperties = {
    position: 'absolute', right: 40, fontFamily: theme.fontSans, fontWeight: 700, borderRadius: 999,
    padding: '8px 20px', fontSize: 24, background: 'rgba(11,13,16,0.85)',
  };
  return (
    <>
      <div style={{...base, bottom: 10, fontSize: 20, color: theme.muted, border: `1px solid ${theme.line}`, opacity: fade(f, 1, 226)}}>
        Sample playtest data
      </div>
    </>
  );
};
