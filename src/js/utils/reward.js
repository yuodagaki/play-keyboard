// コイン報酬の計算ルール（→ .claude/rules/reward-system.md）

export const ARMOR_BONUS = { hat:0.1, helmet:0.2, cape:0.3, armor:0.4, robe:0.5, shield:0.6, divine:0.7, vest:0.8, radiant:0.9 };

// クリアボーナスにかかる星の倍率（index = 星の数）
export const STAR_MULTIPLIER = [0, 1, 1.3, 1.6];

// きょうのれんしゅう: その日はじめの DAILY_BONUS_KEYS 文字は 1もじコインが DAILY_BONUS_MULTIPLIER 倍
export const DAILY_BONUS_KEYS = 500;
export const DAILY_BONUS_MULTIPLIER = 2;

// じこベスト更新ボーナス: 前回ベストより この値以上 CPM が上がったときだけ
export const RECORD_MIN_GAIN = 3;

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

// ステージ終了時の報酬内訳
export function calcStageReward({ stage, stars, keyCoins, armor, previous = {}, cpm = 0 }) {
  const cleared = stars > 0;
  const clearCoins = cleared ? Math.floor(stage.coinReward * STAR_MULTIPLIER[stars]) : 0;
  const armorPct = ARMOR_BONUS[armor] ?? 0;
  const armorCoins = Math.floor((keyCoins + clearCoins) * armorPct);
  const perfectBonus = cleared && stars === 3 && (previous.stars ?? 0) < 3 ? stage.coinReward * 2 : 0;
  const prevBest = previous.bestCpm ?? 0;
  const recordBonus = cleared && prevBest > 0 && cpm >= prevBest + RECORD_MIN_GAIN ? stage.coinReward : 0;
  return {
    keyCoins,
    clearCoins,
    armorCoins,
    armorPct: Math.round(armorPct * 100),
    perfectBonus,
    recordBonus,
    total: keyCoins + clearCoins + armorCoins + perfectBonus + recordBonus,
  };
}
