import type {Shot} from '../components/Shots';

/** Seconds in the recorded voice. Everything below is timed to it; the film plays it 1.5x faster, starting at VOICE_IN. */
export const VOICE_IN = 0.7;
export const VOICE_OUT = 144.5;
export const SPEED = 1.5;

type Zoom = [number, number, number];
const PANEL: Zoom = [480, 590, 1.5];
const CLOSE: Zoom = [480, 580, 1.85];
const SETTINGS: Zoom = [720, 380, 1.35];

/** Either a cut of the comic film ([start, end] in GamiqDemo seconds) or screens from Jira. A shot's `t` is in voice seconds. */
export type Part = {at: number; film?: [number, number]; shots?: Shot[]; caption?: string};

export const PARTS: Part[] = [
  {at: 0.7, film: [0, 4.6]},
  {at: 3.55, film: [4.6, 9.8]},
  {at: 7.5, film: [9.8, 14.4]},
  {at: 12.2, film: [14.4, 18]},
  {at: 15.6, film: [18, 20.4]},
  {at: 17.2, film: [20.4, 22.1]},
  {at: 18.5, film: [22.1, 25]},
  {at: 20.6, film: [25, 27.6]},
  {at: 22.3, film: [27.6, 32.2]},
  {at: 28.6, caption: 'Gamiq gathers the slow frames from every run, and groups them by place.', shots: [{img: 'load', t: 28.6, click: [304, 400], zoom: SETTINGS}, {img: 'filing', t: 30.3, zoom: SETTINGS}, {img: 'map', t: 31.9}]},
  {at: 35.8, film: [35.8, 39]},
  {at: 39.2, caption: 'One bug for each spot.', shots: [{img: 'bug', t: 39.2, zoom: [480, 230, 1.5]}]},
  {at: 41.5, film: [60, 62]},
  {at: 42.6, film: [62, 65]},
  {at: 47.3, film: [65, 67.8]},
  {at: 51.4, caption: 'One bug with the evidence attached. Not ten reports with a guess.', shots: [{img: 'map', t: 51.4, click: [1235, 354]}, {img: 'bridge', t: 52.9, zoom: [1330, 470, 1.6]}]},
  {at: 57, film: [90, 92.1]},
  {at: 59.6, caption: 'Fixed in build 512.', shots: [{img: 'panel', t: 59.6, click: [237, 700], zoom: PANEL}, {img: 'typed', t: 60.9, click: [322, 700], zoom: PANEL}]},
  {at: 62.3, film: [92.1, 94]},
  {at: 63.8, caption: 'Try to close the bug...', shots: [{img: 'saved', t: 63.8, click: [182, 598], zoom: PANEL}]},
  {at: 65.55, film: [106, 108]},
  {at: 66.7, caption: 'Nobody has played through that spot since the fix.', shots: [{img: 'refused', t: 66.7, zoom: CLOSE}]},
  {at: 70, caption: 'So we run a new playtest. It crosses the bridge.', shots: [{img: 'next', t: 70, click: [455, 400], zoom: SETTINGS}, {img: 'loaded', t: 71.3, zoom: SETTINGS}, {img: 'passed', t: 72.3, zoom: CLOSE}]},
  {at: 73.7, film: [130, 132.4]},
  {at: 75.4, film: [132.4, 135]},
  {at: 77.4, caption: 'Now it\'s proven...', shots: [{img: 'passed', t: 77.4, click: [182, 598], zoom: PANEL}]},
  {at: 78.6, film: [135, 138]},
  {at: 79.75, caption: 'And now it closes.', shots: [{img: 'proven', t: 79.75}]},
  {at: 81.5, film: [140, 143]},
  {at: 84.2, film: [143, 145.4]},
  {at: 85.4, film: [145.4, 150]},
  {at: 89.1, caption: 'But look at the tunnel.', shots: [{img: 'tunnel', t: 89.1, click: [182, 580], zoom: PANEL}]},
  {at: 91, film: [162, 164.8]},
  {at: 92.5, film: [164.8, 167.2]},
  {at: 95.8, caption: 'Gamiq calls it what it is...', shots: [{img: 'tunnel-refused', t: 95.8, zoom: CLOSE}]},
  {at: 98.5, film: [167.2, 169.8]},
  {at: 100.3, film: [169.8, 172.6]},
  {at: 102.6, film: [172.6, 175]},
  {at: 106, film: [189, 193.4]},
  {at: 109.4, film: [193.4, 197.8]},
  {at: 114, caption: 'The team sees which builds were tested, right inside Jira.', shots: [{img: 'captures', t: 114}, {img: 'bug', t: 116.8, zoom: [1230, 600, 1.8]}]},
  {at: 119.6, film: [201, 205.2]},
  {at: 122.7, caption: 'It answers from the measurements.', shots: [{img: 'rovo', t: 122.7, zoom: [1330, 320, 1.8]}]},
  {at: 125.7, film: [205.2, 207.4]},
  {at: 128.7, film: [207.4, 210]},
  {at: 130, film: [210, 212.7]},
  {at: 131.2, film: [212.7, 215.5]},
  {at: 133.3, film: [215.5, 218.7]},
  {at: 135.6, film: [218.7, 221.2]},
  {at: 138, film: [221.2, 223.7]},
  {at: 139.3, film: [223.7, 230]},
];
