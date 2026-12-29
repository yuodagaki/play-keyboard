// お店の値段（ゲーム本体と e2e ボットで 共通）
// items.json の saleCost / saleAfterStage: そのステージを クリアすると saleCost に 値下げする

export function isOnSale(item, slot) {
  return !!item.saleCost && (slot?.progress?.[item.saleAfterStage]?.stars ?? 0) > 0;
}

export function itemPrice(item, slot) {
  return isOnSale(item, slot) ? item.saleCost : item.cost;
}
