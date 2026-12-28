// 装備の いろちがい（items.json の base / tint）をあつかう
// いろちがいは 見た目だけ。せいのう・絵・アニメーションは もとの装備（base）を使う
import { itemsSync } from '../data/loader.js';

const ALT_SUFFIX = '_alt';

function findItem(id) {
  const items = itemsSync();
  if (!items || !id) return null;
  return items.weapons.find(i => i.id === id) ?? items.armors.find(i => i.id === id) ?? null;
}

// いろちがいなら もとの装備のID、そうでなければ そのまま
export function baseItemId(id) {
  if (!id) return id;
  return findItem(id)?.base ?? (id.endsWith(ALT_SUFFIX) ? id.slice(0, -ALT_SUFFIX.length) : id);
}

// いろちがいの CSS filter（もとの装備なら undefined）
export function itemTint(id) {
  return findItem(id)?.tint;
}

export function tintStyle(id) {
  const tint = itemTint(id);
  return tint ? { filter: tint } : undefined;
}

export function itemArt(item) {
  return 'art/' + (item.atk ? 'forest/' : 'shop/') + (item.base ?? item.id) + '.png';
}
