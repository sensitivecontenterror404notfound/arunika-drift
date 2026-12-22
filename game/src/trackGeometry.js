// Temple-island circuit: a closed centerline the whole game reasons about.
// Track half-width, pool shortcut, gong apexes and the start grid live here.
export const TRACK_HALF = 118; // ~4x kart width: three karts can fight abreast

// Centerline control points (world units), clockwise from the start arch.
const CONTROL = [
  [0, 0], [520, -60], [980, 60], [1250, 340], [1180, 700], [820, 860],
  [520, 760], [300, 980], [60, 1240], [-260, 1180], [-430, 820],
  [-330, 430], [-470, 120], [-260, -140],
];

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
export const POOL = { x: 640, y: 905, rx: 300, ry: 165, rot: -0.35 };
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
