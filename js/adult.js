// Parental gate (the standard kids-app pattern):
//   1. A small, low-contrast lock icon in the top-right corner. Press and HOLD it for 3 s while a ring fills.
//      Releasing early cancels; a plain tap does nothing.
//   2. A gate asks a randomised multiplication question (e.g. "To exit, solve: 7 × 8"), answered on an on-screen
//      number pad. A wrong answer gives a new question; 3 wrong answers return to play.
//   3. The parent panel opens. There is no PIN to remember or forget.
import { store } from './storage.js';
import { audio } from './audio.js';
import { lockdown } from './lockdown.js';
import { kiosk } from './kiosk.js';
import { stage } from './stage.js';
import { t, applyI18n } from './i18n.js';
import { learn } from './learn.js';

export const HOLD_MS = 3000, MAX_DRIFT = 24, MAX_WRONG = 3;

const body = () => document.body;
let ui, lockEl, holdTimer, holdId = null, holdStart = null;

// ---------- hold-to-open ----------
function cancelHold() {
  clearTimeout(holdTimer); holdTimer = null; holdId = null; holdStart = null;
  lockEl.classList.remove('holding');
  if (body().dataset.adult === 'hold') body().dataset.adult = '';
}
function onLockDown(e) {
  e.stopPropagation(); e.preventDefault();
  if (body().dataset.adult === 'gate' || body().dataset.adult === 'panel') return;
  if (document.getElementById('start')?.classList.contains('show')) return;
  if (holdId !== null || !e.isPrimary) return;             // only a single finger can start the hold
  holdId = e.pointerId; holdStart = { x: e.clientX, y: e.clientY };
  lockEl.setPointerCapture?.(e.pointerId);
  lockEl.classList.add('holding'); body().dataset.adult = 'hold';
  holdTimer = setTimeout(() => { cancelHold(); openGate(); }, HOLD_MS);
}
function onAnyDown(e) { if (!lockEl.contains(e.target) && holdId !== null) cancelHold(); }   // a second finger anywhere cancels
function onMove(e) { if (holdId === e.pointerId && holdStart && Math.hypot(e.clientX - holdStart.x, e.clientY - holdStart.y) > MAX_DRIFT) cancelHold(); }
function onUp(e) { if (holdId === e.pointerId) cancelHold(); }

// ---------- gate ----------
let a = 0, b = 0, entry = '', wrong = 0, idleTimer;
const $ = (s) => ui.querySelector(s);
const uiOpen = () => body().dataset.adult === 'gate' || body().dataset.adult === 'panel';
function bump() { clearTimeout(idleTimer); idleTimer = setTimeout(closeUi, 60000); }
function setView(v) {
  ui.hidden = false; body().dataset.adult = v;
  $('.gate-view').hidden = v !== 'gate'; $('.panel-view').hidden = v !== 'panel';
  lockdown.allowKeys = true; bump();
  if (v === 'panel') syncPanel();
}
export function closeUi() {
  clearTimeout(idleTimer); ui.hidden = true; body().dataset.adult = ''; entry = ''; wrong = 0; lockdown.allowKeys = false; stage.touch();
}
function newQuestion() {
  const prev = `${a}x${b}`;
  do { a = 6 + Math.floor(Math.random() * 4); b = 6 + Math.floor(Math.random() * 4); } while (`${a}x${b}` === prev || a === b);
  entry = ''; showEntry(); $('.q').textContent = `${a} × ${b}`;
}
function showEntry() { $('.answer').textContent = entry || '\u00a0'; }
function msg(text, bad) { const m = $('.msg'); m.textContent = text || ''; m.classList.toggle('bad', !!bad); }
export function openGate() { wrong = 0; msg(''); newQuestion(); setView('gate'); }
function submit() {
  if (!entry) return;
  if (+entry === a * b) { setView('panel'); return; }
  wrong++; shake();
  if (wrong >= MAX_WRONG) { msg(t('tooMany'), true); setTimeout(closeUi, 700); return; }
  msg(t('wrong'), true); newQuestion();
}
function shake() { $('.answer').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(10px)' }, { transform: 'translateX(-6px)' }, { transform: 'none' }], { duration: 300 }); }
function toast(text) { const el = $('.toast'); el.textContent = text; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 2000); }
function syncPanel() {
  $('#vol').value = Math.round(audio.volume * 100); $('#mute').checked = audio.muted; $('#auto').checked = store.get('auto', true);
  const vo = $('#voiceOff'); if (vo) vo.checked = audio.voiceOff;
  const lb = $('#labels'); if (lb) lb.checked = !!store.get('labels', false);
  const ph = $('#photos'); if (ph) ph.checked = store.get('photos', true);
  const sm = $('#sessionMin'); if (sm) sm.value = String(store.get('sessionMin', 8));
  const fs = $('[data-act=fs]'); fs.hidden = !lockdown.fsSupported || kiosk.native; fs.textContent = lockdown.isFullscreen ? t('fsOff') : t('fsOn');
  $('[data-act=owner]').hidden = !kiosk.isDeviceOwner();
}

