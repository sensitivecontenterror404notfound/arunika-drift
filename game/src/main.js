// ARUNIKA DRIFT — dawn kart racing on a temple island.
// Drift the dawn temple. Skim the lotus pools. Ring the bronze gongs.
import { PALETTE as P, WORLD } from './palette.js';
import { pointAt, headingAt, TRACK_HALF, regionAt, BOOST_PADS, COINS } from './trackGeometry.js';
import { makeKart, stepKart } from './kartPhysics.js';
import { updateDrift, updateGongs, driftTier } from './driftAndHydroSkim.js';
import { updateItems, useItem, hazards } from './itemSystem.js';
import { makeDriver, aiInput } from './aiRacers.js';
import { drawWorld, spawnParticles, stepParticles, tireMarks } from './dawnRenderer.js';
import { drawHud, drawRankCard, drawGarage } from './hudAndMinimap.js';
import { GARAGE, loadGarage, saveGarage, garageStats } from './garageCustomisation.js';
import { initAudio, engineSound, sfx } from './audioSynth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const NAMES = ['YOU', 'PLAYER 2', 'SARI', 'BIMA', 'LARAS', 'JAGAT'];
export const MULTIPLAYER = new URLSearchParams(location.search).has('multiplayer');
const keys = {};
addEventListener('keydown', (e) => { keys[e.code] = true; initAudio(); if (e.code === 'KeyR') reset(); });
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', initAudio);

let karts, drivers, player, state, raceTime, countdown, finished, popups, cam, lastCount;
const garage = loadGarage();
let mode = 'garage';
let paused = false, pausePrev = false;

function gridSlot(i) {
  // staggered formation, pole position ahead like real grand prix grids
  const row = Math.floor(i / 2), col = i % 2;
  const u = 0.997 - row * 0.0075 - col * 0.0038;
  const p = pointAt(u), h = headingAt(u);
  const lat = (col ? 1 : -1) * TRACK_HALF * 0.44;
  return { x: p[0] + Math.cos(h + Math.PI / 2) * lat,
           y: p[1] + Math.sin(h + Math.PI / 2) * lat, heading: h, u };
}

function reset() {
  karts = NAMES.map((name, i) =>
    makeKart(name, i === 0 ? P.player : P.rivals[i - 1], i === 0));
  // player starts 4th on the grid — the pack is the show
  const order = [3, 0, 1, 2, 4, 5];
  karts.forEach((k, i) => Object.assign(k, gridSlot(order[i])));
  player = karts[0];
  drivers = karts.map((_, i) => makeDriver(i + 1));
  hazards.length = 0; tireMarks.length = 0;
  raceTime = 0; countdown = 3.6; state && (state.bestLap = null, state.lapStart = 0, state.lastLap = null); finished = false; popups = []; lastCount = 4;
  cam = { x: player.x, y: player.y };
  state = { karts, player, lap: 1, raceTime: 0, popups };
  const gs = garageStats(garage);
  player.skill = gs.topSpeed; player.garage = garage; player.stats = gs;
}

function playerInput() {
  if (MULTIPLAYER) return {
    throttle: !!keys.KeyW, brake: !!keys.KeyS,
    steer: (keys.KeyA ? -1 : 0) + (keys.KeyD ? 1 : 0),
    drift: !!keys.ShiftLeft, useItem: !!keys.KeyE,
  };
  return {
    throttle: !!(keys.KeyW || keys.ArrowUp),
    brake: !!(keys.KeyS || keys.ArrowDown),
    steer: (keys.KeyA || keys.ArrowLeft ? -1 : 0) + (keys.KeyD || keys.ArrowRight ? 1 : 0),
    drift: !!(keys.ShiftLeft || keys.ShiftRight || keys.Space),
    useItem: !!keys.KeyE,
  };
}
function player2Input() {
  return {
    throttle: !!keys.ArrowUp, brake: !!keys.ArrowDown,
    steer: (keys.ArrowLeft ? -1 : 0) + (keys.ArrowRight ? 1 : 0),
    drift: !!keys.ShiftRight, useItem: !!keys.Slash,
  };
}

