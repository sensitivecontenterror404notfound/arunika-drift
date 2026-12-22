// Dawn renderer: limestone circuit on a temple island, hard indigo shadows
// that shorten each lap, terracotta curbing, turquoise lotus pool, bougainvillea
// walls, big readable karts with drift sparks, wakes and gong shockwaves.
import { PALETTE as P, LAP_DAWN } from './palette.js';
import { CENTERLINE, TRACK_HALF, POOL, GONGS, ITEM_PADS, pointAt, headingAt } from './trackGeometry.js';
import { hazards, ITEMS } from './itemSystem.js';
import { driftTier } from './driftAndHydroSkim.js';

const SHADOW_ANGLE = 28 * Math.PI / 180;
export const particles = [];
export const tireMarks = [];

export function spawnParticles(x, y, colour, n, speed, life, size) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                     life: life * (0.5 + Math.random()), max: life, colour, size });
  }
}
export function stepParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function trackPath(ctx, width, colour) {
  ctx.beginPath();
  CENTERLINE.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = colour;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
}

function drawCurbing(ctx) {
  for (let i = 0; i < CENTERLINE.length; i += 3) {
    const u = i / CENTERLINE.length;
    const p = CENTERLINE[i], h = headingAt(u);
    for (const side of [-1, 1]) {
      const x = p[0] + Math.cos(h + Math.PI / 2) * side * (TRACK_HALF + 6);
      const y = p[1] + Math.sin(h + Math.PI / 2) * side * (TRACK_HALF + 6);
      ctx.save(); ctx.translate(x, y); ctx.rotate(h);
      ctx.fillStyle = (Math.floor(i / 3) % 2) ? P.curbRed : P.curbBone;
      ctx.fillRect(-16, -7, 32, 14);
      ctx.restore();
    }
  }
}

function drawPool(ctx, time) {
  ctx.save(); ctx.translate(POOL.x, POOL.y); ctx.rotate(POOL.rot);
  ctx.beginPath(); ctx.ellipse(0, 0, POOL.rx, POOL.ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = P.pool; ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = P.poolFoam; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-40, -20, POOL.rx * 0.62, POOL.ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(76,224,210,0.35)'; ctx.fill();
  // lotus pads + pink blooms
  for (let i = 0; i < 14; i++) {
    const a = i * 2.399, r = 0.25 + (i % 5) * 0.15;
    const x = Math.cos(a) * POOL.rx * r, y = Math.sin(a) * POOL.ry * r;
    ctx.beginPath(); ctx.arc(x, y, 17, 0.4, Math.PI * 1.85);
    ctx.fillStyle = '#2E9E6B'; ctx.fill();
    if (i % 3 === 0) {
      ctx.beginPath(); ctx.arc(x + 8, y - 6, 8, 0, Math.PI * 2);
      ctx.fillStyle = P.lotus; ctx.fill();
      ctx.beginPath(); ctx.arc(x + 8, y - 6, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = P.gold; ctx.fill();
    }
  }
  ctx.restore();
}

function drawTempleDecor(ctx, lap) {
  const dawn = LAP_DAWN[Math.min(2, lap - 1)];
  const sx = Math.cos(SHADOW_ANGLE) * dawn.shadow, sy = Math.sin(SHADOW_ANGLE) * dawn.shadow;
  // statues + bougainvillea walls at fixed circuit landmarks
  const spots = [0.06, 0.18, 0.3, 0.42, 0.54, 0.66, 0.74, 0.86, 0.94];
  for (const [idx, u] of spots.entries()) {
    const p = pointAt(u), h = headingAt(u);
    const side = idx % 2 ? 1 : -1;
    const x = p[0] + Math.cos(h + Math.PI / 2) * side * (TRACK_HALF + 95);
    const y = p[1] + Math.sin(h + Math.PI / 2) * side * (TRACK_HALF + 95);
    // long indigo dawn shadow
    ctx.save(); ctx.translate(x + sx, y + sy); ctx.rotate(h);
    ctx.fillStyle = P.shadow; ctx.fillRect(-26, -14, 52, 28); ctx.restore();
    // stepped shrine
    ctx.save(); ctx.translate(x, y); ctx.rotate(h);
    ctx.fillStyle = P.stoneDark; ctx.fillRect(-34, -24, 68, 48);
    ctx.fillStyle = P.stone; ctx.fillRect(-26, -18, 52, 36);
    ctx.fillStyle = P.sand; ctx.fillRect(-16, -11, 32, 22);
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fillStyle = P.gold; ctx.fill();
    // bougainvillea clusters on the walls only
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(-30 + (i * 53 % 60), (i % 2 ? -26 : 26) + (i * 29 % 8) - 4, 7 + i % 4, 0, Math.PI * 2);
      ctx.fillStyle = P.bougainvillea; ctx.fill();
    }
    ctx.restore();
  }
  // start arch + checkered line
  const sp = pointAt(0), sh = headingAt(0);
  ctx.save(); ctx.translate(sp[0], sp[1]); ctx.rotate(sh);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 12; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#141933' : '#FFF8EB';
    ctx.fillRect(r * 16 - 16, -TRACK_HALF + c * (TRACK_HALF * 2 / 12), 16, TRACK_HALF * 2 / 12);
  }
  ctx.fillStyle = P.stoneDark;
  ctx.fillRect(-12, -TRACK_HALF - 34, 24, 30); ctx.fillRect(-12, TRACK_HALF + 4, 24, 30);
  ctx.restore();
}

