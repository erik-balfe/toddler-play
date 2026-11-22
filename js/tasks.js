// One trial of a mini-game family. Vanilla DOM, Chrome 83-safe.
import { byId, kindName, COLORS, ofKind, idsOfKind, pick, shuffle, ANIMALS, byColor, bySize, flyers, swimmers, notFly, notSwim } from './roster.js';
import { cutoutImg } from './photos.js';
import { audio } from './audio.js';
import { hand } from './hand.js';
import { store } from './storage.js';
import { distractorKind, pickUnique } from './pathdata.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pickFrom = (arr, fallback) => (arr && arr.length ? pick(arr) : (fallback && fallback.length ? pick(fallback) : null));

function cardEl(id, extra = '') {
  const a = byId(id);
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 't-card' + (extra ? ' ' + extra : '');
  el.dataset.id = id;
  el.dataset.kind = a ? a.kind : '';
  el.innerHTML = `<span class="t-art">${cutoutImg(id)}</span>${store.get('labels', false) && a ? `<span class="t-word">${kindName(a.kind).nom}</span>` : ''}`;
  return el;
}

function layoutCards(stage, cards, area) {
  const n = cards.length;
  const W = stage.clientWidth, H = stage.clientHeight;
  const top = area === 'upper' ? 0.10 : 0.12;
  const bot = area === 'upper' ? 0.58 : 0.82;
  const h = H * (bot - top);
  const s = clamp(Math.min(W / (n + 0.6), h * 0.85), 72, 200);
  const gap = Math.min(24, (W - s * n) / (n + 1));
  const total = n * s + (n - 1) * gap;
  const x0 = (W - total) / 2;
  const y = H * top + (h - s) / 2;
  cards.forEach((el, i) => {
    el.style.width = el.style.height = s + 'px';
    el.style.left = (x0 + i * (s + gap)) + 'px';
    el.style.top = y + 'px';
  });
}

function basketEl(label, color, cls) {
  const el = document.createElement('div');
  el.className = 't-basket ' + (cls || '');
  if (color) el.style.setProperty('--b', COLORS[color] ? COLORS[color].hex : color);
  el.innerHTML = `<span class="t-basket-hole"></span>${label ? `<span class="t-basket-lab">${label}</span>` : ''}`;
  return el;
}

function layoutBaskets(stage, baskets) {
  const W = stage.clientWidth, H = stage.clientHeight;
  const n = baskets.length;
  const s = clamp(Math.min(W / (n + 0.8), H * 0.22), 72, 150);
  const gap = Math.min(28, (W - s * n) / (n + 1));
  const total = n * s + (n - 1) * gap;
  const x0 = (W - total) / 2;
  const y = H * 0.72;
  baskets.forEach((el, i) => {
    el.style.width = el.style.height = s + 'px';
    el.style.left = (x0 + i * (s + gap)) + 'px';
    el.style.top = y + 'px';
  });
}

function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 450);
}
function glow(el, on) { el.classList.toggle('glow', !!on); }
function pop(el) { el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 400); }

function usedList(ids) { return ids.slice(); }

