// Hub, visible level path, progress, adaptive difficulty, session rest.
import { store } from './storage.js';
import { audio } from './audio.js';
import { hand } from './hand.js';
import { PATH, FAMILIES, levelSpec, previewId } from './pathdata.js';
import { startTrial } from './tasks.js';
import { cutoutImg } from './photos.js';
import { t } from './i18n.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const DEFAULT = {
  i: 0, // recommended / last played index
  max: 0,
  done: {}, // index -> count
  fam: { show: 0, all: 0, color: 0, size: 0, move: 0, pet: 0 },
  streak: { show: 0, all: 0, color: 0, size: 0, move: 0, pet: 0 },
  fail: { show: 0, all: 0, color: 0, size: 0, move: 0, pet: 0 },
  recent: [],
};

function load() {
  const p = store.get('learn', null);
  if (!p || typeof p !== 'object') return JSON.parse(JSON.stringify(DEFAULT));
  const d = JSON.parse(JSON.stringify(DEFAULT));
  d.i = p.i || 0; d.max = p.max || 0; d.done = p.done || {};
  d.fam = Object.assign(d.fam, p.fam || {});
  d.streak = Object.assign(d.streak, p.streak || {});
  d.fail = Object.assign(d.fail, p.fail || {});
  d.recent = p.recent || [];
  return d;
}
function save(s) { store.set('learn', s); }

let root, hub, pathEl, track, taskEl, stage, hud, moreEl, restEl;
let state = load();
let trial = null;
let introGen = 0;
let playingIndex = 0;
let sessionStart = 0;
let sessionWins = 0;
let firstOfFamily = {};
const onMode = [];

function setMode(m) {
  document.body.dataset.mode = m;
  hub.hidden = m !== 'hub';
  pathEl.hidden = m !== 'path';
  taskEl.hidden = m !== 'task';
  hud.hidden = m === 'hub' || m === 'start' || !m;
  const back = document.getElementById('hud-back'), ear = document.getElementById('hud-ear');
  if (back) back.hidden = m !== 'task';
  if (ear) ear.hidden = m !== 'task';
  document.getElementById('next').hidden = m !== 'play';
  document.getElementById('stage').style.visibility = (m === 'play' || !m) ? 'visible' : 'hidden';
  if (m !== 'task') { if (trial) { trial.destroy(); trial = null; } hand.hide(); }
  onMode.forEach((fn) => fn(m));
}

function famLevel(fam) { return Math.max(0, Math.min(5, state.fam[fam] || 0)); }

function bumpAdaptive(fam, { ok, hinted, aborted }) {
  if (aborted) {
    state.fail[fam] = (state.fail[fam] || 0) + 1;
    state.streak[fam] = 0;
    if (state.fail[fam] >= 2) { state.fam[fam] = Math.max(0, famLevel(fam) - 1); state.fail[fam] = 0; }
    save(state); return;
  }
  if (ok && !hinted) {
    state.streak[fam] = (state.streak[fam] || 0) + 1;
    state.fail[fam] = 0;
    if (state.streak[fam] >= 3) { state.fam[fam] = Math.min(5, famLevel(fam) + 1); state.streak[fam] = 0; }
  } else {
    state.streak[fam] = 0;
    if (!ok) {
      state.fail[fam] = (state.fail[fam] || 0) + 1;
      if (state.fail[fam] >= 2) { state.fam[fam] = Math.max(0, famLevel(fam) - 1); state.fail[fam] = 0; }
    }
  }
  save(state);
}

function sessionLimitMs() {
  const m = store.get('sessionMin', 8);
  if (!m) return 0;
  return m * 60 * 1000;
}

function maybeRest() {
  const lim = sessionLimitMs();
  if (!lim || !sessionStart) return false;
  if (Date.now() - sessionStart < lim) return false;
  audio.speak('rest', { interrupt: true, role: 'nav' });
  restEl.hidden = false;
  sessionStart = 0;
  return true;
}

function renderPath() {
  const n = Math.max(PATH.length + 12, state.max + 8, state.i + 8, 48);
  track.innerHTML = '';
  track.style.setProperty('--n', n);
  for (let i = 0; i < n; i++) {
    const spec = levelSpec(i, state.fam, state.recent);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stone';
    btn.dataset.i = String(i);
    btn.dataset.fam = spec.fam;
    if (state.done[i]) btn.classList.add('done');
    if (i === state.i) btn.classList.add('recommended');
    const pid = previewId(spec);
    btn.innerHTML = `<span class="stone-art">${cutoutImg(pid)}</span>${state.done[i] ? '<span class="stone-star">★</span>' : ''}`;
    btn.addEventListener('click', (e) => { e.preventDefault(); audio.unlock(); openLevel(i); });
    track.appendChild(btn);
  }
  const rec = track.querySelector('.recommended') || track.querySelector('[data-i="' + state.i + '"]');
  if (rec) rec.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
}

