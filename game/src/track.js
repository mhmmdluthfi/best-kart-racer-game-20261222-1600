// The Brineboost Bay circuit: a closed Catmull-Rom ribbon around a lagoon,
// with a sandy shortcut chord, pickup rows, coin arcs and boost pads.

import { clamp, makeRandom } from './config.js';

export const TRACK_WIDTH = 204;
export const WORLD = { minX: -260, minY: -240, maxX: 2220, maxY: 1620 };

// Control points in driving order. The start/finish line sits on the long
// southern straight; the northern dip is where the shortcut tempts you.
const CONTROL = [
  [430, 1285], [900, 1310], [1360, 1250], [1705, 1090], [1860, 825],
  [1730, 555], [1410, 425], [1185, 625], [955, 420], [705, 295],
  [425, 360], [255, 625], [335, 905], [300, 1135],
];

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const samples = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j += 1) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT);
      samples.push({ x, y, tx: 1, ty: 0, nx: 0, ny: 1, curve: 0, dist: 0 });
    }
  }
  let total = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    a.dist = total;
    total += Math.hypot(b.x - a.x, b.y - a.y);
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const dx = b.x - prev.x, dy = b.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    a.tx = dx / len; a.ty = dy / len;
    a.nx = -a.ty; a.ny = a.tx;
  }
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const ahead = samples[(i + 14) % samples.length];
    const behind = samples[(i - 14 + samples.length) % samples.length];
    const turn = Math.atan2(ahead.ty, ahead.tx) - Math.atan2(behind.ty, behind.tx);
    a.curve = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  }
  return { samples, length: total };
}

const built = buildSamples();
export const SAMPLES = built.samples;
export const TRACK_LENGTH = built.length;
export const SAMPLE_COUNT = SAMPLES.length;

// The start line is a little way into the southern straight so the whole
// grid fits behind it on tarmac.
export const START_INDEX = 46;

export function sampleAt(indexFloat) {
  const n = SAMPLE_COUNT;
  const wrapped = ((indexFloat % n) + n) % n;
  const i = Math.floor(wrapped);
  const f = wrapped - i;
  const a = SAMPLES[i], b = SAMPLES[(i + 1) % n];
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    tx: a.tx + (b.tx - a.tx) * f,
    ty: a.ty + (b.ty - a.ty) * f,
    nx: a.nx + (b.nx - a.nx) * f,
    ny: a.ny + (b.ny - a.ny) * f,
    curve: a.curve,
    index: wrapped,
  };
}

// Position on the ribbon: progress in sample units plus a lateral offset.
export function ribbonPoint(progress, lateral) {
  const s = sampleAt(progress);
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, angle: Math.atan2(s.ty, s.tx), sample: s };
}