function popup(text, colour) { popups.push({ text, colour, life: 1.6 }); }

function handleEvents(events) {
  for (const ev of events) {
    const k = ev.kart;
    if (ev.type === 'boost' && k.isPlayer) { sfx.boost(ev.tier); popup(['', 'BOOST!', 'SUPER BOOST!', 'MAX BOOST!'][ev.tier], P.driftTier[ev.tier - 1]); }
    if (ev.type === 'gong') {
      spawnParticles(ev.gong.x, ev.gong.y, P.gold, 26, 190, 0.8, 5);
      if (k.isPlayer) { sfx.gong(); popup('GONG! MINI-TURBO', P.hudGold); }
    }
    if (ev.type === 'pickup' && k.isPlayer) sfx.pickup();
    if (ev.type === 'spin') {
      spawnParticles(k.x, k.y, '#FFF8EB', 18, 150, 0.7, 5);
      if (k.isPlayer) { sfx.spin(); popup('SPIN!', '#E63946'); }
    }
    if (ev.type === 'shieldBlock' && k.isPlayer) popup('SHIELD BLOCKED IT!', '#4CE0D2');
    if (ev.type === 'useItem' && k.isPlayer && ev.item === 'chili') sfx.boost(2);
  }
}

function update(dt, time) {
  const events = [];
  if (countdown > 0) {
    countdown -= dt;
    const c = Math.ceil(countdown - 0.6);
    if (c !== lastCount && c >= 0) { lastCount = c; sfx.count(c === 0); }
    if (countdown <= 0.6 && countdown + dt > 0.6) popup('GO!', '#7FB069');
  } else if (!finished) raceTime += dt;

  karts.forEach((k, i) => {
    let input;
    if (countdown > 0.6) input = { throttle: false, brake: true, steer: 0, drift: false };
    else if (k.isPlayer && !finished) input = playerInput();
    else if (MULTIPLAYER && i === 1 && !finished) input = player2Input();
    else input = aiInput(k, drivers[i], player.progress, time, dt);
    if (input.useItem) useItem(k, karts, events);
    updateDrift(k, input, dt, events);
    stepKart(k, input, dt);
    if (k.justSkimmed) {
      k.justSkimmed = false; k.skims = (k.skims || 0) + 1;
      spawnParticles(k.x, k.y, '#FFFFFF', 30, 220, 0.7, 5);
      if (k.isPlayer) { sfx.skim(); popup('HYDRO SKIM!', '#4CE0D2'); }
    }
    // drift sparks + tire marks
    if (k.drifting && Math.abs(k.speed) > 200) {
      const tier = Math.max(1, driftTier(k.driftCharge));
      spawnParticles(k.x - Math.cos(k.heading) * 26, k.y - Math.sin(k.heading) * 26,
                     P.driftTier[tier - 1], 3, 130, 0.45, 4.5);
      if (Math.random() < 0.6) tireMarks.push({ x: k.x, y: k.y });
      if (tireMarks.length > 420) tireMarks.splice(0, 40);
    }
    if (k.boost > 0) spawnParticles(k.x - Math.cos(k.heading) * 34, k.y - Math.sin(k.heading) * 34,
                                     '#FFB74D', 2, 90, 0.35, 5);
  });
  // kart-vs-kart bumps
  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
    const a = karts[i], b = karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 62) {
      const push = (62 - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      a.vx -= nx * 40; a.vy -= ny * 40; b.vx += nx * 40; b.vy += ny * 40;
      const impact = Math.abs((a.vx - b.vx) * nx + (a.vy - b.vy) * ny);
      if (impact > 90) {
        for (const k of [a, b]) {
          if (k.shield <= 0) k.damage = Math.min(100, k.damage + impact * 0.045);
          spawnParticles(k.x, k.y, '#FFB74D', 10, 170, 0.5, 4);
        }
        if (a.isPlayer || b.isPlayer) popup(`DAMAGE ${Math.round(player.damage)}%`, '#FF6B00');
      }
    }
  }
  for (const k of karts) {
    k.slip = 0;
    for (const r of karts) {
      if (r === k) continue;
      const dx = r.x - k.x, dy = r.y - k.y, d = Math.hypot(dx, dy);
      const ahead = (dx * Math.cos(k.heading) + dy * Math.sin(k.heading)) / (d || 1);
      if (d > 70 && d < 230 && ahead > 0.92) { k.slip = 1; k.boost = Math.max(k.boost, 0.12); }
    }
    if (k.slip && k.isPlayer && Math.random() < dt * 2) popup('SLIPSTREAM!', '#FFFFFF');
  }
  for (const k of karts) {
    if (k.damage > 55 && Math.random() < dt * 14)
      spawnParticles(k.x, k.y, 'rgba(60,60,70,0.9)', 2, 40, 0.9, 7);
    if (k.u > 0.985 || k.u < 0.015) { // pit lane by the start arch repairs you
      if (k.damage > 0) {
        k.damage = Math.max(0, k.damage - dt * 26);
        if (k.isPlayer && Math.random() < dt * 2) popup('REPAIRING…', '#7FB069');
      }
    }
  }
  for (const k of karts) {
    for (const pad of BOOST_PADS)
      if (Math.hypot(k.x - pad.x, k.y - pad.y) < 58) k.boost = Math.max(k.boost, 0.9);
    for (const coin of COINS) {
      if (!coin.taken && Math.hypot(k.x - coin.x, k.y - coin.y) < 44) {
        coin.taken = true; k.coins = (k.coins || 0) + 1;
        k.boost = Math.max(k.boost, 0.22);
        if (k.isPlayer) popup(`COIN ×${k.coins}`, '#FFD166');
      }
    }
  }
  if (player.shortcut && player.shortcut !== state.lastShortcut) {
    state.lastShortcut = player.shortcut;
    popup(`BONUS ROUTE · ${player.shortcut}`, '#4CE0D2');
  } else if (!player.shortcut) state.lastShortcut = null;
  karts.forEach((k) => { k.rain = !!state.rain; });
  updateItems(karts, dt, events);
  updateGongs(karts, dt, events);
  handleEvents(events);
  // places by progress
  [...karts].sort((a, b) => b.progress - a.progress)
    .forEach((k, i) => { k.place = i + 1; });
  const region = regionAt(player.u);
  if (region !== state.region && countdown <= 0) {
    state.region = region;
    popup({ city: 'NEON CITY', village: 'LOTUS VILLAGE', mountain: 'MOUNT ARUNIKA',
            beach: 'NONGSA BEACH', temple: 'SUN TEMPLE' }[region], '#FFD166');
  }
  if (player.lap !== state.timedLap && countdown <= 0) {
    if (state.timedLap) {
      state.lastLap = raceTime - (state.lapStart || 0);
      if (!state.bestLap || state.lastLap < state.bestLap) {
        state.bestLap = state.lastLap;
        popup('BEST LAP!', '#FFD166');
      }
    }
    state.timedLap = player.lap; state.lapStart = raceTime;
    if (player.lap === 3) { popup('FINAL LAP · RAIN!', '#7FDBFF'); state.rain = true; }
    if (player.lap === 2) popup('LAP 2 · SUNRISE', '#FF8C1A');
  }
  state.lap = Math.min(3, player.lap);
  state.raceTime = raceTime;
  if (!finished && player.lap > 3) {
    finished = true; sfx.finish();
    spawnParticles(player.x, player.y, P.bougainvillea, 60, 300, 1.4, 6);
    spawnParticles(player.x, player.y, P.gold, 60, 260, 1.4, 5);
  }
  for (const pop of popups) pop.life -= dt;
  popups = popups.filter((p) => p.life > 0);
  state.popups = popups;
  stepParticles(dt);
  engineSound(Math.min(1, Math.abs(player.speed || 0) / 640), !!player.drifting);
  // camera: look ahead of the player, eased
  const tx = player.x + player.vx * 0.32, ty = player.y + player.vy * 0.32;
  cam.x += (tx - cam.x) * Math.min(1, dt * 4.5);
  cam.y += (ty - cam.y) * Math.min(1, dt * 4.5);
}

