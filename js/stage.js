// Stage: builds scenes, handles taps/animations/particles/drifters/scene switching.
import { SCENES } from './scenes.js';
import { animalSVG, ANIMAL_NAMES } from './art/animals.js';
import { propSVG, SCENE_ICONS } from './art/props.js';
import { audio } from './audio.js';
import { store } from './storage.js';

const ICON_BG = { farm: '#bfe8ff', forest: '#bfe8c8', ocean: '#3aa0e8', garden: '#a6e1ff', safari: '#ffd98a' };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const vmin = () => Math.min(innerWidth, innerHeight) / 100;

const TAP_ANIMS = {
  bounce: [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(-14%) scale(.96,1.07)', offset: 0.35 }, { transform: 'translateY(0) scale(1.09,.91)', offset: 0.62 }, { transform: 'translateY(-4%) scale(1,1)', offset: 0.82 }, { transform: 'none' }],
  wiggle: [{ transform: 'rotate(0)' }, { transform: 'rotate(-11deg)', offset: 0.2 }, { transform: 'rotate(10deg)', offset: 0.45 }, { transform: 'rotate(-7deg)', offset: 0.68 }, { transform: 'rotate(4deg)', offset: 0.85 }, { transform: 'none' }],
  pop: [{ transform: 'scale(1)' }, { transform: 'scale(1.28)', offset: 0.3 }, { transform: 'scale(.93)', offset: 0.6 }, { transform: 'scale(1.05)', offset: 0.8 }, { transform: 'none' }],
  spin: [{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(180deg) scale(1.15)', offset: 0.5 }, { transform: 'rotate(360deg) scale(1)' }],
  hop: [{ transform: 'translateY(0)' }, { transform: 'translateY(-26%) rotate(-4deg)', offset: 0.45 }, { transform: 'translateY(0) rotate(0)', offset: 0.8 }, { transform: 'translateY(-6%)', offset: 0.9 }, { transform: 'none' }],
  stretch: [{ transform: 'scale(1,1)' }, { transform: 'scale(.88,1.2)', offset: 0.3 }, { transform: 'scale(1.12,.86)', offset: 0.6 }, { transform: 'scale(1)' }],
};
const ANIM_NAMES = Object.keys(TAP_ANIMS);
const ANIM_MS = { bounce: 750, wiggle: 700, pop: 600, spin: 800, hop: 650, stretch: 650 };

function play(body, name = pick(ANIM_NAMES)) {
  if (!body.animate) return;
  body.animate(TAP_ANIMS[name], { duration: ANIM_MS[name], easing: 'cubic-bezier(.3,.7,.4,1)' });
  body.parentElement.dataset.anim = name;
}

export const stage = {
  root: null, idx: 0, cur: null, busy: false, last: Date.now(), names: [], W: 0, H: 0,
  onChange: null,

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

  relayout() {
    const W = innerWidth, H = innerHeight;
    if (Math.abs(W - this.W) < 40 && Math.abs(H - this.H) < 40) return;
    this.measure();
    const old = this.cur, names = old._names;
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

  build(def, names) {
    const el = document.createElement('div');
    el.className = 'scene'; el.dataset.scene = def.id;
    el.style.background = `linear-gradient(${def.sky[0]}, ${def.sky[1]})`;
    el.insertAdjacentHTML('beforeend', def.hills.map((h) => `<svg class="hill" style="top:${h.y}%;height:${100 - h.y}%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${h.d}" fill="${h.c}"/></svg>`).join(''));
    const last = def.hills[def.hills.length - 1], sky = last.c;   // (no Array.at: keep old Android WebViews working)
    el.insertAdjacentHTML('beforeend', `<div class="floor" style="top:${last.y + 14}%;background:${sky}"></div>`);
    for (const d of def.deco) el.append(this.prop(d));
    // actors
    const slots = this.slots();
    names = (names || []).slice(0, slots.length); // keep current animals on re-layout, top up from the pool
    for (const n of shuffle([...def.pool, ...(def.extras || [])])) { if (names.length >= slots.length) break; if (!names.includes(n) || def.pool.filter((x) => x === n).length > 1) names.push(n); }
    while (names.length < slots.length) names.push(pick(def.pool));
    el._names = names; el._def = def;
    names.forEach((n, i) => el.append(this.actor(n, slots[i])));
    el._drifters = 0;
    return el;
  },

  prop(d) {
    const div = document.createElement('div');
    div.className = 'prop' + (d.tap ? ' tap' : ''); if (d.tap) div.dataset.voice = d.tap;
    const px = d.s * vmin();
    div.style.cssText = `left:${d.x}%;top:${d.y}%;width:${px}px;height:${px}px;margin:${-px / 2}px 0 0 ${-px / 2}px`;
    div.innerHTML = `<div class="body"><div class="idle" style="--dur:${rnd(3, 5).toFixed(1)}s;--delay:${rnd(0, 3).toFixed(1)}s">${propSVG(d.prop)}</div></div>`;
    if (d.hue) div.querySelector('svg').style.filter = `hue-rotate(${Math.floor(rnd(0, 360))}deg)`;
    div.style.setProperty('--blink', rnd(0, 6).toFixed(1) + 's');
    return div;
  },

  actor(name, slot) {
    const div = document.createElement('div');
    div.className = 'actor tap'; div.dataset.voice = name; div.dataset.taps = '0'; div._taps = 0;
    div.style.cssText = `left:${slot.x - slot.s / 2}px;top:${slot.y - slot.s / 2}px;width:${slot.s}px;height:${slot.s}px`;
    div.style.setProperty('--blink', rnd(0, 6).toFixed(1) + 's');
    div.innerHTML = `<div class="body"><div class="idle" style="--dur:${rnd(2.6, 4.4).toFixed(1)}s;--delay:${rnd(0, 3).toFixed(1)}s">${animalSVG(name)}</div></div>`;
    if (name === 'fish') div.querySelector('svg').style.filter = `hue-rotate(${Math.floor(rnd(0, 360))}deg)`;
    return div;
  },

  // ---- interaction ----
  tap(target, x, y) {
    if (this.busy) return;
    this.touch();
    const t = target.closest?.('.tap');
    if (!t) { this.background(x, y); return; }
    const body = t.querySelector('.body');
    if (t.classList.contains('actor')) {
      audio.play(t.dataset.voice);
      play(body);
      this.burst(x, y, 6);
      t._taps++; t.dataset.taps = t._taps;
      if (t._taps >= 5) setTimeout(() => this.morph(t), 700);
    } else if (t.classList.contains('drifter')) {
      this.pop(t, x, y);
    } else {
      audio.play(t.dataset.voice);
      play(body, pick(['pop', 'wiggle', 'bounce', 'spin']));
      this.burst(x, y, 5);
    }
  },
  background(x, y) {
    audio.note();
    const kinds = ['star', 'heart', 'bubble'];
    this.shape(pick(kinds), x, y);
    this.burst(x, y, 4);
  },
  shape(kind, x, y) { // a big friendly shape that pops up and floats away
    const s = rnd(10, 16) * vmin(), el = document.createElement('div');
    el.className = 'fx';
    el.style.cssText = `left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;filter:hue-rotate(${Math.floor(rnd(0, 360))}deg)`;
    el.innerHTML = propSVG(kind);
    this.fxLayer.append(el); this.fxCount();
    const a = el.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: 0.2 }, { transform: `translate(${rnd(-30, 30)}px,${-rnd(80, 140)}px) scale(1)`, opacity: 0 }], { duration: 1300, easing: 'ease-out' });
    a.onfinish = () => el.remove();
  },
  burst(x, y, n) {
    if (this.fxLayer.childElementCount > 70) return;
    for (let i = 0; i < n; i++) {
      const kind = pick(['star', 'heart', 'bubble']), s = rnd(3, 5.5) * vmin(), el = document.createElement('div');
      el.className = 'fx'; el.style.cssText = `left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;filter:hue-rotate(${Math.floor(rnd(0, 360))}deg)`;
      el.innerHTML = propSVG(kind);
      this.fxLayer.append(el);
      const ang = rnd(0, Math.PI * 2), d = rnd(40, 110) * (vmin() / 4);
      const a = el.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * d}px,${Math.sin(ang) * d - 20}px) scale(1)`, opacity: 0 }], { duration: rnd(700, 1000), easing: 'cubic-bezier(.2,.7,.3,1)' });
      a.onfinish = () => el.remove();
    }
  },
  fxCount() { while (this.fxLayer.childElementCount > 90) this.fxLayer.firstChild.remove(); },

  morph(t) {
    if (!t.isConnected) return;
    const cx = t.offsetLeft + t.offsetWidth / 2, cy = t.offsetTop + t.offsetHeight / 2;
    const used = new Set(this.cur._names), def = this.cur._def;
    const options = [...def.pool, ...(def.extras || [])].filter((n) => !used.has(n));
    const name = pick(options.length ? options : ANIMAL_NAMES.filter((n) => n !== t.dataset.voice));
    const body = t.querySelector('.body'), idle = t.querySelector('.idle');
    audio.play('poof'); this.burst(cx, cy, 8);
    body.animate([{ transform: 'scale(1)' }, { transform: 'scale(0)' }], { duration: 220, fill: 'forwards' }).onfinish = () => {
      idle.innerHTML = animalSVG(name);
      const i = this.cur._names.indexOf(t.dataset.voice); if (i >= 0) this.cur._names[i] = name;
      t.dataset.voice = name; t._taps = 0; t.dataset.taps = '0';
      (body.getAnimations?.() || []).forEach((a) => a.cancel());
      body.animate([{ transform: 'scale(0) rotate(-20deg)' }, { transform: 'scale(1.2) rotate(6deg)', offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    };
  },

  // ---- drifters (clouds, balloons, bubbles, flying animals) ----
  spawnDrifter(sc, spec, initial) {
    if (!sc.isConnected) return;
    const s = rnd(...spec.size) * vmin(), W = this.W, H = this.H;
    const el = document.createElement('div');
    el.className = 'drifter tap'; el.dataset.voice = spec.voice; el.dataset.kind = spec.art;
    el.style.cssText = `width:${s}px;height:${s}px`;
    const art = spec.art.startsWith('animal:') ? animalSVG(spec.art.slice(7)) : propSVG(spec.art);
    el.innerHTML = `<div class="body"><div class="idle" style="--dur:${rnd(2, 3).toFixed(1)}s;--delay:0s">${art}</div></div>`;
    const svg = el.querySelector('svg');
    if (spec.hue) svg.style.filter = `hue-rotate(${Math.floor(rnd(0, 360))}deg)`;
    const dur = rnd(...spec.dur) * 1000, kf = [];
    if (spec.type === 'rise') {
      const x = rnd(0.08, 0.92) * W - s / 2, sw = spec.sway ? rnd(12, 40) : rnd(4, 14);
      kf.push({ transform: `translate(${x}px,${H + s}px)` }, { transform: `translate(${x + sw}px,${H * 0.5}px)`, offset: 0.5 }, { transform: `translate(${x - sw * 0.3}px,${-s * 1.2}px)` });
    } else { // cross left->right or right->left
      const dir = Math.random() < 0.5 ? 1 : -1, y = rnd(...spec.y) / 100 * H, x0 = dir > 0 ? -s * 1.3 : W + s * 0.3, x1 = dir > 0 ? W + s * 0.3 : -s * 1.3;
      if (dir < 0) svg.style.transform = svg.style.transform || '';
      if (spec.wavy) { const amp = rnd(0.02, 0.05) * H; for (let i = 0; i <= 8; i++) kf.push({ transform: `translate(${x0 + (x1 - x0) * (i / 8)}px,${y + Math.sin(i * 1.4) * amp}px)`, offset: i / 8 }); }
      else kf.push({ transform: `translate(${x0}px,${y}px)` }, { transform: `translate(${x1}px,${y}px)` });
      if (spec.art.startsWith('animal:') && dir < 0) el.classList.add('flip');
    }
    el.style.left = '0'; el.style.top = '0';
    sc.append(el);
    const anim = el.animate(kf, { duration: dur, easing: 'linear' });
    if (initial) anim.currentTime = Math.random() * dur * 0.8;
    anim.onfinish = () => { el.remove(); sc._drifters--; };
    el._anim = anim; sc._drifters++;
  },
  pop(el, x, y) {
    if (el.dataset.popping) return;
    const voice = el.dataset.voice;
    audio.play(voice);
    if (voice === 'cloud' || voice === 'butterfly' || voice === 'bee' || voice === 'bird' || voice === 'fish' || voice === 'parrot') {
      play(el.querySelector('.body'), pick(['pop', 'wiggle', 'spin', 'bounce']));
      this.burst(x, y, 5);
      return;
    }
    el.dataset.popping = '1';
    this.burst(x, y, 9);
    const b = el.querySelector('.body');
    b.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.35)', opacity: 0.0 }], { duration: 260, fill: 'forwards' }).onfinish = () => { el._anim?.cancel(); el.remove(); this.cur._drifters--; };
  },

  tick() {
    const sc = this.cur; if (!sc || this.busy) return;
    const def = sc._def;
    if (sc._drifters < def.drifters.length && Math.random() < 0.5) this.spawnDrifter(sc, def.drifters[Math.floor(Math.random() * def.drifters.length)], false);
    const idle = (Date.now() - this.last) / 1000;
    if (idle > 7 && Math.random() < 0.25) { // idle attention-getter, silent
      const a = pick([...sc.querySelectorAll('.actor')]); if (a) play(a.querySelector('.body'), pick(['hop', 'wiggle', 'stretch']));
    }
    if (store.get('auto', true) && idle > 80 && !document.body.dataset.adult) { this.touch(); this.go(1); }
  },

  afterShow() {
    const sc = this.cur;
    document.body.dataset.scene = SCENES[this.idx].id;
    sc._def.drifters.forEach((d, i) => { if (i < 2 || Math.random() < 0.5) this.spawnDrifter(sc, d, true); });
    this.updateNext();
    this.onChange?.(SCENES[this.idx].id);
  },
  updateNext() {
    const nxt = SCENES[(this.idx + 1) % SCENES.length];
    const n = document.getElementById('next'); if (!n) return;
    n.dataset.next = nxt.id; n.style.background = ICON_BG[nxt.id];
    n.querySelector('.ico').innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${SCENE_ICONS[nxt.id]}</svg>`;
  },

  async go(dir) {
    if (this.busy) return;
    this.busy = true; this.touch();
    this.idx = (this.idx + dir + SCENES.length) % SCENES.length;
    const old = this.cur, nu = this.build(SCENES[this.idx]);
    nu.style.transform = `translateX(${dir * 100}%)`;
    this.root.append(nu);
    audio.play('swoosh');
    const opt = { duration: 480, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' };
    old.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-dir * 100}%)` }], opt);
    await new Promise((res) => { const a = nu.animate([{ transform: `translateX(${dir * 100}%)` }, { transform: 'translateX(0)' }], opt); a.onfinish = res; a.oncancel = res; setTimeout(res, 700); });
    nu.style.transform = '';
    (nu.getAnimations?.() || []).forEach((a) => a.cancel());
    old.remove();
    this.cur = nu; this.busy = false;
    this.afterShow();
  },
};