// Nearest sample to a world point, searching a window around a hint first
// (karts move continuously) and falling back to a coarse full scan.
export function nearestSample(x, y, hint = -1) {
  let best = 0, bestD = Infinity;
  const consider = (i) => {
    const s = SAMPLES[((i % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = ((i % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT; }
  };
  if (hint >= 0) {
    for (let k = -70; k <= 70; k += 1) consider(hint + k);
    if (bestD < 340 * 340) return finishNearest(x, y, best, bestD);
  }
  for (let i = 0; i < SAMPLE_COUNT; i += 4) consider(i);
  const coarse = best;
  for (let k = -5; k <= 5; k += 1) consider(coarse + k);
  return finishNearest(x, y, best, bestD);
}

function finishNearest(x, y, index, distSq) {
  const s = SAMPLES[index];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index, lateral, distance: Math.sqrt(distSq), sample: s };
}

// Sandy shortcut: a straight dirt chord across the northern dip. Shorter,
// but the surface drags unless you arrive with fizz in the tank.
export const SHORTCUT = { ax: 1425, ay: 445, bx: 965, by: 435, halfWidth: 62 };

export function shortcutDistance(x, y) {
  const { ax, ay, bx, by } = SHORTCUT;
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}

// Surface under a point: 'track', 'shortcut', 'sand' or 'water'.
// Water and deep sand are slow; the shortcut is merely draggy.
export function surfaceAt(x, y, near) {
  if (Math.abs(near.lateral) <= TRACK_WIDTH / 2) return 'track';
  if (shortcutDistance(x, y) <= SHORTCUT.halfWidth) return 'shortcut';
  if (Math.abs(near.lateral) <= TRACK_WIDTH / 2 + 150) return 'sand';
  return 'water';
}

// Item crate rows and coin arcs, placed by lap fraction so they read as
// deliberate racing furniture rather than confetti.
export const CRATE_ROWS = [0.07, 0.29, 0.51, 0.73, 0.91];
export const COIN_ARCS = [0.16, 0.38, 0.60, 0.82];
export const BOOST_PADS = [
  { frac: 0.20, lateral: -48 }, { frac: 0.45, lateral: 52 },
  { frac: 0.67, lateral: -52 }, { frac: 0.87, lateral: 44 },
];

export function progressForFraction(frac) {
  return START_INDEX + frac * SAMPLE_COUNT;
}

export function makePickups() {
  const crates = [];
  for (const frac of CRATE_ROWS) {
    for (const lateral of [-68, -23, 23, 68]) {
      const p = ribbonPoint(progressForFraction(frac), lateral);
      crates.push({ x: p.x, y: p.y, angle: p.angle, active: true, respawn: 0, spin: lateral });
    }
  }
  const coins = [];
  for (const frac of COIN_ARCS) {
    for (let i = 0; i < 7; i += 1) {
      const lateral = Math.sin(i / 6 * Math.PI) * 58 - 29;
      const p = ribbonPoint(progressForFraction(frac) + i * 3.2, lateral);
      coins.push({ x: p.x, y: p.y, active: true, respawn: 0, phase: i * 0.7 });
    }
  }
  const pads = BOOST_PADS.map((pad) => {
    const p = ribbonPoint(progressForFraction(pad.frac), pad.lateral);
    return { x: p.x, y: p.y, angle: p.angle, lateral: pad.lateral, frac: pad.frac };
  });
  return { crates, coins, pads };
}

// Deterministic scenery: palms, umbrellas, rocks and tents kept clear of
// the ribbon, plus a lighthouse watching the infield lagoon.
export function makeScenery(seed = 7) {
  const rand = makeRandom(seed);
  const items = [];
  let guard = 0;
  while (items.length < 150 && guard < 4000) {
    guard += 1;
    const x = WORLD.minX + rand() * (WORLD.maxX - WORLD.minX);
    const y = WORLD.minY + rand() * (WORLD.maxY - WORLD.minY);
    const near = nearestSample(x, y);
    if (Math.abs(near.lateral) < TRACK_WIDTH / 2 + 95) continue;
    if (shortcutDistance(x, y) < SHORTCUT.halfWidth + 60) continue;
    const pond = ((x - 1040) / 350) ** 2 + ((y - 880) / 225) ** 2;
    if (pond < 1.15) continue; // keep the infield lagoon clear
    const roll = rand();
    let kind = roll < 0.46 ? 'palm' : roll < 0.62 ? 'umbrella' : roll < 0.78 ? 'rock' : roll < 0.9 ? 'bush' : 'tent';
    // Palms, umbrellas and tents belong on the island apron, not the bay.
    if (kind !== 'rock' && Math.abs(near.lateral) > TRACK_WIDTH / 2 + 155) kind = 'rock';
    items.push({ kind, x, y, size: 0.75 + rand() * 0.8, hue: rand(), lean: (rand() - 0.5) * 0.5 });
  }
  items.push({ kind: 'lighthouse', x: 1085, y: 845, size: 1.2, hue: 0, lean: 0 });
  items.push({ kind: 'grandstand', x: 610, y: 1495, size: 1.05, hue: 0.2, lean: 0 });
  items.push({ kind: 'grandstand', x: 1085, y: 1505, size: 0.95, hue: 0.6, lean: 0 });
  return items.sort((a, b) => a.y - b.y);
}
