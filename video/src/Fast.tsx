import React from 'react';
import {Freeze, useCurrentFrame} from 'remotion';
import {GamiqDemo} from './GamiqDemo';

/** The demo played at 1.5x: render frames 0 to TOTAL / 1.5. The composition keeps the full length because a frozen frame past its end is clamped. */
export const Fast: React.FC = () => <Freeze frame={useCurrentFrame() * 1.5}><GamiqDemo /></Freeze>;
