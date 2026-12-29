// きろく画面: キーの うでまえと がんばりの きろく（子供が 自分で見る・親も見られる）
import { html } from 'https://esm.sh/htm/react';
import { useEffect } from 'https://esm.sh/react';
import { weakKeys, keyLabel } from '../utils/weakKeys.js';
import { keyMastery, fingerName, playSummary, MASTERY_LABEL } from '../utils/keyMastery.js';
import { playSound } from '../utils/sound.js';

import { BADGES, earnedBadges } from '../utils/badges.js';

const ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '-'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.'],
];
const TOTAL_STAGES = 56;

function KeyMap({ stats }) {
  return html`
    <div class="record-keymap" role="img" aria-label="キーの うでまえ">
      ${ROWS.map((row, i) => html`
        <div key=${i} class=${'record-keymap__row record-keymap__row--' + i}>
          ${row.map(k => {
            const m = keyMastery(stats, k);
            return html`<span key=${k} class=${'record-key record-key--' + m} title=${keyLabel(k) + ': ' + MASTERY_LABEL[m]}>
              ${keyLabel(k)}
            </span>`;
          })}
        </div>
      `)}
      <div class="record-legend">
        ${['good', 'practice', 'weak', 'none'].map(m => html`
          <span key=${m} class="record-legend__item"><i class=${'record-legend__swatch record-key--' + m} />${MASTERY_LABEL[m]}</span>
        `)}
      </div>
    </div>
  `;
}

function WeakCards({ stats }) {
  const keys = weakKeys(stats, 3);
  if (!keys.length) {
    const tried = Object.keys(stats).length > 0;
    return html`<div class="record-weak record-weak--none">
      ${tried ? 'いまは れんしゅうが いる キーは ないよ！ すごい！' : 'ステージを あそぶと、ここに れんしゅうする キーが でるよ'}
    </div>`;
  }
  return html`
    <div class="record-weak">
      ${keys.map(k => {
        const s = stats[k];
        return html`<div key=${k} class="record-weak__card">
          <span class="record-weak__key">${keyLabel(k)}</span>
          <div class="record-weak__finger">${fingerName(k).split('・').map((part, i, all) => html`<span key=${i} class="record-weak__nb">${part}${i < all.length - 1 ? '・' : ''}</span>`)}</div>
          <div class="record-weak__count">${s.hit + s.miss}かい うって ${s.hit}かい できた</div>
        </div>`;
      })}
    </div>
  `;
}

function Stat({ icon, label, value, unit }) {
  return html`<div class="record-stat">
    <div class="record-stat__icon">${icon}</div>
    <div class="record-stat__value">${value}<small>${unit}</small></div>
    <div class="record-stat__label">${label}</div>
  </div>`;
}

export function RecordScreen({ slot, onClose }) {
  const stats = slot.keyStats ?? {};
  const sum = playSummary(slot);
  const badges = earnedBadges(slot);

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return html`
    <div class="screen record-screen">
      <div class="header">
        <button class="pixel-button" onClick=${() => { playSound('uiClick'); onClose(); }}>
          <img src="art/ui/back.png" alt="" /> もどる <span class="kbd">Esc</span>
        </button>
        <span class="record-screen__title">📒 ${slot.name} の きろく</span>
      </div>

      <div class="record-body">
        <section class="record-section">
          <h2 class="record-section__title">
            がんばりの きろく
            ${BADGES.map(b => html`<span key=${b.id} class=${'record-badge' + (badges.includes(b.id) ? ' record-badge--earned' : '')}>
              ${badges.includes(b.id) ? '🏅' : '・'} ${b.name}
            </span>`)}
          </h2>
          <div class="record-stats">
            <${Stat} icon="🏁" label="クリアした ステージ" value=${sum.cleared} unit=${' / ' + TOTAL_STAGES} />
            <${Stat} icon=${html`<img class="pixel-icon" src="art/shop/star.png" alt="" />`} label="あつめた ほし" value=${sum.stars} unit=${' / ' + TOTAL_STAGES * 3} />
            <${Stat} icon="🔥" label="いちばん ながい コンボ" value=${sum.bestCombo} unit="" />
            <${Stat} icon="⚡" label="いちばん はやい（1ぷんに）" value=${sum.bestCpm} unit="かい" />
          </div>
        </section>

        <section class="record-section">
          <h2 class="record-section__title">これから とくいに する キー</h2>
          <${WeakCards} stats=${stats} />
        </section>

        <section class="record-section">
          <h2 class="record-section__title">キーの うでまえ</h2>
          <${KeyMap} stats=${stats} />
        </section>
      </div>
    </div>
  `;
}
