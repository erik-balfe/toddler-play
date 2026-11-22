// Animated demo hand (SVG). No Animation.finished (Chrome 83).
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SVG = `<svg viewBox="0 0 80 90" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path d="M28 78c-8-2-12-12-6-22l8-14c1-2 4-2 5 0l1 12 2-22c0-3 4-4 6-1l3 26 3-18c1-3 5-3 6 0l2 16 4-10c2-3 6-2 6 2l-2 22c-2 14-10 24-24 26-6 1-12 0-16-5z" fill="#ffd2b0" stroke="#c47a4a" stroke-width="2"/>
  <path d="M32 28c-1-10 1-20 6-24 3-2 6 0 6 5v22" fill="#ffd2b0" stroke="#c47a4a" stroke-width="2"/>
</g></svg>`;

let el, hideT;
export const hand = {
  init(node) { el = node; el.className = 'demo-hand'; el.innerHTML = SVG; el.hidden = true; el.setAttribute('aria-hidden', 'true'); },
  hide() {
    clearTimeout(hideT);
    if (!el) return;
    el.classList.remove('on');
    hideT = setTimeout(() => { if (el) el.hidden = true; }, 200);
  },
  _place(x, y, rot = 0) {
    el.hidden = false; el.classList.add('on');
    el.style.transform = `translate(${x}px,${y}px) rotate(${rot}deg)`;
  },
  _center(target) {
    const r = target.getBoundingClientRect();
    return { x: r.left + r.width * 0.55, y: r.top + r.height * 0.4, w: r.width, h: r.height };
  },
  point(target, ms = 1600) {
    if (!el || !target) return;
    const c = this._center(target);
    this._place(c.x, c.y, -20);
    if (REDUCED) { hideT = setTimeout(() => this.hide(), Math.min(ms, 600)); return; }
    try {
      el.animate(
        [{ transform: `translate(${c.x}px,${c.y + 18}px) rotate(-20deg) scale(.9)` },
         { transform: `translate(${c.x}px,${c.y}px) rotate(-20deg) scale(1)` },
         { transform: `translate(${c.x}px,${c.y + 10}px) rotate(-20deg) scale(.95)` },
         { transform: `translate(${c.x}px,${c.y}px) rotate(-20deg) scale(1)` }],
        { duration: ms, easing: 'ease-in-out' },
      );
    } catch {}
    hideT = setTimeout(() => this.hide(), ms);
  },
  drag(fromEl, toEl, ms = 1600) {
    if (!el || !fromEl || !toEl) return;
    const a = this._center(fromEl), b = this._center(toEl);
    this._place(a.x, a.y, -10);
    if (REDUCED) { this._place(b.x, b.y, -10); hideT = setTimeout(() => this.hide(), 500); return; }
    try {
      el.animate(
        [{ transform: `translate(${a.x}px,${a.y}px) rotate(-10deg)` },
         { transform: `translate(${a.x}px,${a.y - 12}px) rotate(-10deg)`, offset: 0.2 },
         { transform: `translate(${b.x}px,${b.y - 8}px) rotate(-10deg)`, offset: 0.8 },
         { transform: `translate(${b.x}px,${b.y}px) rotate(-10deg)` }],
        { duration: ms, easing: 'ease-in-out' },
      );
    } catch {}
    hideT = setTimeout(() => this.hide(), ms);
  },
  stroke(target, ms = 1800) {
    if (!el || !target) return;
    const r = target.getBoundingClientRect();
    const y = r.top + r.height * 0.38;
    const x1 = r.left + r.width * 0.25, x2 = r.left + r.width * 0.75;
    this._place(x1, y, -30);
    if (REDUCED) { hideT = setTimeout(() => this.hide(), 500); return; }
    try {
      el.animate(
        [{ transform: `translate(${x1}px,${y}px) rotate(-30deg)` },
         { transform: `translate(${x2}px,${y}px) rotate(-20deg)` },
         { transform: `translate(${x1}px,${y}px) rotate(-30deg)` },
         { transform: `translate(${x2}px,${y}px) rotate(-20deg)` }],
        { duration: ms, easing: 'ease-in-out' },
      );
    } catch {}
    hideT = setTimeout(() => this.hide(), ms);
  },
};
