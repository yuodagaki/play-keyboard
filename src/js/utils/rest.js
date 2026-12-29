// きゅうけいの 声かけ: つづけて 15分 あそんだら 1回 知らせる（あそべなくは しない）
export const REST_AFTER_MS = 15 * 60000;
export const AWAY_MS = 5 * 60000; // これだけ 手が 止まれば、やすんだ ことに する

// state = { since: あそび はじめた 時刻, last: さいごに キーや ボタンを おした 時刻 }
export function touch(state, now) {
  return { since: now - state.last >= AWAY_MS ? now : state.since, last: now };
}

export function needsRest(state, now) {
  return now - state.since >= REST_AFTER_MS;
}
