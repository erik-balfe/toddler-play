// Screenshots of the interactions (lift, baby, rain, sunset, night). Usage: CHROME=... node tests/shots-interact.mjs <outDir> [baseURL]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || '/tmp/shots', BASE = process.argv[3] || 'http://127.0.0.1:8830/';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(BASE + '?debug=1'); await page.waitForSelector('#start.show');
await page.touchscreen.tap(196, 426); await page.waitForTimeout(600);
const w = (ms) => page.waitForTimeout(ms), ev = (f, a) => page.evaluate(f, a);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
await ev(() => window.__tp.stage.jump(0)); await w(900);
// baby + escalation: tap one animal 3x quickly
const c = await ev(() => { const A = window.__tp.stage.cur._actors[0]; return window.__tp.stage.cur._actors.length && { i: 0 }; });
const centre = () => ev(() => { const r = window.__tp.stage.cur._actors[0].el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.55 }; });
for (let i = 0; i < 3; i++) { const p = await centre(); await page.touchscreen.tap(p.x, p.y); await w(120); }
await w(700); await shot('interact-1-baby');
// weather
await ev(() => { const c = window.__tp.stage.cur; for (let i = 0; i < 12; i++) window.__tp.stage.count(1); }); await w(1500); await shot('interact-2-rain');
await ev(() => { const s = window.__tp.stage; s.count(30); }); await w(1200); await shot('interact-3-sunset');
await ev(() => { const s = window.__tp.stage; s.count(35); }); await w(1500); await shot('interact-4-night');
// background spawns
await ev(() => window.__tp.stage.jump(2)); await w(900);
for (const [x, y] of [[80, 120], [200, 90], [310, 160], [120, 700], [290, 640]]) { await page.touchscreen.tap(x, y); await w(200); }
await w(900); await shot('interact-5-ocean-taps');
await b.close();
