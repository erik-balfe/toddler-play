// Stage: builds scenes and runs everything a child can do: tap (sound + reaction that escalates), drag animals around
// with several fingers (gentle physics), drag animals together (they greet), tap the background to make things appear,
// lots of taps bring weather and change the time of day, and the animals do their own thing when left alone.
import { SCENES } from './scenes.js';
import { animalSVG, ANIMAL_NAMES } from './art/animals.js';
import { propSVG, SCENE_ICONS } from './art/props.js';
import { audio } from './audio.js';
import { store } from './storage.js';
import { animalArt, photoIdFor } from './photos.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ICON_BG = { farm: '#bfe8ff', forest: '#bfe8c8', ocean: '#3aa0e8', garden: '#a6e1ff', safari: '#ffd98a', jungle: '#bfe8b8', arctic: '#dff3ff', pond: '#9fe0c8', sky: '#9ad7ff', night: '#33406e' };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const vmin = () => Math.min(innerWidth, innerHeight) / 100;
const hueFilter = () => `hue-rotate(${Math.floor(rnd(0, 360))}deg)`;

// ---- tuning ----
const SLOP = 10;            // px a finger may move before a press becomes a drag
const CHAIN_MS = 3000;      // taps on the same animal closer together than this build up
const BABY_AT = 3, ZOOM_AT = 5, MORPH_AT = 7;
const MAX_ACTORS = 12, MAX_BABIES = 4, MAX_EPHEM = 8;
const HOLD_BOTTOM = 0.3;    // an animal's centre may not get closer to the bottom edge than this many of its own sizes
const FLOATERS = new Set(['bird', 'butterfly', 'bee', 'eagle', 'bat', 'parrot', 'toucan', 'crow', 'fish', 'whale', 'dolphin', 'octopus', 'flamingo']);
const FLY_VOICES = new Set(['cloud', 'butterfly', 'bee', 'bird', 'fish', 'parrot', 'toucan', 'bat', 'eagle', 'crow']); // drifters that wiggle instead of popping

