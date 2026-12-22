// Synthesized WebAudio: engine hum, drift screech, boost whoosh, gong bell,
// pickup chime, spin thud — no audio assets, everything generated.
let ctx = null, engine = null, engineGain = null;

export function initAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = 'sawtooth';
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 620;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { ctx = null; }
}
export function engineSound(speedRatio, drifting) {
  if (!ctx || !engine) return;
  engine.frequency.value = 55 + speedRatio * 165 + (drifting ? 26 : 0);
  engineGain.gain.value = 0.028 + speedRatio * 0.03;
}
function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + dur);
}
export const sfx = {
  pickup: () => { tone(880, 0.12); setTimeout(() => tone(1318, 0.16), 70); },
  boost: (tier) => tone(320 + tier * 120, 0.42, 'sawtooth', 0.1, 980 + tier * 220),
  gong: () => { tone(196, 1.6, 'sine', 0.3); tone(294, 1.2, 'sine', 0.18); tone(392, 0.9, 'sine', 0.1); },
  spin: () => tone(420, 0.5, 'square', 0.12, 90),
  skim: () => tone(520, 0.5, 'sine', 0.14, 1180),
  count: (go) => tone(go ? 880 : 440, go ? 0.5 : 0.2, 'square', 0.14),
  finish: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4), i * 140)),
};
