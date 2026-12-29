// キーの まとまりごとの バッジ。ことばで ほとんど 打たないキー（q x c v l ;）は 条件に 入れない
import { keyMastery } from './keyMastery.js';

export const BADGES = [
  { id: 'home',   name: 'ホームの だん', keys: 'asdfghjk' },
  { id: 'top',    name: 'うえの だん',   keys: 'wertyuiop' },
  { id: 'bottom', name: 'したの だん',   keys: 'zbnm' },
];

// ぜんぶの キーが「とくい」に なった まとまりを、slot の バッジに 足す（一度 とったら 消えない）
export function earnedBadges(slot) {
  return BADGES
    .filter(b => slot.badges?.includes(b.id) || [...b.keys].every(k => keyMastery(slot.keyStats, k) === 'good'))
    .map(b => b.id);
}
