// Single place for brand values (dark theme of the Gamiq brand tokens). Swap here to restyle the whole video.
export const theme = {
  productName: 'Gamiq',
  tagline: 'Every frame tells a story.',
  bg: '#0B0D10',
  bgAlt: '#12161B',
  panel: '#191F26',
  line: '#2A313A',
  ink: '#F4F5F6',
  muted: '#B7BDC5',
  subtle: '#969DA7',
  accent: '#F4F5F6', // monochrome accent; semantic hues below are for state only
  hot: '#E45B55', // critical: still failing / blocked
  warn: '#E8A23A', // warning: not revisited
  ok: '#36A879', // success: proven fixed
  jira: '#6D9FE8', // info
  fontSans: 'Geist, "Segoe UI", system-ui, sans-serif',
  fontMono: '"Geist Mono", Consolas, monospace',
  // files under public/brand/
  logoFile: 'brand/gamiq-logo-primary.svg' as string | null,
  logoMarkFile: 'brand/gamiq-symbol.svg',
  logoAspect: 288.02 / 96,
  // print inks for the comic scenes; cyan, magenta and yellow are plates and grounds, never a state
  comic: {ink: '#08090C', paper: '#FBF6E9', night: '#161A2E', cyan: '#18C9EE', magenta: '#FF3D9A', yellow: '#FFE03A', violet: '#4B2BD6'},
  map: {land: '#171C21', grid: '#1D242B', water: '#1B3140', shore: '#2A4B5E', block: '#20272E', blockEdge: '#2E3842', path: '#56616E', bridge: '#8A94A1'},
};
