// Temple-island circuit: a closed centerline the whole game reasons about.
// Track half-width, pool shortcut, gong apexes and the start grid live here.
export const TRACK_HALF = 118; // ~4x kart width: three karts can fight abreast

// Centerline control points (world units), clockwise from the start arch.
// Long grand-tour circuit: city -> village -> mountain climb -> beach -> temple.
const CONTROL = [
  [0, 0], [1150, -220], [2200, -80], [3000, 480], [3120, 1250], [2500, 1800],
  [1640, 1640], [1150, 2160], [1490, 2890], [940, 3620], [90, 3830],
  [-790, 3440], [-1160, 2620], [-790, 1800], [-1340, 1070], [-1160, 270],
  [-640, -400],
];
// Elevation profile (metres): flat city, rolling village, big mountain
// climb + descent, low beach run, temple rise to the finish.
const HEIGHT_KEYS = [
  [0.00, 0], [0.16, 0.4], [0.26, 2.2], [0.36, 1.2], [0.46, 7.5],
  [0.56, 14.5], [0.64, 10.5], [0.72, 2.0], [0.84, 0.6], [0.93, 2.6], [1.00, 0],
];
export function heightAt(u) {
  const t = ((u % 1) + 1) % 1;
  for (let i = 0; i < HEIGHT_KEYS.length - 1; i++) {
    const [u0, h0] = HEIGHT_KEYS[i], [u1, h1] = HEIGHT_KEYS[i + 1];
    if (t >= u0 && t <= u1) {
      const k = (t - u0) / (u1 - u0), smooth = k * k * (3 - 2 * k);
      return h0 + (h1 - h0) * smooth;
    }
  }
  return 0;
}
export function regionAt(u) {
  const t = ((u % 1) + 1) % 1;
  if (t < 0.20) return 'city';
  if (t < 0.42) return 'village';
  if (t < 0.68) return 'mountain';
  if (t < 0.88) return 'beach';
  return 'temple';
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export const CENTERLINE = [];
{
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < 24; s++) CENTERLINE.push(catmull(p0, p1, p2, p3, s / 24));
  }
}
export const SEGMENTS = CENTERLINE.length;

export function pointAt(u) { // u in [0,1) around the lap
  const f = ((u % 1) + 1) % 1 * SEGMENTS;
  const i = Math.floor(f), j = (i + 1) % SEGMENTS, t = f - i;
  const a = CENTERLINE[i], b = CENTERLINE[j];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
export function headingAt(u) {
  const a = pointAt(u), b = pointAt(u + 0.004);
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}
// Nearest centerline progress + signed lateral offset for a world position.
export function locate(x, y, hintU = 0) {
  let best = 1e18, bestI = 0;
  const hintI = Math.floor((((hintU % 1) + 1) % 1) * SEGMENTS);
  for (let k = -60; k <= 60; k++) {
    const i = (hintI + k + SEGMENTS) % SEGMENTS;
    const p = CENTERLINE[i];
    const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
    if (d < best) { best = d; bestI = i; }
  }
  const p = CENTERLINE[bestI], q = CENTERLINE[(bestI + 1) % SEGMENTS];
  const tx = q[0] - p[0], ty = q[1] - p[1], tl = Math.hypot(tx, ty) || 1;
  const lateral = ((x - p[0]) * -ty + (y - p[1]) * tx) / tl;
  return { u: bestI / SEGMENTS, lateral, dist: Math.sqrt(best) };
}

// Lotus pool cutting the inside of the great hairpin (hydro-skim shortcut).
export const POOL = { x: 1340, y: 2020, rx: 420, ry: 230, rot: -0.35 };
export function inPool(x, y) {
  const dx = x - POOL.x, dy = y - POOL.y;
  const c = Math.cos(-POOL.rot), s = Math.sin(-POOL.rot);
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return (lx / POOL.rx) ** 2 + (ly / POOL.ry) ** 2 < 1;
}
// Bronze temple gongs hanging at three sharp apexes.
export const GONGS = [0.215, 0.475, 0.79].map((u) => {
  const p = pointAt(u), h = headingAt(u);
  return { u, x: p[0] + Math.cos(h + Math.PI / 2) * (TRACK_HALF - 26),
           y: p[1] + Math.sin(h + Math.PI / 2) * (TRACK_HALF - 26), ring: 0, cool: 0 };
});
// Item pads across the track.
export const ITEM_PADS = [0.12, 0.36, 0.58, 0.88].flatMap((u) =>
  [-0.55, 0, 0.55].map((lat) => {
    const p = pointAt(u), h = headingAt(u);
    return { x: p[0] + Math.cos(h + Math.PI / 2) * lat * TRACK_HALF,
             y: p[1] + Math.sin(h + Math.PI / 2) * lat * TRACK_HALF, taken: 0 };
  }));
export const START_U = 0.0;

// Dash pads on the racing line and coin arcs through corners.
export const BOOST_PADS = [0.08, 0.30, 0.52, 0.66, 0.82].map((u) => {
  const p = pointAt(u); return { u, x: p[0], y: p[1] };
});
export const COINS = [];
for (const u0 of [0.05, 0.24, 0.44, 0.60, 0.76, 0.91]) {
  for (let i = 0; i < 5; i++) {
    const u = u0 + i * 0.004, p = pointAt(u), h = headingAt(u);
    const lat = Math.sin(i / 4 * Math.PI) * 0.55;
    COINS.push({ u, x: p[0] + Math.cos(h + Math.PI / 2) * lat * TRACK_HALF,
                 y: p[1] + Math.sin(h + Math.PI / 2) * lat * TRACK_HALF, taken: false });
  }
}

// Bonus routes: a city alley, a mountain ridge cut and a secret beach boardwalk.
// Each connects two points of the main circuit; driving them skips the long way.
function shortcutPath(uA, uB, bulge) {
  const a = pointAt(uA), b = pointAt(uB);
  const mid = [(a[0] + b[0]) / 2 + bulge[0], (a[1] + b[1]) / 2 + bulge[1]];
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push([(1-t)*(1-t)*a[0] + 2*(1-t)*t*mid[0] + t*t*b[0],
              (1-t)*(1-t)*a[1] + 2*(1-t)*t*mid[1] + t*t*b[1]]);
  }
  return { uA, uB, pts };
}
export const SHORTCUTS = [
  { name: 'CITY ALLEY', ...shortcutPath(0.045, 0.115, [60, -260]) },
  { name: 'MOUNTAIN RIDGE', ...shortcutPath(0.50, 0.605, [320, 60]) },
  { name: 'SECRET BEACH', ...shortcutPath(0.74, 0.855, [-80, 330]) },
];
export function onShortcut(x, y) {
  for (const sc of SHORTCUTS) {
    for (let i = 0; i < sc.pts.length; i++) {
      const [px, py] = sc.pts[i];
      if (Math.hypot(x - px, y - py) < TRACK_HALF * 0.72)
        return { shortcut: sc, t: i / (sc.pts.length - 1) };
    }
  }
  return null;
}
