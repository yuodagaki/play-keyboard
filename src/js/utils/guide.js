// キーボードガイドの 3段階。少しずつ 見ないで 打てるようにする
//   full: 次のキーが 光る ／ finger: つかう ゆび だけ ／ off: なし
export const GUIDE_LEVELS = ['full', 'finger', 'off'];
export const GUIDE_LABELS = { full: 'ぜんぶ', finger: 'ゆびだけ', off: 'なし' };

export function nextGuideLevel(level) {
  return GUIDE_LEVELS[(GUIDE_LEVELS.indexOf(level) + 1) % GUIDE_LEVELS.length];
}

// 前の セーブは 「かくす」だけを おぼえている（guideHidden）
// 自分で 選んで いなければ おまかせ: ほし3つを とった ステージは 「ゆびだけ」で はじめる
export function slotGuideLevel(slot, stageId) {
  if (slot.guideLevel) return slot.guideLevel;
  if (slot.guideHidden) return 'off';
  return slot.progress?.[stageId]?.stars >= 3 ? 'finger' : 'full';
}