function openLevel(i, opts) {
  opts = opts || {};
  if (maybeRest()) { setMode('path'); renderPath(); return; }
  if (trial) { trial.destroy(); trial = null; }
  if (!opts.keepVoice) audio.stopSpeech({ clearQueue: true });
  playingIndex = i;
  const spec = levelSpec(i, state.fam, state.recent);
  setMode('task');
  const diff = famLevel(spec.fam);
  const first = !firstOfFamily[spec.fam];
  firstOfFamily[spec.fam] = true;
  trial = startTrial(stage, spec, {
    difficulty: diff,
    onOk: (info) => onTrialOk(spec, info),
    onFail: () => bumpAdaptive(spec.fam, { ok: false }),
  });
  trial.relayout();
  audio.warmSpeech(trial.promptIds.concat(['ok_good', 'ok_yes', 'ok_gentle', 'no_try', 'no_this', 'hint_here', 'hint_watch', 'your_turn', 'watch']));
  const gen = ++introGen;
  const startIntro = async () => {
    if (gen !== introGen || !trial) return;
    await audio.speak('lets_task', { role: 'nav' });
    if (gen !== introGen || !trial || trial.isDone()) return;
    await audio.speak(trial.prompt, { role: 'prompt' });
    if (gen !== introGen || !trial || trial.isDone()) return;
    if (first || diff <= 1) await trial.demo();
    if (gen !== introGen || !trial || trial.isDone()) return;
    trial.armHints();
  };
  startIntro();
}

function celebrate() {
  const fx = document.getElementById('celebrate');
  if (!fx) return;
  fx.hidden = false; fx.innerHTML = '';
  const n = REDUCED ? 3 : 8;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.textContent = i % 2 ? '★' : '♥';
    s.style.left = (15 + Math.random() * 70) + '%';
    s.style.animationDelay = (Math.random() * 0.25) + 's';
    fx.appendChild(s);
  }
  setTimeout(() => { fx.hidden = true; fx.innerHTML = ''; }, 1600);
}

function onTrialOk(spec, info) {
  bumpAdaptive(spec.fam, { ok: true, hinted: !!(info && info.hinted) });
  state.done[playingIndex] = (state.done[playingIndex] || 0) + 1;
  state.max = Math.max(state.max, playingIndex);
  if (playingIndex >= state.i) state.i = playingIndex + 1;
  if (spec.kind) {
    state.recent = (state.recent || []).concat([spec.kind]).slice(-8);
  }
  save(state);
  sessionWins++;
  celebrate();
  let advanced = false;
  const next = () => {
    if (advanced) return;
    advanced = true;
    if (maybeRest()) { setMode('path'); renderPath(); return; }
    if (sessionWins > 0 && sessionWins % 4 === 0) { askMore(); return; }
    openLevel(state.i);
  };
  const pause = REDUCED ? 400 : 700;
  audio.whenIdle().then(() => setTimeout(next, pause));
  setTimeout(next, 4500);
}

function askMore() {
  moreEl.hidden = false;
  audio.speak('more_q', { role: 'nav' });
}

function hideDialogs() { moreEl.hidden = true; restEl.hidden = true; }

function leaveTask() {
  introGen += 1;
  if (!trial) return;
  if (!trial.isDone()) bumpAdaptive((levelSpec(playingIndex, state.fam, state.recent).fam), { aborted: true });
  trial.destroy(); trial = null;
}
function goHub() {
  hideDialogs();
  leaveTask();
  setMode('hub');
  audio.speak('home', { interrupt: true, role: 'nav' });
}
function goPath(opts) {
  opts = opts || {};
  hideDialogs();
  leaveTask();
  if (!opts.keepVoice) audio.stopSpeech({ clearQueue: true });
  setMode('path');
  renderPath();
}
function goPlay() {
  hideDialogs();
  if (trial) { trial.destroy(); trial = null; }
  introGen += 1;
  setMode('play');
  audio.speak('lets_play', { interrupt: true, role: 'nav' });
}

export const learn = {
  init(nodes) {
    root = nodes.root; hub = nodes.hub; pathEl = nodes.path; track = nodes.track;
    taskEl = nodes.task; stage = nodes.stage; hud = nodes.hud; moreEl = nodes.more; restEl = nodes.rest;
    state = load();
    hand.init(nodes.hand);
    document.getElementById('hub-play').addEventListener('click', (e) => { e.preventDefault(); audio.unlock(); goPlay(); });
    document.getElementById('hub-learn').addEventListener('click', (e) => { e.preventDefault(); audio.unlock(); sessionStart = sessionStart || Date.now(); goPath(); });
    document.getElementById('hud-home').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); goHub(); });
    document.getElementById('hud-back').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); goPath(); });
    document.getElementById('hud-ear').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); if (trial) trial.replay(); });
    moreEl.addEventListener('click', (e) => {
      const act = e.target.closest('[data-more]'); if (!act) return;
      hideDialogs(); audio.unlock();
      if (act.dataset.more === 'yes') { audio.speak('yes', { role: 'nav' }); openLevel(state.i, { keepVoice: true }); }
      else { goPath({ keepVoice: true }); audio.speak('later', { interrupt: true, role: 'nav' }); }
    });
    restEl.addEventListener('click', (e) => {
      const act = e.target.closest('[data-rest]'); if (!act) return;
      hideDialogs(); audio.unlock();
      if (act.dataset.rest === 'more') { sessionStart = Date.now(); openLevel(state.i); }
      else goHub();
    });
    window.addEventListener('resize', () => { if (trial && document.body.dataset.mode === 'task') trial.relayout(); });
  },
  showHub() { hideDialogs(); setMode('hub'); },
  showPath() { sessionStart = sessionStart || Date.now(); goPath(); },
  resetProgress() { state = JSON.parse(JSON.stringify(DEFAULT)); save(state); firstOfFamily = {}; if (!pathEl.hidden) renderPath(); },
  get state() { return state; },
  get mode() { return document.body.dataset.mode || ''; },
  onMode(fn) { onMode.push(fn); },
  startSession() { sessionStart = Date.now(); sessionWins = 0; },
};

export { setMode };
