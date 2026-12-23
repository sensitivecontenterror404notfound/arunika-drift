// ARUNIKA DRIFT — dawn kart racing on a temple island.
// Drift the dawn temple. Skim the lotus pools. Ring the bronze gongs.
import { PALETTE as P, WORLD } from './palette.js';
import { pointAt, headingAt, TRACK_HALF, regionAt, BOOST_PADS, COINS } from './trackGeometry.js';
import { makeKart, stepKart } from './kartPhysics.js';
import { updateDrift, updateGongs, driftTier } from './driftAndHydroSkim.js';
import { updateItems, useItem, hazards, rockets } from './itemSystem.js';
import { makeDriver, aiInput } from './aiRacers.js';
import { spawnParticles, stepParticles, tireMarks } from './dawnRenderer.js';
import { buildScene, makeKartMesh, syncKartMesh, to3 } from './threeRenderer.js';
import { GONGS, ITEM_PADS, heightAt, BOOST_PADS as BP3, COINS as CN3 } from './trackGeometry.js';
import { drawHud, drawRankCard, drawGarage } from './hudAndMinimap.js';
import { GARAGE, loadGarage, saveGarage, garageStats, liveryTexture } from './garageCustomisation.js';
import { initAudio, engineSound, sfx } from './audioSynth.js';
import * as THREE_NS from '../vendor/three.module.min.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const NAMES = ['YOU', 'PLAYER 2', 'SARI', 'BIMA', 'LARAS', 'JAGAT'];
const MULTIPLAYER = new URLSearchParams(location.search).has('multiplayer');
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
          if (k.shield <= 0) k.damage = Math.min(100, k.damage + impact * 0.055);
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

