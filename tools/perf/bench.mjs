// キーを 打ってから 次のキーが 出るまでの 速さを 測る。
//   node tools/perf/bench.mjs           （ふつうの CPU と 6分の1の CPU）
// Playwright は tools/e2e-balance の ものを 使う。Chrome が 必要。
import { chromium } from '../e2e-balance/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (file.endsWith('/')) file += 'index.html';
  fs.readFile(file, (err, data) => {
    res.writeHead(err ? 404 : 200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(0);
const url = `http://localhost:${server.address().port}/`;

const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? NaN;
const p95 = a => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)] ?? NaN;
const f = n => n.toFixed(1).padStart(7);

// ページの中で 1キー打って、画面が 変わるまでを 測る
function probe() {
  const nextKey = () => (document.querySelector('.battle-progress__cell--next') ?? document.querySelector('.battle-question__alpha'))?.textContent.trim()[0]?.toLowerCase();
  const signature = () => [document.querySelector('.battle-question')?.textContent, document.querySelector('.key-cap--next')?.textContent,
    document.querySelectorAll('.battle-progress__cell--done').length, document.querySelector('.battle-status__earned')?.textContent].join('|');
  const word = () => document.querySelector('.battle-question__hira')?.textContent ?? '';
  window.__tap = () => new Promise(resolve => {
    const key = nextKey();
    if (!key) return resolve(null);
    const before = signature();
    const wordBefore = word();
    const lastLetter = !!document.querySelector('.battle-progress') && !document.querySelector('.battle-progress__cell--pending');
    const enemy = document.querySelector('.battle-enemy__label')?.textContent;
    const hp = document.querySelector('.battle-enemy__hp-header')?.textContent;
    let start;
    let dom;
    let fade = 0;
    const done = () => {
      observer.disconnect();
      requestAnimationFrame(() => {
        for (const a of document.getAnimations()) {
          if (a.transitionProperty && a.effect.target.matches('.key-cap, .battle-progress__cell')) fade = Math.max(fade, a.effect.getTiming().duration);
        }
        setTimeout(() => resolve({ dom, fade, paint: performance.now() - start, lastLetter }), 0);
      });
    };
    const observer = new MutationObserver(() => {
      if (dom !== undefined || signature() === before) return;
      dom = performance.now() - start;
      done();
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    start = performance.now();
    window.dispatchEvent(new KeyboardEvent('keydown', { key }));
    setTimeout(() => { if (dom === undefined) { observer.disconnect(); resolve({ dom: null }); } }, 2000);
  });
  // 1もんぶんを gap ms おきに つづけて打って、何打 受けつけられるか
  window.__burst = async gap => {
    const cells = [...document.querySelectorAll('.battle-progress__cell:not(.battle-progress__cell--done)')];
    const keys = cells.slice(0, -1).map(c => c.textContent.toLowerCase()); // さいごの 1打は のこす
    const count = () => document.querySelectorAll('.battle-progress__cell--done').length;
    const before = count();
    for (const key of keys) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await new Promise(r => setTimeout(r, gap));
    }
    await new Promise(r => setTimeout(r, 100));
    return { sent: keys.length, accepted: count() - before };
  };
  // 単語を 打ち終えた 直後（次の もんだいが 出る前）の 1打が 使われるか
  window.__early = async () => {
    const press = key => window.dispatchEvent(new KeyboardEvent('keydown', { key }));
    const word = () => document.querySelector('.battle-question__hira')?.textContent + '|' + document.querySelector('.battle-status__accuracy--good, .battle-status__accuracy--ok, .battle-status__accuracy--bad')?.textContent;
    const keys = [...document.querySelectorAll('.battle-progress__cell:not(.battle-progress__cell--done)')].map(c => c.textContent.toLowerCase());
    for (const key of keys) { press(key); await new Promise(r => setTimeout(r, 0)); }
    const before = word();
    press('q'); // 待たずに もう 1打
    await new Promise(r => setTimeout(r, 30));
    return word() !== before;
  };
  // 打ち終わってから つぎの もんだいが 打てるように なるまで
  window.__wait = () => new Promise(resolve => {
    const start = performance.now();
    const ready = () => document.querySelector('.battle-progress__cell--next') && !document.querySelector('.battle-progress__cell--done');
    const poll = () => {
      if (ready()) return resolve(performance.now() - start);
      if (performance.now() - start > 3000) return resolve(null);
      requestAnimationFrame(poll);
    };
    poll();
  });
}

async function measure(browser, stageId, throttle, keys) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await context.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('kba-tutorial-done', '1');
    localStorage.setItem('kba-fp-shown', '1');
    localStorage.setItem('kba-mute', '0');
    const now = new Date().toISOString();
    localStorage.setItem('kba-saves', JSON.stringify([{ id: '1', name: 'ファイル 1', createdAt: now, lastPlayedAt: now, playtimeMin: 0,
      coins: 0, weapon: 'wood', armor: 'cloth', ownedWeapons: ['wood'], ownedArmors: ['cloth'], progress: {}, maxUnlocked: 56, keyStats: {} }]));
  });
  const loadStart = Date.now();
  await page.goto(url);
  await page.waitForSelector('.game-viewport button');
  const load = Date.now() - loadStart;
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await page.keyboard.press('1');
  await page.waitForSelector('.stage-node__btn');
  await page.evaluate(id => [...document.querySelectorAll('.stage-node__btn')].find(b => b.getAttribute('aria-label').startsWith(`ステージ ${id}`)).click(), stageId);
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.battle-home');
  await page.keyboard.press('f');
  await page.keyboard.press('j');
  await page.waitForTimeout(800);
  await page.evaluate(probe);

  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const before = await metrics();
  const dom = [];
  const paint = [];
  const waits = [];
  const fades = [];
  let count = 0;
  while (count < keys) {
    const r = await page.evaluate(() => window.__tap());
    if (!r) break;
    if (r.dom == null) break;
    count += 1;
    if (!r.lastLetter) { dom.push(r.dom); paint.push(r.paint); fades.push(r.fade); }
    else if (stageId > 12) {
      const w = await page.evaluate(() => window.__wait());
      if (w != null) waits.push(w);
    }
    await page.waitForTimeout(stageId > 12 ? 30 : 800);
  }
  const after = await metrics();
  await page.waitForTimeout(1500);
  if (process.env.ANIMS) console.log(await page.evaluate(() => [...new Set(document.getAnimations().map(a => a.animationName))].join(',')));
  const idleStart = await metrics();
  await page.waitForTimeout(3000);
  const idleEnd = await metrics();
  const idle = (idleEnd.TaskDuration - idleStart.TaskDuration) / 3 * 100;
  const bursts = {};
  let early = null;
  if (stageId > 12) {
    early = await page.evaluate(() => window.__early());
    await page.waitForTimeout(700);
  }
  if (stageId > 12) {
    for (const gap of [0, 8, 30]) {
      let sent = 0;
      let accepted = 0;
      for (let i = 0; i < 6; i++) {
        const r = await page.evaluate(g => window.__burst(g), gap);
        sent += r.sent;
        accepted += r.accepted;
        // のこりを 打って つぎの もんだいへ
        for (let k = 0; k < 40; k++) {
          const t = await page.evaluate(() => window.__tap());
          if (!t || t.dom == null || t.lastLetter) break;
        }
        await page.evaluate(() => window.__wait());
        await page.waitForTimeout(700);
      }
      bursts[gap] = `${accepted}/${sent}`;
    }
  }
  await context.close();
  const per = name => (after[name] - before[name]) * 1000 / Math.max(1, count);
  return { early, load, fades, idle, bursts, count, errors, dom, paint, waits, script: per('ScriptDuration'), style: per('RecalcStyleDuration'), layout: per('LayoutDuration') };
}

