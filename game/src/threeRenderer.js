// ARUNIKA DRIFT 3D — Three.js temple island at dawn: chase camera, dynamic
// shadows, limestone circuit ribbon, turquoise pool, shrines, gongs, karts
// with drivers. Same physics/items/AI as the 2D build, GTA-style presentation.
import * as THREE from '../vendor/three.module.min.js';
import { CENTERLINE, TRACK_HALF, POOL, GONGS, ITEM_PADS, BOOST_PADS, COINS, SHORTCUTS, pointAt, headingAt, heightAt, regionAt } from './trackGeometry.js';
import { hazards } from './itemSystem.js';
import { asphaltTexture, asphaltRoughness, grassTexture, sandTexture, stoneTexture, concreteTexture, towerFacade } from './hdTextures.js';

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
  scene.fog = new THREE.Fog(0x8a5aa8, 70, 380); // cyberpunk dusk haze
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
          vec3 horizon = mix(vec3(1.0,0.35,0.55), vec3(1.0,0.55,0.30), warm);
          vec3 zenith = mix(vec3(0.10,0.05,0.30), vec3(0.20,0.12,0.48), warm);
          vec3 c = mix(horizon, zenith, smoothstep(0.0,0.55,h));
          gl_FragColor = vec4(c,1.0); }`,
    }));
  scene.add(sky);
  { // dawn-neon environment map: makes wet asphalt, glass and clearcoat shine
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#1a0f3d'); grad.addColorStop(0.45, '#7a2a6b');
    grad.addColorStop(0.55, '#ff8c5a'); grad.addColorStop(0.62, '#2a1a3a');
    grad.addColorStop(1, '#0d0a18');
    g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
    for (const [x, col] of [[70, '#00f0ff'], [200, '#ff2e93'], [330, '#ffd166'], [440, '#00f0ff']]) {
      const rg = g.createRadialGradient(x, 138, 0, x, 138, 46);
      rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(x - 46, 92, 92, 92);
    }
    const envTex = new THREE.CanvasTexture(c);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(envTex).texture;
  }

  const sun = new THREE.DirectionalLight(0xff9ecb, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
  sun.shadow.camera.far = 320; sun.shadow.bias = -0.0004;
  scene.add(sun); scene.add(sun.target);
  scene.add(new THREE.HemisphereLight(0x9a7bff, 0x2a1a3a, 0.95));

  const tex = (spec, srgb = true) => {
    const t = new THREE.CanvasTexture(spec.canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(spec.repeat, spec.repeat);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const asphaltTex = tex(asphaltTexture());
  const asphaltRough = tex(asphaltRoughness(), false);
  const facade = towerFacade();
  const facadeTex = tex(facade.albedo);
  const facadeEmissive = tex(facade.emissive);
  const grassTex = tex(grassTexture());
  const sandTex = tex(sandTexture());
  const stoneTex = tex(stoneTexture());
  const concreteTex = tex(concreteTexture());
  const mat = (colour, rough = 0.9, metal = 0) =>
    new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal });

  // island ground + surrounding sea
  const sea = new THREE.Mesh(new THREE.CircleGeometry(720, 40),
    new THREE.MeshStandardMaterial({ color: 0x0e6e7e, roughness: 0.25, metalness: 0.35 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -0.55; scene.add(sea);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(330, 48),
    new THREE.MeshStandardMaterial({ map: grassTex, bumpMap: grassTex, bumpScale: 0.6, roughness: 0.92 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(48, -0.35, 86);
  ground.receiveShadow = true; scene.add(ground);
  const beach = new THREE.Mesh(new THREE.CircleGeometry(348, 48),
    new THREE.MeshStandardMaterial({ map: sandTex, bumpMap: sandTex, bumpScale: 0.5, roughness: 0.93 }));
  beach.rotation.x = -Math.PI / 2; beach.position.set(48, -0.45, 86);
  beach.receiveShadow = true; scene.add(beach);

  // circuit ribbon with curbing strips
  const ribbon = (halfW, y, colour, rough = 0.95, texture = null) => {
    const pos = [], idx = [], n = CENTERLINE.length;
    for (let i = 0; i <= n; i++) {
      const u = (i % n) / n, p = CENTERLINE[i % n], h = headingAt(u);
      const nx = Math.cos(h + Math.PI / 2), ny = Math.sin(h + Math.PI / 2);
      const ey = heightAt(u) + y;
      pos.push((p[0] + nx * halfW) * S, ey, (p[1] + ny * halfW) * S,
               (p[0] - nx * halfW) * S, ey, (p[1] - ny * halfW) * S);
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const uv = [];
    for (let i = 0; i <= n; i++) uv.push(0, i * 0.55, 1, i * 0.55);
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = texture
      ? new THREE.MeshStandardMaterial({ map: texture, bumpMap: texture, bumpScale: 0.35, roughnessMap: asphaltRough, roughness: 1, metalness: 0.35, envMapIntensity: 1.6 })
      : mat(colour, rough);
    m.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geo, m);
    mesh.receiveShadow = true; scene.add(mesh);
    return mesh;
  };
  ribbon(TRACK_HALF + 14, 0.0, 0x1a1030);            // dark neon bed
  ribbon(TRACK_HALF, 0.045, 0x23202e, 0.22, asphaltTex); // HD wet asphalt
  ribbon(3.2, 0.07, 0xfff8eb);                       // centre line
  { // neon edge strips: cyan one side, magenta the other
    const strip = (side, colour) => {
      const pos = [], idx = [], n = CENTERLINE.length;
      for (let i = 0; i <= n; i++) {
        const u = (i % n) / n, p = CENTERLINE[i % n], h = headingAt(u);
        const nx = Math.cos(h + Math.PI / 2), ny = Math.sin(h + Math.PI / 2);
        const ey = heightAt(u) + 0.09;
        pos.push((p[0] + nx * side * (TRACK_HALF - 2)) * S, ey, (p[1] + ny * side * (TRACK_HALF - 2)) * S,
                 (p[0] + nx * side * (TRACK_HALF - 9)) * S, ey, (p[1] + ny * side * (TRACK_HALF - 9)) * S);
        if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide }));
      scene.add(m);
    };
    strip(1, 0x00f0ff); strip(-1, 0xff2e93);
  }

  // curbing blocks alternating terracotta / bone
  const curbGeo = new THREE.BoxGeometry(1.7, 0.16, 0.62);
  const curbRed = mat(0xb8432e), curbBone = mat(0xfff8eb);
  for (let i = 0; i < CENTERLINE.length; i += 3) {
    const u = i / CENTERLINE.length, p = CENTERLINE[i], h = headingAt(u);
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(curbGeo, (Math.floor(i / 3) % 2) ? curbRed : curbBone);
      const x = p[0] + Math.cos(h + Math.PI / 2) * side * (TRACK_HALF + 7);
      const y = p[1] + Math.sin(h + Math.PI / 2) * side * (TRACK_HALF + 7);
      m.position.set(x * S, heightAt(u) + 0.08, y * S); m.rotation.y = -h;
      m.receiveShadow = true; scene.add(m);
    }
  }

  // lotus pool
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 36),
    new THREE.MeshStandardMaterial({ color: 0x0f8c8c, roughness: 0.15, metalness: 0.4 }));
  pool.rotation.x = -Math.PI / 2; pool.rotation.z = POOL.rot;
  pool.scale.set(POOL.rx * S, POOL.ry * S, 1);
  pool.position.set(POOL.x * S, heightAt(0.40) + 0.06, POOL.y * S);
  pool.receiveShadow = true; scene.add(pool);
  const padMat = mat(0x2e9e6b), lotusMat = mat(0xff7bac, 0.6);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.399, r = 0.25 + (i % 5) * 0.14;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.85, 10), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set((POOL.x + Math.cos(a) * POOL.rx * r) * S, heightAt(0.40) + 0.12,
                     (POOL.y + Math.sin(a) * POOL.ry * r) * S);
    scene.add(pad);
    if (i % 3 === 0) {
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), lotusMat);
      bloom.position.copy(pad.position); bloom.position.y = heightAt(0.40) + 0.32;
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


  // ---- living regions: city, village, mountain, beach, temple ----
  const animated = { clouds: [], birds: [], boats: [], windmill: null, sea, billboards: [] };
  const roofMat = mat(0xb8432e, 0.85), wallMat = mat(0xf6ead2, 0.95);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.15, metalness: 0.6 });
  for (let idx = 0; idx < 120; idx++) {
    const u = idx / 120, region = regionAt(u), p = pointAt(u), h = headingAt(u);
    const side = idx % 2 ? 1 : -1;
    const dist = TRACK_HALF + 70 + (idx % 5) * 46;
    const x = (p[0] + Math.cos(h + Math.PI / 2) * side * dist) * S;
    const z = (p[1] + Math.sin(h + Math.PI / 2) * side * dist) * S;
    const y = heightAt(u) - 0.3;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -h + (idx % 3) * 0.4;
    if (region === 'city' && idx % 2 === 0) {
      const floors = 3 + (idx % 6);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, floors * 1.5, 3.4),
        new THREE.MeshStandardMaterial({ map: facadeTex, emissiveMap: facadeEmissive,
          emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.35, metalness: 0.55 }));
      tower.position.y = floors * 0.75; tower.castShadow = tower.receiveShadow = true; g.add(tower);
      for (let f = 0; f < floors; f++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.62, 3.46), glassMat);
        win.position.y = 0.9 + f * 1.5; g.add(win);
      }
      const sign = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.18),
        new THREE.MeshBasicMaterial({ color: [0xff2e93, 0x00f0ff, 0xffd166][idx % 3] }));
      sign.position.set(0, floors * 1.5 + 0.4, 1.8); g.add(sign);
      // modern glass skin + vertical LED strip + rooftop antenna beacon
      const skin = new THREE.Mesh(new THREE.BoxGeometry(3.52, floors * 1.5, 3.52),
        new THREE.MeshStandardMaterial({ color: 0x2a4a6b, roughness: 0.12, metalness: 0.75,
                                         transparent: true, opacity: 0.55 }));
      skin.position.y = floors * 0.75; g.add(skin);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.16, floors * 1.5, 0.16),
        new THREE.MeshBasicMaterial({ color: [0x00f0ff, 0xff2e93, 0x7CFC00][idx % 3] }));
      led.position.set(1.78, floors * 0.75, 1.78); g.add(led);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xff2244 }));
      beacon.position.y = floors * 1.5 + 1.15; g.add(beacon);
      animated.billboards.push(beacon);
      if (idx % 6 === 0) { // holo billboard
        const holo = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6),
          new THREE.MeshBasicMaterial({ color: [0x00f0ff, 0xff2e93][idx % 2],
            transparent: true, opacity: 0.4, side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending, depthWrite: false }));
        holo.position.set(0, floors * 1.5 + 2.6, 0); g.add(holo);
        animated.billboards.push(holo);
      }
    } else if (region === 'village' && idx % 2 === 0) {
      const house = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 2.2), wallMat);
      house.position.y = 0.85; house.castShadow = house.receiveShadow = true; g.add(house);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.25, 4), roofMat);
      roof.position.y = 2.32; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
      if (idx % 14 === 4 && !animated.windmill) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 5.6, 8), trunk);
        post.position.y = 2.8; post.castShadow = true; g.add(post);
        const blades = new THREE.Group(); blades.position.set(0, 5.4, 0.5);
        for (let b = 0; b < 4; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.5, 0.08), sand);
          blade.position.y = 1.25;
          const holder = new THREE.Group(); holder.rotation.z = b * Math.PI / 2;
          holder.add(blade); blades.add(holder);
        }
        g.add(blades); animated.windmill = blades;
      }
    } else if (region === 'mountain') {
      const rock = new THREE.Mesh(new THREE.ConeGeometry(3.6 + (idx % 4), 6.5 + (idx % 5) * 1.6, 7),
        mat(idx % 3 ? 0x7d8a99 : 0x5e9153, 1));
      rock.position.y = 2.6; rock.castShadow = rock.receiveShadow = true; g.add(rock);
      const pine = new THREE.Mesh(new THREE.ConeGeometry(1.05, 3.1, 8), mat(0x2f6b3c, 1));
      pine.position.set(2.4, 1.9, 1.2); pine.castShadow = true; g.add(pine);
    } else if (region === 'beach' && idx % 2 === 0) {
      // palm + umbrella
      const palmTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 3.4, 7), trunk);
      palmTrunk.position.y = 1.7; palmTrunk.rotation.z = 0.16; palmTrunk.castShadow = true; g.add(palmTrunk);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.3, 5), leaf);
        const a = f / 6 * Math.PI * 2;
        frond.position.set(Math.cos(a) * 0.95 + 0.55, 3.55, Math.sin(a) * 0.95);
        frond.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
        frond.castShadow = true; g.add(frond);
      }
      const umb = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.62, 10),
        mat([0xff7bac, 0xffd166, 0x4ce0d2][idx % 3], 0.8));
      umb.position.set(2.6, 1.55, 1.4); umb.castShadow = true; g.add(umb);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), trunk);
      pole.position.set(2.6, 0.8, 1.4); g.add(pole);
    } else if (region === 'temple' && idx % 3 === 0) {
      const gate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 0.55), stoneDark);
      gate.position.y = 1.8; gate.castShadow = true; g.add(gate);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.9, 4), roofMat);
      cap.position.y = 4.05; cap.rotation.y = Math.PI / 4; cap.castShadow = true; g.add(cap);
    }
    if (g.children.length) scene.add(g);
  }
  // fishing boats bobbing off the beach
  for (let i = 0; i < 7; i++) {
    const u = 0.70 + i * 0.026, p = pointAt(u), h = headingAt(u);
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 1.25),
      mat([0xe63946, 0x1e5eff, 0xffd166, 0x00a86b][i % 4], 0.6));
    hull.castShadow = true; boat.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), trunk);
    mast.position.y = 1.5; boat.add(mast);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.1, 3), sand);
    sail.position.set(0.3, 1.55, 0); sail.rotation.z = 0.25; boat.add(sail);
    boat.position.set((p[0] + Math.cos(h + Math.PI / 2) * 560) * S, -0.25,
                      (p[1] + Math.sin(h + Math.PI / 2) * 560) * S);
    boat.rotation.y = i * 0.8;
    scene.add(boat); animated.boats.push(boat);
  }
  // living sky: drifting clouds, sun disc, circling birds
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1,
    transparent: true, opacity: 0.92, emissive: 0xffd9b0, emissiveIntensity: 0.35 });
  for (let i = 0; i < 26; i++) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.6 + (j % 3) * 1.5, 12, 10), cloudMat);
      puff.position.set(j * 3.1 - 4.5, (j % 2) * 0.8, (j % 3 - 1) * 1.6);
      puff.scale.y = 0.55; cloud.add(puff);
    }
    cloud.position.set(((i * 173) % 340) - 110, 42 + (i % 5) * 7, ((i * 271) % 340) - 60);
    scene.add(cloud); animated.clouds.push(cloud);
  }
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe3a3, fog: false }));
  sunDisc.position.set(-190, 38, -150); scene.add(sunDisc);
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x22304d });
  for (let i = 0; i < 14; i++) {
    const bird = new THREE.Group();
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 1.05), birdMat);
      wing.position.z = side * 0.55; wing.rotation.x = side * 0.5;
      bird.add(wing);
    }
    bird.userData = { phase: i * 0.9, radius: 55 + (i % 4) * 16, height: 30 + (i % 5) * 4 };
    scene.add(bird); animated.birds.push(bird);
  }

  for (const sc of SHORTCUTS) {
    const pts = sc.pts;
    const geo = new THREE.BufferGeometry();
    const verts = [], idx = [];
    pts.forEach(([x, y], i) => {
      const [nx, ny] = pts[Math.min(i + 1, pts.length - 1)];
      const [px, py] = pts[Math.max(i - 1, 0)];
      let dx = nx - px, dy = ny - py; const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const u = sc.uA + (sc.uB - sc.uA) * (i / (pts.length - 1));
      const h = heightAt(u) + 0.04, w = TRACK_HALF * 0.62 * S;
      verts.push((x - dy * TRACK_HALF * 0.62) * S, h, (y + dx * TRACK_HALF * 0.62) * S,
                 (x + dy * TRACK_HALF * 0.62) * S, h, (y - dx * TRACK_HALF * 0.62) * S);
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const ribbon = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color: 0x8a6f4d, roughness: 0.95, side: THREE.DoubleSide }));
    ribbon.receiveShadow = true; scene.add(ribbon);
    for (let ci = 0; ci < 3; ci++) {
      const [cx, cy] = sc.pts[ci * 2];
      const [nx2, ny2] = sc.pts[ci * 2 + 1];
      const chev = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 4),
        new THREE.MeshBasicMaterial({ color: 0x4ce0d2 }));
      chev.rotation.x = Math.PI / 2;
      chev.rotation.z = -Math.atan2(ny2 - cy, nx2 - cx);
      chev.position.set(cx * S, heightAt(sc.uA) + 0.35, cy * S);
      scene.add(chev);
    }
    // glowing chevron gates mark the entrance
    const [gx, gy] = pts[1];
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.4, 0.35),
        new THREE.MeshBasicMaterial({ color: 0x4ce0d2 }));
      post.position.set((gx + side * TRACK_HALF * 0.7) * S, heightAt(sc.uA) + 1.7, gy * S);
      scene.add(post);
    }
  }
  { // mountain tunnel over the ridge shortcut
    const sc = SHORTCUTS[1];
    const rock = new THREE.MeshStandardMaterial({ color: 0x5a5f6e, roughness: 1 });
    for (let i = 3; i < sc.pts.length - 3; i += 2) {
      const [x, y] = sc.pts[i];
      const u = sc.uA + (sc.uB - sc.uA) * (i / (sc.pts.length - 1));
      const arch = new THREE.Mesh(new THREE.TorusGeometry(TRACK_HALF * 0.78 * S, 1.5, 8, 16, Math.PI), rock);
      const [nx, ny] = sc.pts[i + 1];
      arch.position.set(x * S, heightAt(u), y * S);
      arch.rotation.y = -Math.atan2(ny - y, nx - x) + Math.PI / 2;
      arch.castShadow = true; scene.add(arch);
      if (i % 4 === 1) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0xffd166 }));
        lamp.position.set(x * S, heightAt(u) + TRACK_HALF * 0.72 * S, y * S);
        scene.add(lamp);
      }
    }
    // tunnel mouths: stone rings with gold trim
    for (const i of [2, sc.pts.length - 3]) {
      const [x, y] = sc.pts[i];
      const u = sc.uA + (sc.uB - sc.uA) * (i / (sc.pts.length - 1));
      const mouth = new THREE.Mesh(new THREE.TorusGeometry(TRACK_HALF * 0.85 * S, 0.8, 8, 20, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xb8946a, roughness: 0.85 }));
      const [nx, ny] = sc.pts[Math.min(i + 1, sc.pts.length - 1)];
      mouth.position.set(x * S, heightAt(u), y * S);
      mouth.rotation.y = -Math.atan2(ny - y, nx - x) + Math.PI / 2;
      scene.add(mouth);
    }
  }
  { // spectators: grandstand crowds in city + beach
    const crowdCols = [0xff2e93, 0xffd166, 0x4ce0d2, 0xff6b00, 0x7fb069, 0xffffff];
    for (let idx = 0; idx < 90; idx++) {
      const u = (idx / 90) * 0.9;
      const region = regionAt(u);
      if (region !== 'city' && region !== 'beach') continue;
      const p = pointAt(u), h = headingAt(u);
      const side = idx % 2 ? 1 : -1, dist = TRACK_HALF + 34 + (idx % 3) * 9;
      const person = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 3, 8),
        mat(crowdCols[idx % 6], 0.9));
      body.position.y = 0.75; person.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mat(0xf2c79b, 0.8));
      head.position.y = 1.45; person.add(head);
      person.position.set((p[0] + Math.cos(h + Math.PI / 2) * side * dist) * S,
                          heightAt(u) - 0.2 + (idx % 3) * 0.35,
                          (p[1] + Math.sin(h + Math.PI / 2) * side * dist) * S);
      person.rotation.y = -h;
      scene.add(person);
      animated.billboards.push(person);
    }
  }
  { // painted grid boxes + start-light gantry
    for (let i = 0; i < 6; i++) {
      const row = Math.floor(i / 2), col = i % 2;
      const u = 0.997 - row * 0.0075 - col * 0.0038;
      const p = pointAt(u), h = headingAt(u);
      const lat = (col ? 1 : -1) * TRACK_HALF * 0.44;
      const x = p[0] + Math.cos(h + Math.PI / 2) * lat;
      const y = p[1] + Math.sin(h + Math.PI / 2) * lat;
      const box = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
      box.rotation.x = -Math.PI / 2; box.rotation.z = h;
      box.position.set(x * S, heightAt(u) + 0.06, y * S);
      scene.add(box);
      const inner = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.2),
        new THREE.MeshBasicMaterial({ color: 0x2b2f3a }));
      inner.rotation.x = -Math.PI / 2; inner.rotation.z = h;
      inner.position.set(x * S, heightAt(u) + 0.07, y * S);
      scene.add(inner);
    }
    const p0 = pointAt(0.001), h0 = headingAt(0.001);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.4, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.5, metalness: 0.6 }));
      post.position.set((p0[0] + Math.cos(h0 + Math.PI / 2) * side * TRACK_HALF * 1.05) * S,
                        heightAt(0.001) + 3.2,
                        (p0[1] + Math.sin(h0 + Math.PI / 2) * side * TRACK_HALF * 1.05) * S);
      post.castShadow = true; scene.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF * 2.1 * S, 0.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x141933, roughness: 0.4 }));
    beam.position.set(p0[0] * S, heightAt(0.001) + 6.2, p0[1] * S);
    beam.rotation.y = -h0 + Math.PI / 2; scene.add(beam);
    for (let i = 0; i < 5; i++) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xff2244 }));
      const lat = (i - 2) * TRACK_HALF * 0.34;
      lamp.position.set((p0[0] + Math.cos(h0 + Math.PI / 2) * lat) * S,
                        heightAt(0.001) + 5.6,
                        (p0[1] + Math.sin(h0 + Math.PI / 2) * lat) * S);
      scene.add(lamp);
      animated.billboards.push(lamp);
    }
  }
  { // cyberpunk dressing: stars, moon, street lamps, neon signs
    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 700; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * 0.9 + 0.12, r = 440;
      starPos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false })));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(17, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xf5e9ff }));
    moon.position.set(-260, 190, -300); scene.add(moon);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(24, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xff2e93, transparent: true, opacity: 0.16,
                                    blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.copy(moon.position); scene.add(halo);
    // street lamps along the whole circuit, alternating neon colours
    const lampCols = [0x00f0ff, 0xff2e93, 0xffd166];
    for (let i = 0; i < CENTERLINE.length; i += 6) {
      const u = i / CENTERLINE.length, p = CENTERLINE[i], h = headingAt(u);
      const side = (i / 6) % 2 ? 1 : -1;
      const x = p[0] + Math.cos(h + Math.PI / 2) * side * (TRACK_HALF + 22);
      const y = p[1] + Math.sin(h + Math.PI / 2) * side * (TRACK_HALF + 22);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 6.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.4, metalness: 0.7 }));
      pole.position.set(x * S, heightAt(u) + 3.2, y * S); scene.add(pole);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8),
        new THREE.MeshBasicMaterial({ color: lampCols[(i / 6) % 3] }));
      bulb.position.set(x * S, heightAt(u) + 6.6, y * S); scene.add(bulb);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8),
        new THREE.MeshBasicMaterial({ color: lampCols[(i / 6) % 3], transparent: true,
                                      opacity: 0.18, blending: THREE.AdditiveBlending,
                                      depthWrite: false }));
      glow.position.copy(bulb.position); scene.add(glow);
    }
  }
  { // living eye-candy: fireflies, aurora ribbons, shooting-star streaks
    const ffGeo = new THREE.BufferGeometry();
    const ffPos = [];
    for (let i = 0; i < 420; i++) {
      const u = Math.random(), p = pointAt(u);
      ffPos.push((p[0] + (Math.random() - 0.5) * 700) * S,
                 heightAt(u) + 0.6 + Math.random() * 5,
                 (p[1] + (Math.random() - 0.5) * 700) * S);
    }
    ffGeo.setAttribute('position', new THREE.Float32BufferAttribute(ffPos, 3));
    const fireflies = new THREE.Points(ffGeo,
      new THREE.PointsMaterial({ color: 0xffe9a3, size: 0.32, transparent: true,
                                 opacity: 0.9, blending: THREE.AdditiveBlending,
                                 depthWrite: false }));
    scene.add(fireflies);
    animated.fireflies = fireflies;
    for (let i = 0; i < 3; i++) {
      const aurora = new THREE.Mesh(
        new THREE.PlaneGeometry(560, 42, 48, 1),
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: { t: { value: i * 2.1 }, hue: { value: i } },
          vertexShader: `uniform float t; varying vec2 vUv;
            void main(){ vUv = uv; vec3 p = position;
              p.z += sin(p.x * 0.018 + t) * 26.0;
              p.y += sin(p.x * 0.03 + t * 1.4) * 7.0;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
          fragmentShader: `uniform float t; uniform float hue; varying vec2 vUv;
            void main(){
              vec3 c = hue < 0.5 ? vec3(0.1, 1.0, 0.75)
                     : hue < 1.5 ? vec3(1.0, 0.2, 0.7) : vec3(0.35, 0.5, 1.0);
              float band = sin(vUv.x * 40.0 + t * 2.0) * 0.5 + 0.5;
              float a = (1.0 - vUv.y) * vUv.y * 4.0 * (0.10 + band * 0.16);
              gl_FragColor = vec4(c, a); }`,
        }));
      aurora.position.set(20, 150 + i * 26, -190 - i * 40);
      aurora.rotation.x = 0.35;
      scene.add(aurora);
      (animated.auroras ||= []).push(aurora);
    }
  }
  { // living sky: low sun glow, layered drifting clouds, birds already circling
    const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(26, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    sunDisc.position.set(-330, 52, -260); scene.add(sunDisc);
    const sunGlow = new THREE.Mesh(new THREE.SphereGeometry(58, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xff7e36, transparent: true, opacity: 0.22,
                                    blending: THREE.AdditiveBlending, depthWrite: false }));
    sunGlow.position.copy(sunDisc.position); scene.add(sunGlow);
    animated.sunGlow = sunGlow;
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffd9e8, roughness: 1,
      transparent: true, opacity: 0.82, emissive: 0x8a4a7a, emissiveIntensity: 0.35 });
    for (let i = 0; i < 34; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + (i % 4);
      for (let j = 0; j < puffs; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(6 + (j % 3) * 3.4, 12, 10), cloudMat);
        puff.position.set(j * 7 - puffs * 3.2, (j % 2) * 2.2, (j % 3) * 2.6);
        puff.scale.y = 0.42;
        cloud.add(puff);
      }
      const a = (i / 34) * Math.PI * 2, r = 240 + (i % 5) * 46;
      cloud.position.set(Math.cos(a) * r, 74 + (i % 6) * 13, Math.sin(a) * r);
      scene.add(cloud);
      animated.clouds.push(cloud);
    }
  }
  { // dense roadside dressing: neon bollards + reflective guide posts
    const bollardCols = [0x00f0ff, 0xff2e93];
    for (let i = 0; i < CENTERLINE.length; i += 4) {
      const u = i / CENTERLINE.length, p = CENTERLINE[i], h = headingAt(u);
      for (const side of [-1, 1]) {
        const x = p[0] + Math.cos(h + Math.PI / 2) * side * (TRACK_HALF + 16);
        const y = p[1] + Math.sin(h + Math.PI / 2) * side * (TRACK_HALF + 16);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.5, 8),
          new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.4, metalness: 0.6 }));
        post.position.set(x * S, heightAt(u) + 0.75, y * S); scene.add(post);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8),
          new THREE.MeshBasicMaterial({ color: bollardCols[side > 0 ? 0 : 1] }));
        tip.position.set(x * S, heightAt(u) + 1.62, y * S); scene.add(tip);
      }
    }
  }
  const boostPadMeshes = BOOST_PADS.map((pad) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 3.4),
      new THREE.MeshBasicMaterial({ color: 0xff8c1a }));
    m.position.set(pad.x * S, heightAt(pad.u) + 0.09, pad.y * S);
    m.rotation.y = -headingAt(pad.u); scene.add(m); return m;
  });
  const coinMeshes = COINS.map((coin) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 18),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.25, metalness: 0.85,
                                     emissive: 0x665500 }));
    m.rotation.z = Math.PI / 2;
    m.position.set(coin.x * S, heightAt(coin.u) + 0.85, coin.y * S);
    m.castShadow = true; scene.add(m); return m;
  });
  return { renderer, scene, camera, sun, sky, gongMeshes, padMeshes, animated, boostPadMeshes, coinMeshes };
}

