// Brineboost Bay entry point: canvas, fixed-step loop, screens,
// sound hooks and the ?shot= staging used for screenshots.

import { STEP, VIEW } from './config.js';
import { makeAudio } from './audio.js';
import { drawCountdown, drawFinish, drawHud, drawPaused, drawTitle } from './hud.js';
import { consumePresses, makeInput, playerControls } from './input.js';
import { firePlayerItem, makeRace, raceProgressText, startCountdown, stepRace, updateCamera } from './race.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
const shot = params.get('shot');

let state = makeRace(seed);
const input = makeInput(canvas);
const audio = makeAudio();
let paused = false;
let statusTimer = 0;

if (shot) {
  stageShot(shot, state);
} else {
  // Title screen idles over the grid so the bay is alive behind the logo.
  const focus = state.karts[0];
  state.camera.x = focus.x + 150;
  state.camera.y = focus.y - 40;
  state.camera.zoom = 0.8;
}

function resetRace(toCountdown) {
  state = makeRace(seed);
  paused = false;
  if (toCountdown) {
    startCountdown(state);
    updateCamera(state, STEP, true);
  } else {
    const focus = state.karts[0];
    state.camera.x = focus.x + 150;
    state.camera.y = focus.y - 40;
    state.camera.zoom = 0.8;
  }
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'count') audio.count(event.final);
    else if (event.type === 'coin' && event.kart === 0) audio.coin();
    else if (event.type === 'crate' && event.kart === 0) audio.crate();
    else if (event.type === 'item-ready' && event.kart === 0) audio.itemReady();
    else if (event.type === 'item-used' && event.kart === 0) {
      if (event.item === 'fizz') audio.fizz();
      else if (event.item === 'plane') audio.plane();
      else if (event.item === 'bubble') audio.pop();
    } else if (event.type === 'pop') audio.pop();
    else if (event.type === 'spin') audio.spin();
    else if (event.type === 'lap') audio.lap();
    else if (event.type === 'player-finished') audio.fanfare();
  }
}

let last = performance.now();
let accumulator = 0;
let elapsed = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  elapsed += dt;
  const pressed = consumePresses(input);
  if (pressed.any) audio.unlock();
  if (pressed.mute) audio.toggleMute();

  if (!shot) {
    if (pressed.pause && (state.phase === 'race' || state.phase === 'countdown')) paused = !paused;
    if (pressed.restart && state.phase !== 'title') resetRace(true);
    if (state.phase === 'title' && (pressed.start || pressed.item)) {
      resetRace(true);
    } else if (state.phase === 'finish' && pressed.restart) {
      resetRace(true);
    }

    if (!paused && state.phase !== 'title') {
      accumulator += dt;
      let guard = 0;
      while (accumulator >= STEP && guard < 6) {
        const player = state.karts[0];
        const controls = playerControls(input, player.angle);
        if (pressed.item && state.phase === 'race') firePlayerItem(state);
        const events = stepRace(state, STEP, controls);
        handleEvents(events);
        accumulator -= STEP;
        guard += 1;
      }
      if (guard === 6) accumulator = 0;
      updateCamera(state, dt);
      const player = state.karts[0];
      if (state.phase === 'race') audio.engine(player.speed / 520, player.boost > 0);
      else audio.quiet();
    } else if (state.phase === 'title') {
      // Slow drift across the grid behind the title.
      state.camera.x += Math.sin(elapsed * 0.22) * 14 * dt;
      audio.quiet();
    }
  }

  drawWorld(ctx, state, elapsed);
  if (state.phase === 'race' || state.phase === 'countdown') drawHud(ctx, state, elapsed);
  if (state.phase === 'title') drawTitle(ctx, state, elapsed);
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  if (state.phase === 'finish' && !shot) drawFinish(ctx, state, elapsed);
  if (state.phase === 'finish' && shot) drawFinish(ctx, state, elapsed);
  if (paused) drawPaused(ctx);

  statusTimer -= dt;
  if (statusTimer <= 0) {
    statusTimer = 1.2;
    status.textContent = state.phase === 'title'
      ? 'Brineboost Bay title screen. Press Enter or click Start Race.'
      : `Brineboost Bay: ${raceProgressText(state)}.`;
  }
}

requestAnimationFrame(frame);
