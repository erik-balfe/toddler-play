// Synthesised voices. Each voice is a pure function (ctx, out, t) that wires Web Audio nodes
// and returns nothing; `dur` is its length in seconds. Voices are rendered once into an
// AudioBuffer (see audio.js) and then loudness-normalised, so absolute gains here don't matter.
// To use a recorded sample instead of a synth (e.g. CC0 .mp3), add its URL to SAMPLES.
// Real recordings (CC0, see ASSETS.md): short mono mp3s bundled in assets/sounds. If one fails to load, the
// synthesised voice of the same name (or its alias below) plays instead, so the app always makes a sound.
export const SAMPLES = Object.fromEntries(["bee", "bird", "cat", "chick", "cow", "cricket", "crocodile", "crow", "deer", "dog", "donkey", "duck", "eagle", "elephant", "flamingo", "fox", "frog", "goat", "goose", "hippo", "horse", "lion", "monkey", "mouse", "owl", "parrot", "penguin", "pig", "rooster", "seal", "sheep", "swan", "tiger", "toucan", "whale", "wolf", "zebra"].map((n) => [n, `assets/sounds/${n}.mp3`]));
export const SAMPLE_LEVEL = { lion: 0.75, tiger: 0.7, wolf: 0.85, elephant: 0.85, hippo: 0.85 }; // keep big cats/beasts gentle
// Animals without their own synth voice borrow another voice at a different pitch (used as fallback / when no recording exists).
export const ALIASES = {
  goat: ['sheep', 1.2], chick: ['bird', 0.8], goose: ['duck', 0.8], donkey: ['horse', 0.75], penguin: ['duck', 1.3], polarbear: ['bear', 1.15],
  seal: ['dog', 0.8], wolf: ['dog', 0.6], deer: ['rabbit', 0.8], zebra: ['horse', 1.1], hippo: ['cow', 0.7], crocodile: ['frog', 0.7],
  panda: ['bear', 1.6], koala: ['bear', 2], swan: ['duck', 0.65], flamingo: ['duck', 1.5], eagle: ['bird', 0.55], mouse: ['rabbit', 1.5],
  tiger: ['lion', 1.2], toucan: ['parrot', 0.8], crow: ['bird', 0.5], bat: ['mouse', 1.8], cricket: ['ladybug', 0.9],
};

const ramp = (p, t, pts) => {
  p.setValueAtTime(pts[0][1], t + pts[0][0]);
  for (let i = 1; i < pts.length; i++) p.linearRampToValueAtTime(pts[i][1], t + pts[i][0]);
};
const noiseBuf = (c, dur) => {
  const n = Math.ceil(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return b;
};

// Source-filter voice: one oscillator through parallel band-pass "formants".
function fv(c, out, t, o) {
  const dur = o.dur, env = o.env || [[0, 0], [0.03, 1], [dur - 0.1, 0.8], [dur, 0]];
  const osc = c.createOscillator();
  osc.type = o.type || 'sawtooth';
  ramp(osc.frequency, t, o.f);
  if (o.vib) {
    const l = c.createOscillator(), lg = c.createGain();
    l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1];
    l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.1);
  }
  const a = c.createGain();
  ramp(a.gain, t, env);
  osc.connect(a);
  let tail = a;
  if (o.am) { // amplitude modulation: growl / buzz / croak
    const m = c.createGain(); m.gain.value = 1 - o.am[1] / 2;
    const l = c.createOscillator(), lg = c.createGain();
    l.frequency.value = o.am[0]; lg.gain.value = o.am[1] / 2;
    l.connect(lg); lg.connect(m.gain); l.start(t); l.stop(t + dur + 0.1);
    a.connect(m); tail = m;
  }
  const mix = c.createGain();
  mix.gain.value = 1;
  if (o.fmt) {
    for (const [fp, q, g] of o.fmt) {
      const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; ramp(b.frequency, t, fp);
      const gg = c.createGain(); gg.gain.value = g;
      tail.connect(b); b.connect(gg); gg.connect(mix);
    }
  } else tail.connect(mix);
  if (o.noise) { // breath / rasp
    const n = c.createBufferSource(); n.buffer = noiseBuf(c, dur + 0.1);
    const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = o.noise[1]; b.Q.value = 1.2;
    const g = c.createGain(); ramp(g.gain, t, env.map(([x, v]) => [x, v * o.noise[0]]));
    n.connect(b); b.connect(g); g.connect(mix); n.start(t); n.stop(t + dur + 0.05);
  }
  let end = mix;
  if (o.lp) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp; mix.connect(lp); end = lp; }
  end.connect(out);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function tick(c, out, t, f = 2200, dur = 0.03, q = 3) { // tiny click / snuffle
  const n = c.createBufferSource(); n.buffer = noiseBuf(c, dur + 0.02);
  const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
  const g = c.createGain(); ramp(g.gain, t, [[0, 0], [0.004, 1], [dur, 0]]);
  n.connect(b); b.connect(g); g.connect(out); n.start(t); n.stop(t + dur + 0.02);
}
export function bell(c, out, t, f, o = {}) { // soft glockenspiel-ish chime
  const dur = o.dur || 0.9, g0 = o.gain ?? 0.5;
  [[1, 1], [2.01, 0.28], [3.97, 0.1]].forEach(([m, v], i) => {
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = 'sine'; osc.frequency.value = f * m;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(g0 * v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur / (1 + i * 0.6));
    osc.connect(g); g.connect(out); osc.start(t); osc.stop(t + dur + 0.05);
  });
}
const sine = (c, out, t, f, dur, env) => fv(c, out, t, { type: 'sine', f, dur, env });

