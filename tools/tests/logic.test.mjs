// 計算だけの関数のテスト。実行: node --test tools/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRomajiQuestion, romajiGuide, romajiFinished } from '../../src/js/utils/romaji.js';
import { isWrongInputMode } from '../../src/js/utils/inputMode.js';
import { nextInterval, enemyTimerMs } from '../../src/js/utils/endlessTimer.js';
import { nextGuideLevel, slotGuideLevel } from '../../src/js/utils/guide.js';
import { touch, needsRest } from '../../src/js/utils/rest.js';
import { earnedBadges } from '../../src/js/utils/badges.js';
import { calcStars, nextStarHint, STAR_RULES } from '../../src/js/utils/reward.js';
import { countKey, mergeKeyStats, weakKeys, learnedKeys, wordsWithKeys, keyLabel } from '../../src/js/utils/weakKeys.js';

test('calcStars: せいかくさの きじゅん', () => {
  assert.equal(calcStars(49), 0);
  assert.equal(calcStars(STAR_RULES.clear), 1);
  assert.equal(calcStars(74), 1);
  assert.equal(calcStars(STAR_RULES.two), 2);
  assert.equal(calcStars(89), 2);
  assert.equal(calcStars(STAR_RULES.three), 3);
});

test('calcStars: 85% ＋ コンボ30 でも ほし3つ', () => {
  assert.equal(calcStars(85, 30), 3);
  assert.equal(calcStars(85, 29), 2);
  assert.equal(calcStars(84, 100), 2);
});

test('nextStarHint: つぎの ほしまでの めあて', () => {
  assert.equal(nextStarHint(40), 'あと 10% で ほし1つ！');
  assert.equal(nextStarHint(60), 'あと 15% で ほし2つ！');
  assert.match(nextStarHint(86, 0), /コンボ 30 で ほし3つ/);
  assert.equal(nextStarHint(92), null);
  assert.equal(nextStarHint(85, 30), null);
});

test('countKey / weakKeys: ミスが多いキーを 悪い順に', () => {
  const s = {};
  for (let i = 0; i < 3; i++) countKey(s, 'r', false);
  for (let i = 0; i < 2; i++) countKey(s, 'r', true);
  for (let i = 0; i < 2; i++) countKey(s, 'u', false);
  for (let i = 0; i < 8; i++) countKey(s, 'u', true);
  countKey(s, 'k', false);                      // 1回だけのミスは にがてにしない
  for (let i = 0; i < 20; i++) countKey(s, 'f', true);
  assert.deepEqual(weakKeys(s), ['r', 'u']);
  assert.deepEqual(weakKeys(s, 1), ['r']);
  assert.deepEqual(weakKeys(undefined), []);
});

test('weakKeys: ミス率が低いキーは にがてにしない', () => {
  assert.deepEqual(weakKeys({ a: { hit: 30, miss: 3 } }), []);
});

test('mergeKeyStats: 足して、多くなったら 半分にする', () => {
  assert.deepEqual(mergeKeyStats({ r: { hit: 1, miss: 2 } }, { r: { hit: 3, miss: 1 }, u: { hit: 1, miss: 0 } }),
    { r: { hit: 4, miss: 3 }, u: { hit: 1, miss: 0 } });
  assert.deepEqual(mergeKeyStats({ r: { hit: 50, miss: 10 } }, { r: { hit: 2, miss: 0 } }), { r: { hit: 26, miss: 5 } });
  assert.deepEqual(mergeKeyStats(undefined, undefined), {});
});

test('wordsWithKeys: ローマ字で そのキーを打つ問題だけ', () => {
  assert.deepEqual(wordsWithKeys(['ねこ', 'さる', 'りす'], ['r']), ['さる', 'りす']);
  assert.deepEqual(wordsWithKeys(['し'], ['h']), ['し']);   // し = shi
  assert.deepEqual(wordsWithKeys('jfk', ['k']), ['k']);      // フェーズA は 文字列
  assert.deepEqual(wordsWithKeys(['ねこ'], []), []);
});

test('keyLabel', () => {
  assert.equal(keyLabel('r'), 'R');
  assert.equal(keyLabel('-'), 'ー');
});

