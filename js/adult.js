// Hidden adult exit: hold the TOP-LEFT corner for 1.8 s, then within 8 s tap
// TOP-RIGHT -> BOTTOM-RIGHT -> BOTTOM-LEFT (quick taps, in that order). Then a 4-digit PIN pad opens.
// Any wrong move, extra finger, or tap elsewhere resets the sequence.
import { store } from './storage.js';
import { audio } from './audio.js';
import { lockdown } from './lockdown.js';
import { kiosk } from './kiosk.js';
import { stage } from './stage.js';

export const HOLD_MS = 1800, WINDOW_MS = 8000, TAP_MAX_MS = 700, MAX_DRIFT = 18, DEFAULT_PIN = '1234', MAX_TRIES = 5, LOCK_S = 30;
const SEQ = ['tr', 'br', 'bl'];

// ---------- PIN hashing ----------
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
function cyrb53(s) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16); }
async function hashPin(pin, salt) {
  if (crypto?.subtle) return 's:' + salt + ':' + hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)));
  return 'c:' + salt + ':' + cyrb53(salt + ':' + pin); // insecure-context fallback (plain http on a LAN)
}
const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(8)));
export async function setPin(pin) { const salt = newSalt(); store.set('pin', await hashPin(pin, salt)); }
export async function checkPin(pin) {
  let rec = store.get('pin', null);
  if (!rec) { await setPin(DEFAULT_PIN); rec = store.get('pin'); }
  const salt = rec.split(':')[1];
  return (await hashPin(pin, salt)) === rec;
}

// ---------- gesture ----------
const state = { mode: 'idle', hold: null, timer: null, win: null, i: 0, down: null, pointers: new Set() };
const body = () => document.body;
const zone = () => Math.max(64, Math.min(150, Math.min(innerWidth, innerHeight) * 0.2));
function corner(x, y) {
  const z = zone(), L = x < z, R = x > innerWidth - z, T = y < z, B = y > innerHeight - z;
  return T && L ? 'tl' : T && R ? 'tr' : B && R ? 'br' : B && L ? 'bl' : null;
}
function reset() {
  clearTimeout(state.timer); clearTimeout(state.win);
  state.mode = 'idle'; state.hold = null; state.i = 0; state.down = null;
  ring(false); dots(0, false);
  if (body().dataset.adult === 'armed') body().dataset.adult = '';
}
let ringEl, dotEls;
function ring(on, x = 0, y = 0) {
  if (!ringEl) return;
  ringEl.classList.toggle('on', on);
  if (on) { ringEl.style.left = x + 'px'; ringEl.style.top = y + 'px'; }
}
function dots(i, on) { dotEls?.forEach((d, k) => { d.classList.toggle('on', on); d.classList.toggle('done', on && k < i); }); }
const uiOpen = () => !!body().dataset.adult && body().dataset.adult !== 'armed';

function onDown(e) {
  if (e.isPrimary) state.pointers.clear();
  state.pointers.add(e.pointerId);
  if (uiOpen() || document.getElementById('start')?.classList.contains('show')) return;
  if (state.pointers.size > 1) { reset(); return; }               // extra finger -> reset
  const c = corner(e.clientX, e.clientY);
  if (state.mode === 'armed') { state.down = { id: e.pointerId, c, t: performance.now(), x: e.clientX, y: e.clientY }; return; }
  if (c === 'tl') {
    state.hold = { id: e.pointerId, x: e.clientX, y: e.clientY, done: false };
    state.timer = setTimeout(() => {
      state.hold.done = true; state.mode = 'armed'; state.i = 0; body().dataset.adult = 'armed';
      ring(false); dots(0, true);
      state.win = setTimeout(reset, WINDOW_MS);
    }, HOLD_MS);
    setTimeout(() => { if (state.hold && !state.hold.done && state.hold.id === e.pointerId) ring(true, 0, 0); }, 400);
  }
}
function onMove(e) {
  if (state.hold && !state.hold.done && state.hold.id === e.pointerId && Math.hypot(e.clientX - state.hold.x, e.clientY - state.hold.y) > MAX_DRIFT) reset();
  else if (state.hold && !state.hold.done && state.hold.id === e.pointerId && corner(e.clientX, e.clientY) !== 'tl') reset();
}
function onUp(e) {
  state.pointers.delete(e.pointerId);
  if (state.hold && state.hold.id === e.pointerId) {
    if (!state.hold.done) reset();
    else state.hold = null; // finger lifted after arming: ignore this lift
    return;
  }
  if (state.mode === 'armed' && state.down && state.down.id === e.pointerId) {
    const d = state.down; state.down = null;
    const c = corner(e.clientX, e.clientY);
    const quick = performance.now() - d.t <= TAP_MAX_MS && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 40;
    if (quick && c && c === d.c && c === SEQ[state.i]) {
      state.i++; dots(state.i, true);
      if (state.i === SEQ.length) { reset(); openPin(); }
    } else reset();
  }
}
function onCancel(e) { state.pointers.delete(e.pointerId); if (state.hold?.id === e.pointerId || state.down?.id === e.pointerId) reset(); }

