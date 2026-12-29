import { ENDLESS } from '../data/endlessConstants.js';

// エンドレスの 時間切れ（てきの こうげき）は、その子が 打つ 速さに 合わせる
export const START_INTERVAL_MS = 2000;

// これより 長く 手が 止まった ぶんは、速さに 数えない
const PAUSE_MS = 10000;

export function nextInterval(average, interval) {
  if (!(interval > 0) || interval > PAUSE_MS) return average;
  return average * 0.8 + interval * 0.2;
}

export function enemyTimerMs(average) {
  const { ENEMY_TIMER_MIN_MS: min, ENEMY_TIMER_MAX_MS: max, ENEMY_TIMER_RATE: rate } = ENDLESS;
  return Math.round(Math.min(max, Math.max(min, average * rate)));
}
