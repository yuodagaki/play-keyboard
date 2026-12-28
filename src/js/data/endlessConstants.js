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
  ENEMY_TIMER_MS:    2500,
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
  COIN_PER_KEY:      1.2,   // 正しく打った1文字ごと（ステージの coinPerKey にあたる。コンボボーナスもこの値で計算）
  COIN_MOB:          3,     // 雑魚を たおしたとき
  COIN_BOSS_PER_LOOP: 20,   // ボスを たおしたとき × ループ数
};
