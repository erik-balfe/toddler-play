// E2E on mobile emulation (Chromium). Usage: CHROME=/usr/bin/google-chrome node tests/e2e.mjs [baseURL]
// Env: SHOTS=/path (screenshot dir), SAVE_SOUNDS=/path (dump synthesised voices as WAV for listening)
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SHOTS = process.env.SHOTS || '';
let BASE = process.argv[2];
let srv;
if (!BASE) { // self-host the repo on a free port
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
  srv = createServer(async (req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p.endsWith('/')) p += 'index.html';
    try { const b = await readFile(join(ROOT, normalize(p))); res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); } });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  BASE = `http://127.0.0.1:${srv.address().port}/`;
}
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PHONE = { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' };
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });

async function tapEl(page, T, id) {
  const r = await page.evaluate((id) => { const b = document.getElementById(id).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, id);
  await T.tap(r.x, r.y);
}
async function open(opts = {}, { start = true, query = '?debug=1', native = false, stayHub = false } = {}) {
  const ctx = await browser.newContext({ ...PHONE, locale: 'en-US', ...opts });
  if (native) await ctx.addInitScript(() => { window.__calls = []; window.AndroidKiosk = { exit() { window.__calls.push('exit'); }, onLock() { window.__calls.push('lock'); }, onUnlock() { window.__calls.push('unlock'); }, isDeviceOwner() { return true; }, clearDeviceOwner() { window.__calls.push('clearOwner'); } }; });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await page.goto(BASE + query); await page.waitForSelector('#start.show');
  const cdp = await ctx.newCDPSession(page);
  const T = {
    async down(pts) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) }); },
    async move(pts) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) }); },
    async up() { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); },
    async tap(x, y, hold = 25) { await this.down([{ x, y }]); await sleep(hold); await this.up(); },
  };
  if (start) {
    await T.tap(196, 426); await page.waitForFunction(() => document.body.dataset.locked === '1');
    await page.waitForSelector('#hub:not([hidden])');
    if (!stayHub) { await tapEl(page, T, 'hub-play'); await page.waitForFunction(() => document.body.dataset.mode === 'play'); }
    await sleep(300);
  }
  return { ctx, page, T, errs, cdp };
}
const W = 393, H = 852;
const adult = (page) => page.evaluate(() => document.body.dataset.adult || '');
const lockPos = (page) => page.evaluate(() => { const r = document.getElementById('lock').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; });
async function holdLock(page, T, ms = 3300) { const p = await lockPos(page); await T.down([{ x: p.x, y: p.y }]); await sleep(ms); await T.up(); await sleep(150); }
const question = (page) => page.evaluate(() => { const m = document.querySelector('#adult .q').textContent.match(/(\d+)\s*×\s*(\d+)/); return +m[1] * +m[2]; });
async function typeNum(page, n) { for (const d of String(n)) { await page.locator(`#adult .pad [data-k="${d}"]`).tap(); await sleep(30); } }
const submit = async (page) => { await page.locator('#adult .pad [data-k="ok"]').tap(); await sleep(150); };