function drawGongs(ctx) {
  for (const g of GONGS) {
    if (g.ring > 0) {
      ctx.beginPath(); ctx.arc(g.x, g.y, g.ring, 0, Math.PI * 2);
      ctx.lineWidth = 7; ctx.strokeStyle = `rgba(244,196,78,${Math.max(0, 0.85 - g.ring / 220)})`;
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(g.x, g.y, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#B87333'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#7A4A1F'; ctx.stroke();
    ctx.beginPath(); ctx.arc(g.x, g.y, 19, 0, Math.PI * 2);
    ctx.fillStyle = '#D99A4E'; ctx.fill();
    ctx.beginPath(); ctx.arc(g.x, g.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = P.gold; ctx.fill();
  }
}

export function drawKart(ctx, k, time) {
  ctx.save(); ctx.translate(k.x, k.y);
  // contact shadow
  ctx.beginPath(); ctx.ellipse(4, 8, 34, 20, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,18,42,0.55)'; ctx.fill();
  ctx.rotate(k.heading);
  // boost plume
  if (k.boost > 0) {
    const flick = 46 + Math.sin(time * 40 + k.x) * 14;
    const grad = ctx.createLinearGradient(-30, 0, -30 - flick, 0);
    grad.addColorStop(0, '#FFF4A3'); grad.addColorStop(0.45, '#FF6B00');
    grad.addColorStop(1, 'rgba(230,57,70,0)');
    ctx.beginPath();
    ctx.moveTo(-28, -11); ctx.lineTo(-30 - flick, 0); ctx.lineTo(-28, 11);
    ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
  }
  // wheels (rear 1.35x front)
  ctx.fillStyle = '#1B1F3B';
  for (const [wx, wy, s] of [[20, -24, 1], [20, 24, 1], [-20, -26, 1.35], [-20, 26, 1.35]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate((k.steerVis || 0) * 0.4);
    ctx.fillRect(-9 * s, -6 * s, 18 * s, 12 * s);
    ctx.restore();
  }
  // body
  ctx.beginPath();
  ctx.moveTo(36, 0); ctx.quadraticCurveTo(30, -20, 6, -21);
  ctx.lineTo(-24, -19); ctx.quadraticCurveTo(-34, 0, -24, 19);
  ctx.lineTo(6, 21); ctx.quadraticCurveTo(30, 20, 36, 0);
  ctx.fillStyle = k.colour; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,25,51,0.65)'; ctx.stroke();
  // racing stripe
  ctx.fillStyle = k.isPlayer ? '#FFFFFF' : 'rgba(255,255,255,0.75)';
  ctx.fillRect(-22, -4.5, 52, 9);
  // seat + driver helmet + scarf
  ctx.beginPath(); ctx.arc(-8, 0, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#141933'; ctx.fill();
  ctx.beginPath(); ctx.arc(-4, 0, 11.5, 0, Math.PI * 2);
  ctx.fillStyle = k.isPlayer ? '#FFD166' : '#F2E3C2'; ctx.fill();
  ctx.fillStyle = '#141933'; ctx.fillRect(1, -8, 7, 16); // visor
  ctx.strokeStyle = P.bougainvillea; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, 3);
  ctx.quadraticCurveTo(-30, 6 + Math.sin(time * 9 + k.y) * 4, -42, 2 + Math.sin(time * 11 + k.x) * 6);
  ctx.stroke();
  // drift charge arc at the rear bumper
  if (k.drifting && k.driftCharge > 0.02) {
    const tier = Math.max(1, driftTier(k.driftCharge));
    ctx.beginPath();
    ctx.arc(0, 0, 52, Math.PI * 0.72, Math.PI * 0.72 + k.driftCharge * Math.PI * 0.56);
    ctx.lineWidth = 7; ctx.strokeStyle = P.driftTier[tier - 1];
    ctx.shadowColor = P.driftTier[tier - 1]; ctx.shadowBlur = 12; ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
  // lotus shield bubble
  if (k.shield > 0) {
    ctx.beginPath(); ctx.arc(k.x, k.y, 52, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(76,224,210,0.22)'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,123,172,0.9)'; ctx.stroke();
  }
  // name plate
  ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,25,51,0.75)';
  const w = ctx.measureText(k.name).width + 16;
  ctx.beginPath(); ctx.roundRect(k.x - w / 2, k.y - 66, w, 24, 12); ctx.fill();
  ctx.fillStyle = k.isPlayer ? P.hudGold : '#FFFFFF';
  ctx.fillText(k.name, k.x, k.y - 49);
}

export function drawWorld(ctx, state, cam, time) {
  const { karts, lap } = state;
  const dawn = LAP_DAWN[Math.min(2, lap - 1)];
  // island ground with dawn warmth
  ctx.fillStyle = dawn.warm > 0.6 ? '#8FBE6E' : '#79A961';
  ctx.fillRect(cam.x - 700, cam.y - 420, 1400, 840);
  // scattered foliage blobs (deterministic)
  for (let i = 0; i < 90; i++) {
    const x = ((i * 733) % 2600) - 900, y = ((i * 521) % 2100) - 500;
    if (Math.abs(x - cam.x) > 760 || Math.abs(y - cam.y) > 480) continue;
    ctx.beginPath(); ctx.arc(x, y, 26 + (i % 5) * 9, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 ? 'rgba(94,145,83,0.55)' : 'rgba(217,30,99,0.28)'; ctx.fill();
  }
  drawPool(ctx, time);
  // track shadow bed, curbing, limestone surface, mortar seams
  trackPath(ctx, TRACK_HALF * 2 + 34, P.shadowSolid);
  drawCurbing(ctx);
  trackPath(ctx, TRACK_HALF * 2, P.track);
  ctx.setLineDash([4, 46]);
  trackPath(ctx, TRACK_HALF * 2 - 30, 'rgba(209,188,152,0.5)');
  ctx.setLineDash([]);
  // centre dashes
  ctx.setLineDash([26, 30]);
  trackPath(ctx, 5, 'rgba(255,248,235,0.85)');
  ctx.setLineDash([]);
  drawTempleDecor(ctx, lap);
  drawGongs(ctx);
  // item pads
  for (const pad of ITEM_PADS) {
    if (pad.taken > 0) continue;
    const bob = Math.sin(time * 4 + pad.x) * 4;
    ctx.save(); ctx.translate(pad.x, pad.y + bob); ctx.rotate(time * 1.6);
    ctx.fillStyle = P.gold; ctx.strokeStyle = '#141933'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-19, -19, 38, 38, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#141933'; ctx.font = '900 26px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('?', 0, 9);
    ctx.restore();
  }
  // dropped coconuts
  for (const hz of hazards) {
    ctx.beginPath(); ctx.arc(hz.x, hz.y, 17, 0, Math.PI * 2);
    ctx.fillStyle = ITEMS.coco.colour; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#5C3A17'; ctx.stroke();
    ctx.beginPath(); ctx.arc(hz.x - 5, hz.y - 5, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#3E2810'; ctx.fill();
  }
  // tire marks
  ctx.fillStyle = P.tireMark;
  for (const m of tireMarks) { ctx.beginPath(); ctx.arc(m.x, m.y, 5, 0, Math.PI * 2); ctx.fill(); }
  // hydro-skim wakes
  for (const k of karts) {
    if (k.skim > 0) {
      ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.heading);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-18, side * 14); ctx.lineTo(-120, side * 58); ctx.lineTo(-96, side * 14);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
  const sorted = [...karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, time);
  // particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = p.colour; ctx.fill();
  }
  ctx.globalAlpha = 1;
  // golden dawn wash grows each lap
  if (dawn.warm > 0) {
    ctx.fillStyle = `rgba(255,183,77,${0.10 * dawn.warm})`;
    ctx.fillRect(cam.x - 700, cam.y - 420, 1400, 840);
  }
}
