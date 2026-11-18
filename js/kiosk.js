// Bridge to the native Android wrapper (see docs/ANDROID.md). Every call is a safe no-op in a plain browser.
// The wrapper exposes `window.AndroidKiosk` (addJavascriptInterface) with:
//   onLock()              play started  -> startLockTask()
//   onUnlock()            play ended    -> stopLockTask()
//   exit()                parent chose "Unlock & exit" (after the gate) -> stopLockTask(), finish()
//   isDeviceOwner()       boolean: full kiosk mode available
//   clearDeviceOwner()    parent chose "Remove kiosk" (after the gate)
const bridge = () => (typeof window !== 'undefined' && window.AndroidKiosk) || null;
const call = (m, fallback) => { try { const f = bridge()?.[m]; return f ? f.call(bridge()) : fallback; } catch { return fallback; } };
export const kiosk = {
  get native() { return !!bridge(); },
  exit() { call('exit'); window.dispatchEvent(new CustomEvent('kiosk:exit')); },
  onLock() { call('onLock'); },
  onUnlock() { call('onUnlock'); },
  isDeviceOwner() { return call('isDeviceOwner', false) === true; },
  clearDeviceOwner() { call('clearDeviceOwner'); },
};
