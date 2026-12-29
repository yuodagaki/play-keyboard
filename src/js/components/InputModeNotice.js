import { html } from 'https://esm.sh/htm/react';
import { useState, useEffect } from 'https://esm.sh/react';
import { isWrongInputMode } from '../utils/inputMode.js';

// かな入力や 日本語入力の せいで 英字が とどかないときの 案内
export function InputModeNotice() {
  const [wrong, setWrong] = useState(false);
  useEffect(() => {
    const handler = (e) => {
      if (isWrongInputMode(e.key)) setWrong(true);
      else if (/^[a-z]$/i.test(e.key)) setWrong(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
  if (!wrong) return null;
  return html`
    <div class="card input-mode-notice" role="alert">
      <div class="input-mode-notice__key">A</div>
      <p>えいごの もじに してね</p>
      <p class="input-mode-notice__adult">おうちの ひとへ：「英数」または「半角/全角」キーを おしてください</p>
    </div>
  `;
}
