// Procedural HD canvas textures: wet asphalt, grass, sand, stone, concrete.
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return { canvas: c, repeat };
}
function speckle(ctx, size, n, colours, rMin, rMax, alpha = 1) {
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = alpha * (0.35 + Math.random() * 0.65);
    ctx.fillStyle = colours[(Math.random() * colours.length) | 0];
    const r = rMin + Math.random() * (rMax - rMin);
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
export function asphaltTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#161922'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 14000, ['#242938', '#0e1017', '#2a3042', '#0b0d12'], 0.6, 2.0);
    speckle(ctx, s, 500, ['#4a4460', '#5a5474'], 0.5, 1.4, 0.7);
    // wet patches reflecting neon
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = 24 + Math.random() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const tint = ['255,46,147', '0,240,255', '150,120,255'][i % 3];
      g.addColorStop(0, `rgba(${tint},0.13)`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    // cracks
    ctx.strokeStyle = 'rgba(8,6,14,0.55)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 22; i++) {
      let x = Math.random() * s, y = Math.random() * s;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 7; j++) { x += (Math.random() - 0.5) * 46; y += (Math.random() - 0.5) * 46; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }, 60);
}
export function grassTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#3d6b3a'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 7000, ['#4a7d42', '#335c31', '#5a8f4c', '#2a4d2c'], 1, 3.4);
    ctx.strokeStyle = 'rgba(120,190,90,0.5)'; ctx.lineWidth = 1;
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * s, y = Math.random() * s;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 4, y - 3 - Math.random() * 5); ctx.stroke();
    }
  }, 40);
}
export function sandTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#e0c79a'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 8000, ['#ecd6ab', '#d4ba88', '#f4e4c0', '#c8ab76'], 0.6, 2);
    ctx.strokeStyle = 'rgba(180,150,100,0.35)'; ctx.lineWidth = 2;
    for (let y = 0; y < s; y += 22) {
      ctx.beginPath();
      for (let x = 0; x <= s; x += 16) ctx.lineTo(x, y + Math.sin(x / 40 + y) * 4);
      ctx.stroke();
    }
  }, 36);
}
export function stoneTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#c9a877'; ctx.fillRect(0, 0, s, s);
    const rows = 6, rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 64;
      for (let x = -64; x < s; x += 128) {
        ctx.fillStyle = ['#d2b284', '#c2a06e', '#dcc096', '#b8946a'][(r + x / 128 + 8) % 4 | 0];
        ctx.fillRect(x + off + 3, r * rh + 3, 122, rh - 6);
      }
    }
    speckle(ctx, s, 5000, ['#a8885c', '#e8d4ae', '#96784e'], 0.6, 2.4, 0.8);
  }, 3);
}
export function concreteTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#565b6b'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 6000, ['#646a7c', '#484d5c', '#707688', '#3e4350'], 0.6, 2.6);
    ctx.strokeStyle = 'rgba(30,32,42,0.6)'; ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, s - 4, s - 4);
    ctx.beginPath(); ctx.moveTo(s / 2, 0); ctx.lineTo(s / 2, s);
    ctx.moveTo(0, s / 2); ctx.lineTo(s, s / 2); ctx.stroke();
  }, 2);
}

export function asphaltRoughness() {
  return canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#c8c8c8'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = 40 + Math.random() * 110;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(10,10,10,0.96)');
      g.addColorStop(0.7, 'rgba(40,40,40,0.75)');
      g.addColorStop(1, 'rgba(200,200,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.55, Math.random(), 0, 7); ctx.fill();
    }
  }, 60);
}
export function towerFacade() {
  const lit = [];
  const albedo = canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#0d111a'; ctx.fillRect(0, 0, s, s);
    const cols = 8, rows = 24, cw = s / cols, rh = s / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const on = Math.random() < 0.38;
      const warm = ['#ffb347', '#ff7e36', '#ffd9a0'][(Math.random() * 3) | 0];
      ctx.fillStyle = on ? warm : '#142033';
      ctx.fillRect(c * cw + 3, r * rh + 3, cw - 6, rh - 6);
      if (on) lit.push([c * cw + 3, r * rh + 3, cw - 6, rh - 6, warm]);
    }
    ctx.fillStyle = '#00e5ff'; ctx.fillRect(0, s * 0.34, s, 5);
    ctx.fillStyle = '#ff2a85'; ctx.fillRect(0, s * 0.72, s, 5);
  }, 1);
  const emissive = canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, s, s);
    for (const [x, y, w, h, col] of lit) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }
    ctx.fillStyle = '#00e5ff'; ctx.fillRect(0, s * 0.34, s, 5);
    ctx.fillStyle = '#ff2a85'; ctx.fillRect(0, s * 0.72, s, 5);
  }, 1);
  return { albedo, emissive };
}
