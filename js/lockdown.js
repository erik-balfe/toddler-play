// Web-layer lockdown. Everything here is best-effort in a browser tab; a native wrapper
// (Android kiosk / Guided Access / Screen Pinning) is what makes it airtight — see docs/ANDROID.md.
import { kiosk } from './kiosk.js';

const TRAP_ENTRIES = 3;
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const fsSupported = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const standalone = () => matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const allowTouch = (t) => t instanceof Element && !!t.closest('.allow-touch');

export const lockdown = {
  active: false, depth: 0, wake: null, fsOptOut: false, allowKeys: false,

  // --- always-on guards (harmless even when unlocked: this is a kids' toy) ---
  installStatic() {
    const stop = (e) => { if (e.cancelable) e.preventDefault(); };
    for (const t of ['contextmenu', 'selectstart', 'dragstart', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend', 'copy', 'cut']) document.addEventListener(t, stop, { passive: false });
    // no scroll / pull-to-refresh / pinch: block touchmove everywhere except opt-in controls (sliders)
    document.addEventListener('touchmove', (e) => { if (!allowTouch(e.target)) stop(e); }, { passive: false });
    document.addEventListener('touchstart', (e) => { if (e.touches.length > 1 && !allowTouch(e.target)) stop(e); }, { passive: false });
    document.addEventListener('wheel', (e) => { if (e.ctrlKey || !allowTouch(e.target)) stop(e); }, { passive: false });
    // nothing is a link, but make sure no navigation can be triggered anyway
    document.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('a,[href]')) stop(e); }, true);
    window.open = () => null;
    document.addEventListener('keydown', (e) => { if (this.active && !this.allowKeys) { stop(e); e.stopPropagation(); } }, true);
    document.addEventListener('keyup', (e) => { if (this.active && !this.allowKeys) stop(e); }, true);
    window.addEventListener('beforeunload', (e) => { if (this.active) { e.preventDefault(); e.returnValue = ''; return ''; } });
    window.addEventListener('popstate', () => { if (this.active) this.pushTrap(1); });
    window.addEventListener('hashchange', () => { if (this.active && location.hash) history.replaceState(history.state, '', location.pathname + location.search); });
    document.addEventListener('fullscreenchange', () => this.onFs());
    document.addEventListener('webkitfullscreenchange', () => this.onFs());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && this.active) this.acquireWake(); });
    document.addEventListener('pointerup', () => this.ensureFullscreen(), true); // a tap is a valid user activation
  },

  pushTrap(n) { try { for (let i = 0; i < n; i++) { history.pushState({ tp: ++this.depth }, '', location.href); } } catch { /* ignore */ } },

  enable() {
    this.active = true; this.fsOptOut = false;
    this.pushTrap(TRAP_ENTRIES);
    this.requestFullscreen();
    this.acquireWake();
    try { navigator.keyboard?.lock?.(['Escape']); } catch { /* ignore */ }
    document.body.dataset.locked = '1';
    kiosk.onLock();
  },
  disable() {
    this.active = false;
    document.body.dataset.locked = '0';
    this.exitFullscreen(); this.releaseWake();
    try { navigator.keyboard?.unlock?.(); } catch { /* ignore */ }
    // undo our history entries so a single "back" leaves the page as normal
    const n = this.depth; this.depth = 0;
    if (n) setTimeout(() => { try { history.go(-n); } catch { /* ignore */ } }, 0);
    kiosk.onUnlock();
  },

  // --- fullscreen ---
  requestFullscreen() {
    if (!fsSupported() || fsEl() || standalone()) return;
    const el = document.documentElement;
    try { const r = (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el, { navigationUI: 'hide' }); r?.catch?.(() => {}); } catch { /* ignore */ }
  },
  exitFullscreen() { try { if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); } catch { /* ignore */ } },
  ensureFullscreen() { if (this.active && !this.fsOptOut) this.requestFullscreen(); },
  toggleFullscreen() {
    if (fsEl()) { this.fsOptOut = true; this.exitFullscreen(); } else { this.fsOptOut = false; this.requestFullscreen(); }
  },
  onFs() { document.body.dataset.fs = fsEl() ? '1' : '0'; },
  get isFullscreen() { return !!fsEl() || standalone(); },
  get fsSupported() { return fsSupported(); },

  // --- keep the screen on ---
  async acquireWake() {
    try { if ('wakeLock' in navigator && !this.wake) { this.wake = await navigator.wakeLock.request('screen'); this.wake.addEventListener('release', () => { this.wake = null; }); } } catch { /* ignore */ }
  },
  releaseWake() { try { this.wake?.release(); } catch { /* ignore */ } this.wake = null; },
};
