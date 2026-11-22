// Voice-channel tests: every line must play to completion unless an intentional
// interrupt (ear button) cuts it. Usage: CHROME=/usr/bin/google-chrome node tests/voice.mjs
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
let BASE = process.argv[2];
let srv;
if (!BASE) {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
  srv = createServer(async (req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p.endsWith('/')) p += 'index.html';
    try { const b = await readFile(join(ROOT, normalize(p))); res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); } });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  BASE = `http://127.0.0.1:${srv.address().port}/`;
}

let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PHONE = { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 11; Redmi) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/83.0.4103.106 Mobile Safari/537.36' };

const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ ...PHONE, locale: 'ru-RU' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
await page.goto(BASE + '?debug=1');
await page.waitForSelector('#start.show');

const cdp = await ctx.newCDPSession(page);
const T = {
  async down(pts) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) }); },
  async move(pts) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) }); },
  async up() { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); },
  async tap(x, y, hold = 25) { await this.down([{ x, y }]); await sleep(hold); await this.up(); },
};
async function tapEl(id) {
  const r = await page.evaluate((id) => { const b = document.getElementById(id).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, id);
  await T.tap(r.x, r.y);
}

await T.tap(196, 426);
await page.waitForSelector('#hub:not([hidden])');
await page.waitForFunction(() => window.__tp && window.__tp.audio && window.__tp.audio.ctx);

function log() { return page.evaluate(() => window.__tp.audio.speechLog.slice()); }
function clearLog() { return page.evaluate(() => { window.__tp.audio.clearSpeechLog(); }); }
async function waitFor(pred, ms = 12000, step = 50) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const L = await log();
    if (pred(L)) return L;
    await sleep(step);
  }
  return log();
}
const complete = (L, id) => {
  const starts = L.filter((e) => e.event === 'start' && e.id === id);
  const ends = L.filter((e) => e.event === 'end' && e.id === id);
  const cancels = L.filter((e) => e.event === 'cancel' && e.id === id);
  return { starts, ends, cancels };
};
const playedThrough = (L, id) => {
  const { starts, ends } = complete(L, id);
  if (!starts.length || !ends.length) return false;
  return ends.some((e) => e.expected > 0 && e.elapsed >= e.expected * 0.8);
};
const fmt = (L) => L.map((e) => `${e.event}:${e.id}${e.cancelled ? '!c' : ''}${e.elapsed != null ? '@' + e.elapsed.toFixed(2) : ''}`).join(' ');

// ---------------------------------------------------------------- 1. queue: second line waits, first plays through
await page.evaluate(() => window.__tp.audio.whenIdle());
await sleep(50);
await clearLog();
await page.evaluate(async () => {
  const a = window.__tp.audio;
  a.speak('hi');
  a.speak('yes');
  await a.whenIdle();
});
{
  const L = await log();
  const hi = complete(L, 'hi');
  const yes = complete(L, 'yes');
  ok(hi.starts.length === 1 && hi.ends.length === 1 && hi.cancels.length === 0, 'queue: hi starts and ends once, never cancelled  ' + fmt(L));
  ok(playedThrough(L, 'hi'), 'queue: hi plays to completion (' + (hi.ends[0] && hi.ends[0].elapsed) + ' / ' + (hi.ends[0] && hi.ends[0].expected) + 's)');
  ok(yes.starts.length === 1 && yes.ends.length === 1 && yes.cancels.length === 0, 'queue: yes starts and ends once after hi');
  ok(playedThrough(L, 'yes'), 'queue: yes plays to completion');
  const ev = L.filter((e) => e.event === 'start' || e.event === 'end').map((e) => e.event + ':' + e.id);
  ok(JSON.stringify(ev) === JSON.stringify(['start:hi', 'end:hi', 'start:yes', 'end:yes']), 'queue order is start/end hi then start/end yes  ' + ev.join(' '));
}

// ---------------------------------------------------------------- 2. SFX / animal sounds must not cut voice
await clearLog();
await page.evaluate(async () => {
  const a = window.__tp.audio;
  const p = a.speak('lets_task');
  a.play('sparkle', { gain: 0.8 });
  a.play('cat', { gain: 0.8 });
  a.nope();
  a.note();
  await p;
  await a.whenIdle();
});
{
  const L = await log();
  ok(playedThrough(L, 'lets_task') && complete(L, 'lets_task').cancels.length === 0, 'SFX/animal/nope/note do not cancel lets_task  ' + fmt(L));
}

