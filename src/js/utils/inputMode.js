// e.key が 英字入力でない ことを しめすか（かな・全角・日本語入力の 変換中）
export function isWrongInputMode(key) {
  return key === 'Process' || (key.length === 1 && key.charCodeAt(0) > 0x7f);
}
