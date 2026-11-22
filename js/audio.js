// Audio engine: renders each synthesised voice once into an AudioBuffer, loudness-normalises it,
// and plays it through sfx/voice buses -> master gain -> limiter. Voice is never cut by SFX.
import { VOICES, SAMPLES, SAMPLE_LEVEL, ALIASES, bell, PENTA } from './voices.js';
import { store } from './storage.js';

const RENDER_RATE = 24000;
const PEAK = 0.6;       // max sample peak after normalisation (before master gain)
const TARGET_RMS = 0.12;
const MAX_VOICES = 8;   // polyphony cap so a tap storm can't pile up
const CORE_LINES = ['hi','lets_play','lets_task','watch','your_turn','more_q','yes','later','home','rest','ok_yes','ok_good','ok_gentle','no_this','no_try','hint_here','hint_watch'];


export const audio = {
  ctx: null, master: null, buffers: new Map(), jobs: new Map(), rates: new Map(), active: 0, noteIdx: 5, lastPlay: new Map(),
  stats: { played: 0, lastName: null, samples: [], synth: [] }, // exposed for tests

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
      this.sfxBus = this.ctx.createGain();
      this.voiceBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1;
      this.voiceBus.gain.value = 1;
      const lim = this.ctx.createDynamicsCompressor(); // brick-wall-ish limiter
      lim.threshold.value = -14; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2;
      this.sfxBus.connect(this.master);
      this.voiceBus.connect(this.master);
      this.master.connect(lim); lim.connect(this.ctx.destination);
      this.applyGain();
      this.prerender();
      this.warmSpeech(CORE_LINES);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    // iOS: a silent buffer started inside the gesture fully unlocks output
    try { const s = this.ctx.createBufferSource(); s.buffer = this.ctx.createBuffer(1, 1, 22050); s.connect(this.ctx.destination); s.start(0); } catch {}
  },
  suspend() { this.ctx?.suspend?.().catch(() => {}); },
  resume() { if (this.ctx && !this.muted) this.ctx.resume().catch(() => {}); },

  /** Load one voice into a normalised AudioBuffer: the bundled recording if there is one, else the synth
   *  (own voice or a pitched alias of another voice). Never rejects; resolves null for unknown names. */
  load(name) {
    if (this.buffers.has(name)) return Promise.resolve(this.buffers.get(name));
    if (this.jobs.has(name)) return this.jobs.get(name);
    if (!SAMPLES[name] && !VOICES[name] && !ALIASES[name]) return Promise.resolve(null);
    const job = (async () => {
      let data = null, rate = RENDER_RATE;
      if (SAMPLES[name]) {
        try {
          const r = await fetch(SAMPLES[name]); if (!r.ok) throw new Error('http ' + r.status);
          const dec = await this.ctx.decodeAudioData(await r.arrayBuffer());
          data = dec.getChannelData(0).slice(); rate = dec.sampleRate; this.stats.samples.push(name);
        } catch { data = null; }
      }
      if (!data && VOICES[name]) {
        const v = VOICES[name];
        const oc = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(RENDER_RATE * (v.dur + 0.1)), RENDER_RATE);
        v.fn(oc, oc.destination, 0.01);
        data = (await oc.startRendering()).getChannelData(0); rate = RENDER_RATE; this.stats.synth.push(name);
      }
      if (!data) { // no recording and no synth of its own: borrow an alias at another pitch
        const al = ALIASES[name]; if (!al) return null;
        const b = await this.load(al[0]); if (!b) return null;
        this.rates.set(name, al[1]); this.buffers.set(name, b); return b;
      }
      normalise(data, rate, VOICES[name]?.level ?? SAMPLE_LEVEL[name] ?? 1);
      const buf = this.ctx.createBuffer(1, data.length, rate);
      buf.copyToChannel(data, 0);
      this.buffers.set(name, buf);
      return buf;
    })().catch(() => null);
    this.jobs.set(name, job);
    return job;
  },
  warm(names) { if (this.ctx) for (const n of names) this.load(n); }, // start loading a scene's voices in parallel
  async prerender() { // one at a time, yielding between voices so animation stays smooth
    for (const n of new Set([...Object.keys(SAMPLES), ...Object.keys(VOICES), ...Object.keys(ALIASES)])) { await this.load(n); await new Promise((r) => setTimeout(r, 30)); }
  },

  /** Play a voice. Returns true if started (or queued for the first render). */
  play(name, { rate, gain = 1 } = {}) {
    this.stats.lastName = name; this.stats.played++;
    if (!this.ctx || this.muted) return false;
    const now = performance.now();
    if (now - (this.lastPlay.get(name) || 0) < 120) return false; // de-bounce identical voice
    this.lastPlay.set(name, now);
    const buf = this.buffers.get(name);
    if (buf) return this._start(buf, rate, gain, name);
    this.load(name).then((b) => b && performance.now() - now < 600 && this._start(b, rate, gain, name));
    return true;
  },
  _start(buf, rate, gain, name) {
    if (this.active >= MAX_VOICES) return false;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buf; s.playbackRate.value = (rate || 0.94 + Math.random() * 0.12) * (this.rates.get(name) || 1);
    g.gain.value = gain;
    s.connect(g); g.connect(this.sfxBus || this.master);
    this.active++; s.onended = () => { this.active--; };
    s.start();
    return true;
  },
  // ----- pre-recorded voice lines (assets/voice/*.mp3) -----
  // Dedicated voice bus: SFX/animals duck under speech and never stop it.
  // One current line + a queue. A later speak() only cuts the current line
  // when the caller asks to interrupt (ear replay, leaving a scene).
  // In-flight decode is tagged with a generation so a stale load cannot
  // start (or re-stop) a line after a newer request has taken over.
  speechBufs: new Map(), speechJobs: new Map(),
  speechSrc: null, speechGen: 0, speaking: null, speechQueue: [],
  speechLog: [], _idleWaiters: [], _speechTimer: 0,
  get voiceOff() { return store.get('voiceOff', false); },
  setVoiceOff(v) { store.set('voiceOff', !!v); if (v) this.stopSpeech({ clearQueue: true }); },
  loadSpeech(id) {
    if (this.speechBufs.has(id)) return Promise.resolve(this.speechBufs.get(id));
    if (this.speechJobs.has(id)) return this.speechJobs.get(id);
    if (!this.ctx) return Promise.resolve(null);
    const job = (async () => {
      try {
        const r = await fetch('assets/voice/' + id + '.mp3');
        if (!r.ok) return null;
        const dec = await this.ctx.decodeAudioData(await r.arrayBuffer());
        const data = dec.getChannelData(0).slice();
        normalise(data, dec.sampleRate, 1);
        const b = this.ctx.createBuffer(1, data.length, dec.sampleRate);
        b.getChannelData(0).set(data);
        this.speechBufs.set(id, b);
        return b;
      } catch { return null; }
    })();
    this.speechJobs.set(id, job);
    return job;
  },
  warmSpeech(ids) { if (this.ctx) for (const id of ids) this.loadSpeech(id); },
  isSpeaking() { return !!(this.speaking && this.speaking.startedAt); },
  currentSpeech() { return this.speaking ? this.speaking.id : null; },
  clearSpeechLog() { this.speechLog = []; },
  _logSpeech(event, id, extra) {
    const rec = Object.assign({ t: performance.now(), event: event, id: id }, extra || {});
    this.speechLog.push(rec);
    if (this.speechLog.length > 200) this.speechLog.splice(0, this.speechLog.length - 200);
  },
  _duckSfx(on) {
    if (!this.sfxBus || !this.ctx) return;
    const t = this.ctx.currentTime;
    try { this.sfxBus.gain.cancelScheduledValues(t); } catch {}
    this.sfxBus.gain.setTargetAtTime(on ? 0.28 : 1, t, on ? 0.04 : 0.08);
  },
  _flushIdle() {
    const w = this._idleWaiters; this._idleWaiters = [];
    for (let i = 0; i < w.length; i++) w[i]();
  },
  whenIdle() {
    if (!this.speaking && !this.speechQueue.length) return Promise.resolve();
    return new Promise((resolve) => { this._idleWaiters.push(resolve); });
  },
  _flushQueue(reason) {
    const q = this.speechQueue; this.speechQueue = [];
    for (let i = 0; i < q.length; i++) {
      const job = q[i];
      this._logSpeech('cancel', job.id, { reason: reason || 'flushed', played: false, cancelled: true });
      job.resolve({ id: job.id, played: false, cancelled: true, reason: reason || 'flushed' });
    }
  },
  _cancelSpeaking(reason) {
    if (this._speechTimer) { clearTimeout(this._speechTimer); this._speechTimer = 0; }
    const cur = this.speaking;
    this.speechGen += 1;
    this.speaking = null;
    this.speechSrc = null;
    if (!cur) return;
    try { cur.src && cur.src.stop(); } catch {}
    const elapsed = cur.startedAt ? (performance.now() - cur.startedAt) / 1000 : 0;
    this._logSpeech('cancel', cur.id, { expected: cur.expected, elapsed: elapsed, reason: reason || 'stop', played: !!cur.startedAt, cancelled: true });
    if (cur.resolve) cur.resolve({ id: cur.id, played: !!cur.startedAt, cancelled: true, reason: reason || 'stop', dur: elapsed });
  },
  stopSpeech(opts) {
    const clear = !opts || opts.clearQueue !== false;
    if (clear) this._flushQueue('stop');
    this._cancelSpeaking('stop');
    this._duckSfx(false);
    if (!this.speaking && !this.speechQueue.length) this._flushIdle();
  },
  _endSpeaking(gen, cancelled, reason) {
    if (!this.speaking || this.speaking.gen !== gen) return;
    if (this._speechTimer) { clearTimeout(this._speechTimer); this._speechTimer = 0; }
    const cur = this.speaking;
    this.speaking = null;
    this.speechSrc = null;
    const elapsed = cur.startedAt ? (performance.now() - cur.startedAt) / 1000 : 0;
    if (cancelled) {
      this._logSpeech('cancel', cur.id, { expected: cur.expected, elapsed: elapsed, reason: reason || 'stop', played: !!cur.startedAt, cancelled: true });
      if (cur.resolve) cur.resolve({ id: cur.id, played: !!cur.startedAt, cancelled: true, reason: reason || 'stop', dur: elapsed });
    } else {
      this._logSpeech('end', cur.id, { expected: cur.expected, elapsed: elapsed, cancelled: false });
      if (cur.resolve) cur.resolve({ id: cur.id, played: true, cancelled: false, dur: elapsed, expected: cur.expected });
    }
    this._duckSfx(false);
    this._pumpQueue();
  },
  _pumpQueue() {
    if (this.speaking) return;
    if (!this.speechQueue.length) { this._flushIdle(); return; }
    this._beginSpeech(this.speechQueue.shift());
  },
  _beginSpeech(job) {
    const gen = ++this.speechGen;
    this.speaking = { id: job.id, gen: gen, src: null, role: (job.opts && job.opts.role) || '', resolve: job.resolve, startedAt: 0, expected: 0 };
    this.loadSpeech(job.id).then((b) => this._onSpeechLoaded(gen, job, b));
  },
  _onSpeechLoaded(gen, job, b) {
      if (this.speechGen !== gen) {
        // a newer request already cancelled us; resolve was handled there if we were current
        return;
      }
      if (!b && job.opts && job.opts.fallback && job.opts.fallback !== job.id) {
        job.id = job.opts.fallback;
        if (this.speaking && this.speaking.gen === gen) this.speaking.id = job.id;
        this.loadSpeech(job.id).then((b2) => this._onSpeechLoaded(gen, job, b2));
        return;
      }
      if (!b || this.voiceOff || this.muted) {
        this.speaking = null;
        this._logSpeech('cancel', job.id, { reason: b ? 'muted' : 'missing', played: false, cancelled: true });
        job.resolve({ id: job.id, played: false, cancelled: true, reason: b ? 'muted' : 'missing' });
        this._duckSfx(false);
        this._pumpQueue();
        return;
      }
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = b; g.gain.value = 1;
      s.connect(g); g.connect(this.voiceBus || this.master);
      this.speaking.src = s;
      this.speaking.startedAt = performance.now();
      this.speaking.expected = b.duration;
      this.speechSrc = s;
      this._duckSfx(true);
      this._logSpeech('start', job.id, { expected: b.duration, role: this.speaking.role });
      this.stats.lastName = 'voice:' + job.id; this.stats.played++;
      s.onended = () => { this._endSpeaking(gen, false); };
      // Some WebViews miss onended; finish a beat after the decoded duration.
      this._speechTimer = setTimeout(() => { this._endSpeaking(gen, false); }, Math.ceil(b.duration * 1000) + 120);
      try { s.start(); } catch (e) {
        this._endSpeaking(gen, true, 'start-failed');
      }
  },
  /**
   * Play a voice line. Returns a promise that resolves when that line ends
   * or is cancelled. By default a new line waits until the current one
   * finishes (SFX never enter this queue). Pass { interrupt: true } to
   * replace the current line (ear button, leaving a scene).
   */
  speak(id, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      if (!id || this.voiceOff || this.muted || !this.ctx) {
        resolve({ id: id, played: false, cancelled: true, reason: 'skipped' });
        return;
      }
      const job = { id: id, opts: opts, resolve: resolve };
      const interrupt = !!opts.interrupt;
      if (interrupt) {
        if (opts.clearQueue !== false) this._flushQueue('interrupt');
        this._cancelSpeaking('interrupt');
        this._beginSpeech(job);
        return;
      }
      if (this.speaking) { this.speechQueue.push(job); return; }
      this._beginSpeech(job);
    });
  },
  nope() {
    if (!this.ctx || this.muted || this.active >= MAX_VOICES) return;
    this.active++;
    const t = this.ctx.currentTime;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    g.connect(this.sfxBus || this.master);
    const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(280, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.22);
    o.connect(g); o.start(t); o.stop(t + 0.3);
    setTimeout(() => { this.active--; try { g.disconnect(); } catch {} }, 360);
  },

  /** Random-walk pentatonic bell for background / scenery taps. */
  note() {
    if (!this.ctx || this.muted || this.active >= MAX_VOICES) return;
    this.noteIdx = Math.min(PENTA.length - 1, Math.max(0, this.noteIdx + Math.floor(Math.random() * 5) - 2));
    this.stats.played++; this.stats.lastName = 'note';
    this.active++;
    const g = this.ctx.createGain(); g.gain.value = 0.35; g.connect(this.sfxBus || this.master);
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