// ---------- UI ----------
let ui, pinBuf = '', pinMode = 'verify', newPin = '', fails = 0, lockUntil = 0, idleTimer;
const $ = (s) => ui.querySelector(s);
function setView(v) { // 'pin' | 'panel'
  ui.hidden = false; body().dataset.adult = v;
  $('.pin-view').hidden = v !== 'pin'; $('.panel-view').hidden = v !== 'panel';
  lockdown.allowKeys = true;
  clearTimeout(idleTimer); idleTimer = setTimeout(closeUi, 45000);
  if (v === 'panel') syncPanel();
}
export function closeUi() {
  clearTimeout(idleTimer); ui.hidden = true; body().dataset.adult = ''; pinBuf = ''; pinMode = 'verify'; lockdown.allowKeys = false; renderDots();
  stage.touch();
}
function renderDots() { ui.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i < pinBuf.length)); }
function msg(t, bad) { const m = $('.msg'); m.textContent = t || ''; m.classList.toggle('bad', !!bad); }
export function openPin() { pinBuf = ''; pinMode = 'verify'; renderDots(); msg('Parents: enter PIN'); setView('pin'); }
async function pinDigit(d) {
  if (Date.now() < lockUntil) { msg(`Try again in ${Math.ceil((lockUntil - Date.now()) / 1000)} s`, true); return; }
  if (pinBuf.length >= 4) return;
  pinBuf += d; renderDots(); clearTimeout(idleTimer); idleTimer = setTimeout(closeUi, 45000);
  if (pinBuf.length < 4) return;
  const entered = pinBuf; pinBuf = '';
  if (pinMode === 'verify') {
    if (await checkPin(entered)) { fails = 0; renderDots(); setView('panel'); }
    else { fails++; shake(); renderDots(); if (fails >= MAX_TRIES) { lockUntil = Date.now() + LOCK_S * 1000; fails = 0; msg(`Too many tries. Wait ${LOCK_S} s`, true); } else msg('Wrong PIN', true); }
  } else if (pinMode === 'new1') { newPin = entered; pinMode = 'new2'; renderDots(); msg('Repeat the new PIN'); }
  else if (pinMode === 'new2') {
    if (entered === newPin) { await setPin(entered); pinMode = 'verify'; renderDots(); setView('panel'); toast('PIN changed'); }
    else { shake(); pinMode = 'new1'; renderDots(); msg('Did not match. Enter new PIN', true); }
  }
}
function shake() { const d = $('.dots'); d.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(10px)' }, { transform: 'translateX(-6px)' }, { transform: 'none' }], { duration: 300 }); }
function toast(t) { const el = $('.toast'); el.textContent = t; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 1800); }
function syncPanel() {
  $('#vol').value = Math.round(audio.volume * 100); $('#mute').checked = audio.muted; $('#auto').checked = store.get('auto', true);
  $('[data-act=fs]').hidden = !lockdown.fsSupported; $('[data-act=fs]').textContent = lockdown.isFullscreen ? 'Leave fullscreen' : 'Enter fullscreen';
}

export function initAdult(root, { onExit }) {
  ui = root; ringEl = document.getElementById('hold-ring'); dotEls = [...document.querySelectorAll('#armed-dots i')];
  ui.querySelector('.pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'x', 0, '<'].map((k) => `<button type="button" data-k="${k}" class="k${k === 'x' || k === '<' ? ' fn' : ''}" aria-label="${k === 'x' ? 'Close' : k === '<' ? 'Delete' : k}">${k === 'x' ? '✕' : k === '<' ? '⌫' : k}</button>`).join('');
  ui.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k) {
      const k = b.dataset.k;
      if (k === 'x') { if (pinMode !== 'verify') { pinMode = 'verify'; setView('panel'); } else closeUi(); }
      else if (k === '<') { pinBuf = pinBuf.slice(0, -1); renderDots(); }
      else pinDigit(k);
    } else if (b.dataset.act === 'resume') closeUi();
    else if (b.dataset.act === 'pin') { pinMode = 'new1'; pinBuf = ''; renderDots(); msg('Enter new 4-digit PIN'); setView('pin'); }
    else if (b.dataset.act === 'fs') { lockdown.toggleFullscreen(); setTimeout(syncPanel, 300); }
    else if (b.dataset.act === 'exit') { closeUi(); onExit(); }
  });
  $('#vol').addEventListener('input', (e) => { audio.setVolume(e.target.value / 100); });
  $('#vol').addEventListener('change', () => audio.play('start'));
  $('#mute').addEventListener('change', (e) => audio.setMuted(e.target.checked));
  $('#auto').addEventListener('change', (e) => store.set('auto', e.target.checked));
  // keyboard digits for desktop testing (only while the UI is open)
  document.addEventListener('keydown', (e) => { if (!uiOpen() || ui.hidden) return; if (/^\d$/.test(e.key) && $('.pin-view').hidden === false) pinDigit(e.key); else if (e.key === 'Backspace') { pinBuf = pinBuf.slice(0, -1); renderDots(); } });
  window.addEventListener('pointerdown', onDown, true);
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onCancel, true);
  checkPin('0000'); // seeds the hashed default PIN on first run
}
