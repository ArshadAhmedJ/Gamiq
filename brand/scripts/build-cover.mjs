// Devpost cover 1280x640: brand/cover.svg + brand/png/cover-1280x640.png. Uses the Harbor District art and the canonical demo numbers.
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { theme } from './tokens.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const rd = (p) => readFileSync(resolve(root, p), 'utf8');
mkdirSync(resolve(root, 'brand/png'), { recursive: true });
const FD = resolve(root, 'node_modules/geist/dist/fonts');
const fonts = ['geist-sans/Geist-Regular.ttf', 'geist-sans/Geist-Medium.ttf', 'geist-sans/Geist-SemiBold.ttf', 'geist-mono/GeistMono-Medium.ttf'].map((f) => resolve(FD, f));
const png = (svg, w) => new Resvg(svg, { fitTo: { mode: 'width', value: w }, font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'Geist' } }).render().asPng();
const D = theme('dark');

const map = rd('static/map-ui/public/maps/harbor_district_dark.svg');
const style = map.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\.([a-z][a-z0-9]*)(?=[{,.])/gi, '.m$1');
const body = map.split('</style>')[1].replace('</svg>', '').replace(/class="([^"]+)"/g, (_, c) => `class="${c.split(' ').map((x) => 'm' + x).join(' ')}"`);
const lock = rd('brand/logo/gamiq-logo-primary.svg').replace(/<\/?svg[^>]*>/g, '').replace(/<title[\s\S]*?<\/title>/, '').replace(/id="gq(\d+)(o?)"/g, 'id="cv$1$2"').replace(/url\(#gq(\d+)(o?)\)/g, 'url(#cv$1$2)');

// map slice: viewBox "340 0 1421 1200" shown in the 592 x 500 panel at (624,70): scale .4167
const S = 592 / 1421, px = (u) => 624 + (u - 340) * S, py = (v) => 70 + v * S;
const spot = (u, v, r, c) => { const x = px(u), y = py(v), R = r * S; return `<circle cx="${x}" cy="${y}" r="${R}" fill="${c}" fill-opacity=".28"/><circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="${c}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${R * 0.3}" fill="${c}"/>`; };
const chip = (x, y, w, c, title, line) => `<g transform="translate(${x} ${y})"><rect width="${w}" height="54" rx="8" fill="#12161B" fill-opacity=".94" stroke="#2A313A"/><rect x="0" y="0" width="4" height="54" rx="2" fill="${c}"/><text x="16" y="23" fill="${c}" font-weight="600" font-size="14" letter-spacing=".2">${title}</text><text x="16" y="43" fill="#F4F5F6" font-family="Geist Mono" font-weight="500" font-size="13">${line}</text></g>`;

const cover = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 640" width="1280" height="640">
<defs><clipPath id="pc"><rect x="624" y="70" width="592" height="500" rx="14"/></clipPath></defs>
<rect width="1280" height="640" fill="#0B0D10"/>
<g transform="translate(60 64) scale(.98)">${lock}</g>
<text x="64" y="292" fill="#FFFFFF" font-weight="600" font-size="58" letter-spacing="-1.6">Find the hitch.</text>
<text x="64" y="356" fill="#969DA7" font-weight="600" font-size="58" letter-spacing="-1.6">Prove the fix.</text>
<text x="64" y="418" fill="#B7BDC5" font-size="22">Map game performance issues to their exact</text>
<text x="64" y="450" fill="#B7BDC5" font-size="22">locations, track them in Jira, and verify every</text>
<text x="64" y="482" fill="#B7BDC5" font-size="22">fix with real playtest evidence.</text>
<text x="64" y="574" fill="#969DA7" font-family="Geist Mono" font-weight="500" font-size="14" letter-spacing="1.2">FOR JIRA  /  BUILT ON FORGE  /  CODEGEIST 2026</text>
<g clip-path="url(#pc)"><svg x="624" y="70" width="592" height="500" viewBox="340 0 1421 1200" preserveAspectRatio="xMidYMid slice"><style>${style}</style>${body}</svg>
<rect x="624" y="70" width="592" height="500" fill="#0B0D10" fill-opacity=".18"/>
${spot(500, 340, 112, D.states.critical.raw)}${spot(1000, 600, 150, D.states.success.raw)}${spot(1660, 920, 84, D.states.warning.raw)}
${chip(644, 262, 214, D.states.critical.raw, 'Market plaza: Still failing', '16 frames over budget')}
${chip(816, 400, 232, D.states.success.raw, 'Bridge: Proven fixed', '~2,340 frames, 0 over budget')}
${chip(986, 482, 222, D.states.warning.raw, 'Tunnel exit: Not revisited', '0 of 60 frames needed')}</g>
<rect x="624.5" y="70.5" width="591" height="499" rx="14" fill="none" stroke="#2A313A"/>
<text x="624" y="596" fill="#969DA7" font-size="13">Harbor District, synthetic demo data · build 512 · budget 16.7 ms</text>
</svg>`;
writeFileSync(resolve(root, 'brand/cover.svg'), cover);
writeFileSync(resolve(root, 'brand/png/cover-1280x640.png'), png(cover, 1280));
console.log('cover done');
