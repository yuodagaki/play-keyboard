// e.key が 英字入力でない ことを しめすか（かな・全角・日本語入力の 変換中）
export function isWrongInputMode(key) {
  return key === 'Process' || (key.length === 1 && key.charCodeAt(0) > 0x7f);
}

// keydown が 打鍵なら その キー（小文字）。おしっぱなし・ショートカット・ほかの キーは null
export function typingKey(e) {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return null;
  const key = e.key.toLowerCase();
  return key.length === 1 && /[a-z;,./\-]/.test(key) ? key : null;
}
