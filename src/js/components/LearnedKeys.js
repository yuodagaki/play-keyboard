import { html } from 'https://esm.sh/htm/react';
import { PixelText } from './PixelText.js';
import { keyLabel } from '../utils/weakKeys.js';

// にがてだった キーが うてるように なった お祝い
export function LearnedKeys({ keys = [] }) {
  if (!keys.length) return null;
  return html`<div class="result-learned" role="status">
    <${PixelText} color="#2e6b30">${keys.map(keyLabel).join('・') + ' が できるように なった！'}<//>
  </div>`;
}
