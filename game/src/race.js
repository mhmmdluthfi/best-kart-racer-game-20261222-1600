// Race orchestration: grid, countdown, laps, finishes, banners and the
// fixed-step simulation shared by live play and staged screenshots.

import { TOTAL_LAPS, clamp, makeRandom } from './config.js';
import { aiControls, collideKarts, driveKart, makeField, rankKarts, updateKartProgress } from './karts.js';
import { burst, makeEffects, stepEffects, stepPickups, useItem } from './items.js';
import { SAMPLE_COUNT, makePickups, makeScenery } from './track.js';

export function makeRace(seed = 1) {
  const karts = makeField();
  return {
    seed,
    rand: makeRandom(seed * 7919 + 13),
    karts,
    standings: rankKarts(karts),
    pickups: makePickups(),
    effects: makeEffects(),
    scenery: makeScenery(7),
    phase: 'title', // title | countdown | race | finish
    countdown: 3.35,
    raceTime: 0,
    banner: '', bannerColor: '#ffcf3f', bannerTimer: 0,
    camera: { x: karts[0].x, y: karts[0].y, zoom: 0.92, shakeX: 0, shakeY: 0 },
    confettiTimer: 0,
    wrongWay: false, wrongWayTimer: 0,
    wrongWayProgress: karts[0].totalProgress || 0, wrongWayLast: karts[0].totalProgress || 0,
    events: [],
  };
}

export function startCountdown(state) {
  state.phase = 'countdown';
  state.countdown = 3.35;
  state.raceTime = 0;
  state.wrongWay = false;
  state.wrongWayTimer = 0;
  state.wrongWayProgress = state.karts[0].totalProgress || 0;
  state.wrongWayLast = state.wrongWayProgress;
  for (const kart of state.karts) { kart.lapStart = 0; }
}

export function showBanner(state, text, color = '#ffcf3f', seconds = 1.9) {
  state.banner = text;
  state.bannerColor = color;
  state.bannerTimer = seconds;
}

