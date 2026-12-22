// Kart driving model: heavy arcade feel — grip, drift slide, boost burn,
// off-track drag, pool drag vs hydro-skim, spin-outs and shield time.
import { TRACK_HALF, inPool, locate, onShortcut } from './trackGeometry.js';

export const KART = {
  accel: 340, topSpeed: 470, reverseTop: 130, brake: 520,
  steerRate: 2.55, grip: 7.5, driftGrip: 2.1, driftSteer: 3.4,
  boostTop: 640, boostAccel: 620, offTrackTop: 235, poolSlowTop: 255,
  skimTop: 565, // 120% of top speed while hydroplaning
};

export function makeKart(name, colour, isPlayer) {
  return {
    name, colour, isPlayer, x: 0, y: 0, vx: 0, vy: 0, heading: 0,
    u: 0, lap: 1, progress: 0, finished: 0, place: 6,
    drifting: 0, driftCharge: 0, boost: 0, spin: 0, shield: 0,
    item: null, skim: 0, frozen: 0, ghost: 0, wings: 0, star: 0, magnet: 0, offTrack: false, steerVis: 0, skill: 1, damage: 0,
  };
}

export function stepKart(k, input, dt) {
  const fwdX = Math.cos(k.heading), fwdY = Math.sin(k.heading);
  let fSpeed = k.vx * fwdX + k.vy * fwdY;
  let latX = k.vx - fwdX * fSpeed, latY = k.vy - fwdY * fSpeed;

  const loc = locate(k.x, k.y, k.u);
  const pool = inPool(k.x, k.y);
  const sc = onShortcut(k.x, k.y);
  k.shortcut = sc ? sc.shortcut.name : null;
  if (sc) loc.u = sc.shortcut.uA + (sc.shortcut.uB - sc.shortcut.uA) * sc.t;
  k.offTrack = Math.abs(loc.lateral) > TRACK_HALF && !pool && !sc;
  // Hydro-skim: entering the pool boosted or off a tier-2+ drift hydroplanes.
  if (pool && (k.boost > 0 || k.driftCharge >= 0.66 || k.skim > 0) && fSpeed > 300) {
    if (k.skim <= 0) k.justSkimmed = true;
    k.skim = 0.9;
  } else if (!pool) k.skim = Math.max(0, k.skim - dt);

  let top = KART.topSpeed * k.skill * (1 - k.damage * 0.0028); // damage costs top speed
  if (k.boost > 0) top = KART.boostTop;
  else if (k.skim > 0 && pool) top = KART.skimTop;
  else if (pool) top = KART.poolSlowTop;
  else if (k.wings > 0 || k.star > 0) top = KART.boostTop;
  else if (k.offTrack && !(k.ghost > 0)) top = KART.offTrackTop;

  if (k.frozen > 0) { fSpeed *= Math.max(0, 1 - 3.2 * dt); }
  else if (k.spin > 0) {
    k.spin -= dt; k.heading += 9 * dt;
    fSpeed *= Math.max(0, 1 - 2.6 * dt);
  } else {
    if (input.throttle) fSpeed += (k.boost > 0 ? KART.boostAccel : KART.accel) * dt;
    if (input.brake) fSpeed -= (fSpeed > 20 ? KART.brake : KART.accel * 0.6) * dt;
    const steerAuthority = Math.min(1, Math.abs(fSpeed) / 150) * Math.sign(fSpeed || 1);
    const rate = k.drifting ? KART.driftSteer : KART.steerRate;
    k.heading += input.steer * rate * steerAuthority * dt;
    k.steerVis = input.steer;
  }
  // Drag toward the surface top speed; boost decays on its own clock.
  fSpeed -= fSpeed * (fSpeed > top ? 1.9 : 0.28) * dt;
  fSpeed = Math.max(-KART.reverseTop, fSpeed);
  const grip = (k.drifting ? KART.driftGrip : KART.grip) * (k.rain ? 0.72 : 1);
  const keep = Math.exp(-grip * dt);
  latX *= keep; latY *= keep;
  k.vx = fwdX * fSpeed + latX;
  k.vy = fwdY * fSpeed + latY;
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.speed = fSpeed;
  if (k.boost > 0) k.boost -= dt;
  if (k.shield > 0) k.shield -= dt;

  // Lap progress with wrap handling.
  const prevU = k.u;
  k.u = loc.u;
  let du = k.u - prevU;
  if (du < -0.5) { k.lap++; du += 1; }
  if (du > 0.5) { k.lap--; du -= 1; }
  k.progress = (k.lap - 1) + k.u;
  return loc;
}