// Six signature RACE cars: 0 ARUNIKA GT (player), 1 F1 arrow, 2 rally-raid,
// 3 drift coupe, 4 vintage grand-prix, 5 LMP prototype.
export function makeKartMesh(colour, isPlayer, model = 0) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colour), roughness: 0.2, metalness: 0.78,
    clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.42, 1.5), bodyMat);
  body.position.y = 0.42; body.castShadow = true; g.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.95), bodyMat);
  nose.position.set(1.55, 0.36, 0); nose.castShadow = true; g.add(nose);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.1, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
  stripe.position.y = 0.66; g.add(stripe);
  if (model === 1) { // F1: long nose, front wing, halo
    nose.scale.set(1.9, 0.7, 0.55); nose.position.x = 2.1;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 2.2), bodyMat);
    wing.position.set(2.6, 0.22, 0); g.add(wing);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0x141933, roughness: 0.4 }));
    halo.position.set(-0.3, 1.45, 0); halo.rotation.y = Math.PI / 2; g.add(halo);
  } else if (model === 2) { // rally-raid racer: roll cage + spare wheel + roof scoop
    for (const dz of [-0.6, 0.6]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.5 }));
      bar.position.set(-0.4, 1.25, dz); bar.rotation.z = 0.5; g.add(bar);
    }
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.6), bodyMat);
    scoop.position.set(-0.2, 1.62, 0); g.add(scoop);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14),
      new THREE.MeshStandardMaterial({ color: 0x16182b, roughness: 0.95 }));
    spare.rotation.z = Math.PI / 2; spare.position.set(-1.55, 0.85, 0); g.add(spare);
    body.scale.y = 1.5;
  } else if (model === 3) { // drift coupe: low cabin, wide fenders, ducktail
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.62, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x10131f, roughness: 0.15, metalness: 0.6 }));
    cabin.position.set(-0.25, 0.95, 0); cabin.castShadow = true; g.add(cabin);
    for (const dz of [-0.92, 0.92]) {
      const fender = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.34), bodyMat);
      fender.position.set(-0.95, 0.55, dz); g.add(fender);
    }
    const duck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 1.6), bodyMat);
    duck.position.set(-1.42, 0.86, 0); duck.rotation.z = 0.35; g.add(duck);
    body.scale.set(1.12, 0.9, 1.06);
  } else if (model === 4) { // vintage grand-prix racer: round fenders + brass lamps
    for (const dz of [-0.85, 0.85]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.9,
                                       emissive: 0x664d00 }));
      lamp.position.set(1.95, 0.72, dz * 0.7); g.add(lamp);
      const fender = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 8, 14, Math.PI), bodyMat);
      fender.position.set(-1.05, 0.46, dz); fender.rotation.y = Math.PI / 2; g.add(fender);
    }
    body.scale.set(1.05, 1.25, 0.92);
  } else if (model === 5) { // LMP prototype: closed canopy, shark fin, full wing
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0x10131f, roughness: 0.1, metalness: 0.7 }));
    canopy.scale.set(1.5, 0.72, 0.95); canopy.position.set(-0.15, 0.92, 0); g.add(canopy);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 0.09), bodyMat);
    fin.position.set(-0.95, 1.15, 0); g.add(fin);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.09, 2.15), bodyMat);
    wing.position.set(-1.62, 1.28, 0); g.add(wing);
    body.scale.set(1.18, 0.82, 1.12);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.75, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x141933, roughness: 0.85 }));
  seat.position.set(-0.55, 0.72, 0); seat.castShadow = true; g.add(seat);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 1.7), bodyMat);
  spoiler.position.set(-1.35, 1.02, 0); spoiler.castShadow = true; spoiler.userData.part = 'spoiler'; g.add(spoiler);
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
    pivot.userData.part = 'wheel'; pivot.add(w, cap); g.add(pivot); wheels.push(pivot);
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
  const underglow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6),
    new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.34,
                                  blending: THREE.AdditiveBlending, depthWrite: false }));
  underglow.rotation.x = -Math.PI / 2; underglow.position.y = 0.06; g.add(underglow);
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 1.25),
    new THREE.MeshBasicMaterial({ color: 0xbffcff }));
  lightBar.position.set(2.02, 0.52, 0); g.add(lightBar);
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 1.3),
    new THREE.MeshBasicMaterial({ color: 0xff2244 }));
  tailBar.position.set(-1.28, 0.62, 0); g.add(tailBar);
  g.userData = { wheels, flame, shield, scarf, underglow };
  return g;
}

