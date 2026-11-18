// Bridge to an optional native wrapper (Android WebView kiosk). All calls are no-ops in a browser.
// Contract (see docs/ANDROID.md): the wrapper exposes `window.AndroidKiosk` with
//   exit()      – leave kiosk mode / finish the activity (called after the adult PIN succeeded)
//   onLock()    – web layer entered locked play mode        (optional)
//   onUnlock()  – web layer left locked play mode            (optional)
// and may call `window.ToddlerPlay.lock()` / `.unlock()` / `.isLocked()` from native code.
const bridge = () => (typeof window !== 'undefined' && window.AndroidKiosk) || null;
const call = (m) => { try { bridge()?.[m]?.(); } catch { /* ignore native errors */ } };
export const kiosk = {
  get native() { return !!bridge(); },
  exit() { call('exit'); window.dispatchEvent(new CustomEvent('kiosk:exit')); },
  onLock() { call('onLock'); },
  onUnlock() { call('onUnlock'); },
};