import { speedLevel, speedMeter } from '../../src/js/utils/speed.js';
test('speedLevel / speedMeter: フェーズA の はやさメーター', () => {
  assert.equal(speedLevel(null), 0);
  assert.equal(speedLevel(10), 1);
  assert.equal(speedLevel(20), 2);
  assert.equal(speedLevel(60), 5);
  assert.equal(speedMeter(2), '⚡⚡・・・');
});

import { calcStageReward } from '../../src/js/utils/reward.js';
test('calcStageReward: ガイドなしボーナスは クリアしたときだけ', () => {
  const stage = { coinReward: 40, coinPerKey: 1 };
  assert.equal(calcStageReward({ stage, stars: 2, keyCoins: 0, armor: 'none', noGuide: true }).noGuideBonus, 20);
  assert.equal(calcStageReward({ stage, stars: 2, keyCoins: 0, armor: 'none' }).noGuideBonus, 0);
  assert.equal(calcStageReward({ stage, stars: 0, keyCoins: 0, armor: 'none', noGuide: true }).noGuideBonus, 0);
  const r = calcStageReward({ stage, stars: 1, keyCoins: 10, armor: 'none', noGuide: true });
  assert.equal(r.total, 10 + 40 + 20);
});

import { isOnSale, itemPrice } from '../../src/js/utils/price.js';
test('itemPrice: ステージ56 を クリアすると エンドレスが 値下げ', () => {
  const endless = { id: 'endless', cost: 4000, saleCost: 2500, saleAfterStage: 56 };
  assert.equal(itemPrice(endless, { progress: {} }), 4000);
  assert.equal(itemPrice(endless, { progress: { 56: { bestCombo: 9 } } }), 4000);   // しっぱいだけでは まだ
  assert.equal(isOnSale(endless, { progress: { 56: { stars: 1 } } }), true);
  assert.equal(itemPrice(endless, { progress: { 56: { stars: 1 } } }), 2500);
  assert.equal(itemPrice({ cost: 400 }, { progress: { 56: { stars: 3 } } }), 400);
});

import { keyMastery, fingerName, playSummary } from '../../src/js/utils/keyMastery.js';
test('keyMastery: とくい・れんしゅうちゅう・にがて・まだ', () => {
  const stats = { f: { hit: 40, miss: 1 }, d: { hit: 8, miss: 1 }, r: { hit: 3, miss: 4 }, j: { hit: 2, miss: 0 } };
  assert.equal(keyMastery(stats, 'f'), 'good');
  assert.equal(keyMastery(stats, 'd'), 'practice');
  assert.equal(keyMastery(stats, 'r'), 'weak');
  assert.equal(keyMastery(stats, 'j'), 'none');
  assert.equal(keyMastery(stats, 'q'), 'none');
});
test('fingerName / playSummary', () => {
  assert.equal(fingerName('r'), 'ひだりて・ひとさしゆび');
  assert.equal(fingerName(';'), 'みぎて・こゆび');
  assert.deepEqual(playSummary({ progress: { 1: { stars: 3, bestCombo: 20, bestCpm: 0 }, 2: { stars: 2, bestCombo: 5, bestCpm: 40 }, 3: { bestCombo: 30 } } }),
    { cleared: 2, stars: 5, bestCombo: 30, bestCpm: 40 });
  assert.deepEqual(playSummary({}), { cleared: 0, stars: 0, bestCombo: 0, bestCpm: 0 });
});

test('語のおわりの ん は nn が お手本で、n 1回でも おわる', () => {
  const { tokens } = createRomajiQuestion('みかん');
  assert.equal(romajiGuide(tokens, ''), 'mikann');
  assert.equal(romajiFinished(tokens, 'mika'), null);
  assert.equal(romajiFinished(tokens, 'mikan'), 'short');
  assert.equal(romajiFinished(tokens, 'mikann'), 'full');
  assert.equal(romajiFinished(createRomajiQuestion('ねこ').tokens, 'neko'), 'full');
});

test('な行の まえの ん は nn が いる（n 1回だと「な」に ならない）', () => {
  const { tokens } = createRomajiQuestion('みんな');
  assert.equal(romajiGuide(tokens, ''), 'minnna');
  assert.equal(romajiGuide(tokens, 'mina'), null);
});

