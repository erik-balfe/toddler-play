// Shared SVG building blocks for the hand-made characters (original artwork, MIT).
export const INK = '#3b2a3f', WHITE = '#fff', PINK = '#ff9db1';
export const eye = (x, y, r = 7) => `<g class="eye" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.36}" fill="#fff"/></g>`;
export const eyes = (y, d = 22, r = 7, cx = 100) => eye(cx - d, y, r) + eye(cx + d, y, r);
export const cheeks = (y, d = 36, cx = 100) => `<ellipse cx="${cx - d}" cy="${y}" rx="9" ry="6" fill="${PINK}" opacity=".6"/><ellipse cx="${cx + d}" cy="${y}" rx="9" ry="6" fill="${PINK}" opacity=".6"/>`;
export const smile = (cx, y, w = 14, sw = 3) => `<path d="M${cx - w} ${y} Q${cx} ${y + w * 0.9} ${cx + w} ${y}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>`;
export const c = (x, y, r, f, x2 = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${x2}/>`;
export const e = (x, y, rx, ry, f, x2 = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${x2}/>`;
export const p = (d, f, x2 = '') => `<path d="${d}" fill="${f}" ${x2}/>`;
export const ln = (d, s, w = 3) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const whiskers = (y, cx = 100, d = 24) => ln(`M${cx - d} ${y} l-26 -6 M${cx - d} ${y + 5} l-26 4 M${cx + d} ${y} l26 -6 M${cx + d} ${y + 5} l26 4`, '#fff', 2.5);
export const spikes = (cx, cy, r, n, h, f, a0 = Math.PI, a1 = Math.PI * 2) => {
  let d = ''; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n), b = a + (a1 - a0) / n / 2;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)} L${(cx + Math.cos(b) * (r + h)).toFixed(1)} ${(cy + Math.sin(b) * (r + h)).toFixed(1)}`; }
  return p(d + 'Z', f);
};

