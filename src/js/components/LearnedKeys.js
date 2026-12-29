import { html } from 'https://esm.sh/htm/react';
import { PixelText } from './PixelText.js';
import { keyLabel } from '../utils/weakKeys.js';

// にがてだった キーが うてるように なった お祝い
export function LearnedKeys({ keys = [], badges = [] }) {
  if (!keys.length && !badges.length) return null;
  return html`<div class="result-learned" role="status">
    ${keys.length > 0 && html`<${PixelText} color="#2e6b30">${keys.map(keyLabel).join('・') + ' が できるように なった！'}<//>`}
    ${badges.map(name => html`<div key=${name}><${PixelText} color="#875324">${'🏅 ' + name + ' マスター！'}<//></div>`)}
  </div>`;
}