function draw(time) {
  ctx.save();
  ctx.translate(WORLD.w / 2 - cam.x, WORLD.h / 2 - cam.y);
  drawWorld(ctx, state, cam, time);
  ctx.restore();
  drawHud(ctx, state);
  if (mode === 'garage' && !SHOT) drawGarage(ctx, garage);
  if (countdown > 0.6 && mode !== 'garage') {
    ctx.textAlign = 'center';
    ctx.font = '900 130px system-ui, sans-serif';
    ctx.lineWidth = 14; ctx.strokeStyle = P.ink;
    const n = String(Math.ceil(countdown - 0.6));
    ctx.strokeText(n, 640, 400);
    ctx.fillStyle = P.hudGold; ctx.fillText(n, 640, 400);
    ctx.font = '900 40px system-ui, sans-serif'; ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 8; ctx.strokeText('ARUNIKA DRIFT', 640, 250);
    ctx.fillText('ARUNIKA DRIFT', 640, 250);
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.strokeText('Drift the dawn temple. Skim the lotus pools.', 640, 288);
    ctx.fillText('Drift the dawn temple. Skim the lotus pools.', 640, 288);
  }
  if (finished) drawRankCard(ctx, state);
}

// ---- staged screenshot states (?shot=1..4), real renders of the real game ----
function stageShot(n) {
  reset(); countdown = 0; raceTime = [0, 52.4, 71.2, 98.4, 98.4][n];
  const place = (k, u, lat, speed, extra = {}) => {
    const p = pointAt(u), h = headingAt(u);
    k.x = p[0] + Math.cos(h + Math.PI / 2) * lat * TRACK_HALF;
    k.y = p[1] + Math.sin(h + Math.PI / 2) * lat * TRACK_HALF;
    k.heading = h + (extra.headingOff || 0);
    k.vx = Math.cos(k.heading) * speed; k.vy = Math.sin(k.heading) * speed;
    k.speed = speed; k.u = u; k.lap = extra.lap || 2;
    k.progress = (k.lap - 1) + u;
    Object.assign(k, extra.fields || {});
  };
  if (n === 1) { // cover: lap 2 hairpin, tier-2 drift, gong ringing, 2nd place
    place(player, 0.472, 0.35, 430, { headingOff: 0.5, fields: { drifting: 1, driftCharge: 0.85, item: 'chili', place: 2 } });
    place(karts[1], 0.487, -0.35, 440, { fields: { place: 1 } });
    place(karts[2], 0.460, -0.55, 420, { fields: { place: 3 } });
    place(karts[3], 0.452, 0.55, 415, { fields: { place: 4 } });
    place(karts[4], 0.444, -0.15, 405, { fields: { place: 5 } });
    place(karts[5], 0.436, 0.3, 400, { fields: { place: 6 } });
    import('./trackGeometry.js').then(({ GONGS }) => { GONGS[1].ring = 70; });
    popup('GONG! MINI-TURBO', P.hudGold);
  } else if (n === 2) { // item fight: lotus shield up, rival spun on coconut
    place(player, 0.105, -0.15, 455, { fields: { shield: 6, item: null, place: 2 } });
    place(karts[1], 0.117, 0.3, 450, { fields: { place: 1 } });
    place(karts[2], 0.097, 0.45, 60, { headingOff: 1.9, fields: { spin: 1.2, place: 3 } });
    place(karts[3], 0.093, -0.5, 430, { fields: { place: 4 } });
    place(karts[4], 0.085, 0.1, 420, { fields: { place: 5 } });
    place(karts[5], 0.077, -0.25, 410, { fields: { place: 6 } });
    hazards.push({ x: karts[2].x + 30, y: karts[2].y + 18, arm: 0, owner: player, age: 2 });
    popup('SHIELD ACTIVE', '#4CE0D2');
  } else if (n === 3) { // lap 3 hydro-skim overtake into 1st
    place(player, 0.40, 0.1, 560, { fields: { boost: 1.2, skim: 0.9, item: 'lotus', place: 1, lap: 3 } });
    player.x = 1460; player.y = 1980; player.heading = -0.5;
    player.vx = Math.cos(-0.5) * 560; player.vy = Math.sin(-0.5) * 560;
    place(karts[1], 0.415, -0.3, 470, { fields: { place: 2, lap: 3 } });
    place(karts[2], 0.392, 0.5, 445, { fields: { place: 3, lap: 3 } });
    place(karts[3], 0.385, -0.45, 435, { fields: { place: 4, lap: 3 } });
    place(karts[4], 0.378, 0.15, 425, { fields: { place: 5, lap: 3 } });
    place(karts[5], 0.37, -0.2, 415, { fields: { place: 6, lap: 3 } });
    spawnParticles(player.x, player.y, '#FFFFFF', 40, 240, 0.9, 6);
    popup('HYDRO SKIM!', '#4CE0D2');
  } else if (n === 4) { // finish freeze-frame, S rank card over the circuit
    place(player, 0.004, 0, 480, { fields: { boost: 0.8, place: 1, lap: 4, drifts: 9, skims: 3, gongs: 2 } });
    place(karts[1], 0.985, 0.35, 460, { fields: { place: 2, lap: 3 } });
    place(karts[2], 0.976, -0.4, 450, { fields: { place: 3, lap: 3 } });
    place(karts[3], 0.968, 0.1, 440, { fields: { place: 4, lap: 3 } });
    place(karts[4], 0.96, -0.15, 430, { fields: { place: 5, lap: 3 } });
    place(karts[5], 0.952, 0.45, 420, { fields: { place: 6, lap: 3 } });
    finished = true;
    spawnParticles(player.x, player.y, P.bougainvillea, 70, 320, 1.6, 6);
    spawnParticles(player.x, player.y, P.gold, 70, 280, 1.6, 5);
  }
  const region = regionAt(player.u);
  if (region !== state.region && countdown <= 0) {
    state.region = region;
    popup({ city: 'NEON CITY', village: 'LOTUS VILLAGE', mountain: 'MOUNT ARUNIKA',
            beach: 'NONGSA BEACH', temple: 'SUN TEMPLE' }[region], '#FFD166');
  }
  state.lap = Math.min(3, player.lap);
  state.raceTime = raceTime;
  cam = { x: player.x + player.vx * 0.32, y: player.y + player.vy * 0.32 };
  // warm the particle/tire systems so the still reads as motion
  for (let i = 0; i < 26; i++) {
    const ev = [];
    karts.forEach((k) => {
      if (k.drifting) spawnParticles(k.x - Math.cos(k.heading) * 26, k.y - Math.sin(k.heading) * 26,
                                     P.driftTier[1], 3, 130, 0.45, 4.5);
      tireMarks.push({ x: k.x - k.vx * i * 0.016, y: k.y - k.vy * i * 0.016 });
    });
    stepParticles(0.016);
  }
}

const shot = new URLSearchParams(location.search).get('shot');
const SHOT = !!shot;
if (shot) stageShot(Number(shot)); else reset();

let last = performance.now();
let garageKeysPrev = {};
function garageInput() {
  const cycle = (code, field, count) => {
    if (keys[code] && !garageKeysPrev[code]) {
      garage[field] = (garage[field] + 1) % count; saveGarage(garage);
      player.garage = garage; player.stats = garageStats(garage);
      player.skill = player.stats.topSpeed;
    }
    garageKeysPrev[code] = !!keys[code];
  };
  cycle('Digit1', 'colour', GARAGE.colours.length);
  cycle('Digit2', 'livery', GARAGE.liveries.length);
  cycle('Digit3', 'spoiler', GARAGE.spoilers.length);
  cycle('Digit4', 'wheels', GARAGE.wheels.length);
  cycle('Digit5', 'engine', GARAGE.engines.length);
  cycle('Digit6', 'model', GARAGE.models.length);
  if (keys.Enter) { mode = 'race'; countdown = 3.6; }
}
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (keys.KeyP && !pausePrev) paused = !paused;
  pausePrev = !!keys.KeyP;
  if (!shot && !paused) { if (mode === 'garage') garageInput(); else update(dt, now / 1000); }
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
