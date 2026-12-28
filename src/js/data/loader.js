const cache = {};

async function load(path) {
  if (cache[path]) return cache[path];
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load ${path}`);
  cache[path] = await res.json();
  return cache[path];
}

export async function getStages()  { return load('data/stages.json'); }
export async function getWorlds()  { return load('data/worlds.json'); }
export async function getWords()   { return load('data/words.json'); }
export async function getItems()   { return load('data/items.json'); }
export async function getKnightAnims() { return load('data/knight-anim.json'); }

// 主人公のコマ送りアニメーション定義（読み込み済みならその場で返す。未読み込みなら null）
export function knightAnimsSync() { return cache['data/knight-anim.json'] ?? null; }

// 装備の一覧（起動時に preloadAll で読み込み済み。未読み込みなら null）
export function itemsSync() { return cache['data/items.json'] ?? null; }

export async function getStage(id) {
  const stages = await getStages();
  return stages.find(s => s.id === id) ?? null;
}

export async function getWorld(id) {
  const worlds = await getWorlds();
  return worlds.find(w => w.id === id) ?? null;
}

export async function preloadAll() {
  await Promise.all([getStages(), getWorlds(), getWords(), getItems(), getKnightAnims()]);
}
