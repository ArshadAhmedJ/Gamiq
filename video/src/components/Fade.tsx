import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';

/** Fades its children in and out over a Sequence of `dur` frames. */
export const Fade: React.FC<{dur: number; inF?: number; outF?: number; children: React.ReactNode}> = ({
  dur,
  inF = 12,
  outF = 12,
  children,
}) => {
  const f = useCurrentFrame();
  const opacity = interpolate(f, [0, inF, dur - outF, dur], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};
