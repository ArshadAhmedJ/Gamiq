import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {CAPTIONS} from '../data/captions';
import {theme} from '../theme';

export const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const cap = CAPTIONS.find((c) => t >= c.from && t < c.to);
  if (!cap) return null;
  const opacity = interpolate(t, [cap.from, cap.from + 0.25, cap.to - 0.25, cap.to], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <Caption text={cap.text} opacity={opacity} />;
};

export const Caption: React.FC<{text: string; opacity?: number}> = ({text, opacity = 1}) => (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 56, pointerEvents: 'none'}}>
      <div
        style={{
          opacity,
          maxWidth: 1800,
          textAlign: 'center',
          fontFamily: theme.fontSans,
          fontSize: 40,
          lineHeight: 1.3,
          fontWeight: 600,
          color: '#fff',
          background: 'rgba(5,9,18,0.9)',
          padding: '14px 32px',
          borderRadius: 16,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
);
