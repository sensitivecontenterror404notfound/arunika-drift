// Items: LOTUS shield, CHILI boost, COCO drop. Pads respawn; position-weighted
// roulette keeps the back of the field dangerous and the leader honest.
import { ITEM_PADS } from './trackGeometry.js';

export const ITEMS = {
  lotus: { label: 'LOTUS', colour: '#FF7BAC' },
  chili: { label: 'CHILI', colour: '#E63946' },
  coco: { label: 'COCO', colour: '#8A5A2B' },
};

export function rollItem(place) {
  const r = Math.random();
  if (place <= 2) return r < 0.45 ? 'coco' : r < 0.8 ? 'lotus' : 'chili';
  if (place <= 4) return r < 0.4 ? 'chili' : r < 0.7 ? 'lotus' : 'coco';
  return r < 0.55 ? 'chili' : r < 0.8 ? 'lotus' : 'coco';
}

export const hazards = []; // dropped coconuts {x,y,arm,owner}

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
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    const hz = hazards[i];
    hz.arm -= dt;
    if (hz.arm > 0) continue;
    for (const k of karts) {
      if (k === hz.owner && hz.age < 1.2) continue;
      if (Math.hypot(k.x - hz.x, k.y - hz.y) < 40) {
        hazards.splice(i, 1);
        if (k.shield > 0) { k.shield = 0; events.push({ type: 'shieldBlock', kart: k }); }
        else { k.spin = 1.5; events.push({ type: 'spin', kart: k }); }
        break;
      }
    }
    hz.age = (hz.age || 0) + dt;
    if (hz.age > 25) hazards.splice(i, 1);
  }
}

export function useItem(k, events) {
  if (!k.item || k.spin > 0) return;
  const item = k.item; k.item = null;
  if (item === 'chili') { k.boost = Math.max(k.boost, 1.6); }
  if (item === 'lotus') { k.shield = 8; }
  if (item === 'coco') {
    hazards.push({ x: k.x - Math.cos(k.heading) * 52, y: k.y - Math.sin(k.heading) * 52,
                   arm: 0.4, owner: k, age: 0 });
  }
  events.push({ type: 'useItem', kart: k, item });
}
