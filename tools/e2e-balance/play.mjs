// 子供役のボットが 本物のゲームを 通しでプレイして、コインと買い物の進み方を記録する
// （→ .claude/rules/reward-system.md のバランス目標を e2e で確かめる）
//
// 使い方（tools/e2e-balance で）:
//   npm install
//   node play.mjs                         # 想定どおりの子供で 4周
//   node play.mjs --acc 0.9 --laps 2      # 正確さ90%で 2周
//   node play.mjs --stages 1-6 --laps 1   # 動作確認用に 少しだけ
//   node play.mjs --unlock 47 --stages 47-48 --laps 1   # とちゅうのステージだけ ためす
//   node play.mjs --headed                # ブラウザを表示して見る
//   node play.mjs --endless-hours 0       # エンドレスは あそばない
//   node play.mjs --unlock 56 --give-endless --laps 0 --endless-hours 0.5   # エンドレスだけ ためす
//
// しくみ:
// - src/ を Node の静的サーバーで配信し、Playwright で ふつうの Chrome を開く（ゲームのコードは変えない）
// - ブラウザの時計を にせものに差し替え（page.clock）、キーを1回おすたびに「子供が打つのにかかる時間」だけ進める。
//   ゲームの中では 子供が何時間もかけて遊んだのと同じになるが、実際には数分で終わる
// - 画面の問題・ローマ字ガイドを読んで キーをおす。正確さに合わせて わざとミスもする
// - ショップでは「もとの装備を安い順 → エンドレス → いろちがいを安い順」に、買えるときに買い、いちばん強い装備をつける
// - 周回のあと、エンドレスを --endless-hours 時間 あそぶ（ゲームオーバーになったら もういちど）

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { itemPrice } from '../../src/js/utils/price.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../../src');

// ─── 設定 ───────────────────────────────────────────────

const DEFAULTS = {
  laps: 4,
  stages: '1-56',
  acc: 0.8,            // 1回のキーで 正しく打てる確率
  accGain: 0,          // 1周ごとに 正確さが どれだけ上がるか
  speed: 1,            // 速さの 倍率（1周めから。0.5 = 5〜6歳の そうてい）
  cpmBoost: 0,         // 1周ごとに 速さが どれだけ上がるか（0.1 = +10%）
  transition: 25,      // ステージとステージの間の 画面を見ている時間（秒）
  minutesPerDay: 60,   // 1日に遊ぶ時間（きょうの2ばい のリセットに使う）
  seed: 1,
  headed: false,
  browser: 'chrome',   // 'chrome' = この Mac の Chrome / 'bundled' = Playwright の Chromium
  out: '',
  endlessHours: 3,     // 周回のあとに エンドレスを 何時間あそぶか（ゲーム内の時間）
  maxStageMinutes: 10, // 1周めで これより長いステージは 注意を出す（子供が あきない長さ）
  unlock: 0,
  giveEndless: false,
  give: '',            // 動作確認用: 持っている装備（カンマ区切り。'originals' = もとの装備ぜんぶ）。いちばん強いものを つける  // 動作確認用: エンドレスを持っている セーブで はじめる（--unlock と いっしょに）           // 動作確認用: このステージまで解放した セーブで はじめる（0 = ふつうに 新しいファイル）
};
// 子供の速さ（1分に 正しく打てる文字数。reward-system.md の試算の前提と同じ）
const CPM = { A: 20, B: 25, B2: 25, B3: 30, C: 30, D: 35, E: 40, F: 40, G: 45 };
// reward-system.md の目安: 何周めの おわりに いくつ持っていたいか
const TARGETS = [
  { lap: 1, kind: 'orig', want: 10, total: 16, label: 'もとの装備の 10〜11こ' },
  { lap: 2, kind: 'orig', want: 16, total: 16, label: 'もとの装備ぜんぶ' },
  { lap: 3, kind: 'alt', want: 9, total: 18, label: 'いろちがいの半分' },
  { lap: 'endless', kind: 'alt', want: 18, total: 18, label: 'いろちがいぜんぶ（4周＋エンドレスのあと）' },
];

