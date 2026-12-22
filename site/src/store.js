import { useSyncExternalStore } from 'react';

export const CHAPTERS = [
  { id: 'hero', n: '01', name: 'Gamiq' },
  { id: 'problem', n: '02', name: 'Problem' },
  { id: 'capture', n: '03', name: 'How it works' },
  { id: 'cluster', n: '04', name: 'Cluster' },
  { id: 'issues', n: '05', name: 'One bug each' },
  { id: 'gate', n: '06', name: 'Done gate' },
  { id: 'regress', n: '07', name: 'Stays fixed' },
  { id: 'plug', n: '08', name: 'Engines' },
  { id: 'proof', n: '09', name: 'Get started' },
];

let current = 0;
const subs = new Set();
export function setChapter(i) {
  if (i === current) return;
  current = i;
  subs.forEach((f) => f());
}
export const useChapter = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => current);

// scroll helper registered by the app (Lenis when motion is on, native otherwise)
let scroller = (y) => window.scrollTo({ top: y });
export const registerScroller = (fn) => { scroller = fn; };
export const scrollToY = (y) => scroller(y);

// where each chapter starts, filled in by the sections as they mount
export const anchors = {};