// Advance the whole race one fixed step. playerControls is the human's
// (or autopilot's) input; rivals drive themselves.
export function stepRace(state, dt, playerControls) {
  state.events = [];
  state.bannerTimer = Math.max(0, state.bannerTimer - dt);

  if (state.phase === 'countdown') {
    const before = Math.ceil(state.countdown - 0.35);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown - 0.35);
    if (after !== before && after >= 0) state.events.push({ type: 'count', final: after === 0 });
    if (state.countdown <= 0) {
      state.phase = 'race';
      state.raceTime = 0;
      showBanner(state, 'GO! GO! GO!', '#58d68d', 1.2);
      state.events.push({ type: 'count', final: true });
    }
    // Karts rev on the grid but do not move.
    for (const kart of state.karts) {
      kart.throttleVisual = kart.isPlayer ? playerControls.throttle : 0.6;
    }
    state.wrongWay = false;
    state.wrongWayTimer = 0;
    state.wrongWayProgress = state.karts[0].totalProgress || 0;
    state.wrongWayLast = state.wrongWayProgress;
    return state.events;
  }
  if (state.phase !== 'race' && state.phase !== 'finish') {
    state.wrongWay = false;
    state.wrongWayTimer = 0;
    state.wrongWayProgress = state.karts[0].totalProgress || 0;
    state.wrongWayLast = state.wrongWayProgress;
    return state.events;
  }

  state.raceTime += dt;
  const player = state.karts[0];

  for (const kart of state.karts) {
    let controls;
    if (kart.isPlayer) {
      controls = kart.finished
        ? aiControls(kart, state.karts, dt, state.raceTime)
        : playerControls;
    } else {
      controls = aiControls(kart, state.karts, dt, state.raceTime);
      // Rivals fire items on a human-ish delay, not the instant they roll.
      if (kart.item && kart.aiItemTimer <= 0) {
        const used = useItem(kart, state.karts, state.effects);
        if (used) state.events.push({ type: 'item-used', kart: kart.index, item: used });
        kart.aiItemTimer = 3.5 + state.rand() * 4;
      }
    }
    driveKart(kart, controls, dt);
    const lapEvent = updateKartProgress(kart, state.raceTime);
    if (lapEvent === 'lap' && !kart.finished) {
      if (kart.lap > TOTAL_LAPS) {
        kart.finished = true;
        kart.finishTime = state.raceTime;
        burst(state.effects, kart.x, kart.y, kart.body, 34, 190);
        if (kart.isPlayer) {
          state.phase = 'finish';
          state.confettiTimer = 3.2;
          state.events.push({ type: 'player-finished' });
        } else {
          state.events.push({ type: 'rival-finished', kart: kart.index });
        }
      } else if (kart.isPlayer) {
        if (kart.lap === TOTAL_LAPS) showBanner(state, 'FINAL LAP!', '#ff5d47', 2.2);
        else showBanner(state, `LAP ${kart.lap} / ${TOTAL_LAPS}`, '#ffcf3f', 1.7);
        state.events.push({ type: 'lap', lap: kart.lap });
      }
    }
    // Drift sparks and boost spray, straight from the kart's state.
    if (kart.drift > 0.45 && Math.random() < 0.75) {
      state.effects.particles.push({
        x: kart.x - Math.cos(kart.angle) * 18, y: kart.y - Math.sin(kart.angle) * 18,
        vx: -kart.vx * 0.18 + (Math.random() - 0.5) * 60,
        vy: -kart.vy * 0.18 + (Math.random() - 0.5) * 60,
        life: 0.38, maxLife: 0.38,
        color: kart.driftCharge > 0.55 ? '#ff9f1c' : '#7fe7dc', size: 3.4,
      });
    }
    if (kart.surface !== 'track' && Math.abs(kart.speed) > 130 && Math.random() < 0.5) {
      state.effects.particles.push({
        x: kart.x, y: kart.y + 8,
        vx: -kart.vx * 0.22, vy: -kart.vy * 0.22 - 26,
        life: 0.5, maxLife: 0.5,
        color: kart.surface === 'water' ? '#bfe9e2' : '#e0b96f', size: 4.2,
      });
    }
  }
  collideKarts(state.karts);

  const pickupEvents = stepPickups(state.pickups, state.karts, state.effects, dt, state.rand);
  state.events.push(...pickupEvents);
  const effectEvents = stepEffects(state.effects, state.karts, dt);
  for (const type of effectEvents) state.events.push({ type });

  state.standings = rankKarts(state.karts);

  // Wrong-way warning: only while actually racing (not countdown/finish,
  // not mid-spin). Ribbon progress is quantized, so anchor on the best
  // progress seen: losing 6+ samples from that anchor for a sustained
  // 0.5s raises the warning; any progress improvement (or phase change)
  // re-anchors and resets the timer at once.
  {
    const progress = player.totalProgress || 0;
    if (state.phase !== 'race' || player.finished || player.spin > 0) {
      state.wrongWay = false;
      state.wrongWayTimer = 0;
      state.wrongWayProgress = progress;
    } else if (progress > (state.wrongWayLast || 0)) {
      state.wrongWay = false;
      state.wrongWayTimer = 0;
      state.wrongWayProgress = progress;
    } else if ((state.wrongWayProgress || 0) - progress >= 6) {
      state.wrongWayTimer = (state.wrongWayTimer || 0) + dt;
      state.wrongWay = state.wrongWayTimer >= 0.5;
    } else {
      state.wrongWayTimer = Math.max(0, (state.wrongWayTimer || 0) - dt);
      state.wrongWay = state.wrongWayTimer >= 0.5;
    }
    state.wrongWayLast = progress;
  }

  if (state.phase === 'finish' && state.confettiTimer > 0) {
    state.confettiTimer -= dt;
    if (Math.random() < 0.55) {
      const colors = ['#ffcf3f', '#ff5d47', '#2ec4b6', '#ff8fab', '#7b61c9'];
      burst(state.effects,
        player.x + (Math.random() - 0.5) * 420,
        player.y - 90 - Math.random() * 160,
        colors[Math.floor(Math.random() * colors.length)], 9, 120);
    }
  }
  return state.events;
}

export function firePlayerItem(state) {
  const used = useItem(state.karts[0], state.karts, state.effects);
  if (used) state.events.push({ type: 'item-used', kart: 0, item: used });
  return used;
}

// Camera follows the player with speed lookahead and a gentle zoom-out
// at boost speed so the next corner arrives in time to matter.
export function updateCamera(state, dt, snap = false) {
  const player = state.karts[0];
  const lookX = player.x + player.vx * 0.34;
  const lookY = player.y + player.vy * 0.34;
  const targetZoom = state.phase === 'title' ? 0.8
    : clamp(0.98 - Math.abs(player.speed) / 2600, 0.8, 0.98);
  if (snap) {
    state.camera.x = lookX; state.camera.y = lookY; state.camera.zoom = targetZoom;
    return;
  }
  const follow = 1 - Math.exp(-dt * 4.2);
  state.camera.x += (lookX - state.camera.x) * follow;
  state.camera.y += (lookY - state.camera.y) * follow;
  state.camera.zoom += (targetZoom - state.camera.zoom) * (1 - Math.exp(-dt * 2.2));
  const shake = player.bump > 0.25 ? 5 : player.spin > 0 ? 3 : 0;
  state.camera.shakeX = (Math.random() - 0.5) * shake;
  state.camera.shakeY = (Math.random() - 0.5) * shake;
}

export function raceProgressText(state) {
  const player = state.karts[0];
  const lapFrac = clamp((player.totalProgress % SAMPLE_COUNT) / SAMPLE_COUNT, 0, 1);
  return `lap ${Math.min(player.lap, TOTAL_LAPS)} of ${TOTAL_LAPS}, position ${player.place} of 8, ${(lapFrac * 100).toFixed(0)}% around the bay`;
}