const N = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 };
export const PENTA = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];

const seq = (c, out, t, notes, step, o) => notes.forEach((f, i) => bell(c, out, t + i * step, f, o));

export const VOICES = {
  // ---- animals ----
  cat: { dur: 0.8, fn: (c, o, t) => fv(c, o, t, { dur: 0.75, f: [[0, 520], [0.12, 820], [0.35, 900], [0.75, 480]], vib: [6, 14],
    fmt: [[[[0, 320], [0.25, 520], [0.75, 720]], 6, 1], [[[0, 2300], [0.25, 1700], [0.75, 1000]], 8, 0.6]], noise: [0.04, 3000] }) },
  dog: { dur: 0.75, fn: (c, o, t) => [0, 0.3].forEach((d) => fv(c, o, t + d, { dur: 0.22, f: [[0, 280], [0.2, 150]], env: [[0, 0], [0.01, 1], [0.08, 0.6], [0.22, 0]],
    fmt: [[[[0, 700]], 5, 1], [[[0, 1150]], 6, 0.5]], noise: [0.3, 1500] })) },
  cow: { dur: 1.4, fn: (c, o, t) => fv(c, o, t, { dur: 1.35, f: [[0, 118], [0.2, 150], [0.75, 140], [1.35, 92]], vib: [5, 4], env: [[0, 0], [0.12, 1], [1, 0.9], [1.35, 0]],
    fmt: [[[[0, 350], [0.4, 520], [1.35, 300]], 7, 1], [[[0, 800], [0.4, 920], [1.35, 700]], 7, 0.4]], lp: 1800 }) },
  duck: { dur: 0.55, fn: (c, o, t) => [0, 0.27].forEach((d) => fv(c, o, t + d, { dur: 0.2, f: [[0, 430], [0.05, 540], [0.2, 330]], am: [70, 0.5], env: [[0, 0], [0.01, 1], [0.12, 0.8], [0.2, 0]],
    fmt: [[[[0, 950]], 4, 1], [[[0, 2200]], 6, 0.8]] })) },
  sheep: { dur: 1.0, fn: (c, o, t) => fv(c, o, t, { dur: 0.95, f: [[0, 400], [0.2, 350], [0.95, 290]], vib: [32, 30], fmt: [[[[0, 760]], 7, 1], [[[0, 1250]], 8, 0.6]], noise: [0.08, 2500] }) },
  pig: { dur: 0.7, fn: (c, o, t) => [[0, 0.25], [0.33, 0.22]].forEach(([d, l]) => fv(c, o, t + d, { dur: l, f: [[0, 210], [0.08, 165], [l, 105]], am: [34, 0.5], env: [[0, 0], [0.02, 1], [l - 0.06, 0.7], [l, 0]],
    fmt: [[[[0, 520]], 4, 1], [[[0, 1100]], 5, 0.6]], noise: [0.3, 800] })) },
  horse: { dur: 1.3, fn: (c, o, t) => fv(c, o, t, { dur: 1.25, f: [[0, 500], [0.12, 900], [0.45, 760], [0.8, 520], [1.25, 330]], vib: [9, 20], env: [[0, 0], [0.06, 1], [0.9, 0.8], [1.25, 0]],
    fmt: [[[[0, 800], [0.5, 1000]], 6, 1], [[[0, 2400]], 6, 0.5]], noise: [0.25, 4000], lp: 3500 }) },
  rooster: { dur: 1.4, fn: (c, o, t) => [[0, 0.2, 600, 820], [0.27, 0.13, 820, 900], [0.43, 0.13, 880, 960], [0.6, 0.7, 980, 700]].forEach(([d, l, a, b], i) => fv(c, o, t + d, { dur: l, f: [[0, a], [l, b]], vib: i === 3 ? [10, 25] : [0.1, 0],
    env: [[0, 0], [0.02, 1], [l - 0.05, 0.8], [l, 0]], fmt: [[[[0, 1000]], 5, 1], [[[0, 2200]], 6, 0.7]], noise: [0.1, 3000] })) },
  frog: { dur: 0.7, fn: (c, o, t) => [[0, 150, 230], [0.21, 160, 240], [0.42, 170, 270]].forEach(([d, a, b]) => fv(c, o, t + d, { dur: 0.15, f: [[0, a], [0.15, b]], am: [48, 0.85],
    env: [[0, 0], [0.01, 1], [0.1, 0.8], [0.15, 0]], fmt: [[[[0, 520]], 5, 1], [[[0, 1400]], 6, 0.6]] })) },
  owl: { dur: 1.2, fn: (c, o, t) => [[0, 0.4, 430, 380], [0.52, 0.2, 430, 410], [0.78, 0.38, 420, 360]].forEach(([d, l, a, b]) => sine(c, o, t + d, [[0, a], [l, b]], l, [[0, 0], [0.08, 1], [l - 0.1, 0.8], [l, 0]])) },
  bear: { dur: 0.9, fn: (c, o, t) => fv(c, o, t, { dur: 0.85, f: [[0, 100], [0.3, 90], [0.85, 70]], am: [26, 0.7], env: [[0, 0], [0.12, 1], [0.6, 0.8], [0.85, 0]],
    fmt: [[[[0, 300]], 3, 1], [[[0, 700]], 4, 0.6]], lp: 900 }) },
  fox: { dur: 0.8, fn: (c, o, t) => [0, 0.28, 0.5].forEach((d, i) => fv(c, o, t + d, { dur: 0.2, f: [[0, 900], [0.08, 1500 + i * 150], [0.2, 800]], fmt: [[[[0, 1000]], 5, 1], [[[0, 2500]], 6, 0.6]] })) },
  rabbit: { dur: 0.6, fn: (c, o, t) => [0, 0.16, 0.32].forEach((d, i) => sine(c, o, t + d, [[0, 900 + i * 100], [0.09, 1500 + i * 100]], 0.1, [[0, 0], [0.01, 1], [0.1, 0]])) },
  squirrel: { dur: 0.7, fn: (c, o, t) => { for (let i = 0; i < 8; i++) fv(c, o, t + i * 0.075, { type: 'triangle', dur: 0.05, f: [[0, 1500], [0.05, 2300]], env: [[0, 0], [0.005, 1], [0.05, 0]] }); } },
  hedgehog: { dur: 0.7, fn: (c, o, t) => { [0, 0.1, 0.2, 0.3].forEach((d) => tick(c, o, t + d, 2500, 0.07, 1.5)); sine(c, o, t + 0.45, [[0, 1800], [0.15, 2300]], 0.15, [[0, 0], [0.02, 0.7], [0.15, 0]]); } },
  bird: { dur: 0.9, fn: (c, o, t) => [[0, 0.09, 3000, 4200], [0.12, 0.09, 3600, 4700], [0.28, 0.14, 4300, 3000], [0.52, 0.09, 3200, 4300], [0.66, 0.12, 4300, 3400]].forEach(([d, l, a, b]) =>
    fv(c, o, t + d, { type: 'sine', dur: l, f: [[0, a], [l, b]], vib: [40, 80], env: [[0, 0], [0.01, 1], [l, 0]] })) },
  whale: { dur: 2.0, fn: (c, o, t) => fv(c, o, t, { type: 'triangle', dur: 1.9, f: [[0, 180], [0.5, 430], [0.9, 300], [1.4, 520], [1.9, 240]], vib: [5, 12],
    env: [[0, 0], [0.3, 1], [1.5, 0.8], [1.9, 0]], lp: 1300 }) },
  dolphin: { dur: 1.0, fn: (c, o, t) => { sine(c, o, t, [[0, 1800], [0.15, 3200], [0.3, 2400], [0.45, 3600]], 0.5, [[0, 0], [0.04, 1], [0.4, 0.8], [0.5, 0]]);
    [0.6, 0.67, 0.74, 0.8, 0.86].forEach((d) => tick(c, o, t + d, 3500, 0.02, 4)); } },
  crab: { dur: 0.7, fn: (c, o, t) => [0, 0.07, 0.14, 0.3, 0.37, 0.44].forEach((d) => tick(c, o, t + d, 2200, 0.03, 3)) },
  octopus: { dur: 0.8, fn: (c, o, t) => [0, 0.16, 0.32, 0.52].forEach((d, i) => sine(c, o, t + d, [[0, 280 + i * 30], [0.1, 760 + i * 60]], 0.13, [[0, 0], [0.015, 1], [0.13, 0]])) },
  turtle: { dur: 0.95, fn: (c, o, t) => { sine(c, o, t, [[0, 220], [0.15, 300], [0.4, 200]], 0.45, [[0, 0], [0.05, 1], [0.4, 0.5], [0.45, 0]]); sine(c, o, t + 0.5, [[0, 260], [0.15, 340], [0.4, 240]], 0.45, [[0, 0], [0.05, 1], [0.4, 0.5], [0.45, 0]]); } },
  starfish: { dur: 1.3, fn: (c, o, t) => seq(c, o, t, [N.C5, N.E5, N.G5, N.C6, N.E6], 0.1, { dur: 0.7 }) },
  fish: { dur: 0.6, fn: (c, o, t) => [0, 0.14, 0.3].forEach((d, i) => sine(c, o, t + d, [[0, 350], [0.07, 900 - i * 120]], 0.1, [[0, 0], [0.01, 1], [0.1, 0]])) },
  ladybug: { dur: 0.8, fn: (c, o, t) => seq(c, o, t, [1760, 2349], 0.12, { dur: 0.35 }) },
  butterfly: { dur: 1.3, fn: (c, o, t) => seq(c, o, t, [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.E6], 0.07, { dur: 0.6 }) },
  bee: { dur: 0.9, fn: (c, o, t) => fv(c, o, t, { dur: 0.85, f: [[0, 190], [0.4, 215], [0.85, 185]], vib: [7, 10], am: [95, 0.5], fmt: [[[[0, 600]], 2, 1]], lp: 1800, env: [[0, 0], [0.08, 1], [0.7, 0.9], [0.85, 0]] }) },
  snail: { dur: 0.7, fn: (c, o, t) => fv(c, o, t, { type: 'sine', dur: 0.6, f: [[0, 150], [0.2, 400], [0.6, 190]], vib: [9, 12], env: [[0, 0], [0.04, 1], [0.5, 0.6], [0.6, 0]] }) },
  elephant: { dur: 1.2, fn: (c, o, t) => fv(c, o, t, { dur: 1.15, f: [[0, 320], [0.15, 620], [0.5, 560], [0.9, 420], [1.15, 380]], vib: [14, 25], env: [[0, 0], [0.05, 1], [0.8, 0.8], [1.15, 0]],
    fmt: [[[[0, 700], [0.5, 900]], 5, 1], [[[0, 1800]], 6, 0.8]], noise: [0.15, 2000], lp: 3000 }) },
  giraffe: { dur: 1.0, fn: (c, o, t) => [0, 0.5].forEach((d, i) => fv(c, o, t + d, { type: 'triangle', dur: 0.45, f: [[0, 250 + i * 40], [0.45, 300 + i * 20]], vib: [5, 4], env: [[0, 0], [0.08, 1], [0.35, 0.7], [0.45, 0]], lp: 800 })) },
  lion: { dur: 1.1, fn: (c, o, t) => fv(c, o, t, { dur: 1.05, f: [[0, 140], [0.3, 220], [1.05, 110]], am: [22, 0.6], env: [[0, 0], [0.12, 1], [0.7, 0.8], [1.05, 0]],
    fmt: [[[[0, 500], [0.3, 800], [1.05, 400]], 4, 1]], noise: [0.3, 1200], lp: 1800 }) },
  monkey: { dur: 0.9, fn: (c, o, t) => [[0, 0.14, 500, 700], [0.18, 0.14, 520, 720], [0.38, 0.2, 650, 420], [0.62, 0.22, 620, 400]].forEach(([d, l, a, b]) =>
    fv(c, o, t + d, { dur: l, f: [[0, a], [l, b]], fmt: [[[[0, 600]], 5, 1], [[[0, 1300]], 5, 0.5]], env: [[0, 0], [0.02, 1], [l - 0.04, 0.7], [l, 0]] })) },
  parrot: { dur: 0.9, fn: (c, o, t) => [0, 0.45].forEach((d) => fv(c, o, t + d, { dur: 0.35, f: [[0, 1000], [0.1, 1700], [0.35, 900]], fmt: [[[[0, 1500]], 5, 1]], noise: [0.2, 3000] })) },
  // ---- things ----
  sun: { dur: 1.3, fn: (c, o, t) => seq(c, o, t, [N.G5, N.C6, N.E6, N.G6], 0.12, { dur: 0.9 }) },
  cloud: { dur: 1.2, fn: (c, o, t) => { bell(c, o, t, 392, { dur: 1.1 }); bell(c, o, t + 0.12, 523.25, { dur: 1.0, gain: 0.4 }); } },
  flower: { dur: 0.7, fn: (c, o, t) => { sine(c, o, t, [[0, 400], [0.07, 900]], 0.08, [[0, 0], [0.01, 1], [0.08, 0]]); bell(c, o, t + 0.05, N.E6, { dur: 0.5 }); } },
  tractor: { dur: 0.7, fn: (c, o, t) => [0, 0.3].forEach((d) => { fv(c, o, t + d, { type: 'square', dur: 0.22, f: [[0, 233], [0.22, 233]], env: [[0, 0], [0.02, 1], [0.18, 0.8], [0.22, 0]], lp: 900 }); }) },
  mushroom: { dur: 0.6, fn: (c, o, t) => sine(c, o, t, [[0, 200], [0.12, 520], [0.4, 260], [0.55, 300]], 0.55, [[0, 0], [0.02, 1], [0.4, 0.5], [0.55, 0]]) },
  tree: { dur: 1.0, fn: (c, o, t) => { tick(c, o, t, 3200, 0.45, 0.8); tick(c, o, t + 0.1, 4500, 0.35, 0.8); bell(c, o, t + 0.15, 659.25, { dur: 0.7, gain: 0.35 }); } },
  balloon: { dur: 0.3, level: 0.55, fn: (c, o, t) => { tick(c, o, t, 900, 0.1, 0.7); sine(c, o, t, [[0, 500], [0.12, 160]], 0.12, [[0, 0], [0.005, 1], [0.12, 0]]); } },
  bubble: { dur: 0.3, level: 0.6, fn: (c, o, t) => sine(c, o, t, [[0, 500], [0.08, 1100]], 0.1, [[0, 0], [0.01, 1], [0.1, 0]]) },
  star: { dur: 0.9, fn: (c, o, t) => seq(c, o, t, [N.E6, N.G6, N.C6], 0.09, { dur: 0.6 }) },
  heart: { dur: 0.9, fn: (c, o, t) => { bell(c, o, t, N.C5, { dur: 0.8 }); bell(c, o, t + 0.14, N.G5, { dur: 0.8 }); } },
  rainbow: { dur: 1.2, fn: (c, o, t) => seq(c, o, t, [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6], 0.1, { dur: 0.6 }) },
  poof: { dur: 0.9, level: 0.7, fn: (c, o, t) => { tick(c, o, t, 1200, 0.25, 0.6); seq(c, o, t + 0.1, [N.G5, N.C6, N.E6], 0.08, { dur: 0.5, gain: 0.35 }); } },
  swoosh: { dur: 0.5, level: 0.5, fn: (c, o, t) => { tick(c, o, t, 1500, 0.35, 0.5); } },
  sparkle: { dur: 1.0, level: 0.7, fn: (c, o, t) => seq(c, o, t, [N.G5, N.C6, N.E6, N.G6, N.C6 * 2], 0.07, { dur: 0.6, gain: 0.5 }) },
  rain: { dur: 1.3, level: 0.5, fn: (c, o, t) => { for (let i = 0; i < 16; i++) tick(c, o, t + i * 0.07 + Math.random() * 0.04, 3200 + Math.random() * 2500, 0.025, 2.5); } },
  zzz: { dur: 0.9, level: 0.45, fn: (c, o, t) => sine(c, o, t, [[0, 196], [0.4, 240], [0.8, 180]], 0.8, [[0, 0], [0.2, 1], [0.6, 0.6], [0.8, 0]]) },
  plop: { dur: 0.3, level: 0.6, fn: (c, o, t) => { sine(c, o, t, [[0, 420], [0.1, 180]], 0.14, [[0, 0], [0.01, 1], [0.14, 0]]); tick(c, o, t, 700, 0.05, 1); } },
  hello: { dur: 0.7, level: 0.6, fn: (c, o, t) => seq(c, o, t, [N.C5, N.G5, N.E5, N.C6], 0.1, { dur: 0.5 }) },
  moon: { dur: 1.4, level: 0.7, fn: (c, o, t) => { bell(c, o, t, 392, { dur: 1.3 }); bell(c, o, t + 0.2, 294, { dur: 1.2, gain: 0.5 }); } },
  snowflake: { dur: 0.8, level: 0.6, fn: (c, o, t) => seq(c, o, t, [N.E6, N.C6, N.G6], 0.08, { dur: 0.5, gain: 0.4 }) },
  house: { dur: 0.8, level: 0.6, fn: (c, o, t) => { tick(c, o, t, 500, 0.08, 4); tick(c, o, t + 0.16, 560, 0.08, 4); bell(c, o, t + 0.3, N.E5, { dur: 0.5, gain: 0.4 }); } },
  igloo: { dur: 0.8, level: 0.6, fn: (c, o, t) => { tick(c, o, t, 900, 0.1, 3); bell(c, o, t + 0.05, N.G5, { dur: 0.7, gain: 0.5 }); } },
  snowman: { dur: 0.9, level: 0.6, fn: (c, o, t) => seq(c, o, t, [N.G5, N.E5, N.G5, N.C6], 0.11, { dur: 0.5 }) },
  palm: { dur: 0.9, level: 0.6, fn: (c, o, t) => { tick(c, o, t, 2500, 0.3, 0.8); bell(c, o, t + 0.1, N.E5, { dur: 0.6, gain: 0.4 }); } },
  leaf: { dur: 0.7, level: 0.6, fn: (c, o, t) => { tick(c, o, t, 2000, 0.25, 0.9); sine(c, o, t + 0.05, [[0, 500], [0.2, 700]], 0.3, [[0, 0], [0.03, 1], [0.3, 0]]); } },
  lily: { dur: 0.7, level: 0.6, fn: (c, o, t) => { sine(c, o, t, [[0, 300], [0.12, 650]], 0.2, [[0, 0], [0.02, 1], [0.2, 0]]); bell(c, o, t + 0.1, N.G5, { dur: 0.5, gain: 0.4 }); } },
  reed: { dur: 0.8, level: 0.6, fn: (c, o, t) => { tick(c, o, t, 1800, 0.35, 0.8); } },
  mountain: { dur: 1.1, level: 0.6, fn: (c, o, t) => { bell(c, o, t, 196, { dur: 1.0 }); bell(c, o, t + 0.25, 294, { dur: 0.9, gain: 0.5 }); } },
  hotair: { dur: 0.8, level: 0.5, fn: (c, o, t) => { tick(c, o, t, 400, 0.4, 0.7); sine(c, o, t, [[0, 220], [0.4, 330]], 0.5, [[0, 0], [0.1, 0.6], [0.5, 0]]); } },
  start: { dur: 1.2, fn: (c, o, t) => seq(c, o, t, [N.C5, N.E5, N.G5, N.C6], 0.12, { dur: 0.8 }) },
};
