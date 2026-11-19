// Scenery for the newer scenes (original SVG artwork, MIT — see ASSETS.md).
import { INK, eye, c, e, p, ln } from './kit.js';

const star4 = (cx, cy, R, r, f) => p(`M${cx} ${cy - R} Q${cx + r} ${cy - r} ${cx + R} ${cy} Q${cx + r} ${cy + r} ${cx} ${cy + R} Q${cx - r} ${cy + r} ${cx - R} ${cy} Q${cx - r} ${cy - r} ${cx} ${cy - R}Z`, f);
const arm = (a, len, col, w) => ln(`M100 100 L${(100 + Math.cos(a) * len).toFixed(1)} ${(100 + Math.sin(a) * len).toFixed(1)}`, col, w);

export const MORE_PROPS = {
  igloo: [p('M16 176 a84 84 0 0 1 168 0Z', '#eef7ff') + ln('M30 140 h140 M44 108 h112 M70 80 h60 M100 176 v-24 M70 176 v-36 M130 176 v-36 M100 140 v-32 M70 140 v-32 M130 140 v-32', '#c3dcf0', 4) +
    p('M70 176 a30 38 0 0 1 60 0Z', '#4d6f99') + p('M80 176 a20 26 0 0 1 40 0Z', '#2f4a6f') + e(100, 178, 90, 8, '#d6e8f7', 'opacity=".9"')],
  iceberg: [p('M10 186 L66 74 L98 116 L132 44 L190 186Z', '#e3f5ff') + p('M132 44 L190 186 L118 186 L124 110Z', '#bfe1f5') + p('M66 74 L98 116 L84 186 L40 186Z', '#cfeaf9') + ln('M10 186 q20 -10 40 0 t40 0 t40 0 t40 0 t20 0', '#fff', 6)],
  snowman: [e(100, 150, 46, 40, '#fff') + c(100, 84, 32, '#fff') + e(100, 150, 46, 40, '#dfeaf7', 'opacity="0"') + c(88, 78, 4, INK) + c(112, 78, 4, INK) + p('M100 86 l30 6 l-30 6Z', '#ff8f1f') + ln('M88 100 q12 8 24 0', INK, 3) +
    p('M68 108 q32 14 64 0 l-4 14 q-28 12 -56 0Z', '#e84a5f') + c(100, 140, 5, INK) + c(100, 158, 5, INK) + p('M76 60 h48 l-6 -34 h-36Z', '#3b3a4a') + e(100, 60, 34, 7, '#3b3a4a') + ln('M58 130 l-26 -16 M142 130 l26 -16', '#7a5230', 6) + e(78, 98, 7, 4.5, '#ff9db1', 'opacity=".6"') + e(122, 98, 7, 4.5, '#ff9db1', 'opacity=".6"')],
  snowpine: [p('M92 150 h16 v40 h-16Z', '#8a5a36') + p('M100 10 L150 80 H50Z', '#2f8f63') + p('M100 50 L164 130 H36Z', '#37a070') + p('M100 90 L176 170 H24Z', '#2f8f63') +
    p('M100 10 L124 44 q-12 6 -24 -2 q-12 8 -24 2Z', '#fff') + p('M100 50 L130 90 q-14 8 -30 -2 q-16 10 -30 2Z', '#fff') + p('M100 90 L152 150 q-24 10 -52 -2 q-28 12 -52 2Z', '#fff')],
  palm: [ln('M96 190 q-10 -50 6 -110', '#8a5a36', 16) + ln('M92 160 l14 -2 M94 130 l14 -2 M98 104 l12 -2', '#6d4426', 4) +
    [[-170, 70], [-130, 78], [-90, 70], [-50, 78], [-10, 70], [-210, 60]].map(([a, l]) => { const r = a * Math.PI / 180, x = 102 + Math.cos(r) * l, y = 78 + Math.sin(r) * l * 0.6; return p(`M102 78 Q${(102 + x) / 2} ${y - 36} ${x} ${y + 12} Q${(102 + x) / 2} ${y - 6} 102 78Z`, '#3fb15c'); }).join('') +
    c(96, 84, 9, '#7a4a28') + c(110, 88, 9, '#8a5a36')],
  bigleaf: [p('M100 196 Q20 120 40 20 Q100 70 100 196Z', '#35b86a') + p('M100 196 Q180 120 160 20 Q100 70 100 196Z', '#2da05c') + p('M100 196 Q96 100 100 8 Q130 90 100 196Z', '#4fcf80') + ln('M100 196 V40 M100 150 l-30 -40 M100 150 l30 -40 M100 110 l-22 -34 M100 110 l22 -34', '#1f8247', 4)],
  lilypad: [p('M100 150 m-84 0 a84 36 0 1 0 168 0 a84 36 0 1 0 -168 0Z', '#3fb868') + p('M100 150 L170 126 A84 36 0 0 1 100 150Z', '#bfe6ff', 'opacity="0"') + ln('M100 150 L40 132 M100 150 L160 132 M100 150 V184', '#2e9a54', 3) +
    [0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; return e(100 + Math.cos(a) * 20, 108 + Math.sin(a) * 12, 12, 24, '#ff9dc1', `transform="rotate(${(a * 180) / Math.PI + 90} ${100 + Math.cos(a) * 20} ${108 + Math.sin(a) * 12})"`); }).join('') + c(100, 106, 11, '#ffd23f')],
  reed: [ln('M60 200 q-6 -80 4 -150 M100 200 q4 -90 -4 -170 M140 200 q6 -70 -2 -130', '#4aa05a', 7) + e(64, 52, 9, 28, '#8a5a36') + e(96, 36, 9, 30, '#7a4a28') + e(138, 74, 8, 24, '#8a5a36') + ln('M46 200 q-20 -60 -30 -70 M154 200 q24 -50 34 -60', '#5cb86a', 6)],
  moon: [p('M130 14 a88 88 0 1 0 56 130 a70 70 0 1 1 -56 -130Z', '#ffe9a6') + e(70, 110, 7, 3.5, INK, 'opacity="0"') + ln('M56 98 q8 6 16 0', INK, 4) + e(52, 118, 9, 6, '#ffb3a0', 'opacity=".6"') + ln('M60 130 q10 8 20 0', INK, 3.5) + c(74, 60, 6, '#f5d57a') + c(100, 160, 8, '#f5d57a')],
  house: [p('M30 180 V96 h140 V180Z', '#f4d6a8') + p('M18 100 L100 36 L182 100Z', '#c4553d') + p('M140 70 V40 h20 V84Z', '#8f3a29') + `<rect x="46" y="116" width="34" height="30" rx="4" fill="#ffe27a"/><rect x="120" y="116" width="34" height="30" rx="4" fill="#ffe27a"/>` + ln('M63 116 v30 M46 131 h34 M137 116 v30 M120 131 h34', '#a8782e', 3) + p('M88 180 v-40 a12 12 0 0 1 24 0 v40Z', '#7a4a28')],
  mountain: [p('M0 190 L70 50 L110 110 L140 70 L200 190Z', '#8fa6c9') + p('M70 50 L90 84 L76 78 L66 90 L52 78Z', '#fff') + p('M140 70 L152 90 L142 86 L134 94Z', '#fff') + p('M110 110 L140 70 L200 190 L120 190Z', '#7b92b8')],
  zzz: [ln('M40 70 h40 l-40 44 h40', '#fff', 11) + ln('M100 36 h30 l-30 32 h30', '#fff', 9) + ln('M146 16 h22 l-22 24 h22', '#fff', 7)],
  snowflake: [[0, 1, 2, 3, 4, 5].map((i) => arm((i / 6) * Math.PI * 2, 78, '#e4f4ff', 9)).join('') + [0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return ln(`M${100 + Math.cos(a) * 46} ${100 + Math.sin(a) * 46} l${Math.cos(a + 0.9) * 18} ${Math.sin(a + 0.9) * 18} M${100 + Math.cos(a) * 46} ${100 + Math.sin(a) * 46} l${Math.cos(a - 0.9) * 18} ${Math.sin(a - 0.9) * 18}`, '#e4f4ff', 6); }).join('') + c(100, 100, 10, '#fff')],
  hotair: [p('M100 14 C30 14 20 100 70 128 L130 128 C180 100 170 14 100 14Z', '#ff6b6b') + p('M100 14 C70 30 66 100 84 128 L116 128 C134 100 130 30 100 14Z', '#ffd23f') + p('M100 14 C88 40 88 100 94 128 L106 128 C112 100 112 40 100 14Z', '#4aa8ff') +
    ln('M72 128 L88 164 M128 128 L112 164', '#7a4a28', 4) + `<rect x="80" y="162" width="40" height="26" rx="5" fill="#a8782e"/>`],
  sparkle: [star4(100, 100, 90, 14, '#fff6b8') + star4(100, 100, 56, 10, '#ffe066')],
};

