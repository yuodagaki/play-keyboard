import { LearnedKeys } from '../components/LearnedKeys.js';
import { getItems } from '../data/loader.js';
import { ResultButton } from '../components/ResultButton.js';
import { PixelText } from '../components/PixelText.js';
import { JourneyScene, journeys } from '../components/JourneySprites.js';
import { MistShelter } from '../components/MistSprites.js';
import { IslandSprite } from '../components/IslandSprites.js';
import { CaveSprite } from '../components/CaveSprites.js';
import { LittleKnight } from '../components/LittleKnight.js';
import { html } from 'https://esm.sh/htm/react';
import { useState, useEffect } from 'https://esm.sh/react';
import { Confetti } from '../components/Confetti.js';
import { playSound } from '../utils/sound.js';

import { STAR_MULTIPLIER, STAR_RULES, nextStarHint } from '../utils/reward.js';
import { itemArt } from '../utils/equipment.js';
import { weakKeys, keyLabel } from '../utils/weakKeys.js';
import { speedMeter } from '../utils/speed.js';

function rewardLines(reward, stars) {
  return [
    ['もじコイン', reward.keyCoins],
    ['コンボボーナス', reward.comboCoins ?? 0],
    ['クリアボーナス' + (stars > 1 ? '（ほし×' + STAR_MULTIPLIER[stars] + '）' : ''), reward.clearCoins],
    ['そうびボーナス（' + reward.armorPct + '%）', reward.armorCoins],
    ['はじめての ほし3つ！', reward.perfectBonus],
    ['じこベスト こうしん！', reward.recordBonus],
    ['ガイドなしで クリア！', reward.noGuideBonus ?? 0],
  ].filter(([, value]) => value > 0);
}

function RewardBreakdown({ reward, stars }) {
  return html`<div class="result-breakdown">
    ${rewardLines(reward, stars).map(([label, value]) => html`
      <div key=${label}><${PixelText}>${label + ' +' + value}<//></div>
    `)}
  </div>`;
}

