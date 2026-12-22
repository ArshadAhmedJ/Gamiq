import { mulberry32 } from './prng.js';

// Deterministic demo data for the Harbor District map. A simulated player walks
// Docks -> Market plaza -> Bridge -> Tunnel exit -> Lighthouse at 30 fps.
export const SEED_MAP = 'harbor_district';
export const SEED_PLATFORM = 'pc';
export const SEED_SAMPLE_EVERY = 30;
// Over-budget threshold used for the seed captures: the generator marks every frame above it.
// Normal frames stay at or below 16 ms, the tunnel spikes top out at 27.3 ms.
export const SEED_BUDGET_MS = 16.7;

const FPS = 30;
const ZONE = 14; // spikes can only fire this close to a hot spot centre
const SPOTS = {
  bridge: { x: 500, y: 300, runs: 31, lo: 30, hi: 48.0, worst: 48.2 },
  plaza: { x: 250, y: 430, runs: 18, lo: 20, hi: 34.8, worst: 34.9 },
  tunnel: { x: 830, y: 140, runs: 9, lo: 18, hi: 27.2, worst: 27.3 },
};
const WAYPOINTS = [
  { x: 150, y: 110 }, SPOTS.plaza, SPOTS.bridge, SPOTS.tunnel, { x: 930, y: 520 },
];

const r1 = (v) => Math.round(v * 10) / 10;

function makeRng(seed) {
  const rand = mulberry32(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  return { rand, gauss };
}

function shuffled(n, rand) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Positions of the walker for each frame along a polyline.
function walk(points, speed, { gauss }) {
  const route = points.map((p) => ({ x: p.x + gauss() * 3, y: p.y + gauss() * 3 }));
  const step = speed / FPS;
  const out = [];
  for (let s = 0; s < route.length - 1; s++) {
    const a = route[s];
    const b = route[s + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let d = 0; d < len; d += step) out.push({ x: a.x + ((b.x - a.x) * d) / len, y: a.y + ((b.y - a.y) * d) / len });
  }
  return out.map((p) => ({ x: p.x + gauss() * 1.5, y: p.y + gauss() * 1.5 }));
}

// Turn positions into rows. spikes: Map frameIndex -> ms. Keeps every over-budget frame and every 30th other frame.
function toRows(pos, spikes, rng) {
  const rows = [];
  pos.forEach((p, i) => {
    const frameMs = spikes.has(i) ? spikes.get(i) : r1(9 + rng.rand() * 5);
    const over = frameMs > SEED_BUDGET_MS;
    if (over || i % SEED_SAMPLE_EVERY === 0) {
      rows.push({ t: r1((i * 1000) / FPS), frameMs, x: r1(p.x), y: r1(p.y), z: r1(2 + rng.gauss() * 0.1), over });
    }
  });
  return rows;
}

function metaFor(n, build, frames) {
  return { runId: `seed_r${String(n).padStart(2, '0')}`, map: SEED_MAP, build, platform: SEED_PLATFORM, framesTotal: frames, sampleEvery: SEED_SAMPLE_EVERY };
}

// Add spikes at the frames where the walker is inside a hot spot's zone.
function plantSpikes(pos, spike, forceWorst, spikes, rng) {
  let nearest = -1;
  let nearestD = Infinity;
  pos.forEach((p, i) => {
    const d = Math.hypot(p.x - spike.x, p.y - spike.y);
    if (d < nearestD) { nearestD = d; nearest = i; }
    if (d < ZONE && rng.rand() < 0.12) spikes.set(i, r1(spike.lo + rng.rand() * (spike.hi - spike.lo)));
  });
  spikes.set(nearest, forceWorst ? spike.worst : spikes.get(nearest) ?? r1(spike.lo + rng.rand() * (spike.hi - spike.lo)));
}

export function generateSeedRuns() {
  const rng = makeRng(0x5eed1e);
  const sets = {};
  for (const [name, s] of Object.entries(SPOTS)) sets[name] = new Set(shuffled(40, rng.rand).slice(0, s.runs));
  const runs = [];
  for (let i = 0; i < 40; i++) {
    const pos = walk(WAYPOINTS, 7.5 + rng.rand() * 2, rng);
    const spikes = new Map();
    for (const [name, s] of Object.entries(SPOTS)) {
      if (sets[name].has(i)) plantSpikes(pos, s, i === Math.min(...sets[name]), spikes, rng);
    }
    // a stray, isolated hitch far from every hot spot in about half of the runs
    if (rng.rand() < 0.5) {
      const far = [];
      pos.forEach((p, k) => {
        if (Object.values(SPOTS).every((s) => Math.hypot(p.x - s.x, p.y - s.y) > 100) && !spikes.has(k)) far.push(k);
      });
      spikes.set(far[Math.floor(rng.rand() * far.length)], r1(17 + rng.rand() * 8));
    }
    runs.push({ meta: metaFor(i + 1, 500 + Math.floor((i * 12) / 40), pos.length), rows: toRows(pos, spikes, rng) });
  }
  return runs;
}

// Build 512: both runs cross the plaza (still spiking) and linger on the bridge (clean); neither goes near the tunnel.
export function generateNextCapture() {
  const rng = makeRng(0x5eed1f);
  const runs = [];
  const lingerFrames = [75 * FPS, 30 * FPS];
  for (let i = 0; i < 2; i++) {
    const pos = walk([WAYPOINTS[0], SPOTS.plaza, SPOTS.bridge], 8, rng);
    const spikes = new Map();
    plantSpikes(pos, SPOTS.plaza, false, spikes, rng);
    const c = pos[pos.length - 1];
    for (let k = 0; k < lingerFrames[i]; k++) {
      // pace back and forth across the span, staying inside its radius
      const off = 8 * Math.sin((2 * Math.PI * k) / (10 * FPS));
      pos.push({ x: c.x + off + rng.gauss() * 1.5, y: c.y + rng.gauss() * 1.5 });
    }
    runs.push({ meta: metaFor(41 + i, 512, pos.length), rows: toRows(pos, spikes, rng) });
  }
  return runs;
}

// Build 519: a single run crosses the bridge again and spikes (a regression after the build 512 fix).
export function generateRegressionCapture() {
  const rng = makeRng(0x5eed20);
  const pos = walk([WAYPOINTS[0], SPOTS.plaza, SPOTS.bridge], 8, rng);
  const spikes = new Map();
  plantSpikes(pos, { ...SPOTS.bridge, lo: 22, hi: 31 }, false, spikes, rng);
  return [{ meta: metaFor(43, 519, pos.length), rows: toRows(pos, spikes, rng) }];
}