export function initAdult(root, { onExit }) {
  ui = root; lockEl = document.getElementById('lock');
  applyI18n(document);
  lockEl.setAttribute('aria-label', t('lockHint'));
  $('.pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, '<', 0, 'ok'].map((k) => `<button type="button" data-k="${k}" class="k${k === '<' || k === 'ok' ? ' fn' : ''}" aria-label="${k === '<' ? t('del') : k === 'ok' ? t('ok') : k}">${k === '<' ? '⌫' : k === 'ok' ? '✓' : k}</button>`).join('');
  ui.addEventListener('click', (e) => {
    const btn = e.target.closest('button'); if (!btn) return; bump();
    const k = btn.dataset.k;
    if (k !== undefined) {
      if (k === 'x') closeUi();
      else if (k === '<') { entry = entry.slice(0, -1); showEntry(); }
      else if (k === 'ok') submit();
      else if (entry.length < 3) { entry += k; showEntry(); }
    } else if (btn.dataset.act === 'resume') closeUi();
    else if (btn.dataset.act === 'fs') { lockdown.toggleFullscreen(); setTimeout(syncPanel, 300); }
    else if (btn.dataset.act === 'owner') { // two taps within 5 s (WebView has no confirm() dialog)
      if (btn.dataset.armed) { delete btn.dataset.armed; kiosk.clearDeviceOwner(); toast(t('ownerRemoved')); setTimeout(syncPanel, 400); }
      else { btn.dataset.armed = '1'; toast(t('removeOwnerAsk')); setTimeout(() => delete btn.dataset.armed, 5000); } }
    else if (btn.dataset.act === 'resetLearn') { learn.resetProgress(); toast(t('progressReset')); }
    else if (btn.dataset.act === 'exit') { closeUi(); onExit(); }
  });
  $('#vol').addEventListener('input', (e) => { audio.setVolume(e.target.value / 100); });
  $('#vol').addEventListener('change', () => audio.play('start'));
  $('#mute').addEventListener('change', (e) => audio.setMuted(e.target.checked));
  $('#auto').addEventListener('change', (e) => store.set('auto', e.target.checked));
  const vo = $('#voiceOff'); if (vo) vo.addEventListener('change', (e) => audio.setVoiceOff(e.target.checked));
  const lb = $('#labels'); if (lb) lb.addEventListener('change', (e) => store.set('labels', e.target.checked));
  const ph = $('#photos'); if (ph) ph.addEventListener('change', (e) => store.set('photos', e.target.checked));
  const sm = $('#sessionMin'); if (sm) sm.addEventListener('change', (e) => store.set('sessionMin', parseInt(e.target.value, 10) || 0));
  // desktop convenience while the gate is open
  document.addEventListener('keydown', (e) => {
    if (body().dataset.adult !== 'gate') return;
    if (/^\d$/.test(e.key) && entry.length < 3) { entry += e.key; showEntry(); } else if (e.key === 'Backspace') { entry = entry.slice(0, -1); showEntry(); } else if (e.key === 'Enter') submit();
  });
  lockEl.addEventListener('pointerdown', onLockDown);
  window.addEventListener('pointerdown', onAnyDown, true);
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onUp, true);
  lockEl.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelHold(); });
}
