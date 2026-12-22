// Kart physics and rival driving: arcade drift, surface drag, boost,
// spin-outs that happen exactly once, and AI that races the ribbon.

import { RACERS, clamp, wrapAngle } from './config.js';
import { SAMPLE_COUNT, START_INDEX, nearestSample, ribbonPoint, sampleAt, surfaceAt } from './track.js';

export const KART_RADIUS = 17;
const TOP_SPEED = 355;
const BOOST_SPEED = 520;

export function makeKart(index) {
  const roster = RACERS[index];
  // Two-by-two grid behind the line, player in the second row with a view
  // of the whole field ahead.
  const row = Math.floor(index / 2);
  const col = index % 2 === 0 ? -46 : 46;
  const order = [2, 3, 0, 1, 4, 5, 6, 7][index];
  const gridRow = Math.floor(order / 2);
  const gridCol = order % 2 === 0 ? -46 : 46;
  void row; void col;
  const startProgress = START_INDEX - 10 - gridRow * 9;
  const place = ribbonPoint(startProgress, gridCol);
  return {
    index, name: roster.name, short: roster.short,
    body: roster.body, trim: roster.trim, helmet: roster.helmet, skill: roster.skill,
    isPlayer: index === 0,
    x: place.x, y: place.y, angle: place.angle,
    vx: 0, vy: 0, speed: 0,
    progress: startProgress, totalProgress: startProgress - START_INDEX,
    nearestIndex: Math.round(startProgress), lateral: gridCol,
    lap: 1, lapStart: 0, bestLap: Infinity, lastLap: 0,
    finished: false, finishTime: 0, place: index + 1,
    item: null, itemRoll: 0, coins: 0,
    boost: 0, drift: 0, driftDir: 0, driftCharge: 0,
    spin: 0, bubble: 0, magnet: 0, anchorSlow: 0, planeHit: 0,
    surface: 'track', offTrack: 0, bump: 0,
    aiOffset: (index - 3.5) * 13, aiWander: index * 1.37, aiItemTimer: 4 + index,
    steerVisual: 0, throttleVisual: 0, exhaust: 0,
  };
}

export function makeField() {
  return RACERS.map((_, i) => makeKart(i));
}

// Signed progress delta across the start line, in sample units.
function progressDelta(from, to) {
  let d = to - from;
  if (d > SAMPLE_COUNT / 2) d -= SAMPLE_COUNT;
  if (d < -SAMPLE_COUNT / 2) d += SAMPLE_COUNT;
  return d;
}

export function updateKartProgress(kart, raceTime) {
  const near = nearestSample(kart.x, kart.y, kart.nearestIndex);
  const delta = progressDelta(kart.progress, near.index);
  // Only trust plausible movement; a shortcut still advances along the
  // ribbon because the nearest sample walks with the kart.
  if (Math.abs(delta) < 90) kart.totalProgress += delta;
  kart.progress = near.index;
  kart.nearestIndex = near.index;
  kart.lateral = near.lateral;
  kart.surface = surfaceAt(kart.x, kart.y, near);
  const lapNow = Math.floor(kart.totalProgress / SAMPLE_COUNT) + 1;
  if (lapNow > kart.lap && kart.totalProgress > 0) {
    kart.lastLap = raceTime - kart.lapStart;
    if (kart.lap >= 1 && kart.lastLap > 8) kart.bestLap = Math.min(kart.bestLap, kart.lastLap);
    kart.lapStart = raceTime;
    kart.lap = lapNow;
    return 'lap';
  }
  kart.lap = Math.max(1, lapNow);
  return null;
}

