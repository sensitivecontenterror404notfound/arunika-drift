// Drift charge tiers, boost release, hydro-skim wakes and gong strikes —
// the two mechanics no other entrant has, kept in one decision-named module.
import { GONGS } from './trackGeometry.js';

export const DRIFT = { chargeRate: 0.55, tiers: [0.34, 0.66, 1.0],
                       boostTime: [0.7, 1.15, 1.7] };

export function driftTier(charge) {
  if (charge >= DRIFT.tiers[2]) return 3;
  if (charge >= DRIFT.tiers[1]) return 2;
  if (charge >= DRIFT.tiers[0]) return 1;
  return 0;
}

// Hold drift + steer at speed to charge; release to fire the tier boost.
export function updateDrift(k, input, dt, events) {
  const fast = Math.abs(k.speed || 0) > 240 && k.spin <= 0;
  if (input.drift && Math.abs(input.steer) > 0.2 && fast) {
    if (!k.drifting) k.drifting = Math.sign(input.steer);
    k.driftCharge = Math.min(1, k.driftCharge + DRIFT.chargeRate * dt);
  } else if (k.drifting) {
    const tier = driftTier(k.driftCharge);
    if (tier > 0) {
      k.boost = Math.max(k.boost, DRIFT.boostTime[tier - 1]);
      k.drifts = (k.drifts || 0) + 1;
      events.push({ type: 'boost', kart: k, tier });
    }
    k.drifting = 0; k.driftCharge = 0;
  }
}

// Brushing a bronze gong while drifting rings it: gold shockwave, instant
// mini-turbo, small knockback to a rival right behind.
export function updateGongs(karts, dt, events) {
  for (const g of GONGS) {
    g.cool = Math.max(0, g.cool - dt);
    if (g.ring > 0) g.ring += dt * 260;
    if (g.ring > 190) g.ring = 0;
    if (g.cool > 0) continue;
    for (const k of karts) {
      if (!k.drifting) continue;
      const d = Math.hypot(k.x - g.x, k.y - g.y);
      if (d < 64) {
        g.ring = 12; g.cool = 6;
        k.boost = Math.max(k.boost, 0.85);
        k.gongs = (k.gongs || 0) + 1;
        for (const r of karts) {
          if (r === k || r.shield > 0) continue;
          const rd = Math.hypot(r.x - g.x, r.y - g.y);
          if (rd < 150) { r.vx += (r.x - g.x) / (rd || 1) * 130; r.vy += (r.y - g.y) / (rd || 1) * 130; }
        }
        events.push({ type: 'gong', kart: k, gong: g });
        break;
      }
    }
  }
}
