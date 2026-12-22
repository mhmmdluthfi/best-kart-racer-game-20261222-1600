// Staged screenshot scenes behind ?shot=grid|race|item|finish. Each one
// plays the real simulation forward with an autopilot in the player's
// seat, so every frame is the game itself at a chosen race moment:
// the grid under the gantry, a lap-two boost, items in flight, and
// the finish. Same seed, same race.

import { STEP } from './config.js';
import { aiControls } from './karts.js';
import { useItem } from './items.js';
import { showBanner, startCountdown, stepRace, updateCamera } from './race.js';
import { SAMPLE_COUNT, START_INDEX, ribbonPoint } from './track.js';

function autopilotStep(state) {
  const player = state.karts[0];
  const controls = aiControls(player, state.karts, STEP, state.raceTime);
  // The autopilot spends items the way a keen player would.
  if (player.item && state.phase === 'race') {
    const keep = player.item === 'bubble' && player.place <= 2;
    if (!keep) useItem(player, state.karts, state.effects);
  }
  stepRace(state, STEP, controls);
}

function runCountdown(state, stopAt = 0) {
  startCountdown(state);
  let guard = 0;
  while (state.phase === 'countdown' && state.countdown > stopAt && guard < 600) {
    stepRace(state, STEP, { throttle: 0.7, steer: 0, drift: false });
    guard += 1;
  }
}

function runUntil(state, predicate, maxSeconds) {
  let steps = 0;
  const limit = Math.floor(maxSeconds / STEP);
  while (!predicate(state) && steps < limit) {
    autopilotStep(state);
    steps += 1;
  }
  return steps;
}

function frameOnPlayer(state, zoom) {
  updateCamera(state, STEP, true);
  state.camera.zoom = zoom;
}

export function stageShot(name, state) {
  const player = state.karts[0];
  player.aiOffset = 0; // the autopilot takes the clean racing line
  if (name === 'grid') {
    runCountdown(state, 2.3); // frozen on "2", whole grid under the gantry
    const focus = ribbonPoint(START_INDEX - 20, 0);
    state.camera.x = focus.x + 60;
    state.camera.y = focus.y + 34;
    state.camera.zoom = 0.8;
    return state;
  }
  runCountdown(state, 0);
  if (name === 'item') {
    // Race to the third crate row, then show a plane away, a slick down
    // and a bubble up: the whole item game in one frame.
    runUntil(state, (s) => s.raceTime > 17.5, 70);
    player.item = 'plane';
    useItem(player, state.karts, state.effects);
    player.item = 'soap';
    useItem(player, state.karts, state.effects);
    player.bubble = 9;
    for (let i = 0; i < 26; i += 1) autopilotStep(state);
    player.item = 'fizz';
    player.bubble = Math.max(player.bubble, 6);
    showBanner(state, 'PAPER PLANE AWAY!', '#ffffff', 2.4);
    frameOnPlayer(state, 0.9);
    return state;
  }
  if (name === 'finish') {
    runUntil(state, (s) => s.karts[0].finished, 150);
    for (let i = 0; i < 50; i += 1) autopilotStep(state);
    frameOnPlayer(state, 0.88);
    return state;
  }
  // Default 'race': deep into lap two, fizz lit, drifting through traffic.
  runUntil(state, (s) => s.karts[0].lap >= 2 && s.raceTime > 14.6, 80);
  for (let i = 0; i < 20; i += 1) autopilotStep(state);
  player.boost = Math.max(player.boost, 1.6);
  player.item = 'bubble';
  const frac = ((player.totalProgress % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT / SAMPLE_COUNT;
  void frac;
  showBanner(state, 'LAP 2 / 3', '#ffcf3f', 2.4);
  frameOnPlayer(state, 0.9);
  return state;
}
