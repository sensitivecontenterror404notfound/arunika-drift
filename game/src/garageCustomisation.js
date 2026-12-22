// Garage: body colour, spoiler, wheels and engine tune, saved between visits.
export const GARAGE = {
  colours: [0x1e5eff, 0xe63946, 0x00a86b, 0xff6b00, 0x7b2cbf, 0x11131c, 0xffd166, 0xff2e93],
  colourNames: ['COBALT', 'CRIMSON', 'JADE', 'TANGERINE', 'VIOLET', 'OBSIDIAN', 'GOLD', 'MAGENTA'],
  spoilers: ['NONE', 'STREET', 'GT WING'],
  wheels: ['STANDARD', 'OFF-ROAD', 'SLICK'],
  engines: ['STOCK', 'TURBO', 'ARUNIKA V12'],
  models: ['ARUNIKA GT', 'F1 ARROW', 'RALLY-RAID', 'DRIFT COUPE', 'VINTAGE GP', 'LMP PROTOTYPE'],
  liveries: ['STRIPE', 'FLAMES', 'LOTUS', 'CAMO', 'NUMBER 07', 'SUNRISE', 'GALAXY', 'BATIK', 'LIGHTNING', 'TIGER', 'OCEAN WAVE', 'CARBON GOLD'],
};
const KEY = 'arunika-drift-garage';
export function loadGarage() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { colour: saved.colour ?? 0, spoiler: saved.spoiler ?? 1,
             wheels: saved.wheels ?? 0, engine: saved.engine ?? 0, livery: saved.livery ?? 0, model: saved.model ?? 0 };
  } catch { return { colour: 0, spoiler: 1, wheels: 0, engine: 0, livery: 0, model: 0 }; }
}
export function saveGarage(g) { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch {} }
export function garageStats(g) {
  return {
    topSpeed: 1 + g.engine * 0.045,          // engine tune
    accel: 1 + g.engine * 0.06,
    grip: 1 + (g.wheels === 2 ? 0.14 : g.wheels === 1 ? -0.05 : 0),
    offTrack: g.wheels === 1 ? 1.45 : 1,     // off-road tyres
    downforce: 1 + g.spoiler * 0.07,         // wing = steadier drifts
  };
}

