// HUD built for thumbnails: giant position, lap, item box, minimap with all
// six dots, speed/boost gauge, popups, countdown and the finish rank card.
import { PALETTE as P, LAP_DAWN } from './palette.js';
import { CENTERLINE } from './trackGeometry.js';
import { ITEMS } from './itemSystem.js';

const ORD = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH'];
function pill(ctx, x, y, w, h, r = 16) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = P.hudBg; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = P.gold; ctx.stroke();
}

export function drawHud(ctx, state) {
  const { player, karts, time, popups } = state;
  // position + lap, top-left
  pill(ctx, 22, 20, 262, 86);
  ctx.textAlign = 'left';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillStyle = player.place === 1 ? P.hudGold : '#FFFFFF';
  ctx.fillText(ORD[player.place - 1], 40, 82);
  ctx.font = '800 24px system-ui, sans-serif'; ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`LAP ${Math.min(3, player.lap)}/3`, 168, 58);
  ctx.font = '700 15px system-ui, sans-serif'; ctx.fillStyle = P.hudGold;
  ctx.fillText(LAP_DAWN[Math.min(2, player.lap - 1)].label, 168, 84);
  // race clock, top-right
  pill(ctx, 1280 - 196, 20, 174, 58);
  ctx.font = '800 30px system-ui, sans-serif'; ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(formatTime(state.raceTime), 1280 - 109, 60);
  // item box, top-centre
  pill(ctx, 640 - 44, 18, 88, 88, 18);
  if (player.item) {
    const it = ITEMS[player.item];
    ctx.font = '900 21px system-ui, sans-serif'; ctx.fillStyle = it.colour;
    ctx.fillText(it.label, 640, 58);
    ctx.font = '700 14px system-ui, sans-serif'; ctx.fillStyle = '#FFFFFF';
    ctx.fillText('[E] USE', 640, 84);
    drawItemIcon(ctx, player.item, 640, 40);
  } else {
    ctx.font = '900 30px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillText('—', 640, 70);
  }
  if (player.shield > 0) {
    ctx.font = '900 19px system-ui, sans-serif'; ctx.fillStyle = '#4CE0D2';
    ctx.fillText('SHIELD ACTIVE', 640, 132);
  }
  drawMinimap(ctx, karts, player);
  drawGauge(ctx, player);
  // popups
  ctx.textAlign = 'center';
  for (const pop of popups) {
    ctx.globalAlpha = Math.min(1, pop.life);
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.lineWidth = 7; ctx.strokeStyle = P.ink;
    ctx.strokeText(pop.text, 640, 210 - (1.6 - pop.life) * 26);
    ctx.fillStyle = pop.colour;
    ctx.fillText(pop.text, 640, 210 - (1.6 - pop.life) * 26);
  }
  ctx.globalAlpha = 1;
  // controls strip
  ctx.font = '700 16px system-ui, sans-serif'; ctx.fillStyle = 'rgba(20,25,51,0.8)';
  ctx.fillText('WASD / ARROWS drive · SHIFT drift · E item · R restart', 640, 706);
}

