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
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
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

async function open(opts = {}, { start = true, query = '?debug=1', native = false } = {}) {
  const ctx = await browser.newContext({ ...PHONE, locale: 'en-US', ...opts });
  if (native) await ctx.addInitScript(() => { window.__calls = []; window.AndroidKiosk = { exit() { window.__calls.push('exit'); }, onLock() { window.__calls.push('lock'); }, onUnlock() { window.__calls.push('unlock'); } }; });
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
  if (start) { await T.tap(196, 426); await page.waitForFunction(() => document.body.dataset.locked === '1'); await sleep(300); }
  return { ctx, page, T, errs, cdp };
}
const W = 393, H = 852;
const CORNER = { tl: [20, 20], tr: [W - 20, 20], br: [W - 20, H - 20], bl: [20, H - 20] };
const adult = (page) => page.evaluate(() => document.body.dataset.adult || '');
async function exitGesture(T, order = ['tr', 'br', 'bl'], holdMs = 2000, gap = 120) {
  const [x, y] = CORNER.tl; await T.down([{ x, y }]); await sleep(holdMs); await T.up(); await sleep(gap);
  for (const c of order) { await T.tap(...CORNER[c], 60); await sleep(gap); }
}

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
  // background tap
  const played0 = await page.evaluate(() => window.__tp.audio.stats.played);
  const free = await page.evaluate(() => { for (let y = 40; y < 800; y += 30) for (let x = 30; x < 380; x += 30) { const el = document.elementFromPoint(x, y); if (el && !el.closest('.tap, #next')) return { x, y }; } return { x: 196, y: 60 }; });
  await T.tap(free.x, free.y); await sleep(50);
  ok(await page.evaluate(() => window.__tp.audio.stats.lastName === 'note'), 'background tap plays a chime');
  ok(await page.evaluate((p) => window.__tp.audio.stats.played > p, played0), 'background tap counted');
  // morph after 5 taps on one animal
  const a0 = actors[0]; const v0 = a0.v;
  for (let i = 0; i < 5; i++) { await T.tap(a0.x, a0.y); await sleep(170); }
  await sleep(1300);
  ok(await page.evaluate((x) => { const els = [...document.querySelectorAll('.actor')]; return els.some((e) => e.dataset.taps === '0' && e.dataset.voice !== x) && !els.some((e) => e.dataset.voice === x && +e.dataset.taps >= 5); }, v0), 'actor transforms into another animal after 5 taps');
  ok(errs.length === 0, 'no errors during taps ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 3. scenes: swipe, button, screenshots
{
  const { page, T, errs, ctx } = await open();
  const scene = () => page.evaluate(() => document.body.dataset.scene);
  const s0 = await scene();
  await T.down([{ x: 330, y: 400 }]); for (let i = 1; i <= 6; i++) { await T.move([{ x: 330 - i * 45, y: 405 }]); await sleep(15); } await T.up(); await sleep(900);
  const s1 = await scene(); ok(s1 !== s0, `swipe left changes scene (${s0} -> ${s1})`);
  await T.down([{ x: 60, y: 400 }]); for (let i = 1; i <= 6; i++) { await T.move([{ x: 60 + i * 45, y: 405 }]); await sleep(15); } await T.up(); await sleep(900);
  ok((await scene()) === s0, 'swipe right goes back');
  await T.down([{ x: 200, y: 400 }]); await T.move([{ x: 230, y: 402 }]); await sleep(20); await T.up(); await sleep(300);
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
    for (let i = 0; i < 5; i++) {
      await sleep(900); const id = await scene(); seen.add(id);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${i + 1}-${id}.png` });
      await T.tap(vp.width / 2, vp.height - 40); await sleep(900);
    }
  }
  ok(seen.size === 5, 'all 5 scenes reachable: ' + [...seen].join(','));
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

// ---------------------------------------------------------------- 5. adult exit + PIN
{
  const { page, T, errs, ctx } = await open({}, { native: true });
  await exitGesture(T);
  ok(await adult(page) === 'pin', 'exact gesture (hold TL, tap TR,BR,BL) opens PIN pad');
  const tapKey = async (k) => { const b = page.locator(`#adult .pad [data-k="${k}"]`); await b.tap(); await sleep(40); };
  for (const d of '9999') await tapKey(d); await sleep(150);
  ok(await page.evaluate(() => /Wrong/.test(document.querySelector('#adult .msg').textContent)) && await adult(page) === 'pin', 'wrong PIN rejected');
  for (const d of '1234') await tapKey(d); await sleep(250);
  ok(await adult(page) === 'panel', 'default PIN 1234 opens the parent panel');
  ok(await page.evaluate(() => { const v = localStorage.getItem('tp.pin'); return v && v.startsWith('"s:') && !v.includes('1234'); }), 'PIN stored salted+hashed (not plain)');
  // volume + mute
  await page.evaluate(() => { const s = document.getElementById('vol'); s.value = 20; s.dispatchEvent(new Event('input', { bubbles: true })); });
  ok(await page.evaluate(() => Math.abs(window.__tp.audio.volume - 0.2) < 0.01 && window.__tp.audio.master.gain.value <= 0.85), 'volume slider works, master gain capped');
  await page.locator('#mute').check(); await sleep(100);
  ok(await page.evaluate(() => window.__tp.audio.muted === true), 'mute works');
  await page.locator('#mute').uncheck();
  // change PIN
  await page.locator('[data-act=pin]').tap(); await sleep(100);
  for (const d of '4321') await tapKey(d); await sleep(100);
  for (const d of '4321') await tapKey(d); await sleep(300);
  ok(await adult(page) === 'panel', 'PIN changed (back at panel)');
  await page.locator('[data-act=resume]').tap(); await sleep(200);
  ok(await adult(page) === '', 'resume closes the panel');
  await exitGesture(T);
  for (const d of '1234') await tapKey(d); await sleep(250);
  ok(await adult(page) === 'pin', 'old PIN no longer works');
  for (const d of '4321') await tapKey(d); await sleep(250);
  ok(await adult(page) === 'panel', 'new PIN works');
  const url0 = page.url();
  await page.locator('[data-act=exit]').tap(); await sleep(600);
  ok(await page.evaluate(() => document.body.dataset.locked === '0'), 'Unlock & exit releases the lock');
  ok(await page.evaluate(() => window.__calls.includes('exit') && window.__calls.includes('unlock')), 'native bridge AndroidKiosk.exit() called');
  ok(await page.evaluate(() => !document.getElementById('start').hidden), 'play overlay shown again (tap to lock again)');
  ok(page.url() === url0, 'still on page after exit (history unwound)');
  ok(errs.length === 0, 'no errors ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 6. gesture must not open accidentally
{
  const { page, T, ctx } = await open();
  const closed = async (m) => ok(await adult(page) !== 'pin' && await adult(page) !== 'panel', m);
  await exitGesture(T, ['tr', 'bl', 'br']); await closed('wrong corner order does not open');
  await sleep(300); await exitGesture(T, ['br', 'tr', 'bl']); await closed('another wrong order does not open');
  await sleep(300); await exitGesture(T, ['tr', 'br'], 2000); await closed('only two corners does not open');
  await sleep(300); await exitGesture(T, ['tr', 'br', 'bl'], 1200); await closed('hold too short (1.2s) does not open');
  await sleep(300); // slow taps
  { const [x, y] = CORNER.tl; await T.down([{ x, y }]); await sleep(2000); await T.up(); for (const c of ['tr', 'br', 'bl']) { await T.tap(...CORNER[c], 1000); } await closed('slow (1s) corner presses do not count'); }
  await sleep(300); // tap elsewhere in the middle resets
  { const [x, y] = CORNER.tl; await T.down([{ x, y }]); await sleep(2000); await T.up(); await T.tap(...CORNER.tr, 50); await T.tap(200, 400, 50); await T.tap(...CORNER.br, 50); await T.tap(...CORNER.bl, 50); await closed('tap in the middle resets the sequence'); }
  await sleep(300); // two fingers
  { const [x, y] = CORNER.tl; await T.down([{ x, y }, { x: 200, y: 400 }]); await sleep(2000); await T.up(); for (const c of ['tr', 'br', 'bl']) await T.tap(...CORNER[c], 50); await closed('multi-finger hold does not arm'); }
  await sleep(300); // drift during hold
  { const [x, y] = CORNER.tl; await T.down([{ x, y }]); await sleep(800); await T.move([{ x: 90, y: 90 }]); await sleep(1400); await T.up(); for (const c of ['tr', 'br', 'bl']) await T.tap(...CORNER[c], 50); await closed('finger drifting out of the corner cancels'); }
  await sleep(300); // window timeout
  { const [x, y] = CORNER.tl; await T.down([{ x, y }]); await sleep(2000); await T.up(); await sleep(8600); for (const c of ['tr', 'br', 'bl']) await T.tap(...CORNER[c], 50); await closed('sequence after 8s window expired does not open'); }
  await sleep(300); // sanity: the right one still works
  await exitGesture(T); ok(await adult(page) === 'pin', 'correct gesture still opens after all the failed attempts');
  await ctx.close();
}

// ---------------------------------------------------------------- 7. tap storm
{
  const { page, T, errs, ctx } = await open();
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  let opened = 0, maxActive = 0, maxFx = 0;
  for (let i = 0; i < 300; i++) {
    const r = rnd();
    let x, y;
    if (r < 0.35) { const c = Object.values(CORNER)[Math.floor(rnd() * 4)]; x = Math.max(1, c[0] + (rnd() - 0.5) * 40); y = Math.max(1, c[1] + (rnd() - 0.5) * 40); }
    else { x = 1 + rnd() * (W - 2); y = 1 + rnd() * (H - 2); }
    const hold = rnd() < 0.1 ? 300 + rnd() * 1100 : rnd() * 120;       // toddlers rest their fingers: up to 1.4 s
    if (rnd() < 0.08) { await T.down([{ x, y }]); for (let k = 1; k <= 4; k++) { await T.move([{ x: x + (rnd() - 0.5) * 300, y: y + (rnd() - 0.5) * 300 }]); await sleep(10); } await T.up(); }
    else if (rnd() < 0.05) { await T.down([{ x, y }, { x: W - x, y: H - y }]); await sleep(hold); await T.up(); }
    else await T.tap(x, y, hold);
    await sleep(8);
    if (i % 20 === 0) { const s = await page.evaluate(() => ({ a: window.__tp.audio.active, fx: document.querySelectorAll('.fx').length, ad: document.body.dataset.adult || '' })); maxActive = Math.max(maxActive, s.a); maxFx = Math.max(maxFx, s.fx); if (s.ad === 'pin' || s.ad === 'panel') opened++; }
  }
  const end = await page.evaluate(() => ({ ad: document.body.dataset.adult || '', locked: document.body.dataset.locked, nodes: document.querySelectorAll('*').length, played: window.__tp.audio.stats.played, a: window.__tp.audio.active }));
  ok(opened === 0 && end.ad !== 'pin' && end.ad !== 'panel', '300-tap random storm never opened the adult panel');
  ok(end.locked === '1', 'still locked after the storm');
  ok(maxActive <= 8 && end.a <= 8, 'audio polyphony capped (max ' + Math.max(maxActive, end.a) + ')');
  ok(maxFx <= 90 && end.nodes < 1500, `DOM stays bounded (fx max ${maxFx}, nodes ${end.nodes})`);
  ok(end.played > 100, 'storm produced sounds: ' + end.played);
  ok(errs.length === 0, 'no errors in storm ' + errs.join('|'));
  await ctx.close();
}

// ---------------------------------------------------------------- 8. audio safety
{
  const { page, ctx } = await open();
  const res = await page.evaluate(async () => {
    const { audio } = window.__tp; const { VOICES } = await import('./js/voices.js'); const out = {};
    for (const n of Object.keys(VOICES)) {
      const b = await audio.load(n); if (!b) { out[n] = null; continue; }
      const d = b.getChannelData(0); let peak = 0, nan = false; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; if (Number.isNaN(d[i])) nan = true; }
      out[n] = { peak, dur: b.duration, nan, wav: window.__wav ? Array.from(d.slice(0, 0)) : null };
    }
    return out;
  });
  const names = Object.keys(res);
  const bad = names.filter((n) => !res[n] || res[n].nan || res[n].peak > 0.61 || res[n].peak < 0.04 || res[n].dur > 2.2 || res[n].dur < 0.15);
  ok(names.length >= 45 && bad.length === 0, `all ${names.length} voices rendered, peak 0.04..0.6, 0.15..2.2s (bad: ${bad.join(',') || 'none'})`);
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

// ---------------------------------------------------------------- 9. offline PWA
{
  const { page, ctx } = await open({}, { start: false });
  await page.evaluate(() => navigator.serviceWorker.ready); await sleep(1500);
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
