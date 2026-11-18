// Audio engine: renders each synthesised voice once into an AudioBuffer, loudness-normalises it,
// and plays it through master gain -> limiter. Everything is capped for toddler safety.
import { VOICES, SAMPLES, bell, PENTA } from './voices.js';
import { store } from './storage.js';

const RENDER_RATE = 24000;
const PEAK = 0.6;       // max sample peak after normalisation (before master gain)
const TARGET_RMS = 0.12;
const MAX_VOICES = 8;   // polyphony cap so a tap storm can't pile up

export const audio = {
  ctx: null, master: null, buffers: new Map(), jobs: new Map(), active: 0, noteIdx: 5, lastPlay: new Map(),
  stats: { played: 0, lastName: null }, // exposed for tests

  get volume() { return store.get('volume', 0.6); },
  get muted() { return store.get('muted', false); },
  setVolume(v) { store.set('volume', Math.min(1, Math.max(0, v))); this.applyGain(); },
  setMuted(m) { store.set('muted', !!m); this.applyGain(); },
  applyGain() {
    if (!this.master) return;
    const g = this.muted ? 0 : 0.85 * Math.pow(this.volume, 1.6);
    this.master.gain.setTargetAtTime(g, this.ctx.currentTime, 0.02);
  },

  /** Must be called from a user gesture (iOS/Android autoplay policy). Safe to call repeatedly. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      const lim = this.ctx.createDynamicsCompressor(); // brick-wall-ish limiter
      lim.threshold.value = -14; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2;
      this.master.connect(lim); lim.connect(this.ctx.destination);
      this.applyGain();
      this.prerender();
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    // iOS: a silent buffer started inside the gesture fully unlocks output
    try { const s = this.ctx.createBufferSource(); s.buffer = this.ctx.createBuffer(1, 1, 22050); s.connect(this.ctx.destination); s.start(0); } catch {}
  },
  suspend() { this.ctx?.suspend?.().catch(() => {}); },
  resume() { if (this.ctx && !this.muted) this.ctx.resume().catch(() => {}); },

  /** Render (or load) one voice into a normalised AudioBuffer. */
  load(name) {
    if (this.buffers.has(name)) return Promise.resolve(this.buffers.get(name));
    if (this.jobs.has(name)) return this.jobs.get(name);
    const v = VOICES[name];
    if (!v) return Promise.resolve(null);
    const job = (async () => {
      let data;
      if (SAMPLES[name]) {
        const r = await fetch(SAMPLES[name]); const ab = await r.arrayBuffer();
        const dec = await this.ctx.decodeAudioData(ab);
        data = dec.getChannelData(0).slice(); var rate = dec.sampleRate;
      } else {
        const oc = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(RENDER_RATE * (v.dur + 0.1)), RENDER_RATE);
        v.fn(oc, oc.destination, 0.01);
        const rendered = await oc.startRendering();
        data = rendered.getChannelData(0); rate = RENDER_RATE;
      }
      normalise(data, rate, v.level ?? 1);
      const buf = this.ctx.createBuffer(1, data.length, rate);
      buf.copyToChannel(data, 0);
      this.buffers.set(name, buf);
      return buf;
    })().catch(() => null);
    this.jobs.set(name, job);
    return job;
  },
  async prerender() { // one at a time, yielding between voices so animation stays smooth
    for (const n of Object.keys(VOICES)) { await this.load(n); await new Promise((r) => setTimeout(r, 30)); }
  },

  /** Play a voice. Returns true if started (or queued for the first render). */
  play(name, { rate, gain = 1 } = {}) {
    this.stats.lastName = name; this.stats.played++;
    if (!this.ctx || this.muted) return false;
    const now = performance.now();
    if (now - (this.lastPlay.get(name) || 0) < 120) return false; // de-bounce identical voice
    this.lastPlay.set(name, now);
    const buf = this.buffers.get(name);
    if (buf) return this._start(buf, rate, gain);
    this.load(name).then((b) => b && performance.now() - now < 600 && this._start(b, rate, gain));
    return true;
  },
  _start(buf, rate, gain) {
    if (this.active >= MAX_VOICES) return false;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buf; s.playbackRate.value = rate || 0.94 + Math.random() * 0.12;
    g.gain.value = gain;
    s.connect(g); g.connect(this.master);
    this.active++; s.onended = () => { this.active--; };
    s.start();
    return true;
  },
  /** Random-walk pentatonic bell for background / scenery taps. */
  note() {
    if (!this.ctx || this.muted || this.active >= MAX_VOICES) return;
    this.noteIdx = Math.min(PENTA.length - 1, Math.max(0, this.noteIdx + Math.floor(Math.random() * 5) - 2));
    this.stats.played++; this.stats.lastName = 'note';
    this.active++;
    const g = this.ctx.createGain(); g.gain.value = 0.35; g.connect(this.master);
    bell(this.ctx, g, this.ctx.currentTime, PENTA[this.noteIdx], { dur: 0.9, gain: 0.6 });
    setTimeout(() => { this.active--; g.disconnect(); }, 1100);
  },
};

function normalise(d, rate, level) {
  let peak = 0, sum = 0;
  for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += d[i] * d[i]; }
  if (peak < 1e-6) return;
  const rms = Math.sqrt(sum / d.length);
  const k = Math.min((PEAK * level) / peak, (TARGET_RMS * level) / Math.max(rms, 1e-6));
  const fi = Math.floor(rate * 0.006), fo = Math.floor(rate * 0.05);
  for (let i = 0; i < d.length; i++) {
    let m = k;
    if (i < fi) m *= i / fi;
    if (d.length - i < fo) m *= (d.length - i) / fo;
    d[i] *= m;
  }
}
