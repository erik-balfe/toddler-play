// Tiny localStorage wrapper (falls back to memory when storage is blocked).
const mem = new Map();
const P = 'tp.';
export const store = {
  get(k, d) { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch { return mem.has(k) ? mem.get(k) : d; } },
  set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { mem.set(k, v); } },
};
