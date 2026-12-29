// コイン報酬の計算ルール（→ .claude/rules/reward-system.md）
import { baseItemId, armorCoinBonus } from './equipment.js';

export const ARMOR_BONUS = { hat:0.1, helmet:0.2, cape:0.3, armor:0.4, robe:0.5, shield:0.6, divine:0.7, vest:0.8, radiant:0.9 };

// クリアボーナスにかかる星の倍率（index = 星の数）
export const STAR_MULTIPLIER = [0, 1, 1.3, 1.6];

// きょうのれんしゅう: その日はじめの DAILY_BONUS_KEYS 文字は 1もじコインが DAILY_BONUS_MULTIPLIER 倍
export const DAILY_BONUS_KEYS = 500;
export const DAILY_BONUS_MULTIPLIER = 2;

// ほしの きじゅん（せいかくさ %）。ほし3つは「とても せいかく」か「せいかく ＋ ながい コンボ」で とれる
export const STAR_RULES = {
  clear: 50,
  two: 75,
  three: 90,
  threeWithCombo: { accuracy: 85, combo: 30 },
};

export function calcStars(accuracy, maxCombo = 0) {
  const r = STAR_RULES;
  if (accuracy >= r.three) return 3;
  if (accuracy >= r.threeWithCombo.accuracy && maxCombo >= r.threeWithCombo.combo) return 3;
  if (accuracy >= r.two) return 2;
  if (accuracy >= r.clear) return 1;
  return 0;
}

// つぎの ほしまでの めあて（クリア画面の ひとこと）。ほし3つなら null
export function nextStarHint(accuracy, maxCombo = 0) {
  const r = STAR_RULES;
  const stars = calcStars(accuracy, maxCombo);
  if (stars >= 3) return null;
  if (stars === 2) {
    const viaCombo = accuracy >= r.threeWithCombo.accuracy
      ? 'コンボ ' + r.threeWithCombo.combo + ' で'
      : 'せいかくさ ' + r.threeWithCombo.accuracy + '% と コンボ ' + r.threeWithCombo.combo + ' で';
    return 'せいかくさ ' + r.three + '% か、' + viaCombo + ' ほし3つ！';
  }
  const goal = stars === 1 ? r.two : r.clear;
  return 'あと ' + (goal - accuracy) + '% で ほし' + (stars + 1) + 'つ！';
}

// ガイドなしボーナス: キーボードガイドを さいごまで かくして クリアしたとき coinReward × この値
export const NO_GUIDE_RATE = 0.5;

// じこベスト更新ボーナス: 前回ベストより この値以上 CPM が上がったときだけ
export const RECORD_MIN_GAIN = 3;

// コンボ: 正しく打つたびに +1、ミスで 0。区切りの数に届くたびにボーナスコイン
// 10・20・30・50・75・100、そのあとは 50 ごと
export const COMBO_MILESTONES = [
  { at: 10,  label: 'いいね！' },
  { at: 20,  label: 'すごい！' },
  { at: 30,  label: 'ファイア！' },
  { at: 50,  label: 'スーパー！' },
  { at: 75,  label: 'ミラクル！' },
  { at: 100, label: 'でんせつ！' },
];
export const COMBO_STEP_AFTER_LAST = 50;
// ボーナス = コンボ数 × coinPerKey × この値（先のステージほど多くもらえる）
export const COMBO_COIN_RATE = 0.5;

const LAST_MILESTONE = COMBO_MILESTONES[COMBO_MILESTONES.length - 1];

export function isComboMilestone(combo) {
  if (combo > LAST_MILESTONE.at) return combo % COMBO_STEP_AFTER_LAST === 0;
  return COMBO_MILESTONES.some(m => m.at === combo);
}

// 次の区切りの数（「あと 3！」の表示用）
export function nextComboMilestone(combo) {
  const next = COMBO_MILESTONES.find(m => m.at > combo);
  if (next) return next.at;
  return (Math.floor(combo / COMBO_STEP_AFTER_LAST) + 1) * COMBO_STEP_AFTER_LAST;
}

// いまの段階（0 = まだ区切りに届いていない、1〜6 = COMBO_MILESTONES の何番目まで届いたか）
export function comboLevel(combo) {
  return COMBO_MILESTONES.filter(m => combo >= m.at).length;
}

export function comboLabel(combo) {
  return COMBO_MILESTONES[comboLevel(combo) - 1]?.label ?? '';
}

export function comboBonus(stage, combo) {
  return Math.round(combo * stage.coinPerKey * COMBO_COIN_RATE);
}

export function todayKey(date = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// きょう すでに打った文字数（日付が変わっていれば 0）
export function dailyKeysUsed(slot, today = todayKey()) {
  return slot.daily?.date === today ? slot.daily.keys : 0;
}

export function dailyKeysLeft(slot, today = todayKey()) {
  return Math.max(0, DAILY_BONUS_KEYS - dailyKeysUsed(slot, today));
}

// 正しく打った1文字ぶんのコイン（小数のまま積み上げ、表示と付与は切り捨て）
export function keyCoinValue(stage, isDailyBonus) {
  return stage.coinPerKey * (isDailyBonus ? DAILY_BONUS_MULTIPLIER : 1);
}

// items.json が読めているときは そこから（いろちがいは +5%）。読めていない Node の試算などでは もとの表から
function armorPctOf(armor) {
  return armorCoinBonus(armor) || (ARMOR_BONUS[baseItemId(armor)] ?? 0);
}

// エンドレスの報酬内訳（もじコイン・たおしたコインに そうびボーナス。コンボボーナスは そのまま）
export function calcEndlessReward({ keyCoins, killCoins, comboCoins = 0, armor }) {
  const armorPct = armorPctOf(armor);
  const armorCoins = Math.floor((keyCoins + killCoins) * armorPct);
  return {
    keyCoins,
    killCoins,
    comboCoins,
    armorCoins,
    armorPct: Math.round(armorPct * 100),
    total: keyCoins + killCoins + comboCoins + armorCoins,
  };
}

// ステージ終了時の報酬内訳
// comboCoins は そうびボーナス・きょうの2ばい の対象にしない（べつの行で見せる）
export function calcStageReward({ stage, stars, keyCoins, comboCoins = 0, armor, previous = {}, cpm = 0, noGuide = false }) {
  const cleared = stars > 0;
  const clearCoins = cleared ? Math.floor(stage.coinReward * STAR_MULTIPLIER[stars]) : 0;
  const armorPct = armorPctOf(armor);
  const armorCoins = Math.floor((keyCoins + clearCoins) * armorPct);
  const perfectBonus = cleared && stars === 3 && (previous.stars ?? 0) < 3 ? stage.coinReward * 2 : 0;
  const prevBest = previous.bestCpm ?? 0;
  const recordBonus = cleared && prevBest > 0 && cpm >= prevBest + RECORD_MIN_GAIN ? stage.coinReward : 0;
  const noGuideBonus = cleared && noGuide ? Math.floor(stage.coinReward * NO_GUIDE_RATE) : 0;
  return {
    keyCoins,
    comboCoins,
    clearCoins,
    noGuideBonus,
    armorCoins,
    armorPct: Math.round(armorPct * 100),
    perfectBonus,
    recordBonus,
    total: keyCoins + comboCoins + clearCoins + armorCoins + perfectBonus + recordBonus + noGuideBonus,
  };
}