// さいだいコンボ と しんきろく（前のきろくが あるときだけ「しんきろく！」）
function ComboRecord({ maxCombo, prevBestCombo }) {
  if (!(maxCombo > 0)) return null;
  const isNewRecord = prevBestCombo > 0 && maxCombo > prevBestCombo;
  return html`<div class="result-combo">
    <${PixelText}>${'さいだいコンボ ' + maxCombo}<//>
    ${isNewRecord && html`<${PixelText} color="#885225">しんきろく！<//>`}
  </div>`;
}

function growthMessage({ previous, misses, accuracy, cpm }) {
  if (!previous) return 'はじめてのきろく！';
  if (misses < previous.misses) return 'まえより ミスが ' + (previous.misses - misses) + 'かい へった！';
  if (accuracy > previous.accuracy) return 'せいかくさが ' + (accuracy - previous.accuracy) + 'ポイント あがった！';
  if (previous.cpm > 0 && cpm > previous.cpm) return '1ぷんに ' + (cpm - previous.cpm) + 'かい おおく うてた！';
  return 'まえのせいかくさ ' + previous.accuracy + '%';
}

// こんかい ミスが多かったキー（つぎの もんだいに すこし多めに でる）
function WeakKeys({ keyStats }) {
  const keys = weakKeys(keyStats, 3);
  if (!keys.length) return null;
  return html`<div class="result-weak-keys">
    <${PixelText}>れんしゅうちゅうの キー<//>
    ${keys.map(k => html`<span key=${k} class="key-cap result-weak-keys__key">${keyLabel(k)}</span>`)}
  </div>`;
}

function StarRow({ stars }) {
  return html`<div class="result-stars" role="img" aria-label=${'ほし ' + stars + ' / 3'}>
    ${[1, 2, 3].map(n => html`<img key=${n} class=${n <= stars ? 'earned' : 'unearned'}
      style=${{ animationDelay: (n - 1) * .12 + 's' }} src="art/shop/star.png" alt="" />`)}
  </div>`;
}

export function StageClearScreen({ result, slot, onOpenShop, onNext, onWorldMap, onRetry }) {
  const { stageId, stars, reward, accuracy, cpm = 0, prevBestCpm = 0 } = result;
  const totalCoins = reward.total;
  const journey = Object.values(journeys).find(world => world.last === stageId);
  const isFail = stars === 0;
  const isNewCpmRecord = cpm > 0 && cpm > prevBestCpm;

  const [catalog, setCatalog] = useState(null);
  useEffect(() => {
    if (slot.wishItemId) getItems().then(setCatalog);
  }, [slot.wishItemId]);
  const wish = catalog && [...catalog.weapons, ...catalog.armors].find(item => item.id === slot.wishItemId);
  const canBuyWish = wish && slot.coins >= wish.cost;

  const [displayCoins, setDisplayCoins] = useState(0);

  const [victoryParade, setVictoryParade] = useState(stageId === 56 && !isFail);
  useEffect(() => {
    if (!victoryParade) return;
    const timer = setTimeout(() => setVictoryParade(false), 2800);
    return () => clearTimeout(timer);
  }, [victoryParade]);

  useEffect(() => {
    playSound(isFail ? 'stageFail' : 'stageClear');
  }, []);

  useEffect(() => {
    // 打っていた いきおい（「ん」の 2つめの n など）で 画面が 進まないように、はじめは 待つ
    const readyAt = Date.now() + 1000;
    const handler = (e) => {
      if (e.repeat || Date.now() < readyAt) return;
      const key = e.key.toLowerCase();
      if (!isFail && key === 's') { onOpenShop(); return; }
      if (key === 'm') { onWorldMap(); return; }
      if (!isFail && key === 'n') { onNext(); return; }
      if (isFail && key === 'r') { onRetry(); return; }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onOpenShop, onNext, onWorldMap, onRetry, isFail]);

  useEffect(() => {
    if (isFail) return;
    let start = null;
    let prevCoins = 0;
    const duration = 1200;
    let raf;
    const step = (ts) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const newCoins = Math.floor(totalCoins * progress);
      if (Math.floor(newCoins / 50) > Math.floor(prevCoins / 50)) {
        playSound('coinCount');
      }
      prevCoins = newCoins;
      setDisplayCoins(newCoins);
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [totalCoins, isFail]);

  if (victoryParade) {
    return html`<div class="screen journey-finale">
      <${JourneyScene} world=${journey}><${LittleKnight} weapon=${slot.weapon} armor=${slot.armor} pose="happy" /><//>
    </div>`;
  }

  if (isFail) {
    return html`<div class="screen fail-screen result-screen"><div class="result-panel">
      <h1><${PixelText} scale=${2}>もうすこし！<//></h1>
      <div><${PixelText}>${'せいかくさ ' + accuracy + '%'}<//></div>
      <div><${PixelText}>${growthMessage(result)}<//></div>
      <${LearnedKeys} keys=${result.learned} badges=${result.badges} />
      <${ComboRecord} maxCombo=${result.maxCombo} prevBestCombo=${result.prevBestCombo} />
      <${WeakKeys} keyStats=${result.keyStats} />
      <div class="result-goal"><${PixelText} scale=${2}>${nextStarHint(accuracy, result.maxCombo)}<//></div>
      <div><${PixelText}>${'せいかく' + STAR_RULES.clear + '%いじょうでクリアだよ！'}<//></div>
      ${reward.total > 0 && html`<div class="result-breakdown">
        <div><img class="result-coin" src="art/shop/coin.png" alt="" /> <${PixelText}>${'がんばったぶん +' + reward.total}<//></div>
      </div>`}
      <${LittleKnight} weapon=${slot.weapon} armor=${slot.armor} pose="sad" />
      <div class="result-actions">
        <${ResultButton} label="マップへもどる" icon="back" shortcut="M" onClick=${onWorldMap} />
        <${ResultButton} label="もういちど！" shortcut="R" primary onClick=${onRetry} />
      </div>
    </div></div>`;
  }

  return html`
    <div class="screen clear-screen result-screen">
      <${Confetti} />
      <div class="result-panel">
        <h1><${PixelText} scale=${3} color="#66422c">ステージクリア！<//></h1>
        <${StarRow} stars=${stars} />
        ${stars < 3 && html`<div class="result-goal"><${PixelText}>${nextStarHint(accuracy, result.maxCombo)}<//></div>`}
        <div><${PixelText}>${growthMessage(result)}<//></div>
        <${LearnedKeys} keys=${result.learned} badges=${result.badges} />
        <div class="result-cards">
          ${!journey && ![12, 21, 25].includes(stageId) && html`<div class="result-hero"><${LittleKnight} weapon=${slot.weapon} armor=${slot.armor} pose="happy" /></div>`}
          <div class="result-card">
            <div><${PixelText}>コインを ゲット<//></div>
            <div><img class="result-coin" src="art/shop/coin.png" alt="" /> <${PixelText} scale=${2} color="#895027">${'+' + displayCoins}<//></div>
          </div>
        </div>
        <details class="result-more">
          <summary><${PixelText}>くわしく<//></summary>
          <div class="result-more__body" onClick=${e => { e.currentTarget.parentElement.open = false; }}>
        <div><${PixelText}>${'ステージ ' + stageId + '　せいかくさ ' + accuracy + '% で ほし ' + stars + 'こ！'}<//></div>
        <div class="result-row">
          <${ComboRecord} maxCombo=${result.maxCombo} prevBestCombo=${result.prevBestCombo} />
        </div>
        <${WeakKeys} keyStats=${result.keyStats} />
            <${RewardBreakdown} reward=${reward} stars=${stars} />
            <div class="result-cards">
          ${cpm > 0 && html`<div class="result-card">
            <div><${PixelText}>1ぷんに<//></div>
            <div><${PixelText} scale=${2}>${cpm + 'かい'}<//></div>
            <div><${PixelText}>うてたよ！<//></div>
            ${isNewCpmRecord && html`<div><${PixelText} color="#885225">じこベスト！<//></div>`}
            ${!isNewCpmRecord && prevBestCpm > 0 && html`<div><${PixelText}>${'じこベストは ' + prevBestCpm + 'かい'}<//></div>`}
          </div>`}
          ${!(cpm > 0) && result.speedLevel > 0 && html`<div class="result-card">
            <div><${PixelText}>はやさ<//></div>
            <div class="result-speed" aria-label=${'はやさ ' + result.speedLevel + ' / 5'}>${speedMeter(result.speedLevel)}</div>
            <div><${PixelText}>まずは せいかくに うとう！<//></div>
          </div>`}
            </div>
            <${PixelText}>おすと とじるよ<//>
          </div>
        </details>
        ${wish && html`<div class="result-wish">
          <img src=${itemArt(wish)} alt="" style=${wish.tint ? { filter: wish.tint } : undefined} />
          <${PixelText}>${wish.name + (canBuyWish ? ' が かえるよ！' : ' まで あと ' + (wish.cost - slot.coins) + 'まい')}<//>
        </div>`}
        <!-- ヒーロー（ワールドの さいごなど とくべつな 場面だけ 下に 大きく。ふつうは カードの よこ） -->
        ${journey ? html`<${JourneyScene} world=${journey}><${LittleKnight} weapon=${slot.weapon} armor=${slot.armor} pose="happy" /><//>` : stageId === 25 ? html`<${MistShelter}><${LittleKnight} weapon=${slot.weapon} armor=${slot.armor} pose="happy" /></${MistShelter}>` : (stageId === 21 || stageId === 12) && html`<div class=${stageId === 21 ? "island-farewell island-scene island-ring" : "cave-farewell cave-mine"} style=${{ marginBottom:'24px' }}>
          <${LittleKnight} weapon=${slot.weapon} armor=${slot.armor} pose="happy" />
          ${stageId === 21 && html`<${IslandSprite} kind="pair" />`}
          ${stageId === 12 && html`<${CaveSprite} kind="chief" scene="exit" />`}
        </div>`}

        <div class="result-actions">
          <${ResultButton} label="マップへもどる" icon="back" shortcut="M" onClick=${onWorldMap} />
          <${ResultButton} label="どうぐやへ" icon="stall" primary=${canBuyWish} shortcut="S" onClick=${onOpenShop} />
          <${ResultButton} label="つぎへすすむ" shortcut="N" primary=${!canBuyWish} onClick=${onNext} />
        </div>
      </div>
    </div>
  `;
}