const view = buildScene();
let kartMeshes = [];
function draw(time) {
  if (kartMeshes.length !== karts.length) {
    kartMeshes = karts.map((k, i) => { const m = makeKartMesh(k.colour, k.isPlayer, i); view.scene.add(m); return m; });
  }
  karts.forEach((k, i) => syncKartMesh(kartMeshes[i], k, time));
  { // player customisation: model + colour + livery + spoiler + wheels
    if (kartMeshes[0].userData.model !== (garage.model ?? 0)) {
      const fresh = makeKartMesh(karts[0].colour, true, garage.model ?? 0);
      fresh.userData.model = garage.model ?? 0;
      view.scene.remove(kartMeshes[0]); view.scene.add(fresh);
      kartMeshes[0] = fresh;
      syncKartMesh(fresh, karts[0], time);
    }
    const mesh = kartMeshes[0],
      sig = `${garage.colour}-${garage.livery}-${garage.spoiler}-${garage.wheels}-${garage.model ?? 0}`;
    if (mesh.userData.garageSig !== sig) {
      mesh.userData.garageSig = sig;
      const body = mesh.children[0];
      body.material = body.material.clone();
      body.material.map = liveryTexture(THREE_NS, GARAGE.colours[garage.colour], garage.livery);
      body.material.color.set(0xffffff); body.material.needsUpdate = true;
      mesh.children.forEach((c) => {
        if (c.userData.part === 'spoiler') c.visible = garage.spoiler > 0,
          c.scale.set(1, garage.spoiler === 2 ? 1.7 : 1, 1);
        if (c.userData.part === 'wheel')
          c.scale.setScalar(garage.wheels === 1 ? 1.28 : garage.wheels === 2 ? 0.92 : 1);
      });
    }
  }
  view.gongMeshes.forEach((gm, i) => {
    const g = GONGS[i];
    gm.grp.position.y = heightAt(g.u);
    gm.ring.material.opacity = g.ring > 0 ? Math.max(0, 0.9 - g.ring / 200) : 0;
    const r = 1 + g.ring * 0.05; gm.ring.scale.set(r, r, 1);
  });
  view.padMeshes.forEach((m, i) => {
    m.visible = ITEM_PADS[i].taken <= 0;
    m.rotation.y = time * 2.2;
    m.position.y = heightAt([0.12,0.36,0.58,0.88][Math.floor(i/3)]) + 1.0 + Math.sin(time * 3.4 + i) * 0.22;
  });
  { // rockets + ground hazards, pooled meshes
    if (!view.fxPool) {
      view.fxPool = { rockets: [], hazards: [] };
      for (let i = 0; i < 8; i++) {
        const r = new THREE_NS.Group();
        const body = new THREE_NS.Mesh(new THREE_NS.CylinderGeometry(0.22, 0.22, 1.5, 10),
          new THREE_NS.MeshStandardMaterial({ color: 0xe8e8f0, roughness: 0.3, metalness: 0.6 }));
        body.rotation.z = Math.PI / 2; r.add(body);
        const tip = new THREE_NS.Mesh(new THREE_NS.ConeGeometry(0.24, 0.6, 10),
          new THREE_NS.MeshBasicMaterial({ color: 0xff2e00 }));
        tip.rotation.z = -Math.PI / 2; tip.position.x = 1.0; r.add(tip);
        const flame = new THREE_NS.Mesh(new THREE_NS.ConeGeometry(0.3, 1.4, 10),
          new THREE_NS.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.9 }));
        flame.rotation.z = Math.PI / 2; flame.position.x = -1.3; r.add(flame);
        r.visible = false; view.scene.add(r); view.fxPool.rockets.push(r);
      }
      for (let i = 0; i < 16; i++) {
        const hz = new THREE_NS.Mesh(new THREE_NS.SphereGeometry(0.55, 12, 10),
          new THREE_NS.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.9 }));
        hz.visible = false; view.scene.add(hz); view.fxPool.hazards.push(hz);
      }
    }
    view.fxPool.rockets.forEach((m, i) => {
      const r = rockets[i];
      m.visible = !!r;
      if (r) { m.position.set(r.x * 0.05, heightAt(player.u) + 0.8, r.y * 0.05); m.rotation.y = -r.heading; }
    });
    view.fxPool.hazards.forEach((m, i) => {
      const hz = hazards[i];
      m.visible = !!hz;
      if (hz) {
        m.position.set(hz.x * 0.05, heightAt(player.u) + 0.4, hz.y * 0.05);
        m.material.color.set(hz.kind === 'oil' ? 0x14161f : hz.kind === 'bomb' ? 0x222533 : 0x8a5a2b);
        m.scale.set(1, hz.kind === 'oil' ? 0.18 : 1, 1);
      }
    });
    kartMeshes.forEach((m, i) => {
      const k = karts[i];
      m.traverse((c) => {
        if (c.material && c.material.transparent !== undefined && c.geometry) {
          if (k.ghost > 0) { c.material.transparent = true; c.material.opacity = 0.38; }
          else if (c.material.opacity === 0.38) { c.material.opacity = 1; c.material.transparent = false; }
        }
      });
      if (k.wings > 0) m.position.y += 1.1 + Math.sin(time * 4 + i) * 0.15;
      if (k.frozen > 0) m.position.y += 0.05;
      if (!m.userData.fx) {
        const fx = new THREE_NS.Group();
        const ice = new THREE_NS.Mesh(new THREE_NS.SphereGeometry(2.3, 18, 14),
          new THREE_NS.MeshBasicMaterial({ color: 0x7fdbff, transparent: true, opacity: 0.4,
                                           depthWrite: false }));
        ice.position.y = 1.0; ice.name = 'ice'; fx.add(ice);
        const ring = new THREE_NS.Mesh(new THREE_NS.TorusGeometry(2.6, 0.12, 8, 32),
          new THREE_NS.MeshBasicMaterial({ color: 0xb388ff, transparent: true, opacity: 0.85 }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.25; ring.name = 'magnet'; fx.add(ring);
        const aura = new THREE_NS.Mesh(new THREE_NS.SphereGeometry(2.15, 18, 14),
          new THREE_NS.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.3,
                                           blending: THREE_NS.AdditiveBlending, depthWrite: false }));
        aura.position.y = 1.0; aura.name = 'star'; fx.add(aura);
        m.add(fx); m.userData.fx = fx;
      }
      m.userData.fx.children.forEach((c) => {
        c.visible = (c.name === 'ice' && k.frozen > 0) ||
                    (c.name === 'magnet' && k.magnet > 0) ||
                    (c.name === 'star' && k.star > 0);
        if (c.visible && c.name === 'magnet') c.rotation.z = time * 3;
      });
    });
  }
  view.coinMeshes.forEach((m, i) => { m.visible = !CN3[i].taken; m.rotation.y = time * 3.4 + i; });
  view.boostPadMeshes.forEach((m, i) => { m.material.color.setHSL(0.08, 1, 0.5 + Math.sin(time * 6 + i) * 0.14); });
  const an = view.animated;
  an.clouds.forEach((c, i) => { c.position.x += Math.sin(time * 0.02 + i) * 0.004 + 0.012; if (c.position.x > 260) c.position.x = -160; });
  an.birds.forEach((b) => {
    const a = time * 0.14 + b.userData.phase;
    b.position.set(35 + Math.cos(a) * b.userData.radius, b.userData.height + Math.sin(time + b.userData.phase) * 1.6,
                   55 + Math.sin(a) * b.userData.radius);
    b.rotation.y = -a;
    b.children.forEach((w, wi) => { w.rotation.x = (wi ? 1 : -1) * (0.5 + Math.sin(time * 9 + b.userData.phase) * 0.55); });
  });
  an.boats.forEach((b, i) => { b.position.y = -0.25 + Math.sin(time * 1.3 + i * 1.7) * 0.16; b.rotation.z = Math.sin(time + i) * 0.05; });
  if (an.windmill) an.windmill.rotation.z = time * 0.9;
  const back = 11.5, up = 4.6 + heightAt(player.u);
  const cx = player.x - Math.cos(player.heading) * back * 20;
  const cy = player.y - Math.sin(player.heading) * back * 20;
  view.camera.position.lerp(to3(cx, cy, up), shot ? 1 : 0.14);
  const look = to3(player.x + Math.cos(player.heading) * 260,
                   player.y + Math.sin(player.heading) * 260, heightAt(player.u) + 1.1);
  view.camera.lookAt(look);
  const lapWarm = [0.15, 0.55, 1.0][Math.min(2, player.lap - 1)];
  { // per-region colour grade: neon city, misty mountain, golden beach
    const grades = { city: 0xc9b8e8, village: 0xf2d8a7, mountain: 0xbdd3e6,
                     beach: 0xf7d9a0, temple: 0xf2c49b };
    const target = new THREE_NS.Color(grades[regionAt(player.u)] || 0xf2c49b);
    view.scene.fog.color.lerp(target, 0.03);
  }
  view.sky.material.uniforms.warm.value = lapWarm;
  view.sun.position.set(player.x * 0.05 - 60, 42 + lapWarm * 46, player.y * 0.05 - 34);
  view.sun.target.position.set(player.x * 0.05, 0, player.y * 0.05);
  if (MULTIPLAYER) {
    const r = view.renderer;
    r.setScissorTest(true);
    // top half: player 1
    r.setViewport(0, 360, 1280, 360); r.setScissor(0, 360, 1280, 360);
    view.camera.aspect = 1280 / 360; view.camera.updateProjectionMatrix();
    r.render(view.scene, view.camera);
    // bottom half: player 2 chase cam
    const p2 = karts[1];
    const c2x = p2.x - Math.cos(p2.heading) * 230, c2y = p2.y - Math.sin(p2.heading) * 230;
    view.camera.position.copy(to3(c2x, c2y, 4.6 + heightAt(p2.u)));
    view.camera.lookAt(to3(p2.x + Math.cos(p2.heading) * 260, p2.y + Math.sin(p2.heading) * 260, heightAt(p2.u) + 1.1));
    r.setViewport(0, 0, 1280, 360); r.setScissor(0, 0, 1280, 360);
    r.render(view.scene, view.camera);
    r.setScissorTest(false); r.setViewport(0, 0, 1280, 720);
    view.camera.aspect = 1280 / 720; view.camera.updateProjectionMatrix();
  } else {
    { // dynamic FOV + camera shake sells speed in stills and motion
    const targetFov = 62 + Math.min(16, Math.abs(player.speed || 0) / 46) + (player.boost > 0 ? 7 : 0);
    if (Math.abs(view.camera.fov - targetFov) > 0.1) {
      view.camera.fov += (targetFov - view.camera.fov) * 0.08;
      view.camera.updateProjectionMatrix();
    }
  }
  view.renderer.render(view.scene, view.camera);
  }
  ctx.clearRect(0, 0, WORLD.w, WORLD.h);
  { // cinematic vignette + magenta/cyan grade wash
    const vg = ctx.createRadialGradient(640, 360, 380, 640, 360, 860);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(16,4,36,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = 'rgba(255,46,147,0.05)'; ctx.fillRect(0, 0, 1280, 720);
  }
  drawHud(ctx, state);
  if (mode === 'garage' && !SHOT) drawGarage(ctx, garage);
  if (player.boost > 0 || Math.abs(player.speed || 0) > 520) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + time * 2.4;
      const r0 = 430, r1 = 430 + 90 + Math.sin(time * 18 + i) * 40;
      ctx.beginPath();
      ctx.moveTo(640 + Math.cos(a) * r0, 360 + Math.sin(a) * r0 * 0.62);
      ctx.lineTo(640 + Math.cos(a) * r1, 360 + Math.sin(a) * r1 * 0.62);
      ctx.stroke();
    }
  }
  if (MULTIPLAYER) {
    ctx.fillStyle = '#FFD166'; ctx.font = '900 26px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('P1 · WASD + SHIFT + E', 26, 348);
    ctx.fillText(`P2 · ARROWS + R-SHIFT + /   ·   P2 ${['1ST','2ND','3RD','4TH','5TH','6TH'][karts[1].place - 1]}`, 26, 700);
    ctx.fillStyle = 'rgba(20,25,51,0.85)'; ctx.fillRect(0, 358, 1280, 4);
  }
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
