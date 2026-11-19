// Screenshots of every scene (portrait + one landscape) for a visual check. Usage: CHROME=/usr/bin/google-chrome node tests/shots.mjs <outDir> [baseURL]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || '/tmp/shots', BASE = process.argv[3] || 'http://127.0.0.1:8830/';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
await page.goto(BASE + '?debug=1'); await page.waitForSelector('#start.show');
await page.touchscreen.tap(196, 426); await page.waitForTimeout(600);
const ids = await page.evaluate(() => window.__tp.scenes.map((s) => s.id));
for (let i = 0; i < ids.length; i++) {
  await page.evaluate((k) => window.__tp.stage.jump(k), i); await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/${i}-${ids[i]}.png` });
}
console.log(ids.join(' '), errs.length ? 'ERRORS ' + errs.join('|') : 'no errors');
await b.close();