export const MORE_ICONS = {
  arctic: `<path d="M10 80 L40 30 L58 54 L74 20 L92 80Z" fill="#fff"/><path d="M74 20 L92 80 L66 80Z" fill="#bfe1f5"/>`,
  jungle: `<path d="M50 90 Q10 60 20 14 Q50 34 50 90Z" fill="#35b86a"/><path d="M50 90 Q90 60 80 14 Q50 34 50 90Z" fill="#2da05c"/><path d="M50 90 Q46 50 50 8 Q66 46 50 90Z" fill="#4fcf80"/>`,
  pond: `<ellipse cx="50" cy="66" rx="40" ry="18" fill="#3fb868"/><circle cx="50" cy="56" r="10" fill="#ff9dc1"/><circle cx="50" cy="56" r="5" fill="#ffd23f"/>`,
  sky: `<path d="M20 70 q-16 0 -14 -16 q2 -14 18 -12 q4 -22 28 -20 q18 2 20 18 q18 -4 20 14 q2 16 -16 16Z" fill="#fff"/><circle cx="76" cy="26" r="12" fill="#ffd23f"/>`,
  night: `<path d="M64 10 a40 40 0 1 0 28 62 a32 32 0 1 1 -28 -62Z" fill="#ffe9a6"/><circle cx="80" cy="24" r="3" fill="#fff"/><circle cx="90" cy="48" r="2.4" fill="#fff"/>`,
};
