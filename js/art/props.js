// Scenery and toys (original SVG artwork, CC0 — see ASSETS.md).
import { MORE_PROPS, MORE_ICONS } from './props2.js';
const INK = '#3b2a3f';
const c = (x, y, r, f, x2 = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${x2}/>`;
const e = (x, y, rx, ry, f, x2 = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${x2}/>`;
const p = (d, f, x2 = '') => `<path d="${d}" fill="${f}" ${x2}/>`;
const ln = (d, s, w = 3) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const eye = (x, y, r = 6) => `<g class="eye" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.36}" fill="#fff"/></g>`;

const ray = (n, r1, r2, w) => [...Array(n)].map((_, i) => { const a = (i / n) * Math.PI * 2; return ln(`M${100 + Math.cos(a) * r1} ${100 + Math.sin(a) * r1} L${100 + Math.cos(a) * r2} ${100 + Math.sin(a) * r2}`, '#ffb703', w); }).join('');
const star5 = (cx, cy, R, r, f) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r : R; d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`; } return p(d + 'Z', f, 'stroke-linejoin="round" stroke="' + f + '" stroke-width="8"'); };

export const PROPS = {
  sun: [`<g class="spin">${ray(12, 62, 92, 10)}</g>` + c(100, 100, 52, '#ffd23f') + eye(82, 94, 6) + eye(118, 94, 6) + ln('M82 114 Q100 132 118 114', INK, 4) + e(70, 112, 8, 5, '#ff9db1', 'opacity=".6"') + e(130, 112, 8, 5, '#ff9db1', 'opacity=".6"')],
  cloud: [p('M40 140 q-30 0 -30 -26 q0 -24 28 -24 q6 -34 44 -34 q30 0 40 24 q10 -10 28 -6 q30 6 30 38 q0 28 -30 28Z', '#fff') + eye(80, 108, 5.5) + eye(120, 108, 5.5) + ln('M88 122 Q100 134 112 122', INK, 3.5) + e(66, 120, 7, 4.5, '#ffb3c7', 'opacity=".7"') + e(134, 120, 7, 4.5, '#ffb3c7', 'opacity=".7"'), '0 0 200 160'],
  flower: [ln('M100 110 V190 M100 160 q-30 -6 -34 -30 q26 4 34 30', '#3fa34d', 8) + p('M100 160 q30 -6 34 -30 q-26 4 -34 30', '#56c166') + [0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return e(100 + Math.cos(a) * 32, 80 + Math.sin(a) * 32, 22, 22, '#ff7aa8'); }).join('') + c(100, 80, 22, '#ffd23f') + eye(92, 78, 3.5) + eye(108, 78, 3.5) + ln('M92 90 q8 6 16 0', INK, 2.5)],
  tractor: [c(150, 150, 36, '#2f2f3a') + c(150, 150, 18, '#ffd23f') + c(52, 164, 22, '#2f2f3a') + c(52, 164, 10, '#ffd23f') + p('M20 150 V90 h50 l10 -30 h50 V150Z', '#e84a3a') + p('M80 70 h40 v36 h-50Z', '#cfeaff') + p('M60 72 h14 v34 h-14Z', '#cfeaff', 'opacity=".0"') + ln('M120 50 v-24', INK, 5) + e(24, 120, 8, 12, '#ffd23f') + ln('M126 150 h30', INK, 0), '0 0 200 200'],
  tree: [p('M92 120 h16 v70 h-16Z', '#8a5a36') + c(100, 80, 56, '#4cb86a') + c(62, 100, 36, '#58c777') + c(138, 100, 36, '#58c777') + c(84, 60, 12, '#e63946') + c(120, 90, 12, '#e63946') + c(70, 100, 10, '#e63946')],
  pine: [p('M92 150 h16 v40 h-16Z', '#8a5a36') + p('M100 10 L150 80 H50Z', '#2f9e5b') + p('M100 50 L164 130 H36Z', '#37b068') + p('M100 90 L176 170 H24Z', '#2f9e5b')],
  mushroom: [p('M80 120 h40 v54 q-20 12 -40 0Z', '#fff3e0') + p('M20 124 q0 -86 80 -90 q80 4 80 90Z', '#e63946') + c(60, 90, 14, '#fff') + c(110, 66, 12, '#fff') + c(140, 100, 14, '#fff') + eye(88, 148, 5) + eye(112, 148, 5) + ln('M92 160 q8 6 16 0', INK, 2.5)],
  balloon: [ln('M100 140 q-14 20 0 34 q14 14 0 24', '#8a8a96', 3) + p('M100 142 l-9 12 h18Z', '#e63946') + e(100, 76, 54, 66, '#ff5d73') + e(80, 52, 12, 20, '#fff', 'opacity=".4" transform="rotate(20 80 52)"')],
  bubble: [c(100, 100, 80, 'rgba(180,230,255,.35)', 'stroke="#fff" stroke-width="6" stroke-opacity=".8"') + e(70, 70, 14, 22, '#fff', 'opacity=".7" transform="rotate(35 70 70)"')],
  star: [star5(100, 104, 80, 36, '#ffd23f') + eye(84, 100, 6) + eye(116, 100, 6) + ln('M88 118 Q100 130 112 118', INK, 3.5)],
  heart: [p('M100 176 C20 120 10 60 56 42 C80 34 96 48 100 62 C104 48 120 34 144 42 C190 60 180 120 100 176Z', '#ff6b8b') + e(60, 66, 12, 18, '#fff', 'opacity=".45" transform="rotate(30 60 66)"')],
  rainbow: [['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'].map((col, i) => ln(`M${14 + i * 12} 140 a${86 - i * 12} ${86 - i * 12} 0 0 1 ${172 - i * 24} 0`, col, 13)).join(''), '0 0 200 150'],
  barn: [p('M20 190 V84 L100 20 L180 84 V190Z', '#d9453a') + p('M10 90 L100 14 L190 90 L180 96 L100 30 L20 96Z', '#8f2a24') + p('M64 190 V116 h72 V190Z', '#fff3e0') + ln('M64 116 L136 190 M136 116 L64 190', '#d9453a', 6) + c(100, 66, 12, '#fff3e0')],
  fence: [[10, 50, 90, 130, 170].map((x) => p(`M${x - 11} 190 V70 L${x} 56 L${x + 11} 70 V190Z`, '#fff3e0')).join('') + p('M0 100 h200 v18 h-200Z M0 152 h200 v18 h-200Z', '#f0dcc0'), '0 0 200 200'],
  seaweed: [ln('M60 200 q-30 -40 0 -80 q30 -40 0 -80', '#2fa86b', 14) + ln('M110 200 q30 -50 0 -90 q-30 -30 0 -70', '#3fbf80', 12) + ln('M150 200 q-20 -30 0 -60', '#2fa86b', 10)],
  coral: [ln('M100 200 V100 M100 150 q-40 -10 -44 -60 M100 130 q40 -10 44 -60 M56 90 q-10 -20 0 -40 M144 70 q10 -20 0 -40', '#ff6f91', 14) + c(56, 48, 10, '#ff9db1') + c(144, 28, 10, '#ff9db1') + c(100, 96, 11, '#ff9db1')],
  acacia: [p('M92 100 h16 v90 h-16Z', '#7a5230') + e(100, 70, 96, 30, '#5fae48') + e(60, 56, 44, 18, '#6fc055') + e(140, 56, 44, 18, '#6fc055')],
};
Object.assign(PROPS, MORE_PROPS);
export const propSVG = (name, extraClass = '') => {
  const [body, vb] = PROPS[name];
  return `<svg class="${extraClass}" viewBox="${vb || '0 0 200 200'}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" draggable="false">${body}</svg>`;
};

// Scene icons for the "next" button (simple round pictograms, no text).
export const SCENE_ICONS = {
  farm: `<rect x="22" y="40" width="56" height="42" fill="#e84a3a"/><path d="M14 44 L50 14 L86 44Z" fill="#8f2a24"/><rect x="40" y="56" width="20" height="26" fill="#fff3e0"/>`,
  forest: `<rect x="46" y="62" width="8" height="24" fill="#8a5a36"/><path d="M50 12 L74 44 H26Z M50 30 L80 66 H20Z" fill="#2f9e5b"/>`,
  ocean: `<path d="M8 64 q14 -16 28 0 t28 0 t28 0 v22 h-84Z" fill="#fff" opacity=".9"/><path d="M8 44 q14 -16 28 0 t28 0 t28 0" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`,
  garden: `<circle cx="50" cy="42" r="16" fill="#ffd23f"/>${[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return `<circle cx="${50 + Math.cos(a) * 20}" cy="${42 + Math.sin(a) * 20}" r="11" fill="#ff7aa8"/>`; }).join('')}<rect x="47" y="64" width="6" height="22" fill="#3fa34d"/>`,
  safari: `<circle cx="50" cy="40" r="26" fill="#ffd23f"/><path d="M0 74 q50 -30 100 0 v26 h-100Z" fill="#c9661a"/>`,
};
Object.assign(SCENE_ICONS, MORE_ICONS);
