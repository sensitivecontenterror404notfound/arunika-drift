// ARUNIKA DRIFT — dawn palette, fixed by the judge verdict: warm limestone
// track, indigo dawn shadows, terracotta curbing, deep turquoise pools,
// magenta bougainvillea only on walls, cobalt player kart, electric drift tiers.
export const PALETTE = {
  track: '#E6D5B8', mortar: '#D1BC98', curbRed: '#B8432E', curbBone: '#FFF8EB',
  shadow: 'rgba(30,36,72,0.42)', shadowSolid: '#1E2448',
  pool: '#0F8C8C', poolFoam: '#4CE0D2', lotus: '#FF7BAC',
  bougainvillea: '#D91E63', grass: '#7FB069', grassDeep: '#5E9153',
  sand: '#F2E3C2', stone: '#C9A877', stoneDark: '#B8946A', gold: '#F4C44E',
  hudBg: 'rgba(20,25,51,0.85)', hudGold: '#FFD166', ink: '#141933',
  player: '#1E5EFF',
  rivals: ['#00A86B', '#E63946', '#7B2CBF', '#FF6B00', '#222533'],
  driftTier: ['#00F0FF', '#FF2E93', '#FFF4A3'],
  tireMark: 'rgba(28,22,36,0.45)',
};
export const WORLD = { w: 1280, h: 720 };
// Dawn progression across the three laps: shadow length and sky warmth.
export const LAP_DAWN = [
  { shadow: 55, warm: 0.0, label: 'PRE-DAWN' },
  { shadow: 35, warm: 0.5, label: 'SUNRISE' },
  { shadow: 18, warm: 1.0, label: 'GOLDEN MORNING' },
];