// Painted livery texture for the kart body, drawn once per selection.
export function liveryTexture(THREE, baseColour, liveryIndex) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#' + baseColour.toString(16).padStart(6, '0');
  x.fillRect(0, 0, 256, 256);
  if (liveryIndex === 0) { // racing stripe
    x.fillStyle = '#ffffff'; x.fillRect(104, 0, 48, 256);
    x.fillStyle = '#141933'; x.fillRect(96, 0, 8, 256); x.fillRect(152, 0, 8, 256);
  } else if (liveryIndex === 1) { // flames
    for (const [col, y0] of [['#ff2e00', 150], ['#ff8c1a', 180], ['#ffd166', 208]]) {
      x.fillStyle = col; x.beginPath(); x.moveTo(0, 256);
      for (let i = 0; i <= 8; i++) x.lineTo(i * 32, y0 - (i % 2 ? 52 : 0));
      x.lineTo(256, 256); x.closePath(); x.fill();
    }
  } else if (liveryIndex === 2) { // lotus
    x.fillStyle = '#ff8fab';
    for (let i = -2; i <= 2; i++) {
      x.save(); x.translate(128, 150); x.rotate(i * 0.5);
      x.beginPath(); x.ellipse(0, -52, 26, 58, 0, 0, Math.PI * 2); x.fill(); x.restore();
    }
    x.fillStyle = '#ffd166'; x.beginPath(); x.arc(128, 150, 20, 0, Math.PI * 2); x.fill();
  } else if (liveryIndex === 3) { // camo
    const cols = ['#2d4a22', '#556b2f', '#8a9a5b', '#3b3b2f'];
    let seed = 7;
    for (let i = 0; i < 60; i++) {
      seed = (seed * 16807) % 2147483647;
      x.fillStyle = cols[i % 4];
      x.beginPath(); x.ellipse(seed % 256, (seed >> 8) % 256, 26 + seed % 30, 16 + seed % 18,
                               seed % 3, 0, Math.PI * 2); x.fill();
    }
  } else if (liveryIndex === 4) { // number roundel
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(128, 128, 82, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#141933'; x.lineWidth = 8; x.stroke();
    x.fillStyle = '#141933'; x.font = '900 104px system-ui'; x.textAlign = 'center';
    x.fillText('07', 128, 166);
  } else if (liveryIndex === 6) { // galaxy
    const g = x.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#0b0620'); g.addColorStop(0.6, '#2b1055'); g.addColorStop(1, '#7597de');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    let seed = 13;
    for (let i = 0; i < 140; i++) {
      seed = (seed * 16807) % 2147483647;
      x.fillStyle = i % 5 ? '#ffffff' : '#ffd6ff';
      x.fillRect(seed % 256, (seed >> 8) % 256, 2, 2);
    }
    x.fillStyle = 'rgba(255,120,220,0.35)';
    x.beginPath(); x.ellipse(90, 170, 90, 30, -0.6, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(90,200,255,0.30)';
    x.beginPath(); x.ellipse(180, 80, 80, 26, -0.6, 0, Math.PI * 2); x.fill();
  } else if (liveryIndex === 7) { // batik mega mendung waves
    x.fillStyle = '#123a6d'; x.fillRect(0, 0, 256, 256);
    const cols = ['#7ec8e3', '#3f8fbf', '#d9f2ff', '#1f6fb2'];
    for (let row = 0; row < 5; row++) for (let col = 0; col < 4; col++) {
      x.strokeStyle = cols[(row + col) % 4]; x.lineWidth = 7;
      x.beginPath(); x.arc(col * 72 + (row % 2) * 36, row * 56 + 30, 30, Math.PI, 0); x.stroke();
      x.beginPath(); x.arc(col * 72 + (row % 2) * 36, row * 56 + 30, 17, Math.PI, 0); x.stroke();
    }
  } else if (liveryIndex === 8) { // lightning
    x.fillStyle = '#101018'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#ffe600'; x.strokeStyle = '#ff8c1a'; x.lineWidth = 4;
    x.beginPath();
    x.moveTo(150, 0); x.lineTo(84, 128); x.lineTo(128, 128); x.lineTo(96, 256);
    x.lineTo(196, 104); x.lineTo(146, 104); x.lineTo(196, 0); x.closePath();
    x.fill(); x.stroke();
  } else if (liveryIndex === 9) { // tiger
    x.fillStyle = '#f5821f'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#16130f';
    for (let i = 0; i < 9; i++) {
      x.beginPath();
      x.moveTo(i * 32 - 10, 0); x.lineTo(i * 32 + 14, 0);
      x.lineTo(i * 32 - 26, 150 + (i % 3) * 40); x.lineTo(i * 32 - 44, 150 + (i % 3) * 40);
      x.closePath(); x.fill();
    }
    x.fillStyle = '#ffffff'; x.fillRect(0, 224, 256, 32);
  } else if (liveryIndex === 10) { // ocean wave
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#bfefff'); g.addColorStop(1, '#075e8c');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = '#ffffff'; x.lineWidth = 9;
    for (let row = 0; row < 4; row++) {
      x.beginPath();
      for (let px = 0; px <= 256; px += 8)
        x.lineTo(px, 60 + row * 56 + Math.sin(px / 34 + row) * 16);
      x.stroke();
    }
  } else if (liveryIndex === 11) { // carbon gold
    x.fillStyle = '#141414'; x.fillRect(0, 0, 256, 256);
    for (let ry = 0; ry < 16; ry++) for (let rx = 0; rx < 16; rx++) {
      x.fillStyle = (rx + ry) % 2 ? '#232323' : '#1a1a1a';
      x.fillRect(rx * 16, ry * 16, 16, 16);
    }
    x.fillStyle = '#d4af37'; x.fillRect(112, 0, 32, 256);
    x.fillStyle = '#8a6d1f'; x.fillRect(104, 0, 8, 256); x.fillRect(144, 0, 8, 256);
  } else { // sunrise gradient + sun
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#1e2448'); g.addColorStop(0.55, '#d94f70'); g.addColorStop(1, '#ffd166');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(128, 168, 46, 0, Math.PI * 2); x.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