// ---------------------------------------------------------------- 3. intentional interrupt (ear-style) replaces the current line
await clearLog();
await page.evaluate(async () => {
  const a = window.__tp.audio;
  a.speak('no_try'); // 2.59s
  await new Promise((r) => setTimeout(r, 250));
  await a.speak('yes', { interrupt: true, clearQueue: true });
  await a.whenIdle();
});
{
  const L = await log();
  const nt = complete(L, 'no_try');
  const yes = complete(L, 'yes');
  ok(nt.starts.length === 1 && nt.cancels.length === 1 && nt.ends.length === 0, 'interrupt: no_try starts then is cancelled  ' + fmt(L));
  ok(nt.cancels[0] && nt.cancels[0].elapsed < 1.0, 'interrupt: no_try was cut early (elapsed ' + (nt.cancels[0] && nt.cancels[0].elapsed) + 's)');
  ok(playedThrough(L, 'yes') && yes.cancels.length === 0, 'interrupt: replacement yes plays to completion');
}

// ---------------------------------------------------------------- 4. stale decode cannot restart a cancelled line
await clearLog();
await page.evaluate(async () => {
  const a = window.__tp.audio;
  // force a fresh decode so both requests are in-flight together
  a.speechBufs.delete('hi'); a.speechJobs.delete('hi');
  a.speechBufs.delete('later'); a.speechJobs.delete('later');
  a.speak('hi');
  a.speak('later', { interrupt: true, clearQueue: true });
  await a.whenIdle();
});
{
  const L = await log();
  const later = complete(L, 'later');
  ok(playedThrough(L, 'later') && later.cancels.length === 0, 'stale-load race: later plays to completion  ' + fmt(L));
  ok(complete(L, 'later').starts.length === 1, 'stale-load race: later starts only once');
  const hiEnds = complete(L, 'hi').ends.length;
  ok(hiEnds === 0, 'stale-load race: cancelled hi never starts after later (ends=' + hiEnds + ')  ' + fmt(L));
}

