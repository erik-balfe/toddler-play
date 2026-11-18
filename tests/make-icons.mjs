// Renders PNG icons from the in-repo SVG art: node tests/make-icons.mjs  (CHROME=/path/to/chrome optional)
import { chromium } from 'playwright';
import { animalSVG } from '../js/art/animals.js';
import { mkdirSync } from 'node:fs';
mkdirSync(new URL('../icons/', import.meta.url), { recursive: true });
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), headless: true });
const html = (pad, round) => `<body style="margin:0;width:512px;height:512px;background:linear-gradient(#7fcfff,#fff3d0);${round ? 'border-radius:0;' : ''}display:flex;align-items:center;justify-content:center;overflow:hidden">
<div style="position:absolute;left:0;right:0;bottom:0;height:34%;background:#8ed36a;border-radius:60% 60% 0 0/40% 40% 0 0"></div>
<div style="position:relative;width:${512 - pad * 2}px;height:${512 - pad * 2}px">${animalSVG('cat')}</div></body>`;
for (const [file, size, pad] of [['icon-512.png', 512, 40], ['icon-192.png', 192, 40], ['icon-maskable-512.png', 512, 110], ['apple-touch-icon.png', 180, 40]]) {
  const p = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: size / 512 });
  await p.setContent(html(pad)); await p.screenshot({ path: new URL('../icons/' + file, import.meta.url).pathname }); await p.close();
}
await b.close();
