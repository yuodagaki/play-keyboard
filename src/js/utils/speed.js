// はやさメーター（フェーズA用）: 数字の CPM の かわりに ⚡ の数で 速さを見せる
// フェーズA は 位置を おぼえるのが目的なので、数字や じこベストボーナスには つかわない
export const SPEED_METER_MAX = 5;
// この CPM 以上で ⚡ が 2〜5こ（想定の子は フェーズA で 約20）
const SPEED_STEPS = [15, 25, 40, 60];

export function speedLevel(cpm) {
  if (!cpm) return 0;
  return 1 + SPEED_STEPS.filter(step => cpm >= step).length;
}

export function speedMeter(level) {
  return '⚡'.repeat(level) + '・'.repeat(SPEED_METER_MAX - level);
}
