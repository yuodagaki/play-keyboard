// きろく画面: キーごとの うでまえ（とくい・れんしゅうちゅう・にがて・まだ）
import { weakKeys } from './weakKeys.js';
import { KEY_FINGER } from '../data/fingers.js';

// これだけ 打ったら「まだ」ではなく うでまえを 判定する
const MIN_TRIES = 5;
// ミス率が これ以下なら とくい
const GOOD_MISS_RATE = 0.08;

export const MASTERY_LABEL = {
  good: 'とくい',
  practice: 'れんしゅうちゅう',
  weak: 'もうすこし',
  none: 'まだ',
};

// key は 小文字（keyStats と おなじ）
export function keyMastery(stats = {}, key) {
  const s = stats[key];
  if (weakKeys(stats, 50).includes(key)) return 'weak';
  if (!s || s.hit + s.miss < MIN_TRIES) return 'none';
  return s.miss / (s.hit + s.miss) <= GOOD_MISS_RATE ? 'good' : 'practice';
}

const HAND = { L: 'ひだりて', R: 'みぎて' };
const FINGER = { INDEX: 'ひとさしゆび', MIDDLE: 'なかゆび', RING: 'くすりゆび', PINKY: 'こゆび' };

// 「ひだりて・ひとさしゆび」
export function fingerName(key) {
  const id = KEY_FINGER[key.toUpperCase()];
  if (!id) return '';
  const [hand, finger] = id.split('_');
  return HAND[hand] + '・' + FINGER[finger];
}

// がんばりの きろく（progress から まとめる）
export function playSummary(slot) {
  const records = Object.values(slot.progress ?? {});
  return {
    cleared: records.filter(r => (r.stars ?? 0) > 0).length,
    stars: records.reduce((sum, r) => sum + (r.stars ?? 0), 0),
    bestCombo: Math.max(0, ...records.map(r => r.bestCombo ?? 0)),
    bestCpm: Math.max(0, ...records.map(r => r.bestCpm ?? 0)),
  };
}
