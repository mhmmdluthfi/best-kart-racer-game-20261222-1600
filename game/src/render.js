// Canvas rendering: lagoon, sand island, ribbon track with kerbs,
// scenery, pickups, effects and chunky top-down karts with drivers.

import { PALETTE, VIEW, clamp } from './config.js';
import { SAMPLES, SHORTCUT, START_INDEX, TRACK_WIDTH, ribbonPoint, sampleAt } from './track.js';

function ribbonPath(ctx, halfWidth, step = 3) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES.length; i += step) {
    const s = SAMPLES[i % SAMPLES.length];
    const x = s.x + s.nx * halfWidth, y = s.y + s.ny * halfWidth;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = SAMPLES.length; i >= 0; i -= step) {
    const s = SAMPLES[i % SAMPLES.length];
    ctx.lineTo(s.x - s.nx * halfWidth, s.y - s.ny * halfWidth);
  }
  ctx.closePath();
}

function drawWater(ctx, cam, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0a5a6b');
  grad.addColorStop(0.55, PALETTE.water);
  grad.addColorStop(1, '#0b4a5c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Slow wave arcs in world space so the bay feels alive under the camera.
  ctx.save();
  applyCamera(ctx, cam);
  ctx.strokeStyle = 'rgba(180,245,235,0.20)';
  ctx.lineWidth = 3 / cam.zoom;
  const left = cam.x - VIEW.width / cam.zoom, right = cam.x + VIEW.width / cam.zoom;
  const top = cam.y - VIEW.height / cam.zoom, bottom = cam.y + VIEW.height / cam.zoom;
  for (let row = Math.floor(top / 92); row * 92 < bottom; row += 1) {
    for (let col = Math.floor(left / 150); col * 150 < right; col += 1) {
      const x = col * 150 + ((row * 67) % 90) + Math.sin(time * 0.7 + row + col) * 7;
      const y = row * 92 + 30;
      ctx.beginPath();
      ctx.arc(x, y, 26, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function applyCamera(ctx, cam) {
  ctx.translate(VIEW.width / 2, VIEW.height / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x + (cam.shakeX || 0), -cam.y + (cam.shakeY || 0));
}

function drawIslandAndTrack(ctx, time) {
  // Sand apron, then grass shoulder, then the shortcut dirt chord.
  ribbonPath(ctx, TRACK_WIDTH / 2 + 190, 4);
  ctx.fillStyle = PALETTE.sand; ctx.fill();
  ribbonPath(ctx, TRACK_WIDTH / 2 + 118, 4);
  ctx.fillStyle = '#e9cf8e'; ctx.fill();
  ribbonPath(ctx, TRACK_WIDTH / 2 + 62, 4);
  ctx.fillStyle = PALETTE.grass; ctx.fill();
  // Infield lagoon pond.
  ctx.beginPath();
  ctx.ellipse(1040, 880, 330, 205, -0.25, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.shallow; ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1040, 880, 285, 168, -0.25, 0, Math.PI * 2);
  ctx.fillStyle = '#49c2b2'; ctx.fill();

  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay);
  ctx.quadraticCurveTo(1195, 500, SHORTCUT.bx, SHORTCUT.by);
  ctx.strokeStyle = '#d9b878'; ctx.lineWidth = SHORTCUT.halfWidth * 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(146,104,52,0.55)'; ctx.lineWidth = 7;
  ctx.setLineDash([26, 30]); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // Shortcut warning sign.
  ctx.save();
  ctx.translate(1438, 512); ctx.rotate(-0.1);
  ctx.fillStyle = '#7b4a21'; ctx.fillRect(-4, 0, 8, 44);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.roundRect(-72, -38, 144, 42, 8); ctx.fill();
  ctx.strokeStyle = '#7b4a21'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#7b4a21';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SAND CUT →', 0, -17);
  ctx.restore();

  // Kerbs: alternating red and cream blocks hugging both edges.
  for (let i = 0; i < SAMPLES.length; i += 6) {
    const a = SAMPLES[i], b = SAMPLES[(i + 6) % SAMPLES.length];
    ctx.fillStyle = (i / 6) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    for (const side of [1, -1]) {
      const inner = TRACK_WIDTH / 2 - 2, outer = TRACK_WIDTH / 2 + 17;
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * inner * side, a.y + a.ny * inner * side);
      ctx.lineTo(b.x + b.nx * inner * side, b.y + b.ny * inner * side);
      ctx.lineTo(b.x + b.nx * outer * side, b.y + b.ny * outer * side);
      ctx.lineTo(a.x + a.nx * outer * side, a.y + a.ny * outer * side);
      ctx.closePath(); ctx.fill();
    }
  }

  ribbonPath(ctx, TRACK_WIDTH / 2, 3);
  const asphalt = ctx.createLinearGradient(0, 200, 0, 1400);
  asphalt.addColorStop(0, PALETTE.asphaltLight);
  asphalt.addColorStop(1, PALETTE.asphalt);
  ctx.fillStyle = asphalt; ctx.fill();

  // Centre dashes and edge lines.
  ctx.strokeStyle = 'rgba(255,246,234,0.75)';
  ctx.lineWidth = 5; ctx.setLineDash([34, 38]);
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES.length; i += 4) {
    const s = SAMPLES[i % SAMPLES.length];
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke(); ctx.setLineDash([]);
  for (const side of [1, -1]) {
    ctx.strokeStyle = 'rgba(255,246,234,0.9)'; ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= SAMPLES.length; i += 4) {
      const s = SAMPLES[i % SAMPLES.length];
      const x = s.x + s.nx * (TRACK_WIDTH / 2 - 9) * side;
      const y = s.y + s.ny * (TRACK_WIDTH / 2 - 9) * side;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  drawStartLine(ctx);
  drawDirectionArrows(ctx, time);
}

function drawStartLine(ctx) {
  const s = sampleAt(START_INDEX);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const rows = 8, cols = 2, cellW = TRACK_WIDTH / rows, cellH = 15;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 ? '#14202a' : '#fff6ea';
      ctx.fillRect(-cellH + c * cellH, -TRACK_WIDTH / 2 + r * cellW, cellH, cellW);
    }
  }
  // Start gantry posts and banner.
  for (const side of [1, -1]) {
    ctx.fillStyle = '#173f5f';
    ctx.fillRect(-9, side * (TRACK_WIDTH / 2 + 26) - 9, 18, 18);
  }
  ctx.restore();
  const left = ribbonPoint(START_INDEX, TRACK_WIDTH / 2 + 34);
  const right = ribbonPoint(START_INDEX, -TRACK_WIDTH / 2 - 34);
  ctx.save();
  ctx.strokeStyle = '#173f5f'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(left.x, left.y); ctx.lineTo(right.x, right.y); ctx.stroke();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx) + Math.PI / 2);
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath(); ctx.roundRect(-118, -24, 236, 48, 12); ctx.fill();
  ctx.strokeStyle = '#fff6ea'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#fff6ea';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ START ★', 0, 1);
  ctx.restore();
}

