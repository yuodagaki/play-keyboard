import { html } from 'https://esm.sh/htm/react';
import { useEffect, useRef, useState } from 'https://esm.sh/react';
import { touch, needsRest } from '../utils/rest.js';

// screen が しらせてよい 画面に かわったときだけ 出す（バトルの とちゅうには 出さない）
export function RestNotice({ screen, calm }) {
  const state = useRef({ since: Date.now(), last: Date.now() });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const active = () => { state.current = touch(state.current, Date.now()); };
    window.addEventListener('keydown', active, true);
    window.addEventListener('pointerdown', active, true);
    return () => {
      window.removeEventListener('keydown', active, true);
      window.removeEventListener('pointerdown', active, true);
    };
  }, []);

  useEffect(() => {
    if (calm && needsRest(state.current, Date.now())) setOpen(true);
  }, [screen, calm]);

  const close = () => {
    state.current = { since: Date.now(), last: Date.now() };
    setOpen(false);
  };

  // 出している 間は、うしろの 画面に キーを わたさない
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      e.stopImmediatePropagation();
      e.preventDefault();
      if (e.key === 'Enter' && !e.repeat) close();
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [open]);

  if (!open) return null;
  return html`
    <div class="rest-notice" role="dialog" aria-label="きゅうけい">
      <div class="card rest-notice__card">
        <img src="art/shop/merchant.png" alt="きつね" />
        <p>よく がんばったね！<br />とおくを みて、目を やすめよう</p>
        <button class="btn-primary" onClick=${close}>わかった <span class="kbd">Enter</span></button>
      </div>
    </div>
  `;
}
