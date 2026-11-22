import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const DIR = process.env.SHOTS || '/workspace/toddler-shots/v0.4';
mkdirSync(DIR, { recursive: true });
const BASE = process.argv[2] || 'http://127.0.0.1:8830/';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const phone = { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ ...phone, locale: 'ru-RU' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
await page.goto(BASE + '?debug=1&lang=ru');
await page.waitForSelector('#start.show');
await page.screenshot({ path: DIR + '/00-start.png' });
await page.mouse.click(196, 426);
await page.waitForFunction(() => document.body.dataset.mode === 'hub');
await sleep(400);
await page.screenshot({ path: DIR + '/01-hub.png' });
await page.click('#hub-play');
await page.waitForFunction(() => document.body.dataset.mode === 'play');
await sleep(600);
await page.screenshot({ path: DIR + '/02-play-sandbox.png' });
await page.click('#hud-home');
await page.waitForFunction(() => document.body.dataset.mode === 'hub');
await page.click('#hub-learn');
await page.waitForFunction(() => document.body.dataset.mode === 'path');
await sleep(400);
await page.screenshot({ path: DIR + '/03-path.png' });

async function openFam(fam, name) {
  await page.evaluate((fam) => {
    const el = document.querySelector('#path-track .stone[data-fam="' + fam + '"]');
    if (el) { el.scrollIntoView({ block: 'center' }); el.click(); }
  }, fam);
  await page.waitForFunction(() => document.body.dataset.mode === 'task');
  await sleep(700);
  await page.screenshot({ path: `${DIR}/${name}.png` });
  // back to path
  await page.click('#hud-back');
  await page.waitForFunction(() => document.body.dataset.mode === 'path');
  await sleep(200);
}
await openFam('show', '04-show');
await openFam('all', '05-all');
await openFam('color', '06-color');
await openFam('size', '07-size');
await openFam('move', '08-move');
await openFam('pet', '09-pet');
console.log('errors:', errs.join(' | ') || '(none)');
await browser.close();
