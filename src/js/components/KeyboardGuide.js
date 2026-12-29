import { html } from 'https://esm.sh/htm/react';
import { useState } from 'https://esm.sh/react';
import { GUIDE_LABELS, nextGuideLevel } from '../utils/guide.js';
import { HandGuide, KEY_FINGER, FINGER_COLOR } from './HandGuide.js';

const KB_ROWS = [
  ['-'],
  ['Q','W','E','R','T','Y','U','I','O','P'],
  ['A','S','D','F','G','H','J','K','L',';'],
  ['Z','X','C','V','B','N','M',',','.'],
];
const KEY_LABELS = { '-': 'ー' };
const HOME_KEYS = new Set(['F','J']);

function keyColor(key, nextChar, availKeys) {
  const isNext = key === nextChar;
  const isAvail = availKeys.has(key);
  if (isNext || isAvail) {
    const fingerId = KEY_FINGER[key];
    if (!fingerId) return FINGER_COLOR.MIDDLE;
    const type = fingerId.replace('L_','').replace('R_','');
    return FINGER_COLOR[type] ?? FINGER_COLOR.MIDDLE;
  }
  return 'var(--finger-inactive)';
}

function keyTextColor(key, nextChar, availKeys) {
  const isNext = key === nextChar;
  const isAvail = availKeys.has(key);
  if (isNext || isAvail) {
    const fingerId = KEY_FINGER[key];
    const type = fingerId?.replace('L_','').replace('R_','');
    return type === 'INDEX' ? 'var(--color-text)' : 'white';
  }
  return '#90A4AE';
}

function keyShadow(key, nextChar, availKeys) {
  if (key === nextChar) {
    return '0 0 0 2.5px white, 0 0 0 4.5px rgba(26,35,126,0.55)';
  }
  if (availKeys.has(key)) {
    const fingerId = KEY_FINGER[key];
    if (!fingerId) return '0 3px 0 var(--color-secondary-dark)';
    const type = fingerId.replace('L_','').replace('R_','');
    const colors = { INDEX:'#E08E00', MIDDLE:'#2A5DB5', RING:'#B92E27', PINKY:'#17805B' };
    return `0 3px 0 ${colors[type] ?? 'var(--color-secondary-dark)'}`;
  }
  return '0 2px 0 var(--color-inactive-dark)';
}

// weakKeys: にがてなキー（小文字）。キーの右上に赤い印をつける
// level / onLevel を わたすと 外から 段階を 持てる（バトルの ガイドなしボーナス用）
// peek: ミスした あと、次に 正しく打つまで ぜんぶ 見せる
export function KeyboardGuide({ nextChar, availableKeys, flashError, wrongKey, weakKeys = [], level: levelProp, onLevel, peek }) {
  const [levelState, setLevelState] = useState('full');
  const level = levelProp ?? levelState;
  const cycle = () => (onLevel ?? setLevelState)(nextGuideLevel(level));
  const shown = peek ? 'full' : level;
  const visible = shown !== 'off';
  const upperNext = nextChar?.toUpperCase();
  // 「ゆびだけ」は キーボードの 図で 次のキーを 光らせない
  const litKey = shown === 'full' ? upperNext : undefined;
  const availKeys = new Set((availableKeys ?? '').toUpperCase().split(''));
  // フェーズA は まだ ならっていないキーに 印を出さない
  const weakSet = new Set(weakKeys.map(k => k.toUpperCase()).filter(k => !availKeys.size || availKeys.has(k)));

  const upperWrong = flashError ? wrongKey?.toUpperCase() : null;
  const activeFinger = upperNext ? [KEY_FINGER[upperNext]].filter(Boolean) : [];

  return html`
    <div class="keyboard-guide">
      <button class="keyboard-guide__toggle" onClick=${cycle}>
        ガイド: ${GUIDE_LABELS[level]}
      </button>
      ${visible && weakSet.size > 0 && html`<div class="keyboard-guide__weak-legend">れんしゅうちゅうの キー</div>`}

      ${visible && html`
        <${HandGuide}
          activeFingers=${activeFinger}
          pressedFinger=${null}
          flashError=${flashError}
        />

        <div class="keyboard-rows">
          ${KB_ROWS.map((row, ri) => html`
            <div key=${ri} class="keyboard-row keyboard-row--${ri}">
              ${row.map(k => {
                const isNext  = k === litKey;
                const isAvail = availKeys.has(k);
                const isHome  = HOME_KEYS.has(k);
                const bg      = keyColor(k, litKey, availKeys);
                const color   = keyTextColor(k, litKey, availKeys);
                const shadow  = keyShadow(k, litKey, availKeys);
                return html`
                  <div
                    key=${k}
                    class="key-cap ${isNext ? 'key-cap--next' : isAvail ? 'key-cap--available' : 'key-cap--inactive'} ${isHome ? 'key-cap--home' : ''} ${weakSet.has(k) ? 'key-cap--weak' : ''} ${upperWrong === k ? 'key-cap--wrong' : ''}"
                    style=${{
                      background: bg,
                      color,
                      boxShadow: shadow,
                      border: '2px solid transparent',
                    }}
                  >${KEY_LABELS[k] ?? k}</div>
                `;
              })}
            </div>
          `)}
        </div>
      `}
    </div>
  `;
}