// ---------------------------------------------------------------- 5. UI: intro lines (lets_task, prompt, watch, your_turn) all complete
await page.evaluate(() => window.__tp.learn.resetProgress());
await clearLog();
await tapEl('hub-learn');
await page.waitForFunction(() => document.body.dataset.mode === 'path');
await sleep(200);
const stone = await page.evaluate(() => { const b = document.querySelector('#path-track .stone').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
await T.tap(stone.x, stone.y);
await page.waitForFunction(() => document.body.dataset.mode === 'task');
const intro = await waitFor((L) => L.some((e) => e.event === 'end' && e.id === 'your_turn'), 16000);
{
  const ids = intro.filter((e) => e.event === 'start').map((e) => e.id);
  ok(ids[0] === 'lets_task', 'intro starts with lets_task, got ' + ids.join(' > '));
  ok(ids.includes('watch') && ids.includes('your_turn') && ids.length >= 4, 'intro includes prompt, watch, your_turn  ' + ids.join(' > '));
  const cancelled = intro.filter((e) => e.event === 'cancel');
  ok(cancelled.length === 0, 'intro: no line cancelled  ' + fmt(intro));
  const ends = intro.filter((e) => e.event === 'end');
  ok(ends.length >= 4 && ends.every((e) => e.expected > 0 && e.elapsed >= e.expected * 0.8), 'intro: every ended line played to completion  ' + fmt(intro));
}

// ---------------------------------------------------------------- 6. fast taps during a new prompt do not kill it
await page.evaluate(() => { window.__tp.learn.resetProgress(); });
// back to path and open a fresh first stone (demo/prompt again)
await tapEl('hud-back');
await page.waitForFunction(() => document.body.dataset.mode === 'path');
await sleep(150);
await page.evaluate(() => window.__tp.audio.clearSpeechLog());
{
  const s = await page.evaluate(() => { const b = document.querySelector('#path-track .stone').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await T.tap(s.x, s.y);
  await page.waitForFunction(() => document.body.dataset.mode === 'task');
  const afterLets = await waitFor((L) => L.some((e) => e.event === 'start' && e.id !== 'lets_task' && e.id !== 'later' && e.id !== 'home'), 8000);
  const promptId = (afterLets.find((e) => e.event === 'start' && e.id !== 'lets_task') || {}).id;
  ok(!!promptId, 'fast-tap: prompt started (' + promptId + ')');
  // spam taps on cards and empty space while the prompt is playing
  const pts = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#task-stage .t-card')].map((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    return cards.concat([{ x: 40, y: 80 }, { x: 350, y: 200 }, { x: 200, y: 700 }]);
  });
  for (let i = 0; i < 6; i++) {
    for (const p of pts) await T.tap(p.x, p.y, 15);
  }
  const after = await waitFor((L) => L.some((e) => e.event === 'end' && e.id === promptId), 8000);
  const p = complete(after, promptId);
  ok(playedThrough(after, promptId), 'fast-tap: prompt ' + promptId + ' played to completion  ' + fmt(after));
  // a cancel of the prompt itself would be a failure (feedback may queue after it)
  ok(p.cancels.length === 0, 'fast-tap: prompt was not cancelled  ' + fmt(after));
}

// ---------------------------------------------------------------- 7. wrong answer: no_* plays to completion (after intro)
await tapEl('hud-back');
await page.waitForFunction(() => document.body.dataset.mode === 'path');
await page.evaluate(() => { window.__tp.learn.resetProgress(); window.__tp.audio.clearSpeechLog(); });
{
  const s = await page.evaluate(() => { const b = document.querySelector('#path-track .stone').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await T.tap(s.x, s.y);
  await page.waitForFunction(() => document.body.dataset.mode === 'task');
  await waitFor((L) => L.some((e) => e.event === 'end' && e.id === 'your_turn'), 16000);
  await page.evaluate(() => window.__tp.audio.clearSpeechLog());
  const wrong = await page.evaluate(() => {
    const el = [...document.querySelectorAll('#task-stage .t-card')].find((c) => !c._target);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  ok(!!wrong, 'wrong-answer: a non-target card exists');
  if (wrong) {
    await T.tap(wrong.x, wrong.y);
    const L = await waitFor((lg) => lg.some((e) => e.event === 'end' && /^no[._]/.test(e.id)), 8000);
    const id = (L.find((e) => e.event === 'start' && /^no[._]/.test(e.id)) || {}).id;
    ok(id && playedThrough(L, id) && complete(L, id).cancels.length === 0, 'wrong-answer: ' + id + ' plays to completion  ' + fmt(L));
  }
}

// ---------------------------------------------------------------- 8. ear button restarts the prompt; the restart plays through
await tapEl('hud-back');
await page.waitForFunction(() => document.body.dataset.mode === 'path');
await page.evaluate(() => { window.__tp.learn.resetProgress(); window.__tp.audio.clearSpeechLog(); });
{
  const s = await page.evaluate(() => { const b = document.querySelector('#path-track .stone').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await T.tap(s.x, s.y);
  await page.waitForFunction(() => document.body.dataset.mode === 'task');
  const afterLets = await waitFor((L) => L.some((e) => e.event === 'start' && e.id !== 'lets_task'), 8000);
  const promptId = (afterLets.find((e) => e.event === 'start' && e.id !== 'lets_task') || {}).id;
  await sleep(200);
  await tapEl('hud-ear');
  const L = await waitFor((lg) => {
    const starts = lg.filter((e) => e.event === 'start' && e.id === promptId);
    const ends = lg.filter((e) => e.event === 'end' && e.id === promptId);
    return starts.length >= 2 && ends.length >= 1;
  }, 10000);
  const p = complete(L, promptId);
  ok(p.starts.length >= 2, 'ear: prompt starts again after replay (starts=' + p.starts.length + ')  ' + fmt(L));
  ok(p.cancels.length >= 1, 'ear: the in-flight prompt is cancelled so it can restart');
  ok(p.ends.some((e) => e.expected > 0 && e.elapsed >= e.expected * 0.8), 'ear: the restarted prompt plays to completion  ' + fmt(L));
}

// ---------------------------------------------------------------- 9. success voice plays to completion
await tapEl('hud-back');
await page.waitForFunction(() => document.body.dataset.mode === 'path');
await page.evaluate(() => { window.__tp.learn.resetProgress(); window.__tp.audio.clearSpeechLog(); });
{
  const s = await page.evaluate(() => { const b = document.querySelector('#path-track .stone').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await T.tap(s.x, s.y);
  await page.waitForFunction(() => document.body.dataset.mode === 'task');
  await waitFor((L) => L.some((e) => e.event === 'end' && e.id === 'your_turn'), 16000);
  await page.evaluate(() => window.__tp.audio.clearSpeechLog());
  const right = await page.evaluate(() => {
    const el = [...document.querySelectorAll('#task-stage .t-card')].find((c) => c._target);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  ok(!!right, 'success: a target card exists');
  if (right) {
    await T.tap(right.x, right.y);
    const L = await waitFor((lg) => lg.some((e) => e.event === 'end' && /^ok_/.test(e.id)), 8000);
    const id = (L.find((e) => e.event === 'start' && /^ok_/.test(e.id)) || {}).id;
    ok(id && playedThrough(L, id) && complete(L, id).cancels.length === 0, 'success: ' + id + ' plays to completion  ' + fmt(L));
  }
}

ok(errs.length === 0, 'no console/page errors  ' + errs.join(' | '));

await ctx.close();
await browser.close();
if (srv) srv.close();
console.log(fails ? `\n${fails} voice test(s) failed` : '\nall voice tests passed');
process.exit(fails ? 1 : 0);