const TAP_ANIMS = {
  bounce: [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(-14%) scale(.96,1.07)', offset: 0.35 }, { transform: 'translateY(0) scale(1.09,.91)', offset: 0.62 }, { transform: 'translateY(-4%) scale(1,1)', offset: 0.82 }, { transform: 'none' }],
  wiggle: [{ transform: 'rotate(0)' }, { transform: 'rotate(-11deg)', offset: 0.2 }, { transform: 'rotate(10deg)', offset: 0.45 }, { transform: 'rotate(-7deg)', offset: 0.68 }, { transform: 'rotate(4deg)', offset: 0.85 }, { transform: 'none' }],
  pop: [{ transform: 'scale(1)' }, { transform: 'scale(1.28)', offset: 0.3 }, { transform: 'scale(.93)', offset: 0.6 }, { transform: 'scale(1.05)', offset: 0.8 }, { transform: 'none' }],
  spin: [{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(180deg) scale(1.15)', offset: 0.5 }, { transform: 'rotate(360deg) scale(1)' }],
  hop: [{ transform: 'translateY(0)' }, { transform: 'translateY(-26%) rotate(-4deg)', offset: 0.45 }, { transform: 'translateY(0) rotate(0)', offset: 0.8 }, { transform: 'translateY(-6%)', offset: 0.9 }, { transform: 'none' }],
  stretch: [{ transform: 'scale(1,1)' }, { transform: 'scale(.88,1.2)', offset: 0.3 }, { transform: 'scale(1.12,.86)', offset: 0.6 }, { transform: 'scale(1)' }],
  jump: [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(2%) scale(1.12,.84)', offset: 0.16 }, { transform: 'translateY(-44%) scale(.9,1.15)', offset: 0.5 }, { transform: 'translateY(0) scale(1.16,.82)', offset: 0.82 }, { transform: 'none' }],
  dance: [{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(-16deg) scale(1.12)', offset: 0.2 }, { transform: 'rotate(16deg) scale(1.12)', offset: 0.4 }, { transform: 'rotate(-16deg) scale(1.12)', offset: 0.6 }, { transform: 'rotate(16deg) scale(1.12)', offset: 0.8 }, { transform: 'none' }],
  squish: [{ transform: 'scale(1,1)' }, { transform: 'scale(1.18,.8)', offset: 0.3 }, { transform: 'scale(.94,1.1)', offset: 0.65 }, { transform: 'none' }],
};
const ANIM_MS = { bounce: 750, wiggle: 700, pop: 600, spin: 800, hop: 650, stretch: 650, jump: 800, dance: 1000, squish: 450 };
const CALM = ['bounce', 'wiggle', 'pop', 'hop'];
const CALM_REDUCED = ['pop', 'wiggle'];

function play(body, name = pick(REDUCED ? CALM_REDUCED : CALM)) {
  if (!body.animate) return;
  if (REDUCED && (name === 'spin' || name === 'dance' || name === 'jump')) name = 'pop';
  body.animate(TAP_ANIMS[name], { duration: ANIM_MS[name], easing: 'cubic-bezier(.3,.7,.4,1)' });
  body.parentElement.dataset.anim = name;
}

// what a tap on the background can make (see scenes.js spawnSky / spawnGround)
const SPAWN = {
  cloud: { type: 'cross', art: 'cloud', voice: 'cloud', size: [14, 20], dur: [34, 48] },
  balloon: { type: 'rise', art: 'balloon', voice: 'balloon', size: [13, 17], dur: [10, 14], hue: true },
  bubble: { type: 'rise', art: 'bubble', voice: 'bubble', size: [7, 12], dur: [7, 11], sway: true },
  sparkle: { type: 'rise', art: 'sparkle', voice: 'sparkle', size: [6, 10], dur: [6, 9] },
  snowflake: { type: 'fall', art: 'snowflake', voice: 'snowflake', size: [8, 12], dur: [8, 11] },
  hotair: { type: 'rise', art: 'hotair', voice: 'hotair', size: [16, 20], dur: [16, 22] },
  ...Object.fromEntries(['bird', 'butterfly', 'bee', 'parrot', 'toucan', 'fish', 'bat'].map((a) => [a, { type: 'cross', art: 'animal:' + a, voice: a, size: [10, 13], dur: [9, 14], wavy: true, hue: a === 'butterfly' || a === 'fish' }])),
};
// things that grow out of the ground where you tap
const GROW = {
  flower: { art: 'flower', s: 12, voice: 'flower', hue: true }, mushroom: { art: 'mushroom', s: 11, voice: 'mushroom' }, tree: { art: 'tree', s: 20, voice: 'tree' },
  bigleaf: { art: 'bigleaf', s: 18, voice: 'leaf' }, snowman: { art: 'snowman', s: 19, voice: 'snowman' }, snowpine: { art: 'snowpine', s: 20, voice: 'tree' },
  lilypad: { art: 'lilypad', s: 15, voice: 'lily' }, reed: { art: 'reed', s: 20, voice: 'reed' },
};
const SVGS = {}; // cached markup for particles
const svg = (k) => SVGS[k] || (SVGS[k] = propSVG(k));

export const stage = {
  root: null, idx: 0, cur: null, busy: false, last: Date.now(), W: 0, H: 0, onChange: null, raf: 0, lastTs: 0,
  press: new Map(),      // pointerId -> { A, x0, y0, drag }
  stats: { drags: 0, greets: 0, babies: 0, zooms: 0, morphs: 0, weather: 0, spawns: 0 }, // exposed for tests

  init(root, startIdx) {
    this.root = root;
    this.idx = startIdx ?? Math.floor(Math.random() * SCENES.length);
    this.measure();
    this.cur = this.build(SCENES[this.idx]);
    root.append(this.cur);
    this.afterShow();
    let t;
    addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => this.relayout(), 180); });
    setInterval(() => this.tick(), 1000);
  },
  measure() { this.W = innerWidth; this.H = innerHeight; this.land = this.W > this.H; },
  touch() { this.last = Date.now(); },
  actors() { return this.cur ? this.cur._actors : []; },

  relayout() {
    const W = innerWidth, H = innerHeight;
    if (Math.abs(W - this.W) < 40 && Math.abs(H - this.H) < 40) return;
    this.measure();
    const old = this.cur, names = old._actors.filter((a) => !a.baby).map((a) => a.name);
    this.cur = this.build(SCENES[this.idx], names);
    old.replaceWith(this.cur);
    this.afterShow();
  },

  slots() {
    const { W, H } = this, out = [];
    if (this.land) {
      const n = 4, cw = W / n, s = Math.min(cw * 1.08, H * 0.56);
      for (let i = 0; i < n; i++) out.push({ x: cw * (i + 0.5) + rnd(-0.03, 0.03) * cw, y: H * (0.56 + (i % 2 ? 0.05 : -0.03)) + rnd(-0.015, 0.015) * H, s: s * rnd(0.92, 1.04) });
    } else {
      const cols = 2, rows = 3, cw = W / cols, y0 = H * 0.27, ch = (H * 0.56) / rows, s = Math.min(cw * 0.94, ch * 1.02);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: cw * (c + 0.5) + (r % 2 ? 1 : -1) * cw * 0.04 + rnd(-0.03, 0.03) * cw, y: y0 + ch * (r + 0.5) + rnd(-0.02, 0.02) * H, s: s * rnd(0.92, 1.04) });
    }
    return out;
  },

  // ------------------------------------------------------------------ building a scene
  add(sc, el) { sc.insertBefore(el, sc._tint); return el; },

  build(def, names) {
    const el = document.createElement('div');
    el.className = 'scene'; el.dataset.scene = def.id;
    el.style.background = `linear-gradient(${def.sky[0]}, ${def.sky[1]})`;
    el._def = def; el._actors = []; el._drifters = 0; el._taps = 0; el._energy = 0; el._babies = 0; el._ephem = []; el._wx = null; el._wxAt = 0;
    el._tod = def.tod || 'day'; el.dataset.tod = el._tod; el._q = { sky: [], ground: [] };
    // night sky: stars and a moon that appear when the time of day gets to night (the night scene always has them)
    el.insertAdjacentHTML('beforeend', `<div class="stars" aria-hidden="true">${[...Array(REDUCED ? 8 : 18)].map(() => `<i style="left:${rnd(2, 98).toFixed(1)}%;top:${rnd(2, 38).toFixed(1)}%;--tw:${rnd(1.8, 4).toFixed(1)}s;--td:${rnd(0, 3).toFixed(1)}s;width:${rnd(0.8, 1.8).toFixed(1)}vmin;height:${rnd(0.8, 1.8).toFixed(1)}vmin"></i>`).join('')}</div>`);
    if (def.id !== 'night') el.insertAdjacentHTML('beforeend', `<div class="prop tap moon-n" data-voice="moon" style="left:68%;top:6%;width:${18 * vmin()}px;height:${18 * vmin()}px"><div class="body"><div class="idle">${svg('moon')}</div></div></div>`);
    el.insertAdjacentHTML('beforeend', def.hills.map((h) => `<svg class="hill" style="top:${h.y}%;height:${100 - h.y}%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${h.d}" fill="${h.c}"/></svg>`).join(''));
    const last = def.hills[def.hills.length - 1];     // (no Array.at: keep old Android WebViews working)
    el.insertAdjacentHTML('beforeend', `<div class="floor" style="top:${last.y + 14}%;background:${last.c}"></div>`);
    el._tint = document.createElement('div'); el._tint.className = 'tint'; el.append(el._tint);
    for (const d of def.deco) this.add(el, this.prop(d));
    // animals: keep the current ones on re-layout, top up from the pool
    const slots = this.slots();
    names = (names || []).slice(0, slots.length);
    for (const n of shuffle([...def.pool, ...(def.extras || [])])) { if (names.length >= slots.length) break; if (!names.includes(n)) names.push(n); }
    while (names.length < slots.length) names.push(pick(def.pool));
    names.forEach((n, i) => this.makeActor(el, n, slots[i].x, slots[i].y, slots[i].s));
    return el;
  },

  prop(d) {
    const div = document.createElement('div');
    div.className = 'prop' + (d.tap ? ' tap' : ''); if (d.tap) div.dataset.voice = d.tap;
    div.dataset.prop = d.prop;
    const px = d.s * vmin();
    div.style.cssText = `left:${d.x}%;top:${d.y}%;width:${px}px;height:${px}px;margin:${-px / 2}px 0 0 ${-px / 2}px`;
    div.innerHTML = `<div class="body"><div class="idle" style="--dur:${rnd(3, 5).toFixed(1)}s;--delay:${rnd(0, 3).toFixed(1)}s">${propSVG(d.prop)}</div></div>`;
    const s = div.querySelector('svg');
    if (d.hue) s.style.filter = hueFilter();
    if (d.dim) s.style.filter = 'brightness(.6) saturate(.85)';
    div.style.setProperty('--blink', rnd(0, 6).toFixed(1) + 's');
    return div;
  },

  makeActor(sc, name, x, y, s, o = {}) {
    const el = document.createElement('div');
    el.className = 'actor tap' + (o.baby ? ' baby' : ''); el.dataset.voice = name; el.dataset.taps = '0';
    el.style.width = el.style.height = s + 'px';
    el.style.setProperty('--blink', rnd(0, 6).toFixed(1) + 's');
    const photoId = photoIdFor(name);
    el.innerHTML = `<div class="body"><div class="idle" style="--dur:${rnd(2.6, 4.4).toFixed(1)}s;--delay:${rnd(0, 3).toFixed(1)}s">${animalArt(name, { photoId })}</div></div>`;
    if (name === 'fish' && el.querySelector('svg')) el.querySelector('svg').style.filter = hueFilter();
    const A = { el, body: el.firstChild, name, x, y, s, vx: 0, vy: 0, rot: 0, scl: 1, sq: 0, yo: 0, drag: null, tween: null, level: 0, lastTap: 0, baby: !!o.baby, parent: o.parent || null,
      float: sc._def.medium !== 'land' || FLOATERS.has(name), falling: false, sleeping: false, greetAt: 0, z: 0, trailAt: 0 };
    el._a = A; sc._actors.push(A);
    this.add(sc, el); this.place(A); this.render(A);
    return A;
  },
  place(A) { A.z = Math.round(A.y); A.el.style.zIndex = A.z; },
  render(A) {
    A.el.style.transform = `translate3d(${(A.x - A.s / 2).toFixed(1)}px,${(A.y - A.s / 2 + A.yo).toFixed(1)}px,0) rotate(${A.rot.toFixed(1)}deg) scale(${(A.scl * (1 + A.sq)).toFixed(3)},${(A.scl * (1 - A.sq)).toFixed(3)})`;
  },
  groundMin(A) { return this.H * ((this.cur._def.zone || 38) / 100 - 0.02); },
  bounds(A) { const mx = A.s * 0.32; return { x0: mx, x1: this.W - mx, y0: A.s * 0.42, y1: this.H - A.s * HOLD_BOTTOM }; },

  // ------------------------------------------------------------------ physics (only runs while something moves)
  kick() { if (!this.raf) { this.lastTs = 0; this.raf = requestAnimationFrame((t) => this.loop(t)); } },
  loop(ts) {
    this.raf = 0;
    const dt = this.lastTs ? clamp((ts - this.lastTs) / 1000, 0.001, 0.05) : 0.016; this.lastTs = ts;
    let busy = false;
    for (const A of this.actors()) if (this.step(A, dt, ts)) busy = true;
    if (busy) this.raf = requestAnimationFrame((t) => this.loop(t)); else this.lastTs = 0;
  },
  step(A, dt, ts) {
    const B = this.bounds(A);
    let moving = false, tilt = 0, sclT = 1;
    if (A.drag) {
      const k = 1 - Math.exp(-dt * 26), nx = clamp(A.x + (A.drag.tx - A.x) * k, B.x0, B.x1), ny = clamp(A.y + (A.drag.ty - A.y) * k, B.y0, B.y1);
      A.vx = A.vx * 0.6 + ((nx - A.x) / dt) * 0.4; A.vy = A.vy * 0.6 + ((ny - A.y) / dt) * 0.4;
      A.x = nx; A.y = ny; tilt = clamp(A.vx * 0.012, -16, 16); sclT = 1.16; moving = true;
      if (!REDUCED && ts - A.trailAt > 150 && Math.hypot(A.vx, A.vy) > 160) { A.trailAt = ts; this.burst(A.x, A.y + A.s * 0.25, 1, ['sparkle', 'bubble']); }
    } else if (A.tween) {
      const T = A.tween, p = (ts - T.t0) / T.ms;
      if (p >= 1) { A.x = T.x1; A.y = T.y1; A.yo = 0; A.tween = null; this.place(A); }
      else { const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; A.x = T.x0 + (T.x1 - T.x0) * e; A.y = T.y0 + (T.y1 - T.y0) * e;
        A.yo = A.float ? Math.sin(p * Math.PI * 2 * T.hops) * A.s * 0.03 : -Math.abs(Math.sin(p * Math.PI * T.hops)) * A.s * 0.09; }
      moving = !!A.tween || true;
    } else if (A.falling || Math.abs(A.vx) > 4 || Math.abs(A.vy) > 4) {
      const gMin = this.groundMin(A);
      if (A.falling) A.vy += 2600 * dt; else A.vy *= Math.exp(-(A.float ? 1.7 : 7) * dt);
      A.vx *= Math.exp(-(A.float ? 1.7 : 3.4) * dt);
      A.x += A.vx * dt; A.y += A.vy * dt;
      if (A.x < B.x0) { A.x = B.x0; A.vx = Math.abs(A.vx) * 0.55; A.sq = 0.1; } else if (A.x > B.x1) { A.x = B.x1; A.vx = -Math.abs(A.vx) * 0.55; A.sq = 0.1; }
      if (A.y < B.y0) { A.y = B.y0; A.vy = Math.abs(A.vy) * 0.5; } else if (A.y > B.y1) { A.y = B.y1; A.vy = -Math.abs(A.vy) * 0.4; A.falling = false; }
      if (A.falling && A.y >= gMin) { // landing
        A.y = gMin; const hard = A.vy > 320;
        if (hard) { A.vy = -A.vy * 0.3; A.sq = 0.2; this.burst(A.x, A.y + A.s * 0.3, 3, ['star']); audio.play('plop', { gain: 0.9 }); } else { A.vy = 0; A.falling = false; A.sq = 0.08; }
        if (hard && A.vy > -90) { A.vy = 0; A.falling = false; }
      }
      if (Math.abs(A.vx) <= 4 && Math.abs(A.vy) <= 4 && !A.falling) { A.vx = A.vy = 0; this.place(A); }
      moving = true;
    }
    // soft springs for tilt / lift / squash
    const kk = 1 - Math.exp(-dt * 16);
    A.rot += (tilt - A.rot) * kk; A.scl += (sclT - A.scl) * kk; A.sq *= Math.exp(-dt * 9);
    if (Math.abs(A.rot) < 0.2 && !tilt) A.rot = 0;
    if (Math.abs(A.scl - 1) < 0.004 && sclT === 1) A.scl = 1;
    if (Math.abs(A.sq) < 0.004) A.sq = 0;
    if (A.rot || A.scl !== 1 || A.sq) moving = true;
    this.render(A);
    return moving;
  },
  walkTo(A, x, y, ms) {
    const B = this.bounds(A);
    A.vx = A.vy = 0; A.falling = false;
    A.tween = { x0: A.x, y0: A.y, x1: clamp(x, B.x0, B.x1), y1: clamp(y, B.y0, B.y1), t0: performance.now(), ms, hops: Math.max(1, Math.round(ms / 380)) };
    this.kick();
  },

  // ------------------------------------------------------------------ input (called by main.js for every pointer)
  onDown(e) {
    if (this.busy) return;
    this.touch(); this.wake();
    const x = e.clientX, y = e.clientY, t = e.target.closest?.('.tap');
    if (!t) { this.background(x, y); this.count(1); return; }
    if (t.classList.contains('actor')) {
      const A = t._a; if (!A) return;
      const next = performance.now() - A.lastTap < CHAIN_MS ? A.level + 1 : 1;
      audio.play(A.name, { rate: (A.baby ? 1.45 : 1) * (1 + 0.035 * Math.min(next - 1, 6)) * (0.97 + Math.random() * 0.06) });
      A.sq = 0.1; this.kick();            // a little squish under the finger
      if (!A.drag) { this.press.set(e.pointerId, { A, x0: x, y0: y, drag: false }); try { t.setPointerCapture(e.pointerId); } catch {} }
    } else if (t.classList.contains('drifter')) { this.pop(t, x, y); this.count(1); }
    else { // scenery
      audio.play(t.dataset.voice);
      play(t.querySelector('.body'), pick(['pop', 'wiggle', 'bounce', 'spin']));
      this.burst(x, y, 5); this.count(1);
    }
  },
  onMove(e) {
    const P = this.press.get(e.pointerId); if (!P) return;
    const A = P.A, x = e.clientX, y = e.clientY;
    if (!P.drag) {
      if (Math.hypot(x - P.x0, y - P.y0) < SLOP) return;
      P.drag = true; this.startDrag(A, P, x, y, e.pointerId);
    }
    this.touch();
    A.drag.tx = x + A.drag.ox; A.drag.ty = y + A.drag.oy;
    this.kick(); this.meet(A);
  },
  onUp(e) {
    const P = this.press.get(e.pointerId); if (!P) return;
    this.press.delete(e.pointerId);
    if (P.drag) this.endDrag(P.A); else this.tapActor(P.A, e.clientX, e.clientY);
  },
  onCancel(e) { const P = this.press.get(e.pointerId); if (!P) return; this.press.delete(e.pointerId); if (P.drag) this.endDrag(P.A); },

  startDrag(A, P, x, y, id) {
    A.tween = null; A.vx = A.vy = 0; A.falling = false; A.drag = { id, tx: A.x, ty: A.y, ox: A.x - x, oy: A.y - y - A.s * 0.12 };
    A.el.classList.add('lift'); A.el.style.zIndex = 4000; A.sleeping = false; A.el.classList.remove('sleep');
    if (A.body.animate) A.body.animate(TAP_ANIMS.squish, { duration: 450, easing: 'ease-out' });
    this.stats.drags++; this.cur._energy += 0.5;
    this.kick();
  },
  endDrag(A) {
    A.drag = null; A.el.classList.remove('lift');
    A.sq = 0.14;
    // the last bit of finger motion becomes the throw; keep it gentle
    const sp = Math.hypot(A.vx, A.vy), cap = Math.min(1500, this.W * 2.2);
    if (sp > cap) { A.vx *= cap / sp; A.vy *= cap / sp; }
    if (!A.float && A.y < this.groundMin(A) - 3) A.falling = true;        // let go in the sky: it floats down
    if (!A.float && !A.falling) A.vy = 0;
    this.place(A); this.meet(A); this.kick();
    if (!A.float && !A.falling) audio.play('plop', { gain: 0.7 });
  },

  // ------------------------------------------------------------------ reactions
  tapActor(A, x, y) {
    const sc = this.cur, now = performance.now();
    A.level = now - A.lastTap < CHAIN_MS ? A.level + 1 : 1; A.lastTap = now; A.el.dataset.taps = A.level;
    const L = A.level;
    this.count(1);
    if (L >= MORPH_AT) { this.morph(A); return; }
    if (L === 1) { play(A.body); this.burst(x, y, 5); }
    else if (L === 2) { play(A.body, 'jump'); this.burst(x, y, 7); }
    else if (L === BABY_AT) {
      play(A.body, 'pop');
      if (!A.baby && sc._babies < MAX_BABIES && sc._actors.length < MAX_ACTORS) this.spawnBaby(A); else this.burst(x, y, 8, ['heart']);
    } else if (L === 4) { play(A.body, 'dance'); this.burst(A.x, A.y, 10, ['heart', 'star']); }
    else if (L === ZOOM_AT) { this.zoom(A); }
    else { play(A.body, 'spin'); this.burst(A.x, A.y, 12, ['star', 'sparkle']); audio.play('sparkle', { gain: 0.6 }); } // level 6: last warning that magic is coming
  },
  spawnBaby(A) {
    const sc = this.cur, s = A.s * 0.5, side = A.x > this.W / 2 ? -1 : 1;
    const x = clamp(A.x + side * A.s * 0.62, s, this.W - s), y = A.y + A.s * 0.14;
    const b = this.makeActor(sc, A.name, x, y, s, { baby: true, parent: A });
    sc._babies++; this.stats.babies++;
    b.body.animate?.([{ transform: 'scale(0) translateY(40%)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });
    this.burst(x, y, 8, ['heart']);
    audio.play('hello', { gain: 0.8 });
    setTimeout(() => audio.play(A.name, { rate: 1.45 }), 260);
    audio.warm([A.name]);
  },
  zoom(A) { // zoomies: the animal dashes off, bounces off the walls, and settles down again
    this.stats.zooms++;
    this.burst(A.x, A.y, 8, ['star', 'sparkle']); audio.play('sparkle', { gain: 0.7 });
    if (REDUCED) { play(A.body, 'dance'); return; }
    const dir = A.x < this.W / 2 ? 1 : -1;
    A.tween = null; A.vx = dir * this.W * 1.15; A.vy = A.float ? rnd(-260, 260) : -rnd(420, 620);
    if (!A.float) A.falling = true;
    for (let i = 0; i < 5; i++) setTimeout(() => { if (A.el.isConnected && !A.drag) { play(A.body, 'hop'); this.burst(A.x, A.y + A.s * 0.2, 2, ['star']); } }, 150 + i * 260);
    this.kick();
  },
  morph(A) {
    const sc = this.cur; if (!A.el.isConnected) return;
    this.stats.morphs++;
    const used = new Set(sc._actors.map((a) => a.name)), def = sc._def;
    const options = [...def.pool, ...(def.extras || [])].filter((n) => !used.has(n));
    const name = pick(options.length ? options : ANIMAL_NAMES.filter((n) => n !== A.name && !FLOATERS.has(n)));
    const idle = A.el.querySelector('.idle'), body = A.body;
    audio.play('poof'); this.burst(A.x, A.y, 10, ['star', 'heart', 'sparkle']);
    A.level = 0; A.el.dataset.taps = '0';
    body.animate([{ transform: 'scale(1)' }, { transform: 'scale(0)' }], { duration: 220, fill: 'forwards' }).onfinish = () => {
      idle.innerHTML = animalArt(name);
      A.name = name; A.el.dataset.voice = name; A.float = def.medium !== 'land' || FLOATERS.has(name);
      if (name === 'fish') { const sv = idle.querySelector('svg'); if (sv) sv.style.filter = hueFilter(); }
      (body.getAnimations?.() || []).forEach((a) => a.cancel());
      body.animate([{ transform: 'scale(0) rotate(-20deg)' }, { transform: 'scale(1.2) rotate(6deg)', offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
      audio.warm([name]); setTimeout(() => audio.play(name), 200);
    };
  },
  // dragging animals together: they greet each other; three or more make a little party
  meet(A) {
    const sc = this.cur, now = performance.now(); let near = 0;
    for (const B of sc._actors) {
      if (B === A) continue;
      const d = Math.hypot(A.x - B.x, A.y - B.y);
      if (d < (A.s + B.s) * 0.4) {
        near++;
        if (now - A.greetAt > 3500 && now - B.greetAt > 3500) this.greet(A, B);
      }
    }
    if (near >= 2 && now - (sc._partyAt || 0) > 9000) { sc._partyAt = now; this.party(A); }
  },
  greet(A, B) {
    const now = performance.now(); A.greetAt = B.greetAt = now; this.stats.greets++;
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    this.wakeActor(A); this.wakeActor(B);
    play(A.body, pick(['hop', 'jump', 'dance'])); play(B.body, pick(['hop', 'jump', 'dance']));
    this.burst(mx, my, 9, ['heart']);
    audio.play(A.name, { rate: A.baby ? 1.45 : 1.04 }); setTimeout(() => audio.play(B.name, { rate: B.baby ? 1.45 : 0.98 }), 280);
    const sc = this.cur;
    if (A.name === B.name && !A.baby && !B.baby && sc._babies < MAX_BABIES && sc._actors.length < MAX_ACTORS) setTimeout(() => { if (sc === this.cur) this.spawnBaby(A); }, 650);
  },
  party(A) {
    audio.play('sparkle'); this.burst(A.x, A.y, 14, ['star', 'heart', 'sparkle']);
    for (const B of this.cur._actors) if (Math.hypot(A.x - B.x, A.y - B.y) < A.s * 1.4) play(B.body, 'dance');
    this.rainbowFx(this.cur, 4200);
  },

  // ------------------------------------------------------------------ background taps: things appear
  background(x, y) {
    const sc = this.cur, def = sc._def;
    audio.note();
    const sky = y < this.H * (def.zone ?? 38) / 100, key = sky ? 'sky' : 'ground', list = sky ? def.spawnSky : def.spawnGround;
    if (!sc._q[key].length) sc._q[key] = shuffle(list);
    this.spawn(sc._q[key].pop(), x, y);
    this.burst(x, y, 3);
  },
  spawn(kind, x, y) {
    const sc = this.cur; this.stats.spawns++;
    if (SPAWN[kind]) { this.spawnDrifter(sc, SPAWN[kind], false, { x, y }); audio.play(SPAWN[kind].voice, { gain: 0.8 }); return; }
    this.grow(sc, kind, x, y);
  },
  grow(sc, kind, x, y) { // something sprouts from the ground where you tapped; it stays a while, you can tap it
    const isAnimal = kind.startsWith('animal:'), g = isAnimal ? { s: 15, voice: kind.slice(7) } : GROW[kind]; if (!g) return;
    const s = g.s * vmin(), el = document.createElement('div');
    el.className = 'prop tap ephem'; el.dataset.voice = g.voice; el.dataset.prop = isAnimal ? kind : g.art;
    el.style.cssText = `left:${x - s / 2}px;top:${y - s * 0.9}px;width:${s}px;height:${s}px;z-index:${Math.round(y)}`;
    el.innerHTML = `<div class="body"><div class="idle">${isAnimal ? animalArt(g.voice) : propSVG(g.art)}</div></div>`;
    if (g.hue) { const sv = el.querySelector('svg'); if (sv) sv.style.filter = hueFilter(); }
    this.add(sc, el); sc._ephem.push(el);
    if (sc._ephem.length > MAX_EPHEM) this.drop(sc._ephem.shift());
    el.querySelector('.body').animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1.22)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 480, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    audio.play(g.voice, { rate: isAnimal ? 1.15 : 1, gain: 0.8 }); audio.warm([g.voice]);
    setTimeout(() => { const i = sc._ephem.indexOf(el); if (i >= 0) { sc._ephem.splice(i, 1); this.drop(el); } }, 11000);
  },
  drop(el) {
    const b = el.querySelector('.body'); if (!b?.animate) { el.remove(); return; }
    b.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], { duration: 320, fill: 'forwards' }).onfinish = () => el.remove();
  },

  // ------------------------------------------------------------------ particles
  shape(kind, x, y) {
    const s = rnd(10, 16) * vmin(), el = document.createElement('div');
    el.className = 'fx'; el.style.cssText = `left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;filter:${hueFilter()}`;
    el.innerHTML = svg(kind); this.fxLayer.append(el); this.fxCount();
    el.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: 0.2 }, { transform: `translate(${rnd(-30, 30)}px,${-rnd(80, 140)}px) scale(1)`, opacity: 0 }], { duration: 1300, easing: 'ease-out' }).onfinish = () => el.remove();
  },
  burst(x, y, n, kinds = ['star', 'heart', 'bubble']) {
    if (this.fxLayer.childElementCount > 70) return;
    for (let i = 0; i < n; i++) {
      const s = rnd(3, 5.5) * vmin(), el = document.createElement('div');
      el.className = 'fx'; el.style.cssText = `left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;filter:${hueFilter()}`;
      el.innerHTML = svg(pick(kinds));
      this.fxLayer.append(el);
      const ang = rnd(0, Math.PI * 2), d = rnd(40, 110) * (vmin() / 4);
      el.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * d}px,${Math.sin(ang) * d - 20}px) scale(1)`, opacity: 0 }], { duration: rnd(700, 1000), easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
    }
  },
  fxCount() { while (this.fxLayer.childElementCount > 90) this.fxLayer.firstChild.remove(); },
  zzz(A) {
    if (this.fxLayer.childElementCount > 60) return;
    const s = 9 * vmin(), el = document.createElement('div'); el.className = 'fx';
    el.style.cssText = `left:${A.x + A.s * 0.1}px;top:${A.y - A.s * 0.5}px;width:${s}px;height:${s}px`; el.innerHTML = svg('zzz'); this.fxLayer.append(el);
    el.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { transform: `translate(${A.s * 0.1}px,${-A.s * 0.18}px) scale(1)`, opacity: 1, offset: 0.3 }, { transform: `translate(${A.s * 0.2}px,${-A.s * 0.45}px) scale(1.1)`, opacity: 0 }], { duration: 2400, easing: 'ease-out' }).onfinish = () => el.remove();
  },

  // ------------------------------------------------------------------ drifters (clouds, balloons, bubbles, flying animals)
  spawnDrifter(sc, spec, initial, at) {
    if (!sc.isConnected) return;
    if (at && sc._drifters > 14) return;
    const s = rnd(...spec.size) * vmin(), W = this.W, H = this.H;
    const el = document.createElement('div');
    el.className = 'drifter tap'; el.dataset.voice = spec.voice; el.dataset.kind = spec.art;
    el.style.cssText = `width:${s}px;height:${s}px`;
    const art = spec.art.startsWith('animal:') ? animalArt(spec.art.slice(7)) : propSVG(spec.art);
    el.innerHTML = `<div class="body"><div class="idle" style="--dur:${rnd(2, 3).toFixed(1)}s;--delay:0s">${art}</div></div>`;
    const sv = el.querySelector('svg');
    if (spec.hue && sv) sv.style.filter = hueFilter();
    let dur = rnd(...spec.dur) * 1000; const kf = [];
    if (spec.type === 'rise') {
      const x = at ? at.x - s / 2 : rnd(0.08, 0.92) * W - s / 2, sw = spec.sway ? rnd(12, 40) : rnd(4, 14), y0 = at ? at.y - s / 2 : H + s;
      if (at) dur = Math.max(3500, dur * (y0 + s * 1.2) / H);
      kf.push({ transform: `translate(${x}px,${y0}px)` }, { transform: `translate(${x + sw}px,${(y0 - s * 1.2) / 2}px)`, offset: 0.5 }, { transform: `translate(${x - sw * 0.3}px,${-s * 1.2}px)` });
    } else if (spec.type === 'fall') {
      const x = at ? at.x - s / 2 : rnd(0.04, 0.96) * W, y0 = at ? at.y - s / 2 : -s * 1.2, sw = rnd(16, 44);
      if (at) dur = Math.max(3500, dur * (H - y0) / H);
      for (let i = 0; i <= 6; i++) kf.push({ transform: `translate(${x + Math.sin(i * 1.3) * sw}px,${y0 + (H + s - y0) * (i / 6)}px) rotate(${i * 50}deg)`, offset: i / 6 });
    } else { // cross left->right or right->left
      const dir = Math.random() < 0.5 ? 1 : -1, y = at ? at.y - s / 2 : rnd(...(spec.y || [5, 30])) / 100 * H;
      const x0 = at ? at.x - s / 2 : dir > 0 ? -s * 1.3 : W + s * 0.3, x1 = dir > 0 ? W + s * 0.3 : -s * 1.3;
      if (at) dur = Math.max(3500, dur * Math.abs(x1 - x0) / (W + s * 1.6));
      if (spec.wavy) { const amp = rnd(0.02, 0.05) * H; for (let i = 0; i <= 8; i++) kf.push({ transform: `translate(${x0 + (x1 - x0) * (i / 8)}px,${y + Math.sin(i * 1.4) * amp}px)`, offset: i / 8 }); }
      else kf.push({ transform: `translate(${x0}px,${y}px)` }, { transform: `translate(${x1}px,${y}px)` });
      if (spec.art.startsWith('animal:') && dir < 0) el.classList.add('flip');
    }
    el.style.left = '0'; el.style.top = '0';
    this.add(sc, el);
    const anim = el.animate(kf, { duration: dur, easing: 'linear' });
    if (initial) anim.currentTime = Math.random() * dur * 0.8;
    if (at) el.querySelector('.body').animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1.25)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
    anim.onfinish = () => { el.remove(); sc._drifters--; };
    el._anim = anim; sc._drifters++;
  },
  pop(el, x, y) {
    if (el.dataset.popping) return;
    const voice = el.dataset.voice;
    audio.play(voice);
    if (voice === 'cloud') { play(el.querySelector('.body'), 'squish'); this.burst(x, y, 4, ['bubble']); this.cloudRain(el); return; }
    if (FLY_VOICES.has(voice)) { play(el.querySelector('.body'), pick(['pop', 'wiggle', 'spin', 'bounce'])); this.burst(x, y, 5); return; }
    el.dataset.popping = '1';
    this.burst(x, y, 9);
    const b = el.querySelector('.body');
    b.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.35)', opacity: 0.0 }], { duration: 260, fill: 'forwards' }).onfinish = () => { el._anim?.cancel(); el.remove(); this.cur._drifters--; };
  },
  cloudRain(el) { // tap a cloud: it rains for a moment and flowers pop up below it
    const sc = this.cur, def = sc._def, r = el.getBoundingClientRect(), n = REDUCED ? 6 : 14;
    if (el._rained && performance.now() - el._rained < 3500) return;
    el._rained = performance.now();
    const snow = def.weather === 'snow', floorY = this.H * 0.92;
    for (let i = 0; i < n; i++) {
      if (this.fxLayer.childElementCount > 80) break;
      const d = document.createElement('div'), s = (snow ? 2.2 : 1.1) * vmin(), x = r.left + r.width * rnd(0.2, 0.8), y0 = r.top + r.height * 0.8;
      d.className = 'fx'; d.style.cssText = snow ? `left:${x}px;top:${y0}px;width:${s}px;height:${s}px;border-radius:50%;background:#fff` : `left:${x}px;top:${y0}px;width:${s * 0.55}px;height:${s * 3}px;border-radius:${s}px;background:#8fd3ff`;
      this.fxLayer.append(d);
      d.animate([{ transform: 'translateY(0)', opacity: 0 }, { opacity: 1, offset: 0.1 }, { transform: `translateY(${floorY - y0}px)`, opacity: 0.9 }], { duration: rnd(900, 1400), delay: rnd(0, 1600), easing: 'ease-in', fill: 'backwards' }).onfinish = () => d.remove();
    }
    audio.play('rain', { gain: 0.8 });
    if (def.medium === 'land' && def.id !== 'arctic') for (let i = 0; i < 3; i++) setTimeout(() => { if (sc === this.cur) this.grow(sc, pick(['flower', 'flower', 'mushroom']), clamp(r.left + r.width * rnd(0, 1), 30, this.W - 30), this.H * rnd(0.62, 0.86)); }, 900 + i * 450);
    if (def.id === 'sky' || def.id === 'arctic') setTimeout(() => { if (sc === this.cur) this.rainbowFx(sc, 3500); }, 1400);
  },

  // ------------------------------------------------------------------ interaction meter: weather, time of day, next scene
  count(n) {
    const sc = this.cur; if (!sc || this.busy) return;
    sc._taps += n; sc._energy += n;
    const def = sc._def, now = Date.now();
    if (sc._energy >= 9 && !sc._wx && now - sc._wxAt > 20000) { sc._energy = 0; this.startWeather(sc); }
    if (!def.tod) {
      if (sc._taps >= 28 && sc._tod === 'day') this.setTod(sc, 'sunset');
      else if (sc._taps >= 60 && sc._tod === 'sunset') this.setTod(sc, 'night');
    }
    if (sc._taps >= 100 && !sc._leaving) { sc._leaving = true; this.celebrate(); }
  },
  setTod(sc, tod) {
    sc._tod = tod; sc.dataset.tod = tod;
    audio.play(tod === 'night' ? 'moon' : 'sparkle');
    this.burst(this.W / 2, this.H * 0.15, 8, ['star', 'sparkle']);
  },
  startWeather(sc, kind = sc._def.weather) {
    if (sc._wx || !sc.isConnected) return;
    this.stats.weather++;
    const layer = document.createElement('div'); layer.className = 'wx wx-' + kind;
    const N = REDUCED ? 10 : kind === 'sparkle' ? 16 : 26;
    for (let i = 0; i < N; i++) {
      const p = document.createElement('i'), t = kind === 'rain' ? rnd(0.9, 1.5) : kind === 'snow' ? rnd(4, 7) : rnd(3.5, 6.5);
      p.style.cssText = `--x:${rnd(0, 100).toFixed(1)}%;--t:${t.toFixed(2)}s;--d:${(-rnd(0, t)).toFixed(2)}s;--s:${rnd(0.7, 1.4).toFixed(2)}`;
      if (kind === 'sparkle') p.innerHTML = svg('sparkle');
      layer.append(p);
    }
    this.add(sc, layer); sc._wx = layer; sc._wxAt = Date.now();
    layer.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 600, fill: 'forwards' });
    audio.play(kind === 'rain' ? 'rain' : kind === 'snow' ? 'snowflake' : kind === 'bubbles' ? 'bubble' : 'sparkle');
    setTimeout(() => this.endWeather(sc, kind), REDUCED ? 5000 : 8500);
  },
  endWeather(sc, kind) {
    const l = sc._wx; if (!l) return; sc._wx = null;
    if (l.animate) l.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: 'forwards' }).onfinish = () => l.remove(); else l.remove();
    if (!sc.isConnected || sc !== this.cur) return;
    if (kind === 'rain') { // after the rain: a rainbow, and flowers
      this.rainbowFx(sc, 6000);
      if (sc._def.medium === 'land') for (let i = 0; i < 3; i++) setTimeout(() => { if (sc === this.cur) this.grow(sc, pick(['flower', 'flower', 'mushroom']), rnd(0.12, 0.88) * this.W, this.H * rnd(0.62, 0.86)); }, 500 + i * 500);
    } else audio.play('sparkle', { gain: 0.6 });
  },
  rainbowFx(sc, ms) {
    if (!sc.isConnected) return;
    const s = Math.min(this.W * 0.95, this.H * 0.6), el = document.createElement('div'); el.className = 'fx rainbow-fx';
    el.style.cssText = `left:${(this.W - s) / 2}px;top:${this.H * 0.08}px;width:${s}px;height:${s * 0.75}px`; el.innerHTML = svg('rainbow'); this.fxLayer.append(el);
    audio.play('rainbow', { gain: 0.8 });
    el.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)', offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0, transform: 'scale(1.05)' }], { duration: ms, easing: 'ease-out' }).onfinish = () => el.remove();
  },
  celebrate() { // after lots of play the scene says goodbye with a shower of sparkles and moves to the next one
    const n = document.getElementById('next');
    this.burst(this.W / 2, this.H * 0.5, 14, ['star', 'heart', 'sparkle']); audio.play('sparkle');
    n?.classList.add('pulse');
    setTimeout(() => {
      n?.classList.remove('pulse');
      if (document.body.dataset.adult) { this.cur._leaving = false; this.cur._taps = 60; return; }
      this.go(1);
    }, 1100);
  },

  // ------------------------------------------------------------------ ambient life
  wake() { for (const A of this.actors()) if (A.sleeping) this.wakeActor(A); },
  wakeActor(A) { if (!A.sleeping) return; A.sleeping = false; A.el.classList.remove('sleep'); play(A.body, 'hop'); },
  sleep(A) { A.sleeping = true; A.el.classList.add('sleep'); this.zzz(A); audio.play('zzz', { gain: 0.5 }); },
  tick() {
    const sc = this.cur; if (!sc || this.busy) return;
    const def = sc._def, idle = (Date.now() - this.last) / 1000, acts = sc._actors;
    if (sc._drifters < def.drifters.length && Math.random() < 0.5) this.spawnDrifter(sc, pick(def.drifters), false);
    sc._energy = Math.max(0, sc._energy - 2.5);
    if (!document.body.dataset.adult && !document.hidden) {
      const dragging = acts.some((a) => a.drag), night = sc._tod === 'night';
      const free = acts.filter((a) => !a.drag && !a.tween && !a.sleeping && !a.falling && Math.abs(a.vx) + Math.abs(a.vy) < 5);
      if (!dragging && free.length && Math.random() < (REDUCED ? 0.05 : 0.16)) { // wander a little
        const A = pick(free), dx = rnd(-0.2, 0.2) * this.W;
        const dy = A.float ? rnd(-0.1, 0.1) * this.H : rnd(-0.03, 0.04) * this.H;
        this.walkTo(A, A.x + dx, Math.max(A.float ? 0 : this.groundMin(A), A.y + dy), rnd(1300, 2300));
      }
      for (const A of free) if (A.baby && A.parent && A.parent.el.isConnected && !dragging && Math.hypot(A.x - A.parent.x, A.y - A.parent.y) > A.parent.s * 1.5) this.walkTo(A, A.parent.x + rnd(-0.6, 0.6) * A.parent.s, A.parent.y + A.parent.s * 0.12, 1500);
      if (idle > (night ? 5 : 14) && Math.random() < 0.3 && acts.filter((a) => a.sleeping).length < 2) { const c = free.filter((a) => !a.baby); if (c.length) this.sleep(pick(c)); }
      for (const A of acts) if (A.sleeping && Math.random() < 0.55) this.zzz(A);
      if (idle > 7 && Math.random() < 0.25) { const c = free; if (c.length) play(pick(c).body, pick(['hop', 'wiggle', 'stretch'])); }
    }
    if (store.get('auto', true) && idle > 80 && !document.body.dataset.adult) { this.touch(); this.go(1); }
  },

  afterShow() {
    const sc = this.cur, def = SCENES[this.idx];
    document.body.dataset.scene = def.id;
    def.drifters.forEach((d, i) => { if (i < 2 || Math.random() < 0.5) this.spawnDrifter(sc, d, true); });
    this.updateNext();
    audio.warm([...sc._actors.map((a) => a.name), 'plop', 'hello', 'sparkle']);
    this.onChange?.(def.id);
  },
  updateNext() {
    const nxt = SCENES[(this.idx + 1) % SCENES.length];
    const n = document.getElementById('next'); if (!n) return;
    n.dataset.next = nxt.id; n.style.background = ICON_BG[nxt.id];
    n.querySelector('.ico').innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${SCENE_ICONS[nxt.id]}</svg>`;
  },

  /** Instantly show scene `i` (tests, screenshots). */
  jump(i) {
    this.idx = (i + SCENES.length) % SCENES.length;
    this.press.clear();
    const old = this.cur; this.cur = this.build(SCENES[this.idx]); old.replaceWith(this.cur); this.busy = false;
    this.afterShow();
  },
  async go(dir) {
    if (this.busy) return;
    this.busy = true; this.touch(); this.press.clear();
    this.idx = (this.idx + dir + SCENES.length) % SCENES.length;
    const old = this.cur, nu = this.build(SCENES[this.idx]);
    nu.style.transform = `translateX(${dir * 100}%)`;
    this.root.append(nu);
    audio.play('swoosh');
    const opt = { duration: REDUCED ? 200 : 480, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' };
    old.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-dir * 100}%)` }], opt);
    await new Promise((res) => { const a = nu.animate([{ transform: `translateX(${dir * 100}%)` }, { transform: 'translateX(0)' }], opt); a.onfinish = res; a.oncancel = res; setTimeout(res, 700); });
    nu.style.transform = '';
    (nu.getAnimations?.() || []).forEach((a) => a.cancel());
    old.remove();
    this.cur = nu; this.busy = false;
    this.afterShow();
  },
};
