import { stage } from './stage.js';
import { SCENES } from './scenes.js';
import { audio } from './audio.js';
import { lockdown } from './lockdown.js';
import { initAdult } from './adult.js';
import { kiosk } from './kiosk.js';
import { learn } from './learn.js';

const $ = (id) => document.getElementById(id);
const startEl = $('start');

lockdown.installStatic();
stage.fxLayer = $('fx');
stage.init($('stage'));
initAdult($('adult'), { onExit: unlockAndExit });
learn.init({ root: $('app'), hub: $('hub'), path: $('path'), track: $('path-track'), task: $('task'), stage: $('task-stage'), hud: $('hud'), more: $('ask-more'), rest: $('ask-rest'), hand: $('hand') });

function showStart() { startEl.hidden = false; requestAnimationFrame(() => startEl.classList.add('show')); }
function start() {
  if (!startEl.classList.contains('show')) return;
  audio.unlock(); audio.play('start');
  lockdown.enable();
  startEl.classList.remove('show'); setTimeout(() => { startEl.hidden = true; }, 350);
  learn.showHub();
  audio.speak('hi', { role: 'nav' });
  stage.touch();
}
function unlockAndExit() {
  lockdown.disable();
  kiosk.exit();
  audio.suspend();
  audio.stopSpeech();
  document.body.dataset.mode = 'start';
  $('hub').hidden = true; $('path').hidden = true; $('task').hidden = true; $('hud').hidden = true;
  $('ask-more').hidden = true; $('ask-rest').hidden = true; $('celebrate').hidden = true;
  showStart();
}
startEl.addEventListener('pointerup', (e) => { e.preventDefault(); start(); });
startEl.addEventListener('click', () => start()); // iOS Safari treats click/touchend (not pointerdown) as the audio-unlocking gesture
for (const t of ['touchend', 'click']) document.addEventListener(t, () => { if (audio.ctx && audio.ctx.state !== 'running') audio.unlock(); }, { passive: true, capture: true });
showStart();

// ---- taps, drags & swipes (one delegated handler for everything on stage; the stage tells taps from drags) ----
let swipe = null;
const blocked = () => startEl.classList.contains('show') || ['gate', 'panel'].includes(document.body.dataset.adult) || ['hub', 'path', 'task'].includes(document.body.dataset.mode);
document.addEventListener('pointerdown', (e) => {
  if (blocked()) return;
  const t = e.target;
  if (t.closest?.('#next, #lock')) return;
  if (e.isPrimary && !t.closest?.('.actor')) swipe = { x: e.clientX, y: e.clientY, t: performance.now() };
  audio.unlock(); // re-assert audio on every tap (iOS can suspend it)
  stage.onDown(e);
}, { passive: true });
document.addEventListener('pointermove', (e) => { if (!blocked()) stage.onMove(e); }, { passive: true });
document.addEventListener('pointerup', (e) => {
  stage.onUp(e);
  if (!swipe || !e.isPrimary) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, dt = performance.now() - swipe.t; swipe = null;
  if (Math.abs(dx) > Math.max(90, innerWidth * 0.28) && Math.abs(dy) < Math.abs(dx) * 0.5 && dt < 700) stage.go(dx < 0 ? 1 : -1);
}, { passive: true });
document.addEventListener('pointercancel', (e) => { stage.onCancel(e); swipe = null; });
$('next').addEventListener('pointerdown', (e) => {
  e.stopPropagation(); if (['gate', 'panel'].includes(document.body.dataset.adult) || startEl.classList.contains('show')) return;
  audio.unlock(); stage.go(1);
});

document.addEventListener('visibilitychange', () => { document.visibilityState === 'hidden' ? audio.suspend() : audio.resume(); });

// Public hook for native wrappers (see docs/ANDROID.md)
window.ToddlerPlay = { version: '0.4.1', lock: () => start(), unlock: () => { lockdown.disable(); showStart(); }, isLocked: () => lockdown.active, audio };
if (new URLSearchParams(location.search).has('debug')) window.__tp = { audio, stage, lockdown, scenes: SCENES, learn };

if (!window.AndroidKiosk && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
