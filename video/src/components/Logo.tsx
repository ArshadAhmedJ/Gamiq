import React from 'react';
import {Img, staticFile} from 'remotion';
import {theme} from '../theme';

/** Square mark. Uses the brand file when present, otherwise a local placeholder. */
export const LogoMark: React.FC<{size?: number}> = ({size = 120}) => {
  if (theme.logoFile) return <Img src={staticFile(theme.logoMarkFile)} style={{width: size, height: size}} />;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120">
      <rect width="120" height="120" rx="28" fill={theme.panel} stroke={theme.line} strokeWidth="3" />
      <polyline points="14,78 40,78 52,40 64,86 76,60 106,60" fill="none" stroke={theme.hot} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="52" cy="36" r="11" fill={theme.warn} />
    </svg>
  );
};

/** Full lockup: the brand logo (372x72) when set, otherwise mark plus text. */
export const Wordmark: React.FC<{size?: number; color?: string}> = ({size = 64, color = theme.ink}) => {
  if (theme.logoFile) {
    const h = size * 1.4;
    return <Img src={staticFile(theme.logoFile)} style={{height: h, width: h * theme.logoAspect}} />;
  }
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: size * 0.3, fontFamily: theme.fontSans}}>
      <LogoMark size={size * 1.4} />
      <span style={{fontSize: size, fontWeight: 800, color, letterSpacing: -1}}>{theme.productName}</span>
    </div>
  );
};
