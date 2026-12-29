export const ENDLESS = {
  HERO_HP_INIT:      100,
  HERO_DEF_INIT:     0,

  LEVELUP_ATK:       3,
  LEVELUP_DEF:       2,
  LEVELUP_HP:        15,

  XP_PER_LEVEL:      100,
  XP_MOB:            10,
  XP_BOSS:           60,

  MAX_LEVEL:         999,
  MAX_STAT:          999,

  ATTACK_EVERY_N:    10,
  // 手が 止まると こうげきされる 時間 = 打つ間隔の 平均 × RATE（MIN〜MAX）
  ENEMY_TIMER_RATE:  2.5,
  ENEMY_TIMER_MIN_MS: 2500,
  ENEMY_TIMER_MAX_MS: 6000,
  MISS_DMG_RATE:     0.2,   // ミスしたときの ダメージ = てきの こうげき × この値（手が止まったときは そのまま）
  MOB_COUNT:         10,

  MOB_HP_BASE:       15,
  MOB_HP_SCALE:      1.3,
  MOB_ATK_BASE:      10,
  MOB_ATK_STEP:      3,

  BOSS_HP_BASE:      80,
  BOSS_HP_SCALE:     1.3,
  BOSS_ATK_BASE:     18,
  BOSS_ATK_SCALE:    1.3,

  BOSS_SVG_SCALE:    1.7,

  // コイン（→ .claude/rules/reward-system.md）
  COIN_PER_KEY:      2.4,   // 正しく打った1文字ごと（ステージの coinPerKey にあたる。コンボボーナスもこの値で計算）
  COIN_MOB:          6,     // 雑魚を たおしたとき
  COIN_BOSS_PER_LOOP: 40,   // ボスを たおしたとき × ループ数
};
