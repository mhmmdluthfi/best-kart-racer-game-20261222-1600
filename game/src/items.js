// Pickups and item effects: crates that roll an item weighted by race
// position (comebacks for the back, defence for the front), coins that
// nudge speed, boost pads, soap slicks and homing paper planes.

import { ITEMS, clamp } from './config.js';

export function rollItem(place, rand) {
  const table = place <= 2
    ? [['soap', 34], ['bubble', 30], ['fizz', 20], ['magnet', 16]]
    : place <= 5
      ? [['fizz', 30], ['plane', 24], ['bubble', 18], ['soap', 14], ['magnet', 14]]
      : [['fizz', 34], ['plane', 26], ['anchor', 16], ['magnet', 14], ['bubble', 10]];
  let total = 0;
  for (const [, weight] of table) total += weight;
  let roll = rand() * total;
  for (const [item, weight] of table) {
    roll -= weight;
    if (roll <= 0) return item;
  }
  return 'fizz';
}

export function makeEffects() {
  return { slicks: [], planes: [], particles: [], floaters: [] };
}

export function burst(effects, x, y, color, count, speed = 130) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    effects.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
      life: 0.45 + Math.random() * 0.55, maxLife: 1, color,
      size: 2.5 + Math.random() * 4,
    });
  }
}

export function floater(effects, x, y, text, color = '#fff6ea') {
  effects.floaters.push({ x, y, text, color, life: 1.5 });
}

// Fire the held item. Returns a short event string for sound and banners.
export function useItem(kart, karts, effects) {
  if (!kart.item || kart.spin > 0) return null;
  const item = kart.item;
  kart.item = null;
  if (item === 'fizz') {
    kart.boost = Math.max(kart.boost, 2.1);
    burst(effects, kart.x, kart.y, ITEMS.fizz.color, 26, 170);
    return 'fizz';
  }
  if (item === 'bubble') {
    kart.bubble = 14;
    return 'bubble';
  }
  if (item === 'magnet') {
    kart.magnet = 9;
    return 'magnet';
  }
  if (item === 'soap') {
    const backX = kart.x - Math.cos(kart.angle) * 34;
    const backY = kart.y - Math.sin(kart.angle) * 34;
    effects.slicks.push({ x: backX, y: backY, owner: kart.index, life: 26, born: 0 });
    return 'soap';
  }
  if (item === 'plane') {
    const ahead = karts
      .filter((other) => other !== kart && !other.finished && other.totalProgress > kart.totalProgress)
      .sort((a, b) => a.totalProgress - b.totalProgress)[0];
    effects.planes.push({
      x: kart.x + Math.cos(kart.angle) * 26, y: kart.y + Math.sin(kart.angle) * 26,
      angle: kart.angle, target: ahead ? ahead.index : -1, owner: kart.index, life: 6,
    });
    return 'plane';
  }
  if (item === 'anchor') {
    const leader = [...karts].sort((a, b) => b.totalProgress - a.totalProgress)[0];
    if (leader && leader !== kart) {
      leader.anchorSlow = 3.2;
      burst(effects, leader.x, leader.y, ITEMS.anchor.color, 22, 120);
      floater(effects, leader.x, leader.y - 44, 'ANCHOR!', '#cfd8dc');
    } else {
      kart.boost = Math.max(kart.boost, 1.2);
    }
    return 'anchor';
  }
  return null;
}

function hitKart(kart, effects, label) {
  if (kart.bubble > 0) {
    kart.bubble = 0;
    burst(effects, kart.x, kart.y, ITEMS.bubble.color, 24, 150);
    floater(effects, kart.x, kart.y - 42, 'POP!', ITEMS.bubble.color);
    return 'pop';
  }
  if (kart.spin <= 0) {
    kart.spin = 1.15; // exactly one spin, then grip returns
    kart.boost = 0;
    burst(effects, kart.x, kart.y, '#ffffff', 18, 130);
    floater(effects, kart.x, kart.y - 42, label, '#ff8fab');
    return 'spin';
  }
  return null;
}

