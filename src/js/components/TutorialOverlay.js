import { html } from 'https://esm.sh/htm/react';
import { useEffect } from 'https://esm.sh/react';
import { speak } from '../utils/speech.js';

// 読んで 送るのではなく、やってみると 進む 吹き出し。
// onNext が あるときは Enter（か ボタン）で すすむ。ないときは 画面の 操作に まかせる
export function TutorialOverlay({ text, target, bubbleStyle, arrow, btn, onNext }) {
  useEffect(() => {
    const el = document.querySelector(target);
    el?.classList.add('tutorial-highlight');
    speak(text);
    return () => {
      el?.classList.remove('tutorial-highlight');
      window.speechSynthesis?.cancel();
    };
  }, [text, target]);

  useEffect(() => {
    if (!onNext) return;
    const handler = (e) => {
      if (e.key !== 'Enter' || e.repeat) return;
      e.preventDefault();
      e.stopPropagation();
      onNext();
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [onNext]);

  return html`
    <div class=${'tutorial-overlay' + (onNext ? '' : ' tutorial-overlay--live')}>
      <div class=${'tutorial-bubble tutorial-bubble--' + arrow} style=${bubbleStyle}>
        <p class="tutorial-bubble__text">${text}</p>
        ${onNext && html`<button class="btn-primary tutorial-bubble__btn" onClick=${onNext}>
          ${btn} <span class="kbd">Enter</span>
        </button>`}
      </div>
    </div>
  `;
}
