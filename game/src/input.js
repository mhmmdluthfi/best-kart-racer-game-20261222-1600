// Keyboard and mouse input: WASD/arrows to drive, Shift to drift,
// Space (or right mouse) to fire the item, and hold-left-mouse steering
// toward the pointer for players who prefer to point where they go.

import { clamp, wrapAngle } from './config.js';

export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 640, mouseY: 360, mouseDown: false,
    itemPressed: false, pausePressed: false, restartPressed: false,
    startPressed: false, mutePressed: false, anyPressed: false,
  };
  const press = (code) => {
    input.anyPressed = true;
    if (code === 'Space' || code === 'KeyE') input.itemPressed = true;
    if (code === 'KeyP' || code === 'Escape') input.pausePressed = true;
    if (code === 'KeyR') input.restartPressed = true;
    if (code === 'Enter') input.startPressed = true;
    if (code === 'KeyM') input.mutePressed = true;
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) press(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); input.mouseDown = false; });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) / rect.width * 1280;
    input.mouseY = (event.clientY - rect.top) / rect.height * 720;
  });
  canvas.addEventListener('pointerdown', (event) => {
    input.anyPressed = true;
    if (event.button === 0) { input.mouseDown = true; input.startPressed = true; }
    if (event.button === 2) input.itemPressed = true;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

// Translate held keys (and optional mouse steering) into kart controls.
// screenAngleOfKart is where the kart points on screen, for mouse aim.
export function playerControls(input, kartScreenAngle) {
  const down = (...codes) => codes.some((code) => input.keys.has(code));
  let throttle = 0;
  if (down('KeyW', 'ArrowUp')) throttle += 1;
  if (down('KeyS', 'ArrowDown')) throttle -= 1;
  let steer = 0;
  if (down('KeyA', 'ArrowLeft')) steer -= 1;
  if (down('KeyD', 'ArrowRight')) steer += 1;
  if (input.mouseDown && steer === 0) {
    const dx = input.mouseX - 640;
    const dy = input.mouseY - 390;
    if (Math.hypot(dx, dy) > 46) {
      const wanted = Math.atan2(dy, dx);
      steer = clamp(wrapAngle(wanted - kartScreenAngle) * 1.7, -1, 1);
      if (throttle === 0) throttle = 1; // holding the mouse also rolls
    }
  }
  return {
    throttle,
    steer,
    drift: down('ShiftLeft', 'ShiftRight') || input.keys.has('KeyK'),
  };
}

export function consumePresses(input) {
  const pressed = {
    item: input.itemPressed, pause: input.pausePressed,
    restart: input.restartPressed, start: input.startPressed,
    mute: input.mutePressed, any: input.anyPressed,
  };
  input.itemPressed = false; input.pausePressed = false;
  input.restartPressed = false; input.startPressed = false;
  input.mutePressed = false; input.anyPressed = false;
  return pressed;
}
