// Abilities in the Beach Buggy spirit: a big, varied arsenal. Pads respawn;
// position-weighted roulette keeps the back dangerous and the leader honest.
import { ITEM_PADS } from './trackGeometry.js';

export const ITEMS = {
  lotus:    { label: 'LOTUS SHIELD', colour: '#FF7BAC' },
  chili:    { label: 'CHILI BOOST', colour: '#E63946' },
  coco:     { label: 'COCO DROP', colour: '#8A5A2B' },
  rocket:   { label: 'ROCKET', colour: '#FF8C1A' },
  freeze:   { label: 'FREEZE', colour: '#7FDBFF' },
  magnet:   { label: 'MAGNET', colour: '#B388FF' },
  ghost:    { label: 'GHOST', colour: '#E8F6FF' },
  oil:      { label: 'OIL SLICK', colour: '#3A3F4B' },
  lightning:{ label: 'LIGHTNING', colour: '#FFE600' },
  wings:    { label: 'WINGS', colour: '#4CE0D2' },
  bomb:     { label: 'BOMB', colour: '#222533' },
  repair:   { label: 'REPAIR', colour: '#7FB069' },
  star:     { label: 'SUN STAR', colour: '#FFD166' },
};

const TABLES = {
  front: [['coco', .22], ['oil', .18], ['lotus', .18], ['repair', .12],
          ['chili', .12], ['ghost', .08], ['bomb', .10]],
  mid:   [['chili', .18], ['rocket', .16], ['lotus', .14], ['freeze', .12],
          ['magnet', .12], ['coco', .10], ['wings', .10], ['oil', .08]],
  back:  [['chili', .20], ['star', .16], ['lightning', .14], ['rocket', .16],
          ['wings', .14], ['magnet', .10], ['freeze', .10]],
};

export function rollItem(place) {
  const table = place <= 2 ? TABLES.front : place <= 4 ? TABLES.mid : TABLES.back;
  let r = Math.random();
  for (const [item, p] of table) { if ((r -= p) <= 0) return item; }
  return 'chili';
}

export const hazards = [];
export const rockets = [];

export function updateItems(karts, dt, events) {
  for (const pad of ITEM_PADS) pad.taken = Math.max(0, pad.taken - dt);
  for (const k of karts) {
    if (!k.item) {
      for (const pad of ITEM_PADS) {
        if (pad.taken > 0) continue;
        if (Math.hypot(k.x - pad.x, k.y - pad.y) < 46) {
          pad.taken = 7; k.item = rollItem(k.place);
          events.push({ type: 'pickup', kart: k });
          break;
        }
      }
    }
    if (k.frozen > 0) k.frozen -= dt;
    if (k.ghost > 0) k.ghost -= dt;
    if (k.wings > 0) k.wings -= dt;
    if (k.star > 0) k.star -= dt;
    if (k.magnet > 0) {
      k.magnet -= dt;
      for (const o of karts) {
        if (o === k || o.shield > 0 || o.ghost > 0) continue;
        const dx = k.x - o.x, dy = k.y - o.y, d = Math.hypot(dx, dy);
        if (d > 60 && d < 420) { o.vx += dx / d * 260 * dt; o.vy += dy / d * 260 * dt; }
      }
    }
  }
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.life -= dt;
    if (r.target && !(r.target.ghost > 0)) {
      const want = Math.atan2(r.target.y - r.y, r.target.x - r.x);
      let diff = want - r.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      r.heading += Math.max(-3.2 * dt, Math.min(3.2 * dt, diff));
    }
    r.x += Math.cos(r.heading) * 780 * dt;
    r.y += Math.sin(r.heading) * 780 * dt;
    let dead = r.life <= 0;
    for (const k of karts) {
      if (k === r.owner || k.ghost > 0) continue;
      if (Math.hypot(k.x - r.x, k.y - r.y) < 46) {
        dead = true;
        if (k.shield > 0 || k.star > 0) events.push({ type: 'shieldBlock', kart: k });
        else {
          k.spin = 1.8; k.damage = Math.min(100, (k.damage || 0) + 14);
          events.push({ type: 'spin', kart: k, by: 'rocket' });
        }
        break;
      }
    }
    if (dead) rockets.splice(i, 1);
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    const hz = hazards[i];
    hz.arm -= dt; hz.age = (hz.age || 0) + dt;
    if (hz.arm <= 0) {
      for (const k of karts) {
        if (k === hz.owner && hz.age < 1.2) continue;
        if (k.ghost > 0 || k.wings > 0) continue;
        if (Math.hypot(k.x - hz.x, k.y - hz.y) < 42) {
          if (hz.kind !== 'oil') hazards.splice(i, 1);
          if (k.shield > 0 || k.star > 0) {
            if (k.shield > 0) k.shield = 0;
            events.push({ type: 'shieldBlock', kart: k });
          } else if (hz.kind === 'oil') {
            k.spin = Math.max(k.spin, 1.1);
            events.push({ type: 'spin', kart: k, by: 'oil' });
          } else if (hz.kind === 'bomb') {
            k.spin = 2.2; k.damage = Math.min(100, (k.damage || 0) + 22);
            events.push({ type: 'spin', kart: k, by: 'bomb' });
          } else {
            k.spin = 1.5;
            events.push({ type: 'spin', kart: k });
          }
          break;
        }
      }
    }
    if (hz.age > 25 && hazards[i] === hz) hazards.splice(i, 1);
  }
}

export function useItem(k, karts, events) {
  if (!k.item || k.spin > 0 || k.frozen > 0) return;
  const item = k.item; k.item = null;
  const ahead = karts.filter((o) => o !== k && o.progress > k.progress)
                     .sort((a, b) => a.progress - b.progress)[0];
  const behind = { x: k.x - Math.cos(k.heading) * 52, y: k.y - Math.sin(k.heading) * 52 };
  switch (item) {
    case 'chili': k.boost = Math.max(k.boost, 1.6); break;
    case 'lotus': k.shield = 8; break;
    case 'coco': hazards.push({ ...behind, arm: 0.4, owner: k, kind: 'coco', age: 0 }); break;
    case 'oil': hazards.push({ ...behind, arm: 0.2, owner: k, kind: 'oil', age: 0 }); break;
    case 'bomb': hazards.push({ ...behind, arm: 0.9, owner: k, kind: 'bomb', age: 0 }); break;
    case 'rocket':
      rockets.push({ x: k.x + Math.cos(k.heading) * 60, y: k.y + Math.sin(k.heading) * 60,
                     heading: k.heading, target: ahead || null, owner: k, life: 6 });
      break;
    case 'freeze':
      for (const o of karts) if (o !== k && !(o.shield > 0) && !(o.star > 0)) o.frozen = 2.4;
      break;
    case 'lightning':
      for (const o of karts) {
        if (o === k || o.shield > 0 || o.star > 0) continue;
        o.spin = Math.max(o.spin, 1.4);
        o.damage = Math.min(100, (o.damage || 0) + 8);
      }
      break;
    case 'magnet': k.magnet = 5; break;
    case 'ghost': k.ghost = 6; break;
    case 'wings': k.wings = 6; k.boost = Math.max(k.boost, 1.2); break;
    case 'repair': k.damage = 0; break;
    case 'star': k.star = 7; k.boost = Math.max(k.boost, 2.2); break;
  }
  events.push({ type: 'useItem', kart: k, item });
}
