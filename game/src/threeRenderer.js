// ARUNIKA DRIFT 3D — Three.js temple island at dawn: chase camera, dynamic
// shadows, limestone circuit ribbon, turquoise pool, shrines, gongs, karts
// with drivers. Same physics/items/AI as the 2D build, GTA-style presentation.
import * as THREE from '../vendor/three.module.js';
import { CENTERLINE, TRACK_HALF, POOL, GONGS, ITEM_PADS, pointAt, headingAt } from './trackGeometry.js';
import { hazards } from './itemSystem.js';

const S = 0.05; // world units -> metres
export const to3 = (x, y, z = 0) => new THREE.Vector3(x * S, z, y * S);

export function buildScene() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(1280, 720);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  document.body.prepend(renderer.domElement);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf6c98b, 90, 340);
  const camera = new THREE.PerspectiveCamera(62, 1280 / 720, 0.1, 600);

  // dawn sky dome (gradient shader)
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(480, 24, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { warm: { value: 0.4 } },
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; uniform float warm;
        void main(){ float h = normalize(vP).y;
          vec3 horizon = mix(vec3(0.98,0.62,0.38), vec3(1.0,0.78,0.45), warm);
          vec3 zenith = mix(vec3(0.24,0.30,0.58), vec3(0.36,0.55,0.85), warm);
          vec3 c = mix(horizon, zenith, smoothstep(0.0,0.55,h));
          gl_FragColor = vec4(c,1.0); }`,
    }));
  scene.add(sky);

  const sun = new THREE.DirectionalLight(0xffd9a0, 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
  sun.shadow.camera.far = 320; sun.shadow.bias = -0.0004;
  scene.add(sun); scene.add(sun.target);
  scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x8a6a44, 0.85));

  const mat = (colour, rough = 0.9, metal = 0) =>
    new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal });

  // island ground + surrounding sea
  const sea = new THREE.Mesh(new THREE.CircleGeometry(460, 40),
    new THREE.MeshStandardMaterial({ color: 0x0e6e7e, roughness: 0.25, metalness: 0.35 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -0.55; scene.add(sea);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 44), mat(0x6f9e52, 1));
  ground.rotation.x = -Math.PI / 2; ground.position.set(20, -0.06, 26);
  ground.receiveShadow = true; scene.add(ground);
  const beach = new THREE.Mesh(new THREE.CircleGeometry(162, 44), mat(0xe8d3a4, 1));
  beach.rotation.x = -Math.PI / 2; beach.position.set(20, -0.14, 26);
  beach.receiveShadow = true; scene.add(beach);

  // circuit ribbon with curbing strips
  const ribbon = (halfW, y, colour, rough = 0.95) => {
    const pos = [], idx = [], n = CENTERLINE.length;
    for (let i = 0; i <= n; i++) {
      const u = (i % n) / n, p = CENTERLINE[i % n], h = headingAt(u);
      const nx = Math.cos(h + Math.PI / 2), ny = Math.sin(h + Math.PI / 2);
      pos.push((p[0] + nx * halfW) * S, y, (p[1] + ny * halfW) * S,
               (p[0] - nx * halfW) * S, y, (p[1] - ny * halfW) * S);
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = mat(colour, rough); m.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geo, m);
    mesh.receiveShadow = true; scene.add(mesh);
    return mesh;
  };
  ribbon(TRACK_HALF + 14, 0.0, 0xb8432e);            // terracotta bed
  ribbon(TRACK_HALF, 0.045, 0xe6d5b8);               // limestone surface
  ribbon(3.2, 0.07, 0xfff8eb);                       // centre line

  // curbing blocks alternating terracotta / bone
  const curbGeo = new THREE.BoxGeometry(1.7, 0.16, 0.62);
  const curbRed = mat(0xb8432e), curbBone = mat(0xfff8eb);
  for (let i = 0; i < CENTERLINE.length; i += 3) {
    const u = i / CENTERLINE.length, p = CENTERLINE[i], h = headingAt(u);
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(curbGeo, (Math.floor(i / 3) % 2) ? curbRed : curbBone);
      const x = p[0] + Math.cos(h + Math.PI / 2) * side * (TRACK_HALF + 7);
      const y = p[1] + Math.sin(h + Math.PI / 2) * side * (TRACK_HALF + 7);
      m.position.set(x * S, 0.08, y * S); m.rotation.y = -h;
      m.receiveShadow = true; scene.add(m);
    }
  }

  // lotus pool
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 36),
    new THREE.MeshStandardMaterial({ color: 0x0f8c8c, roughness: 0.15, metalness: 0.4 }));
  pool.rotation.x = -Math.PI / 2; pool.rotation.z = POOL.rot;
  pool.scale.set(POOL.rx * S, POOL.ry * S, 1);
  pool.position.set(POOL.x * S, 0.06, POOL.y * S);
  pool.receiveShadow = true; scene.add(pool);
  const padMat = mat(0x2e9e6b), lotusMat = mat(0xff7bac, 0.6);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.399, r = 0.25 + (i % 5) * 0.14;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.85, 10), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set((POOL.x + Math.cos(a) * POOL.rx * r) * S, 0.1,
                     (POOL.y + Math.sin(a) * POOL.ry * r) * S);
    scene.add(pad);
    if (i % 3 === 0) {
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), lotusMat);
      bloom.position.copy(pad.position); bloom.position.y = 0.3;
      bloom.castShadow = true; scene.add(bloom);
    }
  }

  // stepped shrines with bougainvillea + palm-ish trees around the circuit
  const stone = mat(0xc9a877), stoneDark = mat(0xb8946a), sand = mat(0xf2e3c2);
  const boug = mat(0xd91e63, 0.8), leaf = mat(0x3f7d3a, 1), trunk = mat(0x7a5230, 1);
  const gold = mat(0xf4c44e, 0.35, 0.75);
  for (let idx = 0; idx < 26; idx++) {
    const u = idx / 26 + 0.02, p = pointAt(u), h = headingAt(u);
    const side = idx % 2 ? 1 : -1;
    const dist = TRACK_HALF + 85 + (idx % 4) * 55;
    const x = (p[0] + Math.cos(h + Math.PI / 2) * side * dist) * S;
    const z = (p[1] + Math.sin(h + Math.PI / 2) * side * dist) * S;
    if (idx % 3 === 0) { // shrine
      const g = new THREE.Group();
      [[3.4, 1.1, stoneDark], [2.6, 1.0, stone], [1.8, 0.95, sand]].forEach(([w, hh, m], i) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, w), m);
        b.position.y = 0.55 + i * 1.0; b.castShadow = b.receiveShadow = true; g.add(b);
      });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), gold);
      orb.position.y = 3.7; orb.castShadow = true; g.add(orb);
      for (let i = 0; i < 8; i++) {
        const cl = new THREE.Mesh(new THREE.SphereGeometry(0.4 + (i % 3) * 0.14, 8, 7), boug);
        const a = i / 8 * Math.PI * 2;
        cl.position.set(Math.cos(a) * 1.75, 0.5 + (i % 2) * 0.8, Math.sin(a) * 1.75);
        cl.castShadow = true; g.add(cl);
      }
      g.position.set(x, 0, z); g.rotation.y = -h; scene.add(g);
    } else { // tree
      const g = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.6, 7), trunk);
      t.position.y = 1.3; t.castShadow = true; g.add(t);
      for (let i = 0; i < 4; i++) {
        const c = new THREE.Mesh(new THREE.SphereGeometry(1.25 - i * 0.18, 10, 8),
                                 i === 3 && idx % 5 === 0 ? boug : leaf);
        c.position.set((i % 2 - 0.5) * 0.9, 3.0 + i * 0.55, ((i + 1) % 2 - 0.5) * 0.9);
        c.castShadow = true; g.add(c);
      }
      g.position.set(x, 0, z); scene.add(g);
    }
  }

  // start arch
  {
    const p = pointAt(0), h = headingAt(0);
    const g = new THREE.Group();
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.4, 0.9), stoneDark);
      pillar.position.set(0, 2.7, side * (TRACK_HALF + 16) * S);
      pillar.castShadow = true; g.add(pillar);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, (TRACK_HALF * 2 + 40) * S), stone);
    beam.position.y = 5.6; beam.castShadow = true; g.add(beam);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.1, 6.4), gold);
    sign.position.y = 5.6; g.add(sign);
    g.position.set(p[0] * S, 0, p[1] * S); g.rotation.y = -h;
    scene.add(g);
  }

  // bronze gongs on frames + shockwave rings
  const gongMeshes = GONGS.map((g) => {
    const grp = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.22, 26),
      mat(0xb87333, 0.32, 0.85));
    disc.rotation.z = Math.PI / 2; disc.position.y = 2.1; disc.castShadow = true;
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), gold);
    boss.position.set(0.18, 2.1, 0); boss.castShadow = true;
    grp.add(disc, boss);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.6, 6), trunk);
      leg.position.set(0, 1.8, side * 1.5); leg.castShadow = true; grp.add(leg);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xf4c44e, transparent: true, opacity: 0 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.25; grp.add(ring);
    grp.position.set(g.x * S, 0, g.y * S);
    scene.add(grp);
    return { grp, ring };
  });

  // item pads (floating gold cubes)
  const padMeshes = ITEM_PADS.map((pad) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15),
      new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.3, metalness: 0.6,
                                     emissive: 0x664d00 }));
    m.position.set(pad.x * S, 1.0, pad.y * S); m.castShadow = true;
    scene.add(m); return m;
  });

  return { renderer, scene, camera, sun, sky, gongMeshes, padMeshes };
}

export function makeKartMesh(colour, isPlayer) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colour), roughness: 0.32, metalness: 0.55 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.42, 1.5), bodyMat);
  body.position.y = 0.42; body.castShadow = true; g.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.95), bodyMat);
  nose.position.set(1.55, 0.36, 0); nose.castShadow = true; g.add(nose);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.1, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
  stripe.position.y = 0.66; g.add(stripe);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.75, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x141933, roughness: 0.85 }));
  seat.position.set(-0.55, 0.72, 0); seat.castShadow = true; g.add(seat);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 1.7), bodyMat);
  spoiler.position.set(-1.35, 1.02, 0); spoiler.castShadow = true; g.add(spoiler);
  // driver: torso, helmet, visor, scarf
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.42, 4, 10),
    new THREE.MeshStandardMaterial({ color: isPlayer ? 0x1e5eff : 0x333a55, roughness: 0.8 }));
  torso.position.set(-0.35, 1.05, 0); torso.rotation.z = -0.18; torso.castShadow = true; g.add(torso);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.37, 16, 13),
    new THREE.MeshStandardMaterial({ color: isPlayer ? 0xffd166 : 0xf2e3c2,
                                   roughness: 0.22, metalness: 0.35 }));
  helmet.position.set(-0.22, 1.62, 0); helmet.castShadow = true; g.add(helmet);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x10131f, roughness: 0.12, metalness: 0.7 }));
  visor.position.set(0.05, 1.64, 0); g.add(visor);
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.07, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xd91e63, roughness: 0.9 }));
  scarf.position.set(-0.85, 1.42, 0.1); g.add(scarf);
  // wheels: rear bigger
  const wheelGeoF = new THREE.CylinderGeometry(0.34, 0.34, 0.3, 16);
  const wheelGeoR = new THREE.CylinderGeometry(0.46, 0.46, 0.38, 16);
  const tyre = new THREE.MeshStandardMaterial({ color: 0x16182b, roughness: 0.95 });
  const hub = new THREE.MeshStandardMaterial({ color: 0xd8d8e2, roughness: 0.3, metalness: 0.8 });
  const wheels = [];
  for (const [wx, wz, geo] of [[1.15, -0.85, wheelGeoF], [1.15, 0.85, wheelGeoF],
                               [-1.05, -0.9, wheelGeoR], [-1.05, 0.9, wheelGeoR]]) {
    const pivot = new THREE.Group(); pivot.position.set(wx, geo.parameters.radiusTop, wz);
    const w = new THREE.Mesh(geo, tyre);
    w.rotation.x = Math.PI / 2; w.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 10), hub);
    cap.rotation.x = Math.PI / 2;
    pivot.add(w, cap); g.add(pivot); wheels.push(pivot);
  }
  // boost flame (hidden unless boosting)
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.4, 12),
    new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.9 }));
  flame.rotation.z = Math.PI / 2; flame.position.set(-2.4, 0.45, 0);
  flame.visible = false; g.add(flame);
  // lotus shield bubble
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1.85, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0x4ce0d2, transparent: true, opacity: 0.2,
                                  depthWrite: false }));
  shield.position.y = 0.9; shield.visible = false; g.add(shield);
  g.userData = { wheels, flame, shield, scarf };
  return g;
}

export function syncKartMesh(mesh, k, time) {
  mesh.position.set(k.x * S, 0, k.y * S);
  mesh.rotation.y = -k.heading;
  mesh.rotation.z = k.drifting ? -k.drifting * 0.07 : 0;
  const spin = (k.speed || 0) * S * 0.12;
  mesh.userData.wheels.forEach((w, i) => {
    w.children.forEach((c) => { c.rotation.y += spin; });
    if (i < 2) w.rotation.y = -(k.steerVis || 0) * 0.42;
  });
  mesh.userData.flame.visible = k.boost > 0;
  if (k.boost > 0) mesh.userData.flame.scale.set(1 + Math.sin(time * 42) * 0.25, 1, 1);
  mesh.userData.shield.visible = k.shield > 0;
  mesh.userData.scarf.rotation.y = Math.sin(time * 9 + k.x) * 0.35;
}
