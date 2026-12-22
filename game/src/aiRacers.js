// Five AI rivals: racing-line followers with per-driver aggression, drift on
// sharp corners, item use, and gentle rubber-banding so the pack stays visible.
import { pointAt, headingAt, TRACK_HALF } from './trackGeometry.js';

export function makeDriver(seed) {
  return { offset: (seed % 3 - 1) * 0.45, aggression: 0.86 + (seed * 37 % 20) / 100,
           wobble: seed * 1.7, itemTimer: 3 + seed };
}

export function aiInput(k, driver, playerProgress, time, dt) {
  const look = 0.012 + Math.abs(k.speed || 0) / 470 * 0.02;
  const target = pointAt(k.u + look);
  const h = headingAt(k.u + look);
  const lat = Math.sin(time * 0.35 + driver.wobble) * 0.3 + driver.offset;
  const tx = target[0] + Math.cos(h + Math.PI / 2) * lat * TRACK_HALF * 0.8;
  const ty = target[1] + Math.sin(h + Math.PI / 2) * lat * TRACK_HALF * 0.8;
  let want = Math.atan2(ty - k.y, tx - k.x) - k.heading;
  while (want > Math.PI) want -= Math.PI * 2;
  while (want < -Math.PI) want += Math.PI * 2;
  // Rubber-band: trailing rivals press, runaway leaders ease — pack stays in frame.
  const gap = playerProgress - k.progress;
  k.skill = driver.aggression * (1 + Math.max(-0.045, Math.min(0.06, gap * 0.16)));
  const sharp = Math.abs(want) > 0.62 && Math.abs(k.speed || 0) > 300;
  driver.itemTimer -= dt;
  const use = k.item && driver.itemTimer <= 0;
  if (use) driver.itemTimer = 4 + Math.random() * 5;
  return {
    throttle: true, brake: Math.abs(want) > 1.15,
    steer: Math.max(-1, Math.min(1, want * 2.4)),
    drift: sharp, useItem: use,
  };
}
