// にがてなキー: キーごとの せいかい・ミス を数えて、ミスが多いキーを見つける
// slot.keyStats = { [key: 'a'〜'z' など]: { hit: number, miss: number } }
import { createRomajiQuestion, romajiGuide } from './romaji.js';

// 1キーの記録がこれを超えたら半分にして、さいきんの打ち方を重く見る
const STAT_CAP = 60;
// にがてと判定する最低ミス数・最低ミス率
const MIN_MISSES = 2;
const MIN_MISS_RATE = 0.15;
// 出題のうち、にがてなキーを含む問題にする割合
export const WEAK_KEY_QUESTION_RATE = 0.3;

export function countKey(stats, key, isHit) {
  const cur = stats[key] ?? { hit: 0, miss: 0 };
  stats[key] = isHit ? { ...cur, hit: cur.hit + 1 } : { ...cur, miss: cur.miss + 1 };
}

// これまでの記録に今回ぶんを足す
export function mergeKeyStats(saved = {}, battle = {}) {
  const merged = { ...saved };
  for (const [key, s] of Object.entries(battle)) {
    let hit = (merged[key]?.hit ?? 0) + s.hit;
    let miss = (merged[key]?.miss ?? 0) + s.miss;
    if (hit + miss > STAT_CAP) {
      hit = Math.round(hit / 2);
      miss = Math.round(miss / 2);
    }
    merged[key] = { hit, miss };
  }
  return merged;
}

// ミスが多い順に、にがてなキーを最大 limit こ
export function weakKeys(stats = {}, limit = 3) {
  return Object.entries(stats)
    .map(([key, s]) => ({ key, miss: s.miss, rate: s.miss / Math.max(1, s.hit + s.miss) }))
    .filter(k => k.miss >= MIN_MISSES && k.rate >= MIN_MISS_RATE)
    .sort((a, b) => b.rate - a.rate || b.miss - a.miss)
    .slice(0, limit)
    .map(k => k.key);
}

// 出題候補のうち、にがてなキーを打つ問題だけ
export function wordsWithKeys(pool, keys) {
  if (!keys.length) return [];
  return [...pool].filter(word => {
    const romaji = romajiGuide(createRomajiQuestion(word).tokens, '') ?? '';
    return keys.some(k => romaji.includes(k));
  });
}

export function keyLabel(key) {
  return key === '-' ? 'ー' : key.toUpperCase();
}

// こんかいで にがてを そつぎょうした キー。
// こんかい ミスなしで 3回以上 打てて、にがての 中から 外れたもの
export function learnedKeys(before = {}, after = {}, round = {}) {
  const still = new Set(weakKeys(after, Infinity));
  return weakKeys(before, Infinity).filter(k => !still.has(k) && round[k]?.miss === 0 && round[k].hit >= 3);
}