test('words.json: ことばの 長さ（小さい ゃゅょ は 前の 字と あわせて 1つ）', () => {
  const words = JSON.parse(readFileSync(new URL('../../src/data/words.json', import.meta.url)));
  for (const [size, levels] of Object.entries(words)) {
    for (const word of Object.values(levels).flat()) {
      const length = word.replace(/[ゃゅょぁぃぅぇぉ]/g, '').length;
      if (size === '2' || size === '3' || size === '4') assert.equal(length, Number(size), word);
      else assert.ok(length >= 5, word);
    }
  }
});

test('isWrongInputMode: かな・全角は 案内を出し、英字や Enter は 出さない', () => {
  for (const key of ['ち', 'ａ', 'Process']) assert.equal(isWrongInputMode(key), true, key);
  for (const key of ['a', ';', 'Enter', 'Escape', ' ']) assert.equal(isWrongInputMode(key), false, key);
});

test('index.html: すべての JS を modulepreload している', () => {
  const root = new URL('../../src/', import.meta.url);
  const page = readFileSync(new URL('index.html', root), 'utf8');
  const listed = [...page.matchAll(/modulepreload" href="(js\/[^"]+)"/g)].map(m => m[1]).sort();
  const files = readdirSync(new URL('js/', root), { recursive: true }).filter(f => f.endsWith('.js')).map(f => 'js/' + f).sort();
  assert.deepEqual(listed, files);
});

test('エンドレスの 時間切れは 打つ速さに 合わせる', () => {
  assert.equal(enemyTimerMs(500), 2500);
  assert.equal(enemyTimerMs(2000), 5000);
  assert.equal(enemyTimerMs(9000), 6000);
  assert.equal(nextInterval(2000, 1000), 1800);
  assert.equal(nextInterval(2000, 60000), 2000);
});

test('ガイドの 3段階と 前の セーブ', () => {
  assert.equal(nextGuideLevel('full'), 'finger');
  assert.equal(nextGuideLevel('off'), 'full');
  assert.equal(slotGuideLevel({ guideHidden: true }), 'off');
  assert.equal(slotGuideLevel({ guideHidden: true, guideLevel: 'finger' }), 'finger');
});

test('ー の 練習は - 1打', () => {
  assert.equal(romajiGuide(createRomajiQuestion('ー').tokens, ''), '-');
});

test('learnedKeys: ミスなしで 打てて にがてから 外れた キー', () => {
  const before = { p: { hit: 8, miss: 2 }, a: { hit: 2, miss: 3 } };
  const round = { p: { hit: 6, miss: 0 }, a: { hit: 3, miss: 0 } };
  assert.deepEqual(learnedKeys(before, mergeKeyStats(before, round), round), ['p']);
});

test('きゅうけい: つづけて 15分で 知らせ、5分 休めば 数えなおす', () => {
  let state = { since: 0, last: 0 };
  for (let t = 60000; t <= 15 * 60000; t += 60000) state = touch(state, t);
  assert.equal(needsRest(state, 15 * 60000), true);
  state = touch(state, state.last + 5 * 60000);
  assert.equal(needsRest(state, state.last), false);
});

test('バッジ: 段の キーが ぜんぶ とくいに なると もらえ、あとで 下手に なっても 消えない', () => {
  const good = Object.fromEntries([...'zbnm'].map(k => [k, { hit: 10, miss: 0 }]));
  assert.deepEqual(earnedBadges({ keyStats: good }), ['bottom']);
  assert.deepEqual(earnedBadges({ keyStats: { z: { hit: 1, miss: 9 } }, badges: ['bottom'] }), ['bottom']);
});

test('ガイドの おまかせ: ほし3つの ステージは ゆびだけ。自分で 選んだら そのまま', () => {
  const progress = { 1: { stars: 3 }, 2: { stars: 2 } };
  assert.equal(slotGuideLevel({ progress }, 1), 'finger');
  assert.equal(slotGuideLevel({ progress }, 2), 'full');
  assert.equal(slotGuideLevel({ progress, guideLevel: 'full' }, 1), 'full');
});
