import { html } from 'https://esm.sh/htm/react';

import { FINGER_COLOR, KEY_FINGER } from '../data/fingers.js';
export { FINGER_COLOR, KEY_FINGER };

const fingers = [
  { type: 'PINKY', name: 'こゆび', frame: 0 },
  { type: 'RING', name: 'くすりゆび', frame: 1 },
  { type: 'MIDDLE', name: 'なかゆび', frame: 2 },
  { type: 'INDEX', name: 'ひとさしゆび', frame: 3 },
];

function Hand({ side, activeFingers, pressedFinger, flashError }) {
  const sideName = side === 'L' ? 'ひだりて' : 'みぎて';
  const active = fingers.filter(f => activeFingers.includes(side + '_' + f.type));
  return html`
    <span class=${'pixel-hand' + (side === 'R' ? ' pixel-hand--right' : '') + (flashError ? ' pixel-hand--error' : '')}
      role="img" aria-label=${[sideName, ...active.map(f => f.name)].join('の')}>
      ${active.map(f => {
        const id = side + '_' + f.type;
        return html`<i key=${id} class=${'pixel-finger' + (pressedFinger === id ? ' pixel-finger--pressed' : '')}
          style=${{ backgroundPositionY: -112 * f.frame + 'px', color: FINGER_COLOR[f.type] }} />`;
      })}
      <i class="pixel-hand__home" />
    </span>
  `;
}

export function HandGuide({ activeFingers = [], pressedFinger = null, flashError = false }) {
  return html`<div class="hands-area">
    ${['L', 'R'].map(side => html`<${Hand} key=${side} side=${side} activeFingers=${activeFingers}
      pressedFinger=${pressedFinger} flashError=${flashError} />`)}
  </div>`;
}