export function startTrial(stage, spec, opts) {
  const d = opts.difficulty || 0;
  const onOk = opts.onOk || (() => {});
  const onFail = opts.onFail || (() => {});
  let destroyed = false, hinted = false, hintStep = 0, finished = false;
  const timers = [];
  const after = (ms, fn) => { const t = setTimeout(() => { if (!destroyed) fn(); }, ms); timers.push(t); return t; };
  const clearT = () => { timers.forEach(clearTimeout); timers.length = 0; };

  stage.innerHTML = '';
  stage.dataset.fam = spec.fam;
  const cards = [];
  let prompt = '', promptIds = [], targets = [], baskets = [];
  let mode = 'tap';
  let needed = 1, got = 0;
  let drag = null;

  function addCard(id, isTarget, cls) {
    const el = cardEl(id, cls);
    el._target = !!isTarget;
    el._id = id;
    el._a = byId(id);
    stage.appendChild(el);
    cards.push(el);
    return el;
  }

  function finishOk(voice) {
    if (finished || destroyed) return;
    finished = true; clearT(); hand.hide();
    cards.forEach((c) => { if (c._target) pop(c); else c.classList.add('dim'); });
    audio.speak(voice || 'ok_good', { role: 'feedback', fallback: 'ok_good' });
    audio.play('sparkle', { gain: 0.8 });
    onOk({ hinted });
  }
  function failOn(el, voice, named) {
    if (finished || destroyed) return;
    hinted = true;
    if (el) shake(el);
    audio.speak(voice || 'no_try', { role: 'feedback', fallback: 'no_try' });
    audio.nope();
    onFail({ named });
  }

  // ---------- build by family ----------
  const used = [];
  if (spec.fam === 'show') {
    const kind = spec.kind;
    const n = spec.n || (d < 2 ? 2 : d < 4 ? 3 : 4);
    const tid = pickUnique(kind, used);
    addCard(tid, true);
    const contrast = spec.contrast || (d < 2 ? 'far' : d < 4 ? 'mid' : 'near');
    for (let i = 1; i < n; i++) {
      const dk = distractorKind(kind, contrast, [kind]);
      addCard(pickUnique(dk, used), false);
    }
    shuffle(cards).forEach((c, i) => { c.style.zIndex = i; });
    targets = cards.filter((c) => c._target);
    prompt = 'show.' + kind;
    promptIds = [prompt];
    needed = 1;
  } else if (spec.fam === 'all') {
    const kind = spec.kind;
    const nIn = spec.nIn || 2, nOut = spec.nOut || 1;
    for (let i = 0; i < nIn; i++) addCard(pickUnique(kind, used), true);
    for (let i = 0; i < nOut; i++) {
      const dk = distractorKind(kind, 'far', [kind]);
      addCard(pickUnique(dk, used), false);
    }
    shuffle(cards);
    targets = cards.filter((c) => c._target);
    prompt = 'all.' + kind;
    promptIds = [prompt];
    needed = targets.length;
  } else if (spec.fam === 'color' && (spec.mode || 'tap') === 'tap') {
    const color = spec.color, kind = spec.kind;
    let pool = ANIMALS.filter((a) => a.color === color && (!kind || a.kind === kind));
    if (!pool.length) pool = ANIMALS.filter((a) => a.color === color);
    const tid = pick(pool).id; used.push(tid);
    addCard(tid, true);
    const n = spec.n || 2;
    // distractors: other colours, far first
    let others = ANIMALS.filter((a) => a.color && a.color !== color && used.indexOf(a.id) < 0);
    if (spec.contrast === 'near') {
      const close = { ginger: ['brown', 'yellow'], brown: ['ginger'], gray: ['white', 'black'], white: ['gray'], black: ['gray'] }[color];
      if (close) {
        const near = others.filter((a) => close.indexOf(a.color) >= 0);
        if (near.length) others = near.concat(others);
      }
    }
    others = shuffle(others);
    for (let i = 1; i < n; i++) {
      const a = others[i - 1] || pick(ANIMALS);
      if (used.indexOf(a.id) >= 0) continue;
      used.push(a.id);
      addCard(a.id, false);
    }
    targets = cards.filter((c) => c._target);
    prompt = kind && COLORS[color] ? (`color.${color}.${kind}` ) : ('color.' + color);
    promptIds = [prompt, 'color.' + color];
    needed = 1;
  } else if (spec.fam === 'color') {
    mode = 'put';
    const cols = spec.colors || ['red', 'blue'];
    cols.forEach((c) => {
      const b = basketEl('', c, 'c-' + c);
      b._color = c;
      stage.appendChild(b);
      baskets.push(b);
    });
    cols.forEach((c) => {
      const pool = ANIMALS.filter((a) => a.color === c && used.indexOf(a.id) < 0);
      const a = pool.length ? pick(pool) : null;
      if (a) { used.push(a.id); const el = addCard(a.id, true); el._color = c; }
    });
    // one distractor of another colour at higher difficulty
    if (d >= 2) {
      const extra = ANIMALS.filter((a) => a.color && cols.indexOf(a.color) < 0 && used.indexOf(a.id) < 0);
      if (extra.length) { const a = pick(extra); used.push(a.id); const el = addCard(a.id, false); el._color = a.color; }
    }
    targets = cards.filter((c) => c._target);
    prompt = 'color.put.' + cols[0];
    promptIds = cols.map((c) => 'color.put.' + c);
    needed = targets.length;
  } else if (spec.fam === 'size' && (spec.mode || 'tap') === 'tap') {
    const ask = spec.ask || 'big';
    const big = pick(bySize('L')); const small = pick(bySize('S'));
    used.push(big.id, small.id);
    const t = ask === 'big' ? big : small;
    const o = ask === 'big' ? small : big;
    addCard(t.id, true, ask === 'big' ? 'sz-l' : 'sz-s');
    addCard(o.id, false, ask === 'big' ? 'sz-s' : 'sz-l');
    if ((spec.n || 2) >= 3) {
      const mid = pickFrom(bySize('M').filter((a) => used.indexOf(a.id) < 0), bySize('M'));
      if (mid) { used.push(mid.id); addCard(mid.id, false, 'sz-m'); }
    }
    // visually scale
    cards.forEach((c) => {
      const sz = byId(c._id).size;
      c.dataset.sz = sz;
    });
    targets = cards.filter((c) => c._target);
    prompt = ask === 'big' ? 'size.big' : 'size.small';
    promptIds = [prompt];
    needed = 1;
  } else if (spec.fam === 'size') {
    mode = 'put';
    const n = spec.n || 2;
    const bigB = basketEl(cutoutImg('elephant'), null, 'sz-big'); bigB._size = 'L';
    const smB = basketEl(cutoutImg('mouse'), null, 'sz-small'); smB._size = 'S';
    stage.appendChild(bigB); stage.appendChild(smB);
    baskets = [bigB, smB];
    const pairs = Math.max(1, Math.floor(n / 2));
    for (let i = 0; i < pairs; i++) {
      const B = pick(bySize('L').filter((a) => used.indexOf(a.id) < 0));
      const S = pick(bySize('S').filter((a) => used.indexOf(a.id) < 0));
      if (B) { used.push(B.id); const el = addCard(B.id, true, 'sz-l'); el._size = 'L'; }
      if (S) { used.push(S.id); const el = addCard(S.id, true, 'sz-s'); el._size = 'S'; }
    }
    targets = cards.filter((c) => c._target);
    prompt = 'size.sort';
    promptIds = [prompt];
    needed = targets.length;
  } else if (spec.fam === 'move' && (spec.mode || 'tap') === 'tap') {
    const ask = spec.ask || 'fly';
    const yes = ask === 'fly' || ask === 'swim';
    const poolY = ask === 'swim' || ask === 'no_swim' ? swimmers() : flyers();
    const poolN = ask === 'swim' || ask === 'no_swim' ? notSwim() : notFly();
    const n = spec.n || 2;
    const needYes = ask === 'fly' || ask === 'swim';
    addCard(pickFrom(poolY.filter((a) => used.indexOf(a.id) < 0), poolY).id, needYes);
    used.push(cards[0]._id);
    addCard(pickFrom(poolN.filter((a) => used.indexOf(a.id) < 0), poolN).id, !needYes);
    used.push(cards[1]._id);
    for (let i = 2; i < n; i++) {
      const p = (i % 2 === 0) ? (needYes ? poolN : poolY) : (needYes ? poolY : poolN);
      const a = pickFrom(p.filter((x) => used.indexOf(x.id) < 0), null);
      if (!a) break;
      used.push(a.id);
      addCard(a.id, (needYes && (ask === 'fly' ? a.fly : a.swim)) || (!needYes && (ask === 'no_fly' ? !a.fly : !a.swim)));
    }
    // fix target flags
    cards.forEach((c) => {
      const a = c._a;
      if (ask === 'fly') c._target = !!a.fly;
      else if (ask === 'no_fly') c._target = !a.fly;
      else if (ask === 'swim') c._target = !!a.swim;
      else c._target = !a.swim;
    });
    targets = cards.filter((c) => c._target);
    prompt = 'move.' + ask;
    promptIds = [prompt];
    needed = 1; // tap one correct; if several, first correct wins (simple)
  } else if (spec.fam === 'move') {
    mode = 'put';
    const ask = spec.ask || 'fly';
    const sky = basketEl(cutoutImg('sparrow'), null, 'mv-sky'); sky._yes = true;
    const ground = basketEl(cutoutImg('dog_light'), null, 'mv-land'); ground._yes = false;
    stage.appendChild(sky); stage.appendChild(ground);
    baskets = [sky, ground];
    const Y = ask === 'swim' ? swimmers() : flyers();
    const N = ask === 'swim' ? notSwim() : notFly();
    for (let i = 0; i < 2; i++) {
      const a = pickFrom(Y.filter((x) => used.indexOf(x.id) < 0), Y); if (a) { used.push(a.id); const el = addCard(a.id, true); el._yes = true; }
      const b = pickFrom(N.filter((x) => used.indexOf(x.id) < 0), N); if (b) { used.push(b.id); const el = addCard(b.id, true); el._yes = false; }
    }
    targets = cards.filter((c) => c._target);
    prompt = 'move.' + ask;
    promptIds = [prompt];
    needed = targets.length;
  } else if (spec.fam === 'pet') {
    mode = 'pet';
    const kind = spec.kind || 'cat';
    const tid = pickUnique(kind, used);
    const pet = addCard(tid, true, 't-pet');
    pet.classList.add('wants-pet');
    if (spec.withOther) {
      const dk = distractorKind(kind, 'far', [kind]);
      addCard(pickUnique(dk, used), false);
    }
    targets = [pet];
    prompt = kind === 'dog' ? 'pet.ask.dog' : 'pet.ask.cat';
    promptIds = [prompt, 'pet.do'];
    needed = 1;
  }

  function relayout() {
    if (mode === 'put') { layoutCards(stage, cards, 'upper'); layoutBaskets(stage, baskets); }
    else if (mode === 'pet') {
      const W = stage.clientWidth, H = stage.clientHeight;
      const s = clamp(Math.min(W * 0.55, H * 0.5), 140, 280);
      if (cards.length === 1) {
        cards[0].style.width = cards[0].style.height = s + 'px';
        cards[0].style.left = (W - s) / 2 + 'px';
        cards[0].style.top = (H - s) / 2 - 10 + 'px';
      } else {
        layoutCards(stage, cards);
        cards.forEach((c) => { if (c._target) c.classList.add('t-pet'); });
      }
    } else layoutCards(stage, cards);
    // size contrast: enlarge L, shrink S
    cards.forEach((c) => {
      const a = c._a; if (!a || spec.fam !== 'size') return;
      const base = parseFloat(c.style.width) || 120;
      const k = a.size === 'L' ? 1.18 : a.size === 'S' ? 0.62 : 0.9;
      const s = base * k;
      const cx = parseFloat(c.style.left) + base / 2, cy = parseFloat(c.style.top) + base / 2;
      c.style.width = c.style.height = s + 'px';
      c.style.left = (cx - s / 2) + 'px';
      c.style.top = (cy - s / 2) + 'px';
    });
  }
  relayout();

  function okVoice() {
    if (spec.fam === 'show' && spec.kind === 'cat') return 'ok_cat';
    if (spec.fam === 'show' && spec.kind) return 'ok.' + spec.kind;
    if (spec.fam === 'all') return 'ok_all';
    if (spec.fam === 'color') return 'ok_color';
    if (spec.fam === 'size') return spec.ask === 'small' ? 'ok_size_small' : 'ok_size_big';
    if (spec.fam === 'move' && (spec.ask === 'fly' || spec.ask === 'no_fly')) return 'ok_fly';
    if (spec.fam === 'move') return 'ok_swim';
    if (spec.fam === 'pet') return 'ok_gentle';
    return 'ok_good';
  }

  function onTapCard(el) {
    if (finished || mode === 'put' || mode === 'pet') return;
    if (el._done) return;
    if (el._target) {
      el._done = true; el.classList.add('done'); pop(el);
      audio.play((el._a && el._a.voice) || 'sparkle', { gain: 0.7 });
      got++;
      if (got >= needed) finishOk(okVoice());
      else audio.speak('ok_yes', { role: 'feedback' });
    } else {
      const a = el._a;
      const tg = targets[0] && targets[0]._a;
      const nid = a && tg ? ('no.' + a.kind + '.' + tg.kind) : null;
      failOn(el, nid || 'no_try');
    }
  }

  // drag for put + pet strokes + general
  function cardFromPoint(x, y) {
    const n = document.elementFromPoint(x, y);
    return n && n.closest ? n.closest('.t-card') : null;
  }
  function basketFromPoint(x, y) {
    const n = document.elementFromPoint(x, y);
    return n && n.closest ? n.closest('.t-basket') : null;
  }

  function onDown(e) {
    if (finished || destroyed) return;
    if (!e.isPrimary) return;
    const t = e.target.closest ? e.target.closest('.t-card') : null;
    if (!t) return;
    audio.unlock();
    if (mode === 'tap') { onTapCard(t); return; }
    if (mode === 'pet') {
      if (!t._target) { failOn(t, 'no_this'); return; }
      drag = { kind: 'pet', el: t, id: e.pointerId, x: e.clientX, y: e.clientY, dist: 0, strokes: 0, dir: 0, lastX: e.clientX };
      t.classList.add('lift');
      try { t.setPointerCapture(e.pointerId); } catch {}
      return;
    }
    // put: start drag
    if (t._placed) return;
    drag = { kind: 'put', el: t, id: e.pointerId, x0: parseFloat(t.style.left) || 0, y0: parseFloat(t.style.top) || 0, px: e.clientX, py: e.clientY };
    t.classList.add('lift');
    t.style.zIndex = 20;
    try { t.setPointerCapture(e.pointerId); } catch {}
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.kind === 'pet') {
      const dx = e.clientX - drag.lastX;
      drag.dist += Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
      drag.x = e.clientX; drag.y = e.clientY;
      const dir = dx === 0 ? drag.dir : (dx > 0 ? 1 : -1);
      if (dir && drag.dir && dir !== drag.dir && Math.abs(dx) > 8) drag.strokes++;
      if (dir) drag.dir = dir;
      drag.lastX = e.clientX;
      return;
    }
    const dx = e.clientX - drag.px, dy = e.clientY - drag.py;
    drag.el.style.left = (drag.x0 + dx) + 'px';
    drag.el.style.top = (drag.y0 + dy) + 'px';
  }
  function dropPut(el) {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const b = basketFromPoint(cx, cy);
    const okPlace = (card, basket) => {
      if (!basket) return false;
      if (spec.fam === 'color') return card._color && card._color === basket._color;
      if (spec.fam === 'size') return card._size && card._size === basket._size;
      if (spec.fam === 'move') return !!card._yes === !!basket._yes;
      return false;
    };
    if (b && okPlace(el, b)) {
      el._placed = true; el.classList.remove('lift'); el.classList.add('done');
      // snap into basket
      const br = b.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      const s = Math.min(br.width * 0.62, parseFloat(el.style.width));
      el.style.width = el.style.height = s + 'px';
      el.style.left = (br.left - sr.left + (br.width - s) / 2) + 'px';
      el.style.top = (br.top - sr.top + (br.height - s) / 2) + 'px';
      audio.play((el._a && el._a.voice) || 'plop', { gain: 0.7 });
      got++;
      if (got >= needed) finishOk(okVoice());
      else audio.speak('ok_yes', { role: 'feedback' });
      return true;
    }
    if (b && !okPlace(el, b)) {
      failOn(el, 'no_this');
    }
    // return home
    el.classList.remove('lift');
    el.style.left = drag.x0 + 'px';
    el.style.top = drag.y0 + 'px';
    return false;
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dnd = drag; drag = null;
    if (dnd.kind === 'pet') {
      dnd.el.classList.remove('lift');
      const enough = dnd.strokes >= 1 || dnd.dist > (dnd.el.getBoundingClientRect().width * 1.1);
      if (enough) {
        dnd.el.classList.remove('wants-pet'); dnd.el.classList.add('done');
        audio.play((dnd.el._a && dnd.el._a.voice) || 'cat', { gain: 0.8 });
        finishOk('ok_gentle');
      }
      return;
    }
    dropPut(dnd.el);
  }

  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);

  function firstTarget() { return targets.find((c) => !c._done && !c._placed) || targets[0]; }
  function matchingBasket(card) {
    if (!card) return baskets[0];
    return baskets.find((b) => {
      if (spec.fam === 'color') return b._color === card._color;
      if (spec.fam === 'size') return b._size === card._size;
      if (spec.fam === 'move') return !!b._yes === !!card._yes;
      return false;
    }) || baskets[0];
  }

  function doHint() {
    if (finished || destroyed) return;
    hinted = true; hintStep++;
    const t = firstTarget();
    if (!t) return;
    if (hintStep === 1) {
      glow(t, true);
      audio.speak('hint_here', { role: 'hint' });
    } else {
      glow(t, true);
      audio.speak('hint_watch', { role: 'hint' });
      if (mode === 'put') hand.drag(t, matchingBasket(t), 1700);
      else if (mode === 'pet') hand.stroke(t, 1800);
      else hand.point(t, 1500);
    }
  }

  function demo() {
    const t = firstTarget();
    if (!t || finished || destroyed) return Promise.resolve();
    return audio.speak('watch', { role: 'prompt' }).then(() => {
      if (finished || destroyed) return;
      if (mode === 'put') hand.drag(t, matchingBasket(t), 1700);
      else if (mode === 'pet') hand.stroke(t, 1800);
      else hand.point(t, 1500);
      return new Promise((resolve) => after(1800, resolve));
    }).then(() => {
      if (finished || destroyed) return;
      return audio.speak('your_turn', { role: 'prompt' });
    });
  }

  // hint escalation: 5s glow, 10s hand
  function armHints() {
    after(5000, () => { if (!finished && hintStep < 1) doHint(); });
    after(10000, () => { if (!finished && hintStep < 2) doHint(); });
  }

  const api = {
    prompt,
    promptIds,
    isDone: () => finished,
    hinted: () => hinted,
    replay() {
      if (finished || destroyed) return;
      hand.hide();
      audio.speak(prompt, { interrupt: true, clearQueue: true, role: 'prompt' });
    },
    hint: doHint,
    demo,
    armHints,
    relayout,
    destroy() {
      destroyed = true; clearT(); hand.hide();
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
      stage.innerHTML = '';
    },
  };
  return api;
}