export function syncKartMesh(mesh, k, time) {
  mesh.position.set(k.x * S, heightAt(k.u) + (mesh.userData.hover ? 0.35 + Math.sin(time * 3 + k.x) * 0.08 : 0), k.y * S);
  mesh.rotation.y = -k.heading;
  const slope = (heightAt(k.u + 0.006) - heightAt(k.u - 0.006)) / 2.4;
  mesh.rotation.x = 0; mesh.rotation.z = (k.drifting ? -k.drifting * 0.07 : 0);
  mesh.rotateX(Math.atan(slope) * 0.85);
  const spin = (k.speed || 0) * S * 0.12;
  mesh.userData.wheels.forEach((w, i) => {
    w.children.forEach((c) => { c.rotation.y += spin; });
    if (i < 2) w.rotation.y = -(k.steerVis || 0) * 0.42;
  });
  mesh.userData.flame.visible = k.boost > 0;
  if (k.boost > 0) mesh.userData.flame.scale.set(1 + Math.sin(time * 42) * 0.25, 1, 1);
  mesh.userData.shield.visible = k.shield > 0;
  mesh.userData.scarf.rotation.y = Math.sin(time * 9 + k.x) * 0.35;
  if (mesh.userData.underglow)
    mesh.userData.underglow.material.opacity = 0.26 + Math.sin(time * 5 + k.x) * 0.1 + (k.boost > 0 ? 0.25 : 0);
  const dmg = (k.damage || 0) / 100;
  mesh.rotation.x += dmg * 0.05 * Math.sin(time * 22 + k.x);
  mesh.children.forEach((c) => {
    if (c.material && c.material.color && c.userData.baseColour === undefined && c.geometry && c.geometry.type === 'BoxGeometry')
      c.userData.baseColour = c.material.color.getHex();
  });
  if (mesh.children[0].material) {
    const base = new THREE.Color(k.colour);
    mesh.children[0].material.color.copy(base).multiplyScalar(1 - dmg * 0.45);
  }
}