function parseArgs(argv) {
  const opt = { ...DEFAULTS };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].replace(/^--/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (!(key in DEFAULTS)) throw new Error('しらないオプション: ' + argv[i]);
    if (typeof DEFAULTS[key] === 'boolean') { opt[key] = true; continue; }
    const value = argv[++i];
    opt[key] = typeof DEFAULTS[key] === 'number' ? Number(value) : value;
  }
  const [from, to] = opt.stages.split('-').map(Number);
  opt.stageList = Array.from({ length: (to ?? from) - from + 1 }, (_, i) => from + i);
  return opt;
}

// 同じ seed なら 同じミスの出かたになる
function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── 静的サーバー ─────────────────────────────────────────

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

function startServer() {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(SRC, urlPath === '/' ? 'index.html' : urlPath);
    if (!file.startsWith(SRC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end(); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// ─── 画面の読み取り ───────────────────────────────────────

// いまの画面と、ボットが決めるのに必要なことを 1回で読む
function snapshot(page) {
  return page.evaluate(() => {
    const $ = sel => document.querySelector(sel);
    const labels = root => [...(root?.querySelectorAll('canvas[aria-label]') ?? [])].map(c => c.getAttribute('aria-label'));
    const saves = JSON.parse(localStorage.getItem('kba-saves') ?? '[]');
    const slot = saves[0] ?? null;
    if ($('.rest-notice')) return { screen: 'rest', slot };
    if ($('.save-slots')) return { screen: 'slots', slot };
    if ($('.title-screen')) return { screen: 'title', slot };
    if ($('.journey-finale')) return { screen: 'parade', slot };
    if ($('.endless-gameover-screen')) return { screen: 'endlessOver', slot };
    if ($('.endless-screen')) {
      const next = $('.battle-progress__cell--next')?.textContent ?? null;
      return {
        screen: 'endless', slot, nextChar: next, isAlpha: false,
        questionKey: [$('.battle-question__hira')?.textContent, document.querySelectorAll('.battle-progress__cell').length,
          $('.battle-enemy__label')?.textContent, $('.battle-enemy__hp-header')?.textContent].join('|'),
        doneCells: document.querySelectorAll('.battle-progress__cell--done').length,
        loop: Number(([...document.querySelectorAll('.battle-status span')].map(x => x.textContent).find(t => /^ループ \d+$/.test(t)) ?? 'ループ 0').split(' ')[1]),
      };
    }
    if ($('.battle-screen')) {
      const stageText = [...document.querySelectorAll('.battle-status span')].map(s => s.textContent).find(t => /^ステージ \d+$/.test(t.trim()));
      const alpha = $('.battle-question__alpha')?.textContent ?? null;
      const next = $('.battle-progress__cell--next')?.textContent ?? null;
      const cells = document.querySelectorAll('.battle-progress__cell').length;
      return {
        screen: 'battle', slot,
        home: !!$('.battle-home'),
        stageId: stageText ? Number(stageText.trim().split(' ')[1]) : null,
        // フェーズA は 1文字の問題。打ち終わると 次の問題に変わるまで 同じ文字が出ている
        nextChar: alpha ?? next,
        isAlpha: alpha !== null,
        // 同じ文字が続けて出ても 区別できるよう、敵の名前・HP も入れる（1問ごとに HP が減る）
        questionKey: [alpha, $('.battle-question__hira')?.textContent, cells,
          $('.battle-enemy__label')?.textContent, $('.battle-enemy__hp-header')?.textContent].join('|'),
        doneCells: document.querySelectorAll('.battle-progress__cell--done').length,
        loading: !alpha && !$('.battle-question__hira'),
      };
    }
    if ($('.clear-screen') || $('.fail-screen')) {
      const panel = $('.result-panel');
      return { screen: $('.fail-screen') ? 'fail' : 'clear', slot, labels: labels(panel) };
    }
    if ($('.shop-screen')) {
      const rows = [...document.querySelectorAll('.shop-item')].map(row => ({
        name: row.querySelector('.shop-item__name')?.textContent ?? '',
        canBuy: !!row.querySelector('.shop-item__btn-buy--available'),
      }));
      return { screen: 'shop', slot, rows };
    }
    if ($('.stage-node')) return { screen: 'map', slot, popup: !!$('.stage-popup') };
    return { screen: 'loading', slot };
  });
}

// ─── ボット ───────────────────────────────────────────────

async function main() {
  const opt = parseArgs(process.argv.slice(2));
  const random = makeRandom(opt.seed);
  const items = JSON.parse(fs.readFileSync(path.join(SRC, 'data/items.json')));
  const stages = JSON.parse(fs.readFileSync(path.join(SRC, 'data/stages.json')));
  const stageById = new Map(stages.map(s => [s.id, s]));
  const allItems = [...items.weapons.map(i => ({ ...i, type: 'weapon' })), ...items.armors.map(i => ({ ...i, type: 'armor' }))];
  const specials = (items.specials ?? []).map(i => ({ ...i, type: 'special' }));
  const itemById = new Map(allItems.map(i => [i.id, i]));
  const power = item => item.atk ?? item.coinBonus ?? 0;
  const giveList = (spec) => {
    const ids = spec === 'originals' ? allItems.filter(i => !i.base).map(i => i.id) : spec.split(',').filter(Boolean);
    const pick = type => ['wooden', 'hat', ...ids].map(id => itemById.get(id)).filter(i => i?.type === type);
    const best = list => list.reduce((a, b) => (power(b) > power(a) ? b : a)).id;
    const weapons = pick('weapon'), armors = pick('armor');
    return { weapons: [...new Set(weapons.map(i => i.id))], armors: [...new Set(armors.map(i => i.id))], weapon: best(weapons), armor: best(armors) };
  };

  const outDir = opt.out || path.join(HERE, 'out', new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(outDir, { recursive: true });

  const server = await startServer();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ headless: !opt.headed, ...(opt.browser === 'chrome' ? { channel: 'chrome' } : {}) });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  // チュートリアルは とばし、音は けしておく
  await page.addInitScript(({ unlock, giveEndless, give }) => {
    localStorage.setItem('kba-tutorial-done', '1');
    localStorage.setItem('kba-mute', '1');
    if (unlock > 1 && !localStorage.getItem('kba-saves')) {
      const now = new Date().toISOString();
      localStorage.setItem('kba-saves', JSON.stringify([{
        id: '1', name: 'ファイル 1', createdAt: now, lastPlayedAt: now, playtimeMin: 0,
        coins: 180, weapon: give.weapon, armor: give.armor, ownedWeapons: give.weapons, ownedArmors: give.armors,
        ownedSpecials: giveEndless ? ['endless'] : [], progress: {}, maxUnlocked: unlock, endlessRecord: null, daily: null,
      }]));
    }
  }, { unlock: opt.unlock, giveEndless: opt.giveEndless, give: giveList(opt.give) });

  // ゲーム内の時計: 月曜の朝9時から。1日 minutesPerDay 分あそんだら 次の日の朝9時へ
  const START = new Date(2027, 0, 4, 9, 0, 0);
  await page.clock.install({ time: START });
  let gameMs = 0;      // あそんだ時間の合計
  let dayMs = 0;       // きょう あそんだ時間
  let day = 0;
  const advance = async (ms) => {
    await page.clock.runFor(Math.round(ms));
    gameMs += ms; dayMs += ms;
  };
  const maybeNextDay = async () => {
    if (dayMs < opt.minutesPerDay * 60000) return;
    day += 1; dayMs = 0;
    await page.clock.setSystemTime(new Date(START.getTime() + day * 86400000));
  };

  await page.goto(url);

  // 何周め・どのステージ を遊ぶか
  const plan = [];
  for (let lap = 1; lap <= opt.laps; lap++) for (const id of opt.stageList) plan.push({ lap, id });
  let step = 0;
  const records = [];
  const lapSummaries = [];
  let battle = null;   // いま遊んでいるバトルの ボット側の記録
  let coinsBeforeBattle = 0;
  let shopDone = false;
  let stuck = 0;
  let lastScreenKey = '';
  const t0 = Date.now();

  // 持っている数（もとの装備は はじめから持っている無料のものを のぞく）
  const ownedCount = (slot, kind) => [...(slot.ownedWeapons ?? []), ...(slot.ownedArmors ?? [])]
    .map(id => itemById.get(id))
    .filter(i => i && (kind === 'alt' ? !!i.base : !i.base && i.cost > 0)).length;

  // 買う順番: もとの装備を安い順 → エンドレス → いろちがいを安い順（いろちがいは unlockAfter の装備を持っているときだけ）
  const order = i => (i.type === 'special' ? 1 : i.base ? 2 : 0);
  const nextToBuy = (slot) => {
    const owned = new Set([...(slot.ownedWeapons ?? []), ...(slot.ownedArmors ?? []), ...(slot.ownedSpecials ?? [])]);
    return [...allItems, ...specials]
      .filter(i => !owned.has(i.id) && (!i.unlockAfter || owned.has(i.unlockAfter)))
      .map(i => ({ ...i, cost: itemPrice(i, slot) }))   // エンドレスは ステージ56 クリアで 値下げ
      .sort((a, b) => order(a) - order(b) || a.cost - b.cost)[0] ?? null;
  };
  const sessions = [];       // エンドレスの1回ごとの記録
  let endlessMs = 0;         // エンドレスで あそんだ時間
  let endlessStart = null;   // いまの1回の はじまり
  let endlessBot = null;

  const finishLapIfNeeded = (slot) => {
    const cur = plan[step - 1], nxt = plan[step];
    if (cur && (!nxt || nxt.lap !== cur.lap)) {
      const prevEarned = lapSummaries.reduce((s, l) => s + l.earned, 0);
      const earned = records.filter(r => r.lap === cur.lap).reduce((s, r) => s + r.gained, 0);
      lapSummaries.push({
        lap: cur.lap,
        hours: +(gameMs / 3600000).toFixed(2),
        days: day + 1,
        earned,
        totalEarned: prevEarned + earned,
        coins: slot.coins,
        orig: ownedCount(slot, 'orig'),
        endless: (slot.ownedSpecials ?? []).includes('endless'),
        alt: ownedCount(slot, 'alt'),
        weapon: slot.weapon,
        armor: slot.armor,
      });
      const l = lapSummaries.at(-1);
      console.log(`  ${l.lap}周め おわり: ゲーム内 ${l.hours}時間  この周 +${l.earned}  もとの装備 ${l.orig}/16  いろちがい ${l.alt}/18${l.endless ? '  エンドレスあり' : ''}`);
    }
  };

  const endlessDone = () => endlessMs >= opt.endlessHours * 3600000;
  for (;;) {
    const s = await snapshot(page);
    const inEndlessPhase = step >= plan.length;
    // おわる前に もういちど ショップで 買えるものを買う
    const canBuyNow = s.slot && nextToBuy(s.slot) && s.slot.coins >= nextToBuy(s.slot).cost;
    if (inEndlessPhase && (endlessDone() || !(s.slot?.ownedSpecials ?? []).includes('endless'))
      && !['endless', 'endlessOver', 'shop', 'title', 'slots', 'loading'].includes(s.screen)
      && !(canBuyNow && !shopDone)) break;
    const screenKey = s.screen + (s.questionKey ?? '') + (s.doneCells ?? '');
    stuck = screenKey === lastScreenKey ? stuck + 1 : 0;
    lastScreenKey = screenKey;
    if (stuck > 2000) throw new Error('すすまなくなった: ' + JSON.stringify({ screen: s.screen, step: plan[step] }));

    const target = plan[step] ?? plan.at(-1);

    if (s.screen === 'rest') { await page.keyboard.press('Enter'); await advance(300); continue; }
    if (s.screen === 'title') { await page.keyboard.press('Enter'); await advance(300); continue; }
    if (s.screen === 'slots') { await page.keyboard.press('1'); await advance(300); continue; }
    if (s.screen === 'loading' || s.screen === 'parade') { await advance(200); continue; }

    if (s.screen === 'endlessOver' || (endlessBot && s.screen === 'map')) {
      if (endlessBot) {
        const ms = gameMs - endlessStart;
        endlessMs += ms;
        const session = {
          minutes: +(ms / 60000).toFixed(2), loop: endlessBot.lastLoop, correct: endlessBot.correct, misses: endlessBot.miss,
          gained: s.slot.coins - endlessBot.coinsBefore, coins: s.slot.coins, gameHours: +(gameMs / 3600000).toFixed(3),
          gameOver: s.screen === 'endlessOver', bought: [],
        };
        sessions.push(session);
        endlessBot = null;
        shopDone = false;
        if (sessions.length % 10 === 0) console.log(`  エンドレス ${sessions.length}回め: 合計 ${(endlessMs / 3600000).toFixed(2)}時間  コイン ${s.slot.coins}`);
        await advance(opt.transition * 1000);
        if (s.screen === 'map') continue;
      }
      // もういちど（Enter）か、時間なら マップへ（Esc）
      const want = nextToBuy(s.slot);
      await page.keyboard.press(!endlessDone() && !(want && s.slot.coins >= want.cost) ? 'Enter' : 'Escape');
      await advance(300);
      continue;
    }

    if (s.screen === 'map') {
      await maybeNextDay();
      if (inEndlessPhase) {
        // 周回が おわったら: 買えるものを買ってから エンドレスへ
        const want = nextToBuy(s.slot);
        if (!shopDone && want && s.slot.coins >= want.cost) { await page.keyboard.press('s'); await advance(300); continue; }
        if (endlessDone()) break;
        await page.evaluate(() => [...document.querySelectorAll('.pixel-button')].find(b => b.textContent.includes('エンドレス'))?.click());
        await advance(500);
        continue;
      }
      if (!s.popup) {
        const ok = await page.evaluate(id => {
          const btn = document.querySelector(`.stage-node__btn[aria-label^="ステージ ${id}"]`);
          const label = btn?.getAttribute('aria-label') ?? '';
          if (!btn || btn.disabled || !(label === `ステージ ${id}` || label === `ステージ ${id} ボスせん`)) return false;
          btn.click();
          return true;
        }, target.id);
        if (!ok) throw new Error(`ステージ ${target.id} が マップで えらべない`);
        await advance(500);
      } else {
        await page.keyboard.press('Enter');
        await advance(300);
      }
      continue;
    }

    if (s.screen === 'battle') {
      // ステージの はじめの ホームポジション
      if (s.home) { await page.keyboard.press('f'); await page.keyboard.press('j'); await advance(300); continue; }
      if (s.loading || !s.nextChar) { await advance(50); continue; }
      if (!battle) {
        if (s.stageId !== target.id) throw new Error(`ステージ ${target.id} のはずが ${s.stageId}`);
        const stage = stageById.get(target.id);
        const acc = Math.min(0.99, opt.acc + opt.accGain * (target.lap - 1));
        const cpm = CPM[stage.phase] * opt.speed * (1 + opt.cpmBoost * (target.lap - 1));
        // 1回のキーにかかる時間: 正しく打てる文字が 1分に cpm こ になるように（ミスの時間も ふくめる）
        battle = { acc, cpm, keyMs: 60000 / cpm * acc, correct: 0, miss: 0, startMs: gameMs, lastKey: null };
        coinsBeforeBattle = s.slot?.coins ?? 0;
      }
      // フェーズA は 打ち終わっても 次の問題に変わるまで同じ文字が出ているので、問題が変わるのを待つ
      if (s.isAlpha && battle.lastKey === s.questionKey) { await advance(50); continue; }
      // 子供が考えて打つまでの時間を 先に進めてから、そのときの画面を見て おす
      if (!battle.waited) { await advance(battle.keyMs); battle.waited = true; continue; }
      battle.waited = false;
      const want = s.nextChar.toLowerCase();
      if (random() > battle.acc) {
        // ミス: ローマ字の 別のつづりとして 正解あつかいされない キーをおす
        await page.keyboard.press(want === 'q' ? 'x' : 'q');
        battle.miss += 1;
      } else {
        await page.keyboard.press(want === ';' ? 'Semicolon' : want);
        battle.correct += 1;
        if (s.isAlpha) battle.lastKey = s.questionKey;
      }
      continue;
    }

    if (s.screen === 'endless') {
      if (!s.nextChar) { await advance(50); continue; }
      if (!endlessBot) {
        const lastLap = opt.laps;
        const acc = Math.min(0.99, opt.acc + opt.accGain * (lastLap - 1));
        const cpm = CPM.G * opt.speed * (1 + opt.cpmBoost * (lastLap - 1));
        endlessBot = { acc, keyMs: 60000 / cpm * acc, correct: 0, miss: 0, waited: false, coinsBefore: s.slot.coins };
        endlessStart = gameMs;
        shopDone = false;
      }
      // じかんに なったら やめる（それまでの コインは もらえる）
      if (endlessDone() || endlessMs + (gameMs - endlessStart) >= opt.endlessHours * 3600000) {
        await page.keyboard.press('Escape');
        await advance(300);
        continue;
      }
      if (!endlessBot.waited) { await advance(endlessBot.keyMs); endlessBot.waited = true; continue; }
      endlessBot.waited = false;
      const want = s.nextChar.toLowerCase();
      if (random() > endlessBot.acc) { await page.keyboard.press(want === 'q' ? 'x' : 'q'); endlessBot.miss += 1; }
      else { await page.keyboard.press(want === ';' ? 'Semicolon' : want); endlessBot.correct += 1; }
      endlessBot.lastLoop = s.loop;
      continue;
    }

    if (s.screen === 'clear' || s.screen === 'fail') {
      if (battle) {
        // 結果画面の文字（PixelText の aria-label）から 内訳を読む
        const breakdown = {};
        let maxCombo = 0;
        for (const label of s.labels) {
          const m = label.match(/^(.+?) \+(\d+)$/);
          // 「クリアボーナス（ほし×1.3）」などは かっこを とって 同じ列にまとめる
          if (m && !label.startsWith('がんばったぶん')) breakdown[m[1].replace(/（.*）$/, '')] = Number(m[2]);
          const c = label.match(/^さいだいコンボ (\d+)$/);
          if (c) maxCombo = Number(c[1]);
        }
        const attempt = s.slot.progress?.[target.id]?.lastAttempt ?? {};
        const rec = {
          lap: target.lap, stage: target.id, phase: stageById.get(target.id).phase,
          result: s.screen,
          stars: s.slot.progress?.[target.id]?.stars ?? 0,
          accuracy: attempt.accuracy, cpm: attempt.cpm, misses: attempt.misses,
          botCorrect: battle.correct, botMisses: battle.miss,
          maxCombo,
          gained: s.slot.coins - coinsBeforeBattle,
          breakdown,
          minutes: +((gameMs - battle.startMs) / 60000).toFixed(2),
          gameHours: +(gameMs / 3600000).toFixed(3),
          coins: s.slot.coins,
          weapon: s.slot.weapon, armor: s.slot.armor,
          bought: [],
        };
        // ボットが数えたミスと ゲームが数えたミスが ちがったら、キーの取りこぼしなどの うたがい
        const warnings = [];
        if (attempt.misses !== undefined && attempt.misses !== battle.miss) {
          warnings.push(`ミスの数がちがう（ボット ${battle.miss} / ゲーム ${attempt.misses}）`);
        }
        if (target.lap === 1 && rec.minutes > opt.maxStageMinutes) {
          warnings.push(`${rec.minutes}分かかった（目安 ${opt.maxStageMinutes}分以内）`);
        }
        if (warnings.length) rec.warning = warnings.join(' / ');
        records.push(rec);
        battle = null;
        shopDone = false;
        await advance(opt.transition * 1000);
        if (s.screen === 'clear') {
          step += 1;
          finishLapIfNeeded(s.slot);
        }
        continue;
      }
      if (s.screen === 'fail') { await page.keyboard.press('r'); await advance(300); continue; }
      const want = nextToBuy(s.slot);
      if (!shopDone && want && s.slot.coins >= want.cost) { await page.keyboard.press('s'); await advance(300); continue; }
      await maybeNextDay();
      // つぎが となりのステージなら「つぎへ」、そうでなければ マップから えらぶ
      const prevStage = records.at(-1)?.stage;
      await page.keyboard.press(!inEndlessPhase && plan[step].id === prevStage + 1 ? 'n' : 'm');
      await advance(300);
      continue;
    }

    if (s.screen === 'shop') {
      const slot = s.slot;
      const want = nextToBuy(slot);
      if (want && slot.coins >= want.cost) {
        const clicked = await page.evaluate(name => {
          const row = [...document.querySelectorAll('.shop-item')].find(r => r.querySelector('.shop-item__name')?.textContent === name);
          const btn = row?.querySelector('.shop-item__btn-buy--available');
          btn?.click();
          return !!btn;
        }, want.name);
        if (!clicked) throw new Error(`${want.name} が 買えない`);
        (inEndlessPhase ? sessions.at(-1) ?? records.at(-1) : records.at(-1))?.bought.push(want.id);
        console.log(`    かった: ${want.name}（${want.cost}）  ゲーム内 ${(gameMs / 3600000).toFixed(2)}時間`);
        await advance(1500);
        continue;
      }
      // いちばん強い装備をつける（同じ強さなら いまの装備のまま）
      for (const type of ['weapon', 'armor']) {
        const owned = (type === 'weapon' ? slot.ownedWeapons : slot.ownedArmors).map(id => itemById.get(id)).filter(Boolean);
        const best = owned.reduce((a, b) => (power(b) > power(a) ? b : a));
        const current = itemById.get(slot[type]);
        if (current && power(current) >= power(best)) continue;
        await page.evaluate(name => {
          const row = [...document.querySelectorAll('.shop-item')].find(r => r.querySelector('.shop-item__name')?.textContent === name);
          row?.querySelector('.shop-item__btn-equip')?.click();
        }, best.name);
        await advance(300);
      }
      shopDone = true;
      await page.keyboard.press('Escape');
      await advance(500);
      continue;
    }

    await advance(100);
  }

  const finalSlot = (await snapshot(page)).slot;
  const endlessGained = sessions.reduce((sum, x) => sum + x.gained, 0);
  const endlessSummary = {
    hours: +(endlessMs / 3600000).toFixed(2),
    sessions: sessions.length,
    earned: endlessGained,
    perHour: endlessMs ? Math.round(endlessGained / (endlessMs / 3600000)) : 0,
    maxLoop: Math.max(0, ...sessions.map(x => x.loop ?? 0)),
    avgMinutes: sessions.length ? +(sessions.reduce((sum, x) => sum + x.minutes, 0) / sessions.length).toFixed(2) : 0,
    alt: ownedCount(finalSlot, 'alt'),
  };
  if (sessions.length) {
    console.log(`  エンドレス おわり: ${endlessSummary.hours}時間 ${endlessSummary.sessions}回  +${endlessSummary.earned}（1時間あたり ${endlessSummary.perHour}）  さいこうループ ${endlessSummary.maxLoop}  いろちがい ${endlessSummary.alt}/18`);
  }

  // ─── まとめ ───
  const checks = TARGETS.filter(t => (t.lap === 'endless' ? opt.laps >= 4 && opt.endlessHours > 0 : t.lap <= opt.laps) && opt.stageList.length === 56).map(t => {
    const lap = t.lap === 'endless' ? endlessSummary : lapSummaries.find(l => l.lap === t.lap);
    const have = lap?.[t.kind] ?? 0;
    return { ...t, have, diff: have - t.want };
  });
  const summary = {
    options: { ...opt, stageList: undefined },
    realSeconds: Math.round((Date.now() - t0) / 1000),
    laps: lapSummaries,
    endless: endlessSummary,
    checks,
    warnings: records.filter(r => r.warning).map(r => `${r.lap}周め ステージ${r.stage}: ${r.warning}`),
    errors,
  };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(outDir, 'stages.json'), JSON.stringify(records, null, 2));
  fs.writeFileSync(path.join(outDir, 'endless.json'), JSON.stringify(sessions, null, 2));
  const cols = ['lap', 'stage', 'phase', 'result', 'stars', 'accuracy', 'cpm', 'misses', 'maxCombo', 'gained', 'minutes', 'gameHours', 'coins', 'weapon', 'armor'];
  const bkeys = [...new Set(records.flatMap(r => Object.keys(r.breakdown)))];
  const csv = [[...cols, ...bkeys, 'bought'].join(',')]
    .concat(records.map(r => [...cols.map(c => r[c] ?? ''), ...bkeys.map(k => r.breakdown[k] ?? 0), r.bought.join(' ')].join(',')));
  fs.writeFileSync(path.join(outDir, 'stages.csv'), csv.join('\n') + '\n');

  console.log('\n== まとめ');
  for (const c of checks) {
    const mark = Math.abs(c.diff) <= 1 ? 'OK ' : 'NG ';
    console.log(`${mark} ${c.lap === 'endless' ? '' : c.lap + '周め '}${c.label}: ${c.have}/${c.total}（目安 ${c.want}）`);
  }
  if (summary.warnings.length) console.log('注意:\n  ' + summary.warnings.join('\n  '));
  if (errors.length) console.log('ブラウザのエラー:\n  ' + errors.slice(0, 10).join('\n  '));
  console.log(`記録: ${outDir}（実時間 ${summary.realSeconds}秒）`);

  await browser.close();
  server.close();
}

main().catch(err => { console.error(err); process.exit(1); });