// Advance slicks, planes, particles and floaters; apply their hits.
export function stepEffects(effects, karts, dt) {
  const events = [];
  for (const slick of effects.slicks) {
    slick.life -= dt; slick.born += dt;
    if (slick.born < 0.7) continue; // the dropper gets clear first
    for (const kart of karts) {
      if (kart.index === slick.owner && slick.born < 2.2) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 30) {
        const result = hitKart(kart, effects, 'SLIP!');
        if (result) { events.push(result); slick.life = 0; }
      }
    }
  }
  effects.slicks = effects.slicks.filter((s) => s.life > 0);

  for (const plane of effects.planes) {
    plane.life -= dt;
    const target = karts[plane.target];
    if (target && !target.finished) {
      const wanted = Math.atan2(target.y - plane.y, target.x - plane.x);
      let turn = wanted - plane.angle;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      plane.angle += clamp(turn, -2.6 * dt, 2.6 * dt);
      if (Math.hypot(target.x - plane.x, target.y - plane.y) < 30) {
        const result = hitKart(target, effects, 'PAPER CUT!');
        if (result) events.push(result);
        plane.life = 0;
      }
    }
    plane.x += Math.cos(plane.angle) * 470 * dt;
    plane.y += Math.sin(plane.angle) * 470 * dt;
    if (Math.random() < 0.65) {
      effects.particles.push({
        x: plane.x, y: plane.y, vx: 0, vy: 12, life: 0.4, maxLife: 0.4,
        color: 'rgba(255,255,255,0.85)', size: 2.4,
      });
    }
  }
  effects.planes = effects.planes.filter((p) => p.life > 0);

  for (const p of effects.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt;
  }
  effects.particles = effects.particles.filter((p) => p.life > 0);
  for (const f of effects.floaters) { f.life -= dt; f.y -= 34 * dt; }
  effects.floaters = effects.floaters.filter((f) => f.life > 0);
  return events;
}

// Crates, coins and pads touching karts. Returns events for sound/HUD.
export function stepPickups(pickups, karts, effects, dt, rand) {
  const events = [];
  for (const crate of pickups.crates) {
    if (!crate.active) {
      crate.respawn -= dt;
      if (crate.respawn <= 0) crate.active = true;
      continue;
    }
    for (const kart of karts) {
      if (kart.item || kart.itemRoll > 0) continue;
      if (Math.hypot(kart.x - crate.x, kart.y - crate.y) < 34) {
        crate.active = false; crate.respawn = 7;
        kart.itemRoll = 0.85;
        kart.pendingItem = rollItem(kart.place, rand);
        burst(effects, crate.x, crate.y, '#ffd23f', 16, 140);
        events.push({ type: 'crate', kart: kart.index });
        break;
      }
    }
  }
  for (const kart of karts) {
    if (kart.itemRoll > 0) {
      kart.itemRoll -= dt;
      if (kart.itemRoll <= 0 && kart.pendingItem) {
        kart.item = kart.pendingItem;
        kart.pendingItem = null;
        if (kart.isPlayer) floater(effects, kart.x, kart.y - 48, ITEMS[kart.item].label, ITEMS[kart.item].color);
        events.push({ type: 'item-ready', kart: kart.index, item: kart.item });
      }
    }
  }
  for (const coin of pickups.coins) {
    if (!coin.active) {
      coin.respawn -= dt;
      if (coin.respawn <= 0) coin.active = true;
      continue;
    }
    for (const kart of karts) {
      const reach = kart.magnet > 0 ? 150 : 30;
      const d = Math.hypot(kart.x - coin.x, kart.y - coin.y);
      if (d < reach) {
        if (kart.magnet > 0 && d > 34) {
          coin.x += (kart.x - coin.x) * Math.min(1, dt * 7);
          coin.y += (kart.y - coin.y) * Math.min(1, dt * 7);
          continue;
        }
        coin.active = false; coin.respawn = 12;
        kart.coins += 1;
        kart.boost = Math.max(kart.boost, 0.32); // every coin is a nudge
        burst(effects, coin.x, coin.y, '#ffcf3f', 7, 90);
        events.push({ type: 'coin', kart: kart.index });
        break;
      }
    }
  }
  for (const pad of pickups.pads) {
    for (const kart of karts) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 52 && kart.boost < 0.7) {
        kart.boost = 1.05;
        burst(effects, pad.x, pad.y, '#35b5a8', 12, 120);
        events.push({ type: 'pad', kart: kart.index });
      }
    }
  }
  return events;
}