function drawItemIcon(ctx, item, x, y) {
  ctx.save(); ctx.translate(x, y - 14);
  if (item === 'chili') {
    ctx.beginPath(); ctx.moveTo(-4, -12); ctx.quadraticCurveTo(16, 2, 2, 16);
    ctx.quadraticCurveTo(-12, 4, -4, -12); ctx.fillStyle = '#E63946'; ctx.fill();
    ctx.fillStyle = '#2E9E6B'; ctx.fillRect(-7, -17, 9, 7);
  } else if (item === 'lotus') {
    for (const a of [-0.7, 0, 0.7]) {
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(0, -8, 7, 14, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FF7BAC'; ctx.fill(); ctx.restore();
    }
  } else {
    ctx.beginPath(); ctx.arc(0, 2, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#8A5A2B'; ctx.fill();
    ctx.beginPath(); ctx.arc(-4, -2, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#3E2810'; ctx.fill();
  }
  ctx.restore();
}

function drawMinimap(ctx, karts, player) {
  const x0 = 22, y0 = 720 - 172, size = 150;
  pill(ctx, x0, y0, size, size, 18);
  const xs = CENTERLINE.map((p) => p[0]), ys = CENTERLINE.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const sx = (size - 26) / (maxX - minX), sy = (size - 26) / (maxY - minY);
  const s = Math.min(sx, sy);
  const px = (wx) => x0 + 13 + (wx - minX) * s + (size - 26 - (maxX - minX) * s) / 2;
  const py = (wy) => y0 + 13 + (wy - minY) * s + (size - 26 - (maxY - minY) * s) / 2;
  ctx.beginPath();
  CENTERLINE.forEach((p, i) => i ? ctx.lineTo(px(p[0]), py(p[1])) : ctx.moveTo(px(p[0]), py(p[1])));
  ctx.closePath(); ctx.lineWidth = 6; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
  for (const k of karts) {
    if (k.isPlayer) continue;
    ctx.beginPath(); ctx.arc(px(k.x), py(k.y), 4.5, 0, Math.PI * 2);
    ctx.fillStyle = k.colour; ctx.fill();
  }
  ctx.beginPath(); ctx.arc(px(player.x), py(player.y), 7, 0, Math.PI * 2);
  ctx.fillStyle = '#00F0FF'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
}

function drawGauge(ctx, player) {
  const x0 = 1280 - 212, y0 = 720 - 118;
  pill(ctx, x0, y0, 190, 96, 18);
  const kmh = Math.round(Math.abs(player.speed || 0) * 0.32);
  ctx.textAlign = 'center';
  ctx.font = '900 40px system-ui, sans-serif'; ctx.fillStyle = '#FFFFFF';
  ctx.fillText(String(kmh), x0 + 78, y0 + 52);
  ctx.font = '800 16px system-ui, sans-serif'; ctx.fillStyle = P.hudGold;
  ctx.fillText('KM/H', x0 + 138, y0 + 52);
  // segmented boost bar
  for (let i = 0; i < 8; i++) {
    const on = player.boost > 0 ? i / 8 < Math.min(1, player.boost / 1.6)
             : i / 8 < player.driftCharge;
    ctx.fillStyle = on ? (player.boost > 0 ? '#FF6B00' : P.driftTier[Math.min(2, Math.floor(player.driftCharge * 3))])
                       : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.roundRect(x0 + 16 + i * 20, y0 + 66, 16, 14, 4); ctx.fill();
  }
}

export function formatTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawRankCard(ctx, state) {
  const { player, karts, raceTime } = state;
  const w = 576, h = 330, x = 640 - w / 2, y = 360 - h / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(20,25,51,0.5)'; ctx.shadowBlur = 34;
  pill(ctx, x, y, w, h, 26);
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillStyle = player.place === 1 ? P.hudGold : '#FFFFFF';
  ctx.fillText(`${ORD[player.place - 1]} PLACE`, 640, y + 88);
  const rank = player.place === 1 && raceTime < 150 ? 'S' : player.place <= 2 ? 'A' : player.place <= 4 ? 'B' : 'C';
  ctx.font = '900 40px system-ui, sans-serif'; ctx.fillStyle = P.gold;
  ctx.fillText(`${rank} RANK · ${formatTime(raceTime)}`, 640, y + 142);
  ctx.font = '800 24px system-ui, sans-serif'; ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`${player.drifts || 0} DRIFTS · ${player.skims || 0} SKIMS · ${player.gongs || 0} GONGS`, 640, y + 188);
  const order = [...karts].sort((a, b) => a.place - b.place);
  ctx.font = '700 21px system-ui, sans-serif'; ctx.textAlign = 'left';
  order.forEach((k, i) => {
    ctx.fillStyle = k.isPlayer ? P.hudGold : 'rgba(255,255,255,0.85)';
    ctx.fillText(`${ORD[i]}  ${k.name}`, 640 - 150 + (i % 2) * 190, y + 238 + Math.floor(i / 2) * 34);
  });
  ctx.restore();
}
