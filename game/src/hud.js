// Heads-up display and screens: lap counter, position, item slot,
// standings tower, minimap, countdown, title and finish podium.

import { ITEMS, PALETTE, TOTAL_LAPS, VIEW, clamp, formatTime } from './config.js';
import { SAMPLES, START_INDEX } from './track.js';

function panel(ctx, x, y, w, h, fill = 'rgba(16,34,43,0.78)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,234,0.35)'; ctx.lineWidth = 2; ctx.stroke();
}

function text(ctx, value, x, y, size, color = PALETTE.cream, align = 'left', weight = 900) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function drawHud(ctx, state, time) {
  const player = state.karts[0];
  // Lap counter: the big readable number the brief asks for.
  panel(ctx, 22, 20, 238, 96);
  text(ctx, 'LAP', 44, 48, 24, PALETTE.gold);
  text(ctx, `${Math.min(player.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 44, 88, 46);
  text(ctx, `TIME ${formatTime(state.raceTime)}`, 150, 48, 19, '#bfe9e2', 'left', 800);
  text(ctx, `BEST ${formatTime(player.bestLap)}`, 150, 76, 17, '#8fd0c5', 'left', 700);

  // Position badge.
  panel(ctx, VIEW.width - 196, 20, 174, 96);
  text(ctx, 'POSITION', VIEW.width - 109, 46, 20, PALETTE.gold, 'center');
  const suffix = ['st', 'nd', 'rd'][player.place - 1] || 'th';
  text(ctx, `${player.place}${suffix}`, VIEW.width - 132, 88, 48, PALETTE.cream, 'center');
  text(ctx, '/ 8', VIEW.width - 76, 92, 26, '#bfe9e2', 'center', 800);

  // Standings tower.
  panel(ctx, 22, 132, 196, 8 * 31 + 18);
  state.standings.forEach((kart, i) => {
    const y = 156 + i * 31;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.28)';
      ctx.beginPath(); ctx.roundRect(30, y - 14, 180, 28, 8); ctx.fill();
    }
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(52, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(16,34,43,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, `${i + 1}. ${kart.short}`, 70, y + 1, 19, kart.isPlayer ? PALETTE.gold : PALETTE.cream, 'left', 850);
    text(ctx, kart.finished ? 'FIN' : `L${Math.min(kart.lap, TOTAL_LAPS)}`, 202, y + 1, 16, '#bfe9e2', 'right', 750);
  });

  drawMinimap(ctx, state);
  drawItemSlot(ctx, state, time);
  drawSpeed(ctx, state);

  if (state.banner && state.bannerTimer > 0) {
    const alpha = clamp(state.bannerTimer, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(VIEW.width / 2, 150);
    const scale = 1 + (1 - alpha) * 0.12;
    ctx.scale(scale, scale);
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 11; ctx.strokeStyle = 'rgba(16,34,43,0.9)';
    ctx.strokeText(state.banner, 0, 0);
    ctx.fillStyle = state.bannerColor || PALETTE.gold;
    ctx.fillText(state.banner, 0, 0);
    ctx.restore();
  }
  if (player.surface !== 'track' && state.phase === 'race' && !player.finished) {
    text(ctx, player.surface === 'shortcut' ? 'SAND CUT — DRAGGY!' : 'OFF TRACK!',
      VIEW.width / 2, VIEW.height - 118, 25, '#ffb703', 'center');
  }
  if (state.wrongWay && state.phase === 'race' && !player.finished) {
    ctx.save();
    ctx.globalAlpha = 0.88 + Math.sin(time * 9) * 0.12;
    panel(ctx, VIEW.width / 2 - 205, 196, 410, 76, 'rgba(160,24,24,0.88)');
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(16,34,43,0.9)';
    ctx.strokeText('⚠ WRONG WAY!', VIEW.width / 2, 235);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('⚠ WRONG WAY!', VIEW.width / 2, 235);
    ctx.restore();
  }
}

function drawMinimap(ctx, state) {
  const x = VIEW.width - 196, y = 132, w = 174, h = 132;
  panel(ctx, x, y, w, h, 'rgba(7,51,61,0.82)');
  const mapX = (wx) => x + 14 + (wx + 80) / 2120 * (w - 28);
  const mapY = (wy) => y + 12 + (wy - 120) / 1400 * (h - 24);
  ctx.strokeStyle = '#f2d492'; ctx.lineWidth = 11; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES.length; i += 8) {
    const s = SAMPLES[i % SAMPLES.length];
    if (i === 0) ctx.moveTo(mapX(s.x), mapY(s.y)); else ctx.lineTo(mapX(s.x), mapY(s.y));
  }
  ctx.stroke();
  ctx.strokeStyle = PALETTE.asphalt; ctx.lineWidth = 7;
  ctx.stroke();
  const start = SAMPLES[START_INDEX];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mapX(start.x) - 4, mapY(start.y) - 4, 8, 8);
  for (const kart of state.karts) {
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(mapX(kart.x), mapY(kart.y), kart.isPlayer ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(16,34,43,0.8)';
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1.5; ctx.stroke();
  }
}

function drawItemSlot(ctx, state, time) {
  const player = state.karts[0];
  const x = VIEW.width / 2 - 86, y = VIEW.height - 104;
  panel(ctx, x, y, 172, 84);
  text(ctx, 'ITEM · SPACE', VIEW.width / 2, y + 20, 16, '#bfe9e2', 'center', 800);
  if (player.itemRoll > 0) {
    const names = Object.values(ITEMS);
    const rolling = names[Math.floor(time * 14) % names.length];
    text(ctx, rolling.icon, VIEW.width / 2, y + 56, 30, rolling.color, 'center');
  } else if (player.item) {
    const item = ITEMS[player.item];
    const pulse = 1 + Math.sin(time * 6) * 0.05;
    ctx.save();
    ctx.translate(VIEW.width / 2, y + 56); ctx.scale(pulse, pulse);
    text(ctx, item.icon, 0, 0, 31, item.color, 'center');
    ctx.restore();
  } else {
    text(ctx, '— ? crate ahead —', VIEW.width / 2, y + 56, 17, '#7fa8a0', 'center', 700);
  }
  if (player.coins > 0) {
    panel(ctx, x + 184, y + 12, 92, 60);
    text(ctx, `¢ ${player.coins}`, x + 230, y + 43, 27, PALETTE.gold, 'center');
  }
}

function drawSpeed(ctx, state) {
  const player = state.karts[0];
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  panel(ctx, 22, VIEW.height - 104, 190, 84);
  text(ctx, `${kmh}`, 44, VIEW.height - 62, 44, player.boost > 0 ? PALETTE.gold : PALETTE.cream);
  text(ctx, 'km/h', 140, VIEW.height - 50, 19, '#bfe9e2', 'left', 800);
  // Drift charge meter: fill it, release Shift, get the boost.
  ctx.fillStyle = 'rgba(255,246,234,0.22)';
  ctx.beginPath(); ctx.roundRect(40, VIEW.height - 36, 154, 10, 5); ctx.fill();
  ctx.fillStyle = player.driftCharge > 0.55 ? '#ff9f1c' : '#35b5a8';
  ctx.beginPath();
  ctx.roundRect(40, VIEW.height - 36, 154 * clamp(player.driftCharge / 1.2, 0, 1), 10, 5);
  ctx.fill();
  text(ctx, 'DRIFT', 198, VIEW.height - 92, 14, '#bfe9e2', 'right', 800);
}

export function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(7,51,61,0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(VIEW.width / 2, 196);
  ctx.rotate(-0.02);
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 18; ctx.strokeStyle = 'rgba(16,34,43,0.92)';
  ctx.strokeText('BRINEBOOST BAY', 0, 0);
  const grad = ctx.createLinearGradient(0, -50, 0, 50);
  grad.addColorStop(0, '#ffe66d'); grad.addColorStop(0.55, '#ffcf3f'); grad.addColorStop(1, '#ff9f1c');
  ctx.fillStyle = grad;
  ctx.fillText('BRINEBOOST BAY', 0, 0);
  ctx.restore();
  text(ctx, 'SALTFLAT KART SPRINT · 3 LAPS · 8 KARTS · ONE SANDY SHORTCUT',
    VIEW.width / 2, 272, 25, '#eafffb', 'center', 850);

  panel(ctx, VIEW.width / 2 - 330, 318, 660, 196, 'rgba(16,34,43,0.86)');
  const lines = [
    ['W A S D / ←↑↓→', 'drive'],
    ['SHIFT', 'drift — hold it, release for boost'],
    ['SPACE / right-click', 'use item from a ? crate'],
    ['hold left mouse', 'steer toward the pointer'],
  ];
  lines.forEach(([keys, what], i) => {
    const y = 356 + i * 40;
    text(ctx, keys, VIEW.width / 2 - 290, y, 23, PALETTE.gold, 'left', 850);
    text(ctx, what, VIEW.width / 2 - 20, y, 23, PALETTE.cream, 'left', 700);
  });
  const pulse = 1 + Math.sin(time * 4.5) * 0.035;
  ctx.save();
  ctx.translate(VIEW.width / 2, 584); ctx.scale(pulse, pulse);
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath(); ctx.roundRect(-190, -34, 380, 68, 20); ctx.fill();
  ctx.strokeStyle = '#fff6ea'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, '▶  START RACE', 0, 2, 34, '#ffffff', 'center');
  ctx.restore();
  text(ctx, 'Grab ? crates for soda fizz, bubbles, soap and paper planes. Coins nudge your speed.',
    VIEW.width / 2, 662, 20, '#bfe9e2', 'center', 700);
  void state;
}

export function drawCountdown(ctx, state) {
  const label = state.countdown > 0.35 ? String(Math.ceil(state.countdown - 0.35)) : 'GO!';
  ctx.save();
  ctx.translate(VIEW.width / 2, 252);
  const frac = state.countdown % 1;
  const scale = label === 'GO!' ? 1.25 : 1.35 - frac * 0.35;
  ctx.scale(scale, scale);
  ctx.font = '900 130px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 22; ctx.strokeStyle = 'rgba(16,34,43,0.92)';
  ctx.strokeText(label, 0, 0);
  ctx.fillStyle = label === 'GO!' ? '#58d68d' : PALETTE.gold;
  ctx.fillText(label, 0, 0);
  ctx.restore();
  ctx.font = '850 27px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(16,34,43,0.85)';
  ctx.strokeText('ON THE GRID — 3 LAPS TO THE FINISH', VIEW.width / 2, 352);
  text(ctx, 'ON THE GRID — 3 LAPS TO THE FINISH', VIEW.width / 2, 352, 27, '#eafffb', 'center', 850);
}

export function drawFinish(ctx, state, time) {
  const player = state.karts[0];
  ctx.fillStyle = 'rgba(7,51,61,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const suffix = ['st', 'nd', 'rd'][player.place - 1] || 'th';
  text(ctx, player.place === 1 ? '🏆 YOU WIN THE BAY!' : `FINISHED ${player.place}${suffix}`,
    VIEW.width / 2, 118, 68, player.place === 1 ? PALETTE.gold : PALETTE.cream, 'center');
  text(ctx, `Your time ${formatTime(player.finishTime)} · best lap ${formatTime(player.bestLap)} · coins ¢${player.coins}`,
    VIEW.width / 2, 176, 25, '#bfe9e2', 'center', 750);
  panel(ctx, VIEW.width / 2 - 300, 214, 600, 8 * 44 + 30, 'rgba(16,34,43,0.9)');
  state.standings.forEach((kart, i) => {
    const y = 252 + i * 44;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.3)';
      ctx.beginPath(); ctx.roundRect(VIEW.width / 2 - 282, y - 20, 564, 40, 10); ctx.fill();
    }
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(VIEW.width / 2 - 238, y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(16,34,43,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, `${i + 1}.`, VIEW.width / 2 - 196, y, 26, PALETTE.gold, 'right');
    text(ctx, kart.name, VIEW.width / 2 - 176, y, 26, PALETTE.cream, 'left', 800);
    text(ctx, kart.finished ? formatTime(kart.finishTime) : `lap ${Math.min(kart.lap, TOTAL_LAPS)}`,
      VIEW.width / 2 + 262, y, 23, '#bfe9e2', 'right', 750);
  });
  const pulse = 1 + Math.sin(time * 4.5) * 0.035;
  ctx.save();
  ctx.translate(VIEW.width / 2, 650); ctx.scale(pulse, pulse);
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath(); ctx.roundRect(-170, -30, 340, 60, 18); ctx.fill();
  ctx.strokeStyle = '#fff6ea'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, '↻  RACE AGAIN (R)', 0, 2, 28, '#ffffff', 'center');
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(7,51,61,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'PAUSED', VIEW.width / 2, 320, 72, PALETTE.cream, 'center');
  text(ctx, 'P to resume · R to restart · M for sound', VIEW.width / 2, 390, 26, '#bfe9e2', 'center', 750);
}