// ---------------------------------------------------------------- 1. boot + start
{
  const { page, T, errs, ctx } = await open({}, { start: false });
  ok(await page.evaluate(() => !document.getElementById('start').hidden), 'start overlay visible before first tap');
  ok(await page.evaluate(() => document.body.dataset.locked === '0'), 'not locked before first tap');
  const h0 = await page.evaluate(() => history.length);
  await T.tap(196, 426); await sleep(500);
  ok(await page.evaluate(() => document.body.dataset.locked === '1'), 'first tap starts + locks');
  ok(await page.evaluate((h) => history.length > h, h0), 'history trap entries pushed');
  ok(await page.evaluate(() => !!window.__tp.audio.ctx && window.__tp.audio.ctx.state !== 'closed'), 'audio context created on first tap');
  ok(await page.evaluate(() => document.getElementById('start').hidden), 'start overlay hidden after start');
  ok(errs.length === 0, 'no console/page errors on boot ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 2. taps -> sound + animation
{
  const { page, T, errs, ctx } = await open();
  const findPts = () => page.evaluate(() => [...document.querySelectorAll('.scene .actor')].map((a) => { const r = a.getBoundingClientRect(); let pt = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    // pick a point where this actor is really the top-most tap target (neighbours/drifters may overlap its centre)
    outer: for (let dy = 0; dy < r.height / 2; dy += 8) for (const sy of [1, -1]) for (let dx = 0; dx < r.width / 2; dx += 8) for (const sx of [1, -1]) { const x = pt.x + sx * dx, y = pt.y + sy * dy; if (document.elementFromPoint(x, y)?.closest('.tap') === a) { pt = { x, y }; break outer; } }
    return { v: a.dataset.voice, x: pt.x, y: pt.y, w: r.width }; }));
  const actors = await findPts();
  ok(actors.length === 6, 'portrait shows 6 animals (got ' + actors.length + ')');
  ok(actors.every((a) => a.w >= 100), 'animal tap targets are large (>=100px): min ' + Math.min(...actors.map((a) => a.w)).toFixed(0));
  await sleep(700); // let the 0-debounce settle
  for (const a0 of actors) {
    const a = (await findPts()).find((p) => p.v === a0.v) || a0;
    const before = await page.evaluate(() => window.__tp.audio.stats.played);
    await T.tap(a.x, a.y); await sleep(20);
    const r = await page.evaluate((v) => { const el = [...document.querySelectorAll('.actor')].find((e) => e.dataset.voice === v); const s = window.__tp.audio.stats;
      return { played: s.played, last: s.lastName, anim: el ? el.querySelector('.body').getAnimations().length : -1, fx: document.querySelectorAll('.fx').length }; }, a.v);
    ok(r.played > before && r.last === a.v, `tap ${a.v}: sound requested`);
    ok(r.anim > 0, `tap ${a.v}: animation running`);
    ok(r.fx > 0, `tap ${a.v}: particles spawned`);
    await sleep(160);
  }
  // background tap: a chime, and something appears (sky: a floating thing; ground: something grows)
  const played0 = await page.evaluate(() => window.__tp.audio.stats.played);
  const nDrift0 = await page.evaluate(() => document.querySelectorAll('.scene .drifter').length), nEph0 = await page.evaluate(() => document.querySelectorAll('.scene .ephem').length);
  const free = await page.evaluate(() => { for (let y = 40; y < 800; y += 30) for (let x = 30; x < 380; x += 30) { const el = document.elementFromPoint(x, y); if (el && !el.closest('.tap, #next, #lock')) return { x, y }; } return { x: 196, y: 60 }; });
  await T.tap(free.x, free.y); await sleep(80);
  ok(await page.evaluate((p) => window.__tp.audio.stats.played > p, played0), 'background tap makes a sound');
  ok(await page.evaluate(([d, e]) => document.querySelectorAll('.scene .drifter').length > d || document.querySelectorAll('.scene .ephem').length > e, [nDrift0, nEph0]), 'background tap makes something appear');
  ok(errs.length === 0, 'no errors during taps ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 3. scenes: swipe, button, screenshots
{
  const { page, T, errs, ctx } = await open();
  const scene = () => page.evaluate(() => document.body.dataset.scene);
  const s0 = await scene();
  await T.down([{ x: 330, y: 150 }]); for (let i = 1; i <= 6; i++) { await T.move([{ x: 330 - i * 45, y: 154 }]); await sleep(15); } await T.up(); await sleep(900);
  const s1 = await scene(); ok(s1 !== s0, `swipe left changes scene (${s0} -> ${s1})`);
  await T.down([{ x: 60, y: 150 }]); for (let i = 1; i <= 6; i++) { await T.move([{ x: 60 + i * 45, y: 154 }]); await sleep(15); } await T.up(); await sleep(900);
  ok((await scene()) === s0, 'swipe right goes back');
  await T.down([{ x: 200, y: 150 }]); await T.move([{ x: 230, y: 152 }]); await sleep(20); await T.up(); await sleep(300);
  ok((await scene()) === s0, 'short drag does not change scene');
  const nb = await page.evaluate(() => { const r = document.getElementById('next').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; });
  ok(nb.w >= 60, 'next-scene button is big: ' + nb.w.toFixed(0) + 'px');
  await T.tap(nb.x, nb.y); await sleep(900);
  ok((await scene()) !== s0, 'next button changes scene');
  const seen = new Set();
  for (const [name, vp] of [['portrait', { width: 393, height: 852 }], ['landscape', { width: 852, height: 393 }]]) {
    await page.setViewportSize(vp); await sleep(600);
    const n = await page.evaluate(() => document.querySelectorAll('.scene .actor').length);
    ok(n === (name === 'portrait' ? 6 : 4), `${name}: ${n} animals shown`);
    for (let i = 0; i < (name === 'portrait' ? 10 : 3); i++) {
      await sleep(900); const id = await scene(); seen.add(id);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${i + 1}-${id}.png` });
      await T.tap(vp.width / 2, vp.height - 40); await sleep(900);
    }
  }
  ok(seen.size === 10, 'all 10 scenes reachable: ' + [...seen].join(','));
  ok(errs.length === 0, 'no errors while switching scenes ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 4. lockdown
{
  const { page, T, errs, ctx } = await open({}, { native: true });
  await page.evaluate(() => { window.__marker = 'alive'; });
  const url0 = page.url();
  for (let i = 0; i < 8; i++) { await page.goBack({ timeout: 2000 }).catch(() => {}); await sleep(120); }
  ok(page.url() === url0 && await page.evaluate(() => window.__marker === 'alive'), 'back button x8 keeps us on the page');
  await page.evaluate(() => { history.back(); history.back(); history.back(); }); await sleep(300);
  ok(page.url() === url0 && await page.evaluate(() => window.__marker === 'alive'), 'history.back() x3 trapped');
  const prev = await page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  ok(prev, 'beforeunload asks to stay');
  const evs = await page.evaluate(() => ['contextmenu', 'selectstart', 'dragstart', 'dblclick', 'gesturestart', 'touchmove'].map((t) => { const e = new Event(t, { cancelable: true, bubbles: true }); document.querySelector('.actor').dispatchEvent(e); return [t, e.defaultPrevented]; }));
  for (const [t, p] of evs) ok(p, `${t} is prevented`);
  const key = await page.evaluate(() => { const e = new KeyboardEvent('keydown', { key: 'F5', cancelable: true, bubbles: true }); document.dispatchEvent(e); return e.defaultPrevented; });
  ok(key, 'keyboard is swallowed while locked');
  const css = await page.evaluate(() => { const b = getComputedStyle(document.body); return [b.userSelect, b.touchAction, b.overscrollBehaviorY, b.webkitUserSelect]; });
  ok(css[0] === 'none' && css[1] === 'none' && css[2] === 'none', 'user-select/touch-action/overscroll-behavior locked ' + css.join(','));
  await page.evaluate(() => document.execCommand('selectAll'));
  ok(await page.evaluate(() => window.getSelection().toString() === ''), 'cannot select text');
  ok(await page.evaluate(() => document.querySelectorAll('a, form, input, [href]').length === 0 || [...document.querySelectorAll('body a, body form, body [href]')].length === 0), 'no links/forms in the toy UI');
  ok(await page.evaluate(() => window.open('https://example.com') === null), 'window.open is a no-op');
  const csp = await page.evaluate(() => document.querySelector('meta[http-equiv=Content-Security-Policy]').content);
  ok(/connect-src 'self'/.test(csp) && /form-action 'none'/.test(csp), 'CSP forbids external connections/forms');
  // long-press on an animal: no callout/context menu, still just a tap
  const a = await page.evaluate(() => { const r = document.querySelector('.actor').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await T.tap(a.x, a.y, 900); await sleep(200);
  ok(await adult(page) === '', 'long press on animal does nothing special');
  // fullscreen / wake lock (best effort in headless)
  const fs = await page.evaluate(() => ({ fs: !!document.fullscreenElement, can: document.fullscreenEnabled, wake: !!window.__tp.lockdown.wake, hasWake: 'wakeLock' in navigator }));
  console.log('INFO fullscreen enabled=' + fs.can + ' active=' + fs.fs + ' wakeLockApi=' + fs.hasWake + ' wakeLockHeld=' + fs.wake);
  ok(await page.evaluate(() => window.__calls.includes('lock')), 'native bridge onLock() called');
  ok(errs.length === 0, 'no errors ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 5. parental gate: adult flow
{
  const { page, T, errs, ctx } = await open({}, { native: true });
  const lp = await lockPos(page);
  ok(lp.w >= 44 && lp.h >= 44, `lock icon hit area >= 44px (${lp.w.toFixed(0)}px)`);
  const vis = await page.evaluate(() => { const el = document.getElementById('lock'); const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    return { op: +cs.opacity, anim: getComputedStyle(el.querySelector('svg')).animationName, right: innerWidth - r.right < 20, top: r.top < 20, label: el.getAttribute('aria-label') }; });
  ok(vis.op > 0 && vis.op <= 0.6 && vis.anim === 'none', `lock icon is visible but low-contrast and static (opacity ${vis.op})`);
  ok(vis.right && vis.top, 'lock icon sits in the top-right corner');
  await holdLock(page, T, 3300);
  ok(await adult(page) === 'gate', 'holding the lock 3 s opens the parental gate');
  const txt = await page.evaluate(() => document.querySelector('#adult .gate-q').textContent);
  ok(/To exit, solve:\s*\d × \d/.test(txt), 'gate shows an English question: "' + txt.trim() + '"');
  // wrong answer -> new question, still gated
  const q1 = await page.evaluate(() => document.querySelector('#adult .q').textContent);
  let ans = await question(page); await typeNum(page, ans + 1); await submit(page);
  ok(await adult(page) === 'gate' && await page.evaluate(() => /Not quite/.test(document.querySelector('#adult .msg').textContent)), 'wrong answer is rejected');
  const q2 = await page.evaluate(() => document.querySelector('#adult .q').textContent);
  ok(q1 !== q2, `a wrong answer gives a new question (${q1} -> ${q2})`);
  ans = await question(page); await typeNum(page, ans); await submit(page);
  ok(await adult(page) === 'panel', 'correct answer opens the parent panel');
  ok(await page.evaluate(() => !localStorage.getItem('tp.pin')), 'no PIN is stored (gate replaces the PIN)');
  await page.evaluate(() => { const s = document.getElementById('vol'); s.value = 20; s.dispatchEvent(new Event('input', { bubbles: true })); });
  ok(await page.evaluate(() => Math.abs(window.__tp.audio.volume - 0.2) < 0.01 && window.__tp.audio.master.gain.value <= 0.85), 'volume slider works, master gain capped');
  await page.locator('#mute').check(); await sleep(100);
  ok(await page.evaluate(() => window.__tp.audio.muted === true), 'mute works');
  await page.locator('#mute').uncheck();
  ok(await page.evaluate(() => !document.querySelector('[data-act=owner]').hidden && document.querySelector('[data-act=fs]').hidden), 'native mode: device-owner button shown, web fullscreen toggle hidden');
  await page.locator('[data-act=owner]').tap(); await sleep(100); await page.locator('[data-act=owner]').tap(); await sleep(200);
  ok(await page.evaluate(() => window.__calls.includes('clearOwner')), 'removing device owner needs two taps and calls the bridge');
  await page.locator('[data-act=resume]').tap(); await sleep(200);
  ok(await adult(page) === '', 'back to play closes the panel');
  // three wrong answers -> back to play
  await holdLock(page, T, 3300); ok(await adult(page) === 'gate', 'gate opens again');
  for (let i = 0; i < 3; i++) { ans = await question(page); await typeNum(page, ans === 99 ? 98 : ans + 1); await submit(page); await sleep(i === 2 ? 900 : 100); }
  ok(await adult(page) === '', '3 wrong answers return to play');
  // unlock & exit
  await holdLock(page, T, 3300); ans = await question(page); await typeNum(page, ans); await submit(page);
  const url0 = page.url();
  await page.locator('[data-act=exit]').tap(); await sleep(600);
  ok(await page.evaluate(() => document.body.dataset.locked === '0'), 'Unlock & exit releases the lock');
  ok(await page.evaluate(() => window.__calls.includes('exit') && window.__calls.includes('unlock')), 'native bridge AndroidKiosk.exit() / onUnlock() called');
  ok(await page.evaluate(() => !document.getElementById('start').hidden), 'play overlay shown again (tap to lock again)');
  ok(page.url() === url0, 'still on page after exit (history unwound)');
  ok(errs.length === 0, 'no errors ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 5b. Russian
{
  const { page, T, ctx } = await open({ locale: 'ru-RU' });
  await holdLock(page, T, 3300);
  const txt = await page.evaluate(() => document.querySelector('#adult .gate-q').textContent);
  ok(/Чтобы выйти, решите:\s*\d × \d/.test(txt), 'Russian gate text: "' + txt.trim() + '"');
  const ans = await question(page); await typeNum(page, ans); await submit(page);
  ok(await page.evaluate(() => /Настройки для родителей/.test(document.querySelector('#adult h2').textContent)), 'Russian parent panel');
  ok(await page.evaluate(() => document.documentElement.lang === 'ru'), 'html lang=ru');
  await ctx.close();
}

// ---------------------------------------------------------------- 6. the gate must not open accidentally
{
  const { page, T, ctx } = await open();
  const closed = async (m) => ok((await adult(page)) !== 'gate' && (await adult(page)) !== 'panel', m);
  const p = await lockPos(page);
  await T.tap(p.x, p.y, 60); await sleep(200); await closed('a plain tap on the lock does nothing');
  ok(await page.evaluate(() => !document.getElementById('lock').classList.contains('holding')), 'tap leaves no ring behind');
  await T.tap(p.x, p.y, 1500); await sleep(3500); await closed('1.5 s press (released early) does not open, even after waiting');
  await T.down([{ x: p.x, y: p.y }]); await sleep(2700); await T.up(); await sleep(1200); await closed('release at 2.7 s cancels');
  await T.down([{ x: p.x, y: p.y }, { x: 200, y: 500 }]); await sleep(3400); await T.up(); await closed('two fingers do not start it');
  await T.down([{ x: p.x, y: p.y }]); await sleep(1000); await T.move([{ x: p.x - 90, y: p.y + 90 }]); await sleep(2500); await T.up(); await closed('drifting off the icon cancels');
  await T.down([{ x: p.x, y: p.y }]); await sleep(1500); await T.down([{ x: p.x, y: p.y }, { x: 100, y: 500 }]); await sleep(2200); await T.up(); await closed('a second finger during the hold cancels');
  await sleep(300);
  // ring appears while holding
  await T.down([{ x: p.x, y: p.y }]); await sleep(1000);
  ok(await page.evaluate(() => document.getElementById('lock').classList.contains('holding') && document.body.dataset.adult === 'hold'), 'ring fills while holding');
  await T.up(); await sleep(200);
  ok(await page.evaluate(() => !document.getElementById('lock').classList.contains('holding')), 'early release removes the ring');
  // the old corner gesture is gone
  { await T.down([{ x: 20, y: H - 20 }]); await sleep(2200); await T.up(); for (const c of [[W - 20, 20], [W - 20, H - 20], [20, H - 20]]) await T.tap(...c, 60); await closed('old corner-sequence no longer does anything'); }
  await holdLock(page, T, 3300); ok(await adult(page) === 'gate', 'the real hold still works after all those attempts');
  await ctx.close();
}

// ---------------------------------------------------------------- 7. tap storm (play mode + gate)
{
  const { page, T, errs, ctx } = await open();
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const lp = await lockPos(page);
  let opened = 0, maxActive = 0, maxFx = 0;
  for (let i = 0; i < 300; i++) {
    const r = rnd();
    let x, y;
    if (r < 0.2) { x = lp.x + (rnd() - 0.5) * lp.w * 1.6; y = lp.y + (rnd() - 0.5) * lp.h * 1.6; }          // around the lock icon
    else if (r < 0.4) { const c = [[20, 20], [W - 20, 20], [W - 20, H - 20], [20, H - 20]][Math.floor(rnd() * 4)]; x = Math.max(1, c[0] + (rnd() - 0.5) * 40); y = Math.max(1, c[1] + (rnd() - 0.5) * 40); }
    else { x = 1 + rnd() * (W - 2); y = 1 + rnd() * (H - 2); }
    const hold = rnd() < 0.1 ? 300 + rnd() * 1100 : rnd() * 120;       // toddlers rest their fingers: up to 1.4 s
    if (rnd() < 0.08) { await T.down([{ x, y }]); for (let k = 1; k <= 4; k++) { await T.move([{ x: x + (rnd() - 0.5) * 300, y: y + (rnd() - 0.5) * 300 }]); await sleep(10); } await T.up(); }
    else if (rnd() < 0.05) { await T.down([{ x, y }, { x: W - x, y: H - y }]); await sleep(hold); await T.up(); }
    else await T.tap(x, y, hold);
    await sleep(8);
    if (i % 20 === 0) { const s = await page.evaluate(() => ({ a: window.__tp.audio.active, fx: document.querySelectorAll('.fx').length, ad: document.body.dataset.adult || '' })); maxActive = Math.max(maxActive, s.a); maxFx = Math.max(maxFx, s.fx); if (s.ad === 'gate' || s.ad === 'panel') opened++; }
  }
  const end = await page.evaluate(() => ({ ad: document.body.dataset.adult || '', locked: document.body.dataset.locked, nodes: document.querySelectorAll('*').length, played: window.__tp.audio.stats.played, a: window.__tp.audio.active }));
  ok(opened === 0 && end.ad !== 'gate' && end.ad !== 'panel', '300-tap random storm (incl. taps around the lock icon) never opened the gate');
  ok(end.locked === '1', 'still locked after the storm');
  ok(maxActive <= 8 && end.a <= 8, 'audio polyphony capped (max ' + Math.max(maxActive, end.a) + ')');
  ok(maxFx <= 90 && end.nodes < 1500, `DOM stays bounded (fx max ${maxFx}, nodes ${end.nodes})`);
  ok(end.played > 100, 'storm produced sounds: ' + end.played);
  ok(errs.length === 0, 'no errors in storm ' + errs.join('|'));
  // gate open: random pad mashing never passes (a correct entry is skipped on purpose, see README: ~1% per attempt by luck)
  let passed = 0, sessions = 0;
  for (let s = 0; s < 4; s++) {
    await holdLock(page, T, 3200); if (await adult(page) !== 'gate') continue; sessions++;
    for (let k = 0; k < 40 && await adult(page) === 'gate'; k++) {
      const key = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '<', 'ok', 'ok'][Math.floor(rnd() * 13)];
      if (key === 'ok') { const same = await page.evaluate(() => { const m = document.querySelector('#adult .q').textContent.match(/(\d+)\s*×\s*(\d+)/); return document.querySelector('#adult .answer').textContent.trim() === String(+m[1] * +m[2]); }); if (same) continue; }
      await page.evaluate((k) => document.querySelector(`#adult .pad [data-k="${k}"]`).click(), key); await sleep(15);
    }
    if (await adult(page) === 'panel') passed++;
    await page.evaluate(() => document.querySelector('#adult [data-k=x]')?.click()); await sleep(100);
    if (await adult(page) === 'panel') await page.locator('[data-act=resume]').tap();
  }
  ok(sessions >= 3 && passed === 0, `random pad mashing in ${sessions} gate sessions never passed the gate`);
  await ctx.close();
}

// ---------------------------------------------------------------- v0.3 helpers
const jump = async (page, i) => { await page.evaluate((k) => window.__tp.stage.jump(k), i); await sleep(450); };
const actorsInfo = (page) => page.evaluate(() => window.__tp.stage.cur._actors.map((a, i) => ({ i, name: a.name, x: a.x, y: a.y, s: a.s, baby: a.baby, drag: !!a.drag, vx: a.vx, vy: a.vy, falling: a.falling, float: a.float, taps: a.el.dataset.taps })));
const topPoint = (page, i) => page.evaluate((i) => {
  const A = window.__tp.stage.cur._actors[i], r = A.el.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  for (let dy = 0; dy < r.height / 2; dy += 6) for (const sy of [1, -1]) for (let dx = 0; dx < r.width / 2; dx += 6) for (const sx of [1, -1]) {
    const x = cx + sx * dx, y = cy + sy * dy; if (x < 2 || y < 2 || x > innerWidth - 2 || y > innerHeight - 2) continue;
    const el = document.elementFromPoint(x, y); if (el && el.closest('.actor') === A.el) return { x, y };
  } return null; }, i);
const stat = (page, k) => page.evaluate((k) => window.__tp.stage.stats[k], k);
async function dragTo(T, from, to, { steps = 10, dt = 16, settle = 250 } = {}) {
  await T.down([from]);
  for (let i = 1; i <= steps; i++) { await T.move([{ x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps }]); await sleep(dt); }
  await sleep(settle);
}
const inView = (page, i) => page.evaluate((i) => { const r = window.__tp.stage.cur._actors[i].el.getBoundingClientRect(); return r.left > -2 && r.top > -2 && r.right < innerWidth + 2 && r.bottom < innerHeight + 2; }, i);

// ---------------------------------------------------------------- 10. drag: one finger, two fingers, physics
{
  const { page, T, errs, ctx } = await open();
  await jump(page, 0); // farm: animals stand on the ground
  const A0 = (await actorsInfo(page))[0];
  const from = await topPoint(page, 0); ok(!!from, 'found a grab point on the first animal');
  const to = { x: W * 0.5, y: H * 0.62 };
  const played0 = await page.evaluate(() => window.__tp.audio.stats.played);
  await T.down([from]); await sleep(40);
  ok(await page.evaluate(() => !document.querySelector('.actor.lift')), 'a plain press has not lifted the animal yet');
  for (let i = 1; i <= 10; i++) { await T.move([{ x: from.x + (to.x - from.x) * i / 10, y: from.y + (to.y - from.y) * i / 10 }]); await sleep(16); }
  await sleep(300);
  ok(await page.evaluate(() => !!document.querySelector('.actor.lift')), 'dragging lifts the animal (shadow class)');
  const mid = (await actorsInfo(page))[0];
  const ex = A0.x + (to.x - from.x), ey = A0.y + (to.y - from.y) - A0.s * 0.12;
  ok(mid.drag && Math.abs(mid.x - ex) < 25 && Math.abs(mid.y - ey) < 25, `the animal follows the finger (${mid.x.toFixed(0)},${mid.y.toFixed(0)} vs ${ex.toFixed(0)},${ey.toFixed(0)})`);
  ok(await page.evaluate((p) => window.__tp.audio.stats.played - p <= 1, played0), 'a drag makes one sound, not one per move');
  await T.up(); await sleep(900);
  const end = (await actorsInfo(page))[0];
  ok(!end.drag && Math.abs(end.x - ex) < 40 && Math.abs(end.y - ey) < 60, `it stays where it was put (${end.x.toFixed(0)},${end.y.toFixed(0)})`);
  ok(end.taps === '0', 'a drag does not count as a tap');
  ok(await page.evaluate(() => !document.querySelector('.actor.lift')), 'lift class removed on release');
  ok(await inView(page, 0), 'animal is fully on screen');

  // two fingers drag two animals at once
  const p1 = await topPoint(page, 1), p2 = await topPoint(page, 2); const b1 = (await actorsInfo(page))[1], b2 = (await actorsInfo(page))[2];
  const d0 = await stat(page, 'drags');
  await T.down([p1, p2]);
  for (let i = 1; i <= 10; i++) { await T.move([{ x: p1.x, y: p1.y - i * 14 }, { x: p2.x, y: p2.y + i * 6 }]); await sleep(16); }
  await sleep(250);
  const m = await actorsInfo(page);
  ok((await stat(page, 'drags')) - d0 === 2 && m[1].drag && m[2].drag, 'two fingers lift two animals at the same time');
  ok(m[1].y < b1.y - 100 && m[2].y > b2.y + 10, `each animal follows its own finger (up ${(b1.y - m[1].y).toFixed(0)}px, down ${(m[2].y - b2.y).toFixed(0)}px)`);
  await T.up(); await sleep(600);

  // let go in the sky: it floats down and lands on the ground
  const q = (await actorsInfo(page))[3], qp = await topPoint(page, 3);
  const gMin = await page.evaluate(() => window.__tp.stage.groundMin(window.__tp.stage.cur._actors[3]));
  await dragTo(T, qp, { x: qp.x, y: H * 0.1 }, { steps: 12, settle: 350 });
  const high = (await actorsInfo(page))[3]; ok(high.y < gMin - 40, `lifted into the sky (y ${high.y.toFixed(0)} < ground ${gMin.toFixed(0)})`);
  await T.up(); await sleep(150);
  ok(await page.evaluate(() => window.__tp.stage.cur._actors[3].falling), 'released in the sky: falls');
  await sleep(1800);
  const low = (await actorsInfo(page))[3];
  ok(!low.falling && Math.abs(low.y - gMin) < 4 && Math.abs(low.vy) < 5, `lands on the ground and stops (y ${low.y.toFixed(0)}, ground ${gMin.toFixed(0)})`);

  // a flick: slides and bounces off the edge, never leaves the screen
  const fp = await topPoint(page, 4); await T.down([fp]);
  for (let i = 1; i <= 6; i++) { await T.move([{ x: Math.min(W - 2, fp.x + i * 60), y: fp.y }]); await sleep(12); }
  await T.up(); await sleep(2200);
  ok(await inView(page, 4), 'a flicked animal stays inside the screen');
  ok(await page.evaluate(() => { const A = window.__tp.stage.cur._actors[4]; return Math.abs(A.vx) < 5; }), 'and comes to rest');
  // a floating animal (sky scene) stays where it is let go
  await jump(page, 8);
  const bi = (await actorsInfo(page)).findIndex((a) => a.float), bp = await topPoint(page, bi);
  await dragTo(T, bp, { x: bp.x, y: H * 0.12 }, { steps: 10, settle: 350 }); await T.up(); await sleep(1500);
  const fl = (await actorsInfo(page))[bi]; ok(fl.y < H * 0.4, `a flying animal hovers where it was let go (y ${fl.y.toFixed(0)})`);
  // smoothness while dragging two animals (headless, software rendering: generous limit)
  await jump(page, 0);
  await page.evaluate(() => { window.__ft = []; let l = performance.now(); const f = (t) => { window.__ft.push(t - l); l = t; if (window.__ftOn) requestAnimationFrame(f); }; window.__ftOn = true; requestAnimationFrame(f); });
  const r1 = await topPoint(page, 0), r2 = await topPoint(page, 5);
  await T.down([r1, r2]);
  for (let i = 1; i <= 40; i++) { const a = i / 40 * Math.PI * 2; await T.move([{ x: r1.x + Math.cos(a) * 60, y: r1.y + Math.sin(a) * 60 }, { x: r2.x - Math.cos(a) * 60, y: r2.y + Math.sin(a) * 60 }]); await sleep(16); }
  await T.up();
  const ft = await page.evaluate(() => { window.__ftOn = false; const a = window.__ft.slice(5).sort((x, y) => x - y); return { avg: a.reduce((s, v) => s + v, 0) / a.length, p95: a[Math.floor(a.length * 0.95)], n: a.length }; });
  console.log(`INFO two-finger drag frame time avg ${ft.avg.toFixed(1)} ms, p95 ${ft.p95.toFixed(1)} ms over ${ft.n} frames (headless software rendering)`);
  ok(ft.avg < 40, 'drag animation keeps a smooth frame rate even in headless software rendering');
  ok(errs.length === 0, 'no errors while dragging ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 11. repeated taps escalate; dragging together greets
{
  const { page, T, errs, ctx } = await open();
  await jump(page, 0);
  const n0 = (await actorsInfo(page)).length, A0 = (await actorsInfo(page))[0];
  const tapA = async (i) => { const p = await topPoint(page, i); await T.tap(p.x, p.y, 30); };
  await tapA(0); await sleep(200);
  ok((await actorsInfo(page))[0].taps === '1', 'first tap: level 1');
  await tapA(0); await sleep(250);
  ok((await actorsInfo(page))[0].taps === '2', 'second quick tap: level 2 (bigger jump)');
  await tapA(0); await sleep(700);
  const a3 = await actorsInfo(page);
  ok(a3.length === n0 + 1 && a3.some((a) => a.baby && a.name === A0.name) && (await stat(page, 'babies')) === 1, `third tap: a baby ${A0.name} appears`);
  ok(await page.evaluate(() => { const b = window.__tp.stage.cur._actors.find((a) => a.baby); return b.s < window.__tp.stage.cur._actors[0].s * 0.6 && b.el.classList.contains('baby'); }), 'the baby is smaller');
  await tapA(0); await sleep(250);
  await tapA(0); await sleep(150);
  ok((await stat(page, 'zooms')) === 1 && await page.evaluate(() => Math.abs(window.__tp.stage.cur._actors[0].vx) > 200), 'fifth tap: the animal dashes off (zoomies)');
  await sleep(4500);
  const z = (await actorsInfo(page))[0];
  ok(Math.abs(z.vx) < 5 && !z.falling && await inView(page, 0), 'zoomies bounce off the walls and settle down, still on screen');
  // levels 6 and 7 (the animal is moving fast right after the zoom, so call the handler directly)
  await page.evaluate(() => { const st = window.__tp.stage, A = st.cur._actors[0]; A.lastTap = performance.now(); A.level = 5; st.tapActor(A, A.x, A.y); });
  await sleep(100);
  const nameBefore = (await actorsInfo(page))[0].name;
  await page.evaluate(() => { const st = window.__tp.stage, A = st.cur._actors[0]; st.tapActor(A, A.x, A.y); });
  await sleep(900);
  const aft = (await actorsInfo(page))[0];
  ok((await stat(page, 'morphs')) === 1 && aft.name !== nameBefore && aft.taps === '0', `seventh tap: it turns into another animal (${nameBefore} -> ${aft.name})`);
  // the chain resets when taps are far apart
  await tapA(2); await sleep(3300); await tapA(2); await sleep(150);
  ok((await actorsInfo(page))[2].taps === '1', 'slow taps do not escalate (chain resets after 3 s)');

  // dragging two animals together: they greet
  await jump(page, 0);
  const g0 = await stat(page, 'greets');
  const pa = await topPoint(page, 0), B = (await actorsInfo(page))[1];
  await dragTo(T, pa, { x: pa.x + (B.x - (await actorsInfo(page))[0].x), y: pa.y + (B.y - (await actorsInfo(page))[0].y) }, { steps: 14, settle: 300 });
  ok((await stat(page, 'greets')) === g0 + 1, 'dragging an animal onto another makes them greet');
  ok(await page.evaluate(() => document.querySelectorAll('.fx').length > 3), 'hearts appear when they meet');
  await T.up(); await sleep(300);
  // a third friend joins: little party with a rainbow
  await page.evaluate(() => { const st = window.__tp.stage, [a, b, c] = st.cur._actors; for (const [o, dx] of [[b, 0], [c, 30]]) { o.x = a.x + 200 > st.W ? a.x - 120 + dx : a.x + 120 + dx; o.y = a.y; st.render(o); } st.cur._partyAt = 0; });
  const pa2 = await topPoint(page, 0);
  const tgt = await page.evaluate(() => { const st = window.__tp.stage, [a, b] = st.cur._actors; return { dx: b.x - a.x, dy: b.y - a.y }; });
  await dragTo(T, pa2, { x: pa2.x + tgt.dx, y: pa2.y + tgt.dy }, { steps: 12, settle: 300 });
  ok(await page.evaluate(() => document.querySelectorAll('.rainbow-fx').length > 0), 'three animals together make a party (rainbow)');
  await T.up();
  ok(errs.length === 0, 'no errors in escalation/greeting ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 12. background taps spawn things; clouds rain; weather; time of day; sleep; next scene
{
  const { page, T, errs, ctx } = await open();
  await jump(page, 0);
  // the k-th free background spot (live: skips anything already sitting there, so repeated taps never land on a spawned thing)
  const freeAt = (region, k = 0) => page.evaluate(([region, k]) => { const zone = window.__tp.scenes[window.__tp.stage.idx].zone / 100 * innerHeight; const pts = [];
    for (let y = region === 'sky' ? 60 : zone + 20; y < (region === 'sky' ? zone - 10 : innerHeight - 140); y += 17) for (let x = 40; x < innerWidth - 40; x += 23) { const el = document.elementFromPoint(x, y); if (el && !el.closest('.tap, #next, #lock')) pts.push({ x, y }); }
    return pts.length ? pts[Math.floor(((k * 7) % 10) / 10 * pts.length)] : null; }, [region, k]);
  const sky = await freeAt('sky'), ground = await freeAt('ground');
  ok(!!sky && !!ground, 'found free background spots in sky and ground');
  const kinds = new Set();
  for (let i = 0; i < 4; i++) { const q = await freeAt('sky', i); await T.tap(q.x, q.y); await sleep(60); }
  const dk = await page.evaluate(() => [...document.querySelectorAll('.scene .drifter')].map((d) => d.dataset.kind));
  ok(await stat(page, 'spawns') >= 4 && dk.length >= 4, `tapping the sky makes things float up/across (${dk.join(',')})`);
  const e0 = await page.evaluate(() => document.querySelectorAll('.scene .ephem').length);
  for (let i = 0; i < 3; i++) { const q = await freeAt('ground', i); await T.tap(q.x, q.y); await sleep(60); }
  ok(await page.evaluate((e) => document.querySelectorAll('.scene .ephem').length >= e + 3, e0), 'tapping the ground makes things grow');
  const eph = await page.evaluate(() => { const el = document.querySelector('.scene .ephem'); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.6, v: el.dataset.voice }; });
  await sleep(500); await T.tap(eph.x, eph.y);
  ok(await page.evaluate((v) => window.__tp.audio.stats.lastName === v, eph.v), `tapping a grown thing plays its sound (${eph.v})`);
  for (let i = 0; i < 20; i++) { const q = await freeAt('ground', i) || ground; await T.tap(q.x, q.y); await sleep(15); }
  ok(await page.evaluate(() => window.__tp.stage.cur._ephem.length <= 8), 'grown things are capped (<= 8)');
  // tap a cloud: rain + flowers
  await page.evaluate(() => { const st = window.__tp.stage; st.spawn('cloud', st.W * 0.5, st.H * 0.15); });
  await sleep(500);
  const cl = await page.evaluate(() => { const el = [...document.querySelectorAll('.scene .drifter')].find((d) => d.dataset.voice === 'cloud' && d.getBoundingClientRect().top > 0); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.evaluate(() => { const st = window.__tp.stage; st.cur._ephem.splice(0).forEach((e) => e.remove()); });
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.drifter')?.dataset.voice, [cl.x, cl.y]);
  await T.tap(cl.x, cl.y); await sleep(120);
  ok(hit === 'cloud' && await page.evaluate(() => window.__tp.audio.stats.lastName === 'rain'), 'tapping a cloud makes it rain');
  await sleep(2800);
  ok(await page.evaluate(() => document.querySelectorAll('.scene .ephem').length >= 2), 'flowers pop up after the cloud rained');

  // weather from lots of quick taps
  await jump(page, 0);
  await page.waitForFunction(() => !document.querySelector('.scene .wx'), null, { timeout: 15000 });
  await page.evaluate(() => { const c = window.__tp.stage.cur; c._wxAt = 0; c._energy = 0; }); // skip the 20 s cool-down between two weathers
  const w0 = await stat(page, 'weather');
  const pts12 = []; for (let i = 0; i < 12; i++) pts12.push(await freeAt('sky', i) || sky);
  for (const q of pts12) { await T.tap(q.x, q.y, 20); await sleep(40); }
  ok(await page.evaluate(() => !!document.querySelector('.scene .wx.wx-rain')) && (await stat(page, 'weather')) === w0 + 1, 'a burst of taps brings rain');
  ok(await page.evaluate(() => document.querySelectorAll('.wx i').length >= 20 && document.querySelectorAll('*').length < 1500), 'rain is cheap (few elements)');
  await page.waitForFunction(() => !document.querySelector('.scene .wx'), null, { timeout: 15000 });
  ok(await page.evaluate(() => document.querySelectorAll('.rainbow-fx').length > 0), 'a rainbow follows the rain');
  // time of day
  const st = (code) => page.evaluate(code);
  const tapsNow = await st(() => window.__tp.stage.cur._taps);
  await st(() => { const s = window.__tp.stage; s.cur._taps = 27; s.count(1); });
  ok(await st(() => window.__tp.stage.cur.dataset.tod) === 'sunset', 'after ~28 taps the sky turns to sunset');
  await st(() => { const s = window.__tp.stage; s.cur._taps = 59; s.count(1); });
  await sleep(2000);
  const night = await st(() => { const s = window.__tp.stage.cur; return { tod: s.dataset.tod, stars: +getComputedStyle(s.querySelector('.stars')).opacity, moon: +getComputedStyle(s.querySelector('.moon-n')).opacity, sun: +getComputedStyle(s.querySelector('[data-prop=sun]')).opacity }; });
  ok(night.tod === 'night' && night.stars > 0.9 && night.moon > 0.9 && night.sun < 0.1, `after ~60 taps it is night: stars and moon out, sun gone ${JSON.stringify(night)}`);
  // sleepy animals at night
  await st(() => { const s = window.__tp.stage; s.last = Date.now() - 30000; });
  for (let i = 0; i < 60 && !(await st(() => !!document.querySelector('.actor.sleep'))); i++) await st(() => window.__tp.stage.tick());
  ok(await st(() => !!document.querySelector('.actor.sleep')), 'when it is quiet an animal falls asleep');
  await sleep(100); ok(await st(() => document.querySelectorAll('.fx').length > 0), 'sleeping animals send up zzz');
  const spt = await freeAt('ground'); await T.tap(spt.x, spt.y);
  ok(await st(() => !document.querySelector('.actor.sleep')), 'a tap wakes the sleepers');
  // after lots of play: the next scene
  const sceneBefore = await st(() => document.body.dataset.scene);
  await st(() => { const s = window.__tp.stage; s.cur._taps = 99; s.count(1); });
  await sleep(2600);
  ok(await st(() => document.body.dataset.scene) !== sceneBefore, 'after ~100 taps the scene moves on by itself');
  // the night scene is always night and does not cycle
  await jump(page, 9);
  await st(() => { const s = window.__tp.stage; s.cur._taps = 27; s.count(1); });
  ok(await st(() => window.__tp.stage.cur.dataset.tod) === 'night', 'the night scene stays night');
  ok(errs.length === 0, 'no errors in spawns/weather/time of day ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 13. catalogue: scenes, animals, real sounds
{
  const { page, ctx, errs } = await open();
  const cat = await page.evaluate(async () => {
    const { ANIMAL_NAMES } = await import('./js/art/animals.js'); const { SCENES } = await import('./js/scenes.js'); const { SAMPLES, VOICES, ALIASES } = await import('./js/voices.js');
    const st = window.__tp.stage, audio = window.__tp.audio, out = { scenes: SCENES.length, animals: ANIMAL_NAMES.length, missingArt: [], noVoice: [], perScene: [] };
    const used = new Set();
    for (let i = 0; i < SCENES.length; i++) {
      const d = SCENES[i]; for (const n of [...d.pool, ...(d.extras || [])]) { used.add(n); if (!ANIMAL_NAMES.includes(n)) out.missingArt.push(n); }
      st.jump(i); const acts = st.cur._actors; out.perScene.push([d.id, acts.length, acts.every((a) => a.el.querySelector('svg, img.cutout'))]);
      for (const k of [...d.spawnSky, ...d.spawnGround]) st.spawn(k, st.W * 0.5, st.H * 0.6);
    }
    for (const n of ANIMAL_NAMES) { const b = await audio.load(n); if (!b) out.noVoice.push(n); }
    out.used = used.size; out.samples = audio.stats.samples.length; out.sampleNames = Object.keys(SAMPLES).length; out.synthFallback = audio.stats.synth.length;
    return out;
  });
  ok(cat.scenes >= 10, `${cat.scenes} scenes`);
  ok(cat.animals >= 50, `${cat.animals} animals drawn (${cat.used} appear in scenes)`);
  ok(cat.missingArt.length === 0 && cat.noVoice.length === 0, 'every animal in every scene has art and a voice ' + cat.missingArt.concat(cat.noVoice).join(','));
  ok(cat.perScene.every(([, n, svg]) => n === 6 && svg), 'every scene shows 6 animals with art: ' + cat.perScene.map((p) => p[0]).join(','));
  ok(cat.sampleNames >= 36 && cat.samples >= 36, `real recordings loaded and decoded: ${cat.samples}/${cat.sampleNames}`);
  console.log(`INFO ${cat.synthFallback} voices fall back to synthesis (no recording)`);
  ok(errs.length === 0, 'no errors while visiting every scene and spawning everything ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 14. prefers-reduced-motion
{
  const { page, T, errs, ctx } = await open({ reducedMotion: 'reduce' });
  await jump(page, 0);
  const A = (await actorsInfo(page))[0];
  for (let i = 0; i < 5; i++) { const p = await topPoint(page, 0); await T.tap(p.x, p.y, 30); await sleep(200); }
  await sleep(400);
  const B = (await actorsInfo(page))[0];
  ok((await stat(page, 'zooms')) === 1 && Math.hypot(B.x - A.x, B.y - A.y) < 6, 'reduced motion: the zoomies are a dance in place, nothing rushes around');
  ok(await page.evaluate(() => document.querySelectorAll('.stars i').length <= 8), 'reduced motion: fewer decorations');
  ok(errs.length === 0, 'no errors in reduced-motion mode ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 15. bundled sounds: files, licenses, size (no browser needed)
{
  const { readFileSync, statSync, existsSync } = await import('node:fs');
  const src = JSON.parse(readFileSync(ROOT + 'assets/sounds/SOURCES.json', 'utf8')), assets = readFileSync(ROOT + 'ASSETS.md', 'utf8');
  const { SAMPLES } = await import(ROOT + 'js/voices.js');
  const names = Object.keys(src); let total = 0, bad = [];
  for (const n of names) {
    const f = ROOT + src[n].file; total += existsSync(f) ? statSync(f).size : 0;
    if (!existsSync(f) || src[n].license !== 'Creative Commons 0' || !assets.includes(src[n].source) || !src[n].author || SAMPLES[n] !== src[n].file) bad.push(n);
  }
  ok(names.length >= 36 && bad.length === 0, `${names.length} recordings: file exists, CC0, source+author listed in ASSETS.md, wired in voices.js (bad: ${bad.join(',') || 'none'})`);
  ok(total < 1024 * 1024, `all recordings together are small (${(total / 1024).toFixed(0)} KB)`);
  ok(Object.keys(SAMPLES).length === names.length, 'SAMPLES and SOURCES.json agree');
  const sw = readFileSync(ROOT + 'sw.js', 'utf8'); ok(sw.includes('tp-v4') && names.every((n) => sw.includes(`assets/sounds/${n}.mp3`)), 'service worker cache bumped and lists every recording');
}

// ---------------------------------------------------------------- 8. audio safety
{
  const { page, ctx } = await open();
  const res = await page.evaluate(async () => {
    const { audio } = window.__tp; const { VOICES, SAMPLES, ALIASES } = await import('./js/voices.js'); const out = {};
    const all = [...new Set([...Object.keys(VOICES), ...Object.keys(SAMPLES), ...Object.keys(ALIASES)])];
    for (const n of all) {
      const b = await audio.load(n); if (!b) { out[n] = null; continue; }
      const d = b.getChannelData(0); let peak = 0, nan = false; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; if (Number.isNaN(d[i])) nan = true; }
      out[n] = { peak, dur: b.duration, nan, wav: window.__wav ? Array.from(d.slice(0, 0)) : null };
    }
    return out;
  });
  const names = Object.keys(res);
  const bad = names.filter((n) => !res[n] || res[n].nan || res[n].peak > 0.61 || res[n].peak < 0.04 || res[n].dur > 3.2 || res[n].dur < 0.15);
  ok(names.length >= 70 && bad.length === 0, `all ${names.length} voices rendered, peak 0.04..0.6, 0.15..3.2s (bad: ${bad.join(',') || 'none'})`);
  const loud = names.filter((n) => res[n] && res[n].peak > 0.6);
  console.log('INFO max peak', Math.max(...names.map((n) => res[n]?.peak || 0)).toFixed(3));
  if (process.env.SAVE_SOUNDS) {
    mkdirSync(process.env.SAVE_SOUNDS, { recursive: true });
    for (const n of names) {
      const data = await page.evaluate((n) => { const b = window.__tp.audio.buffers.get(n); return { sr: b.sampleRate, d: Array.from(b.getChannelData(0)) }; }, n);
      const pcm = Buffer.alloc(44 + data.d.length * 2); pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + data.d.length * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
      pcm.writeUInt32LE(data.sr, 24); pcm.writeUInt32LE(data.sr * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(data.d.length * 2, 40);
      data.d.forEach((v, i) => pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
      writeFileSync(`${process.env.SAVE_SOUNDS}/${n}.wav`, pcm);
    }
  }
  await ctx.close();
}

// ---------------------------------------------------------------- v0.4 learning path
{
  const { page, T, errs, ctx } = await open({}, { stayHub: true });
  ok(await page.evaluate(() => document.body.dataset.mode === 'hub' && !document.getElementById('hub').hidden), 'hub with two modes after start');
  ok(await page.evaluate(() => !!document.getElementById('hub-play') && !!document.getElementById('hub-learn')), 'Play and Tasks buttons exist');
  await tapEl(page, T, 'hub-learn');
  await page.waitForFunction(() => document.body.dataset.mode === 'path');
  const stones = await page.evaluate(() => document.querySelectorAll('#path-track .stone').length);
  ok(stones >= 48, 'visible path has at least 48 stones (' + stones + ')');
  ok(await page.evaluate(() => !document.getElementById('hud').hidden && !document.getElementById('hud-home').hidden), 'home button on the path');
  // first stone is show-the-cat; tap it
  const s0 = await page.evaluate(() => { const b = document.querySelector('#path-track .stone').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await T.tap(s0.x, s0.y);
  await page.waitForFunction(() => document.body.dataset.mode === 'task');
  await sleep(600);
  const cards = await page.evaluate(() => document.querySelectorAll('#task-stage .t-card').length);
  ok(cards >= 2, 'show task deals at least 2 cards (' + cards + ')');
  ok(await page.evaluate(() => !document.getElementById('hud-ear').hidden), 'ear replay button on a task');
  // tap a wrong card if any, then the target
  const ids = await page.evaluate(() => [...document.querySelectorAll('#task-stage .t-card')].map((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, target: !!el._target, id: el.dataset.id }; }));
  const wrong = ids.find((c) => !c.target), right = ids.find((c) => c.target);
  if (wrong) { await T.tap(wrong.x, wrong.y); await sleep(400); }
  ok(right, 'a target card is present');
  if (right) { await T.tap(right.x, right.y); await sleep(500); }
  ok(errs.length === 0, 'no console errors in a show task: ' + errs.join(' | '));
  await ctx.close();
}
{
  // pet: find a pet stone and stroke it
  const { page, T, errs, ctx } = await open({}, { stayHub: true });
  await tapEl(page, T, 'hub-learn');
  await page.waitForFunction(() => document.body.dataset.mode === 'path');
  const hasPet = await page.evaluate(() => { const el = document.querySelector('#path-track .stone[data-fam="pet"]'); if (!el) return false; el.scrollIntoView({ block: 'center' }); el.click(); return true; });
  ok(hasPet, 'a pet stone is on the path');
  if (hasPet) {
    await page.waitForFunction(() => document.body.dataset.mode === 'task');
    await sleep(800);
    const c = await page.evaluate(() => { const el = document.querySelector('#task-stage .t-card.wants-pet, #task-stage .t-card[data-kind="cat"], #task-stage .t-card'); if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height * 0.4, w: b.width }; });
    if (c) {
      await T.down([{ x: c.x - c.w * 0.25, y: c.y }]);
      for (const t of [0.15, 0.4, 0.6, 0.85]) await T.move([{ x: c.x + c.w * (t - 0.5), y: c.y }]);
      await T.up();
      await sleep(400);
    }
  }
  ok(errs.length === 0, 'no console errors in a pet task: ' + errs.join(' | '));
  await ctx.close();
}

// ---------------------------------------------------------------- 9. offline PWA
{
  const { page, ctx } = await open({}, { start: false });
  await page.evaluate(() => navigator.serviceWorker.ready); await sleep(8000);
  await page.reload(); await page.waitForSelector('#start.show'); await sleep(500);
  const ctrl = await page.evaluate(() => !!navigator.serviceWorker.controller);
  ok(ctrl, 'service worker controls the page');
  const man = await page.evaluate(async () => (await (await fetch('manifest.webmanifest')).json()));
  ok(man.display === 'fullscreen' && man.orientation === 'any' && man.icons.length >= 3, 'manifest: fullscreen + any orientation + icons');
  await ctx.setOffline(true);
  await page.reload(); await page.waitForSelector('#start.show', { timeout: 8000 }).catch(() => {});
  ok(await page.evaluate(() => document.querySelectorAll('.scene .actor').length > 0), 'works offline after reload (service worker cache)');
  await ctx.setOffline(false);
  await ctx.close();
}

await browser.close(); srv?.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