const browser = await chromium.launch({ channel: 'chrome' });
console.log('ステージ CPU   打数 | 次キー表示 中央値  95% | 画面に出るまで | 次の問題まで | 1打の JS  スタイル  レイアウト (ms)');
for (const throttle of [1, 6]) {
  for (const stageId of [1, 39]) {
    const r = await measure(browser, stageId, throttle, stageId === 1 ? 12 : 40);
    console.log(`${String(stageId).padStart(6)} 1/${throttle} ${String(r.count).padStart(5)} |${f(median(r.dom))}${f(p95(r.dom))} |${f(median(r.paint))}        |${r.waits.length ? f(median(r.waits)) : '     --'}      |${f(r.script)}${f(r.style)}${f(r.layout)}${r.errors.length ? '  errors: ' + r.errors[0] : ''}`);
    console.log(`        キーの色が 切りかわりきるまで +${median(r.fades)}ms   まっている間の CPU ${r.idle.toFixed(1)}%`);
    if (stageId > 12) console.log(`        つづけて打った 受けつけ: 0ms間隔 ${r.bursts[0]}  8ms間隔 ${r.bursts[8]}  30ms間隔 ${r.bursts[30]}   起動 ${r.load}ms   単語の直後の 1打: ${r.early ? '受けつけた' : '捨てられた'}`);
  }
}
for (const latency of [100]) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: 1.25e6, uploadThroughput: 1.25e6 });
  const times = [];
  for (let i = 0; i < 3; i++) {
    await cdp.send('Network.clearBrowserCache');
    const start = Date.now();
    await page.goto(url);
    await page.waitForSelector('.game-viewport button', { timeout: 60000 });
    times.push(Date.now() - start);
  }
  console.log(`起動（回線の 遅れ ${latency}ms・10Mbps、キャッシュなし） ${median(times)}ms`);
  await context.close();
}
await browser.close();
server.close();