function drawDirectionArrows(ctx, time) {
  ctx.fillStyle = 'rgba(255,207,63,0.85)';
  for (let frac = 0.04; frac < 1; frac += 0.08) {
    const p = ribbonPoint(START_INDEX + frac * SAMPLES.length, 0);
    const pulse = 1 + Math.sin(time * 3 + frac * 20) * 0.08;
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.angle); ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(-8, -19); ctx.lineTo(-1, 0); ctx.lineTo(-8, 19);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawSceneryItem(ctx, item, time) {
  const s = item.size;
  ctx.save();
  ctx.translate(item.x, item.y);
  if (item.kind === 'palm') {
    ctx.fillStyle = 'rgba(7,51,61,0.25)';
    ctx.beginPath(); ctx.ellipse(12 * s, 16 * s, 34 * s, 13 * s, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 9 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 10 * s);
    ctx.quadraticCurveTo(item.lean * 30 * s, -22 * s, item.lean * 52 * s, -42 * s); ctx.stroke();
    const topX = item.lean * 52 * s, topY = -42 * s;
    for (let i = 0; i < 7; i += 1) {
      const angle = (i / 7) * Math.PI * 2 + item.hue * 2 + Math.sin(time * 1.3 + item.x) * 0.04;
      ctx.strokeStyle = i % 2 ? '#2e8b57' : '#3fae6a';
      ctx.lineWidth = 7 * s;
      ctx.beginPath(); ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(
        topX + Math.cos(angle) * 34 * s, topY + Math.sin(angle) * 24 * s - 12 * s,
        topX + Math.cos(angle) * 56 * s, topY + Math.sin(angle) * 40 * s + 10 * s,
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.arc(topX, topY, 8 * s, 0, Math.PI * 2); ctx.fill();
  } else if (item.kind === 'umbrella') {
    const colors = ['#ff5d47', '#2ec4b6', '#ffcf3f', '#ff8fab'];
    const color = colors[Math.floor(item.hue * colors.length) % colors.length];
    ctx.fillStyle = 'rgba(7,51,61,0.22)';
    ctx.beginPath(); ctx.ellipse(10 * s, 12 * s, 36 * s, 13 * s, 0.3, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 ? '#fff6ea' : color;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 38 * s, i * Math.PI / 3, (i + 1) * Math.PI / 3);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#7b4a21';
    ctx.beginPath(); ctx.arc(0, 0, 5 * s, 0, Math.PI * 2); ctx.fill();
  } else if (item.kind === 'rock') {
    ctx.fillStyle = '#8d9aa5';
    ctx.beginPath();
    ctx.moveTo(-30 * s, 14 * s); ctx.lineTo(-16 * s, -18 * s); ctx.lineTo(10 * s, -26 * s);
    ctx.lineTo(32 * s, 4 * s); ctx.lineTo(22 * s, 18 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-16 * s, -18 * s); ctx.lineTo(10 * s, -26 * s); ctx.lineTo(14 * s, -4 * s); ctx.lineTo(-6 * s, 2 * s);
    ctx.closePath(); ctx.fill();
  } else if (item.kind === 'bush') {
    for (const [ox, oy, r] of [[-18, 4, 20], [0, -10, 26], [19, 5, 19]]) {
      ctx.fillStyle = oy < 0 ? '#3f9e58' : '#35854b';
      ctx.beginPath(); ctx.arc(ox * s, oy * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ff8fab';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(Math.cos(i * 2.4 + item.hue * 6) * 20 * s, Math.sin(i * 2.4) * 12 * s - 6 * s, 3.4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.kind === 'tent') {
    const colors = ['#ff8fab', '#7b61c9', '#3f8cff', '#ff9f1c'];
    ctx.fillStyle = colors[Math.floor(item.hue * colors.length) % colors.length];
    ctx.beginPath();
    ctx.moveTo(-42 * s, 26 * s); ctx.lineTo(0, -34 * s); ctx.lineTo(42 * s, 26 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,234,0.9)';
    ctx.beginPath();
    ctx.moveTo(-15 * s, 26 * s); ctx.lineTo(0, -6 * s); ctx.lineTo(15 * s, 26 * s);
    ctx.closePath(); ctx.fill();
  } else if (item.kind === 'lighthouse') {
    ctx.fillStyle = 'rgba(7,51,61,0.28)';
    ctx.beginPath(); ctx.ellipse(26, 34, 62, 20, 0.4, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = i % 2 ? '#fff6ea' : PALETTE.coral;
      const w = 58 - i * 7;
      ctx.fillRect(-w / 2, 30 - i * 34, w, 34);
    }
    ctx.fillStyle = '#173f5f'; ctx.fillRect(-24, -122, 48, 22);
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath(); ctx.arc(0, -111, 13 + Math.sin(time * 2.4) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#173f5f';
    ctx.beginPath(); ctx.moveTo(-30, -122); ctx.lineTo(0, -152); ctx.lineTo(30, -122); ctx.closePath(); ctx.fill();
  } else if (item.kind === 'grandstand') {
    ctx.fillStyle = '#173f5f';
    ctx.beginPath(); ctx.roundRect(-150 * s, -34 * s, 300 * s, 78 * s, 12); ctx.fill();
    const crowd = ['#ff5d47', '#ffcf3f', '#2ec4b6', '#ff8fab', '#fff6ea', '#3f8cff'];
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 18; col += 1) {
        ctx.fillStyle = crowd[(row * 7 + col * 3 + Math.floor(item.hue * 10)) % crowd.length];
        const bounce = Math.sin(time * 4 + col * 0.8 + row) * 2.2;
        ctx.beginPath();
        ctx.arc(-132 * s + col * 15.5 * s, (-14 + row * 22) * s + bounce, 6 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = PALETTE.coral;
    ctx.beginPath(); ctx.roundRect(-158 * s, -58 * s, 316 * s, 26 * s, 9); ctx.fill();
    ctx.fillStyle = '#fff6ea';
    ctx.font = `900 ${19 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SALTFLAT SPRINT', 0, -44 * s);
  }
  ctx.restore();
}

function drawPickups(ctx, pickups, time) {
  for (const pad of pickups.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6 + pad.frac * 30) * 0.25;
    ctx.fillStyle = `rgba(53,181,168,${0.35 + pulse * 0.3})`;
    ctx.beginPath(); ctx.roundRect(-34, -46, 68, 92, 14); ctx.fill();
    ctx.fillStyle = '#eafffb';
    for (const ox of [-16, 8]) {
      ctx.beginPath();
      ctx.moveTo(ox + 20, 0); ctx.lineTo(ox - 8, -27); ctx.lineTo(ox - 2, 0); ctx.lineTo(ox - 8, 27);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const coin of pickups.coins) {
    if (!coin.active) continue;
    const bob = Math.sin(time * 4 + coin.phase) * 3;
    const squash = Math.abs(Math.cos(time * 3.4 + coin.phase)) * 0.65 + 0.35;
    ctx.save();
    ctx.translate(coin.x, coin.y + bob); ctx.scale(squash, 1);
    ctx.fillStyle = 'rgba(7,51,61,0.25)';
    ctx.beginPath(); ctx.ellipse(3, 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c98a12'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#c98a12';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('¢', 0, 1);
    ctx.restore();
  }
  for (const crate of pickups.crates) {
    if (!crate.active) continue;
    const bob = Math.sin(time * 3.2 + crate.spin) * 4;
    ctx.save();
    ctx.translate(crate.x, crate.y + bob);
    ctx.rotate(Math.sin(time * 1.8 + crate.spin) * 0.16);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
    glow.addColorStop(0, 'rgba(255,210,63,0.55)');
    glow.addColorStop(1, 'rgba(255,210,63,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(7,51,61,0.3)';
    ctx.beginPath(); ctx.ellipse(4, 24 - bob, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.roundRect(-21, -21, 42, 42, 9); ctx.fill();
    ctx.strokeStyle = '#fff6ea'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#7b4a21';
    ctx.beginPath(); ctx.roundRect(-21, -7, 42, 13, 4); ctx.fill();
    ctx.fillStyle = '#fff6ea';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }
}

function drawEffects(ctx, effects, time) {
  for (const slick of effects.slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.fillStyle = 'rgba(205,180,246,0.82)';
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 24, slick.x % 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(Math.cos(i * 2.5 + time * 2) * 17, Math.sin(i * 2.5) * 10, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const plane of effects.planes) {
    ctx.save();
    ctx.translate(plane.x, plane.y); ctx.rotate(plane.angle);
    ctx.fillStyle = 'rgba(7,51,61,0.25)';
    ctx.beginPath(); ctx.ellipse(-3, 12, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(27, 0); ctx.lineTo(-20, -17); ctx.lineTo(-9, 0); ctx.lineTo(-20, 17);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#ff5d47'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-9, 0); ctx.stroke();
    ctx.restore();
  }
  for (const p of effects.particles) {
    ctx.globalAlpha = clamp(p.life / (p.maxLife || 1), 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow and player ring stay unrotated.
  ctx.fillStyle = 'rgba(7,51,61,0.32)';
  ctx.beginPath(); ctx.ellipse(5, 11, 30, 17, kart.angle, 0, Math.PI * 2); ctx.fill();
  if (kart.isPlayer) {
    ctx.strokeStyle = `rgba(255,207,63,${0.75 + Math.sin(time * 5) * 0.25})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 2, 38, 29, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffcf3f';
    const bounce = Math.sin(time * 5) * 3;
    ctx.beginPath();
    ctx.moveTo(0, -58 + bounce); ctx.lineTo(-11, -76 + bounce); ctx.lineTo(11, -76 + bounce);
    ctx.closePath(); ctx.fill();
  }
  if (kart.magnet > 0) {
    ctx.strokeStyle = 'rgba(255,159,28,0.65)'; ctx.lineWidth = 3;
    ctx.setLineDash([10, 9]);
    ctx.beginPath(); ctx.arc(0, 0, 54 + Math.sin(time * 6) * 5, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.rotate(kart.angle);
  const squash = 1 + kart.bump * 0.08;
  ctx.scale(squash, 2 - squash > 0 ? 1 / squash : 1);

  // Exhaust flame while boosting.
  if (kart.boost > 0) {
    const flame = 26 + Math.sin(time * 42 + kart.index * 3) * 9;
    const grad = ctx.createLinearGradient(-24, 0, -24 - flame, 0);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff9f1c'); grad.addColorStop(1, 'rgba(255,93,71,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-23, -8); ctx.lineTo(-24 - flame, 0); ctx.lineTo(-23, 8);
    ctx.closePath(); ctx.fill();
  }
  // Wheels, front pair turned with steering.
  ctx.fillStyle = '#14202a';
  for (const [wx, wy, front] of [[15, -19, 1], [15, 19, 1], [-16, -20, 0], [-16, 20, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVisual * 0.42);
    ctx.beginPath(); ctx.roundRect(-10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#edf2f4';
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14202a';
    ctx.restore();
  }
  // Body: nose, side pods, seat and spoiler in racer colours.
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(28, -15, 8, -17);
  ctx.lineTo(-18, -18);
  ctx.quadraticCurveTo(-27, -10, -27, 0);
  ctx.quadraticCurveTo(-27, 10, -18, 18);
  ctx.lineTo(8, 17);
  ctx.quadraticCurveTo(28, 15, 30, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(16,34,43,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.roundRect(6, -8, 20, 16, 7); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-25, -22, 9, 44, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.roundRect(12, -13, 13, 6, 3); ctx.fill();
  // Driver: suit, arms to the wheel, helmet with visor stripe.
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(-7, 0, 13, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = kart.trim; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-3, -9); ctx.lineTo(8, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-3, 9); ctx.lineTo(8, 6); ctx.stroke();
  ctx.strokeStyle = '#14202a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(10, 0, 8, -1.2, 1.2); ctx.stroke();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-8, 0, 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(16,34,43,0.5)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#173f5f';
  ctx.beginPath(); ctx.ellipse(-2.5, 0, 6.5, 8.5, 0, -1.25, 1.25); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-12, -5, 4.5, 3, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (kart.bubble > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.fillStyle = 'rgba(127,231,220,0.20)';
    ctx.strokeStyle = 'rgba(127,231,220,0.9)'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 42 + Math.sin(time * 4 + kart.index) * 2.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(-15, -19, 10, 5, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (!kart.isPlayer) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 46);
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(kart.short).width + 16;
    ctx.fillStyle = 'rgba(16,34,43,0.72)';
    ctx.beginPath(); ctx.roundRect(-w / 2, -11, w, 22, 8); ctx.fill();
    ctx.fillStyle = '#fff6ea';
    ctx.fillText(kart.short, 0, 1);
    ctx.restore();
  }
}

export function drawWorld(ctx, state, time) {
  drawWater(ctx, state.camera, time);
  ctx.save();
  applyCamera(ctx, state.camera);
  drawIslandAndTrack(ctx, time);
  for (const item of state.scenery) {
    if (item.kind !== 'palm') drawSceneryItem(ctx, item, time);
  }
  drawPickups(ctx, state.pickups, time);
  drawEffects(ctx, state.effects, time);
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);
  // Palm canopies and the lighthouse lamp sit above the karts.
  for (const item of state.scenery) {
    if (item.kind === 'palm' || item.kind === 'lighthouse') drawSceneryItem(ctx, item, time);
  }
  for (const f of state.effects.floaters) {
    ctx.save();
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(16,34,43,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
  ctx.restore();
}