// One physics step. controls: { throttle -1..1, steer -1..1, drift bool }
export function driveKart(kart, controls, dt) {
  const spinning = kart.spin > 0;
  if (spinning) kart.spin = Math.max(0, kart.spin - dt);
  kart.boost = Math.max(0, kart.boost - dt);
  kart.bubble = Math.max(0, kart.bubble - dt);
  kart.magnet = Math.max(0, kart.magnet - dt);
  kart.anchorSlow = Math.max(0, kart.anchorSlow - dt);
  kart.planeHit = Math.max(0, kart.planeHit - dt);
  kart.bump = Math.max(0, kart.bump - dt * 3);

  const forwardX = Math.cos(kart.angle), forwardY = Math.sin(kart.angle);
  let forwardSpeed = kart.vx * forwardX + kart.vy * forwardY;
  let sideSpeed = -kart.vx * forwardY + kart.vy * forwardX;

  const surfaceCap = kart.surface === 'track' ? 1
    : kart.surface === 'shortcut' ? (kart.boost > 0 ? 0.94 : 0.62)
    : kart.surface === 'sand' ? 0.48 : 0.34;
  let top = TOP_SPEED * surfaceCap * (kart.isPlayer ? 1 : kart.skill);
  if (kart.boost > 0) top = BOOST_SPEED * Math.max(surfaceCap, 0.8);
  if (kart.anchorSlow > 0) top *= 0.55;
  if (spinning) top = 40;

  const throttle = spinning ? 0 : controls.throttle;
  const accel = kart.boost > 0 ? 460 : 300;
  if (throttle > 0) forwardSpeed += accel * throttle * dt * (forwardSpeed < top ? 1 : 0.15);
  else if (throttle < 0) forwardSpeed += (forwardSpeed > 12 ? -430 : -190) * dt;
  // Rolling drag pulls speed toward the surface cap instead of a cliff.
  const drag = forwardSpeed > top ? 2.4 : 0.35;
  forwardSpeed -= forwardSpeed * drag * dt * (throttle === 0 ? 1.6 : 1);
  forwardSpeed = clamp(forwardSpeed, -120, BOOST_SPEED + 40);

  const wantsDrift = controls.drift && Math.abs(controls.steer) > 0.25 && forwardSpeed > 175 && !spinning;
  if (wantsDrift && kart.drift === 0) { kart.driftDir = Math.sign(controls.steer); }
  kart.drift = wantsDrift ? Math.min(1, kart.drift + dt * 5) : Math.max(0, kart.drift - dt * 7);
  if (kart.drift > 0.4) kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
  if (!controls.drift && kart.driftCharge > 0.55 && kart.drift > 0) {
    // Releasing a held drift pays out as a short fizz of speed.
    kart.boost = Math.max(kart.boost, 0.45 + kart.driftCharge * 0.45);
    kart.driftCharge = 0;
  } else if (kart.drift === 0) kart.driftCharge = 0;

  const speedFactor = clamp(Math.abs(forwardSpeed) / 190, 0, 1);
  const turnRate = (kart.drift > 0.3 ? 2.85 : 2.05) * (0.35 + 0.65 * speedFactor);
  const steer = spinning ? 0 : controls.steer;
  kart.angle += steer * turnRate * dt * (forwardSpeed < 0 ? -1 : 1);
  if (spinning) kart.angle += dt * 11 * (kart.index % 2 ? 1 : -1);
  kart.steerVisual += (steer - kart.steerVisual) * Math.min(1, dt * 12);
  kart.throttleVisual = throttle;

  // Grip: sideways velocity bleeds off fast on tarmac, slowly in a drift,
  // which is what makes the kart slide with intent rather than spin.
  const grip = kart.drift > 0.3 ? 2.1 : kart.surface === 'track' ? 9.5 : 5.5;
  sideSpeed -= sideSpeed * Math.min(1, grip * dt);

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  kart.vx = fx * forwardSpeed - fy * sideSpeed;
  kart.vy = fy * forwardSpeed + fx * sideSpeed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = forwardSpeed;
  kart.exhaust = kart.boost > 0 ? 1 : Math.max(0, kart.exhaust - dt * 4);
}

// Gentle kart-to-kart bumps: overlap pushes both apart and swaps a little
// momentum, never a full stop.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i += 1) {
    for (let j = i + 1; j < karts.length; j += 1) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = KART_RADIUS * 2;
      if (d === 0 || d >= min) continue;
      const push = (min - d) / 2;
      const ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      a.vx -= ux * 26; a.vy -= uy * 26;
      b.vx += ux * 26; b.vy += uy * 26;
      a.bump = Math.max(a.bump, 0.5); b.bump = Math.max(b.bump, 0.5);
    }
  }
}

// Rival brain: aim at a ribbon point ahead, offset for personality and
// overtaking, brake for curvature, and use items when the moment is ripe.
export function aiControls(kart, karts, dt, raceTime) {
  kart.aiWander += dt * 0.35;
  const curveAhead = sampleAt(kart.progress + 30).curve;
  let offset = clamp(kart.aiOffset * 0.72 + Math.sin(kart.aiWander) * 19, -54, 54);
  offset *= 1 - Math.min(0.55, curveAhead * 0.45); // hug the racing line in bends
  // Overtake: if a kart sits just ahead on our line, swing wide of it.
  for (const other of karts) {
    if (other === kart) continue;
    const gap = other.totalProgress - kart.totalProgress;
    if (gap > 2 && gap < 26 && Math.abs(other.lateral - offset) < 42) {
      offset = clamp(other.lateral + (kart.index % 2 ? 62 : -62), -74, 74);
    }
  }
  const lookAhead = 26 + Math.abs(kart.speed) * 0.085;
  const target = ribbonPoint(kart.progress + lookAhead, offset);
  const wanted = Math.atan2(target.y - kart.y, target.x - kart.x);
  const error = wrapAngle(wanted - kart.angle);
  const ahead = sampleAt(kart.progress + 34);
  const cornering = ahead.curve;
  let throttle = 1;
  if (cornering > 0.85 && kart.speed > 265) throttle = 0.25;
  else if (cornering > 0.55 && kart.speed > 315) throttle = 0.6;
  if (Math.abs(error) > 1.15) throttle = -0.4; // pointed the wrong way: back up, turn
  const drift = cornering > 0.72 && kart.speed > 240 && Math.abs(error) > 0.3;
  kart.aiItemTimer -= dt;
  void raceTime;
  return { throttle, steer: clamp(error * 2.1, -1, 1), drift };
}

export function rankKarts(karts) {
  const sorted = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  sorted.forEach((kart, i) => { kart.place = i + 1; });
  return sorted;
}
