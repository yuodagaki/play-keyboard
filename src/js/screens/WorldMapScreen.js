import { PixelText } from '../components/PixelText.js';
import { JourneyScene, journeys } from '../components/JourneySprites.js';
import { MistShelter } from '../components/MistSprites.js';
import { IslandSprite } from '../components/IslandSprites.js';
import { CaveSprite } from '../components/CaveSprites.js';
import { LittleKnight } from '../components/LittleKnight.js';
import { ForestBoar } from '../components/ForestSprites.js';
import { html } from 'https://esm.sh/htm/react';
import { useState, useEffect } from 'https://esm.sh/react';
import { TutorialOverlay } from '../components/TutorialOverlay.js';
import { stageQuestionPool } from '../data/stageQuestions.js';
import { getWorlds, getStages, getWords, itemsSync } from '../data/loader.js';
import { startBgm, stopBgm, playSound } from '../utils/sound.js';
import { STAR_MULTIPLIER, NO_GUIDE_RATE, dailyKeysLeft, comboBonus } from '../utils/reward.js';

// いまのそうび の なまえ（いろちがいも items.json の name で出す）
function itemName(id) {
  const items = itemsSync();
  return [...(items?.weapons ?? []), ...(items?.armors ?? [])].find(i => i.id === id)?.name ?? id;
}

function MapStars({ stars }) {
  return [1, 2, 3].map(n => html`
    <img key=${n} class=${'pixel-icon map-star' + (n > stars ? ' unearned' : '')}
      src="art/shop/star.png" alt=${n <= stars ? '★' : '☆'} />
  `);
}

function bossPortraits(worldId) {
  const journey = journeys[worldId];
  if (journey) return ['journey/' + journey.cast[2]];
  return { 1: ['forest/chief'], 2: ['cave/chief'], 3: ['island/yokozuna', 'island/master'], 4: ['mist/deer'] }[worldId];
}

function StageNode({ stage, status, stars, portraits, onClick }) {
  const btnClass = `stage-node__btn stage-node__btn--${status}`;
  const label = status === 'locked' ? html`<img class="pixel-icon" src="art/shop/lock.png" alt="" />` :
    String(stage.id).split('').map((digit, index) => html`
      <span key=${index} class="stage-digit" aria-hidden="true"
        style=${{ backgroundPositionX: (-12 * Number(digit)) + 'px' }} />
    `);

  return html`
    <div class="stage-node" onClick=${status !== 'locked' ? onClick : undefined}>
      ${portraits && html`<span class=${'stage-boss-preview' + (stars > 0 ? '' : ' silhouette')} aria-hidden="true">
        ${portraits.map(path => html`<img key=${path} src=${'art/' + path + '.png'} alt="" />`)}
      </span>`}
      <button class=${btnClass} aria-label=${`ステージ ${stage.id}${portraits ? ' ボスせん' : ''}`} disabled=${status === 'locked'}>
        ${label}
      </button>
      <div class="stage-node__stars">
        ${status === 'cleared' && html`<${MapStars} stars=${stars} />`}
      </div>
    </div>
  `;
}

function WorldSection({ world, stages, slot, onStageClick }) {
  const currentIndex = world.stages.indexOf(slot.maxUnlocked);
  const bossStage = world.stages.at(-1);
  const showBossHint = currentIndex >= 0 && !(slot.progress?.[bossStage]?.stars > 0);
  const remaining = world.stages.length - currentIndex - 1;
  const stageStatus = (stageId) => {
    if (stageId > slot.maxUnlocked) return 'locked';
    if (stageId === slot.maxUnlocked) return 'current';
    return 'cleared';
  };

  return html`
    <div class="world-section">
      <div class="world-section__label">
        <div class="world-section__line" style=${{ background: world.color }} />
        <div class="world-section__name" style=${{ background: world.color }}>
          <img class="pixel-icon world-marker" src=${world.icon} alt="" /> ${world.name}
        </div>
        <div class="world-section__line" style=${{ background: world.color }} />
      </div>
      ${journeys[world.id] && html`<${JourneyScene} world=${journeys[world.id]} />`}
      ${world.id === 4 && html`<${MistShelter} />`}
      ${world.id === 3 && html`
        <div class="island-trail island-scene island-ring"><i class="island-petal" aria-hidden="true" /><${IslandSprite} kind="pair" /></div>
      `}
      ${world.id === 2 && html`
        <div class="cave-trail cave-mine"><${CaveSprite} kind="chief" scene="map" /></div>
      `}
      ${world.id === 1 && html`
        <div class="forest-trail"><${ForestBoar} boss=${true} sleeping=${true} /></div>
      `}
      <div class="world-section__stages" style=${{ gap: 0 }}>
        <div class="world-section__path" style=${{ background: world.color, opacity: 0.25 }} />
        ${stages.map(stage => html`
          <${StageNode}
            key=${stage.id}
            stage=${stage}
            portraits=${stage.id === bossStage && bossPortraits(world.id)}
            status=${stageStatus(stage.id)}
            stars=${slot.progress?.[stage.id]?.stars ?? 0}
            onClick=${() => onStageClick(stage, world)}
          />
        `)}
      </div>
      ${showBossHint && html`<div class="map-boss-hint"><${PixelText}>${remaining ? 'ボスまで あと ' + remaining + ' ステージ' : 'ボスに ちょうせん！'}<//></div>`}
    </div>
  `;
}

function StagePopup({ stage, world, words, slot, onChallenge, onClose }) {
  if (!stage) return null;
  const status = stage.id > slot.maxUnlocked ? 'locked'
               : stage.id === slot.maxUnlocked ? 'current' : 'cleared';
  const stars = slot.progress?.[stage.id]?.stars ?? 0;
  const bestCombo = slot.progress?.[stage.id]?.bestCombo ?? 0;
  const phaseLabel = {
    A:'アルファベット', B:'ひらがな（てんてん なし）', B2:'ひらがな（てんてん まる）', B3:'ようおん',
    C:'たんご２もじ', D:'たんご３もじ', E:'たんご４もじ', F:'たんご５もじ', G:'みじかいぶん',
  };

  return html`
    <div class="stage-popup-overlay" onClick=${onClose}>
      <div class="stage-popup" role="dialog" aria-modal="true" aria-labelledby="stage-popup-title" onClick=${e => e.stopPropagation()}>
        <div class="stage-popup__title" id="stage-popup-title"><img class="pixel-icon world-marker" src=${world.icon} alt="" /> ステージ ${stage.id}</div>
        <div class="stage-popup__info">${phaseLabel[stage.phase] ?? stage.phase}</div>
        <div class="stage-popup__info">
          てき: ${stage.enemyCount}たい・さいだいHP ${stage.enemyMaxHP}
        </div>
        <div class="stage-popup__sample">れんしゅうの みほん　<strong>${stageQuestionPool(stage, words)[0]}</strong></div>
        <div class="stage-popup__coins">
          <div><img class="pixel-icon" src="art/shop/coin.png" alt="コイン" /> 10もじ うつと ${Math.round(stage.coinPerKey * 10)}まい</div>
          <div>クリアボーナス ${stage.coinReward}まい（ほし3つなら ${Math.floor(stage.coinReward * STAR_MULTIPLIER[3])}まい）</div>
          ${stars < 3 && html`<div>はじめて ほし3つで さらに +${stage.coinReward * 2}まい</div>`}
          <div>10コンボで +${comboBonus(stage, 10)}まい（コンボが のびるほど ふえる）</div>
          <div>キーボードを かくして クリアで +${Math.floor(stage.coinReward * NO_GUIDE_RATE)}まい</div>
          ${bestCombo > 0 && html`<div class="stage-popup__combo">さいこう ${bestCombo}コンボ</div>`}
        </div>
        ${status === 'cleared' && html`
          <div class="stage-popup__stars">
            <${MapStars} stars=${stars} />
          </div>
        `}
        <div class="stage-popup__btns">
          <button class="stage-action" onClick=${onClose}>
            もどる <span class="kbd">Esc</span>
          </button>
          <button class="stage-action stage-action--challenge" onClick=${onChallenge}>
            ${status === 'cleared' ? 'もういちど！' : 'ちょうせん！'} <span class="kbd">Enter</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

export function WorldMapScreen({ slot, onSelectStage, onOpenShop, onOpenRecord, onOpenEndless, onFiveWords, notice, tutorial }) {
  const [worlds, setWorlds] = useState([]);
  const [words, setWords] = useState(null);
  const [stages, setStages] = useState([]);
  const [selectedStage, setSelectedStage] = useState(null);
  const [selectedWorld, setSelectedWorld] = useState(null);

  useEffect(() => {
    Promise.all([getWorlds(), getStages(), getWords()]).then(([w, s, dictionary]) => {
      setWorlds(w);
      setWords(dictionary);
      setStages(s);
    });
  }, []);

  useEffect(() => { startBgm('map'); return stopBgm; }, []);

  useEffect(() => {
    const handler = (e) => {
      const key = e.key;
      if (selectedStage) {
        if (key === 'Escape') { setSelectedStage(null); setSelectedWorld(null); return; }
        if (key === 'Enter') { handleChallenge(); return; }
        return;
      }
      if (key === 's' || key === 'S') { onOpenShop(); return; }
      if (key === 'k' || key === 'K') { onOpenRecord(); return; }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [selectedStage, onOpenShop, onOpenRecord]);

  const endlessUnlocked = slot.ownedSpecials?.includes('endless');

  const nextStage = stages.find(stage => stage.id === slot.maxUnlocked);
  const nextWorld = nextStage && worlds.find(world => world.id === nextStage.world);

  const stagesFor = (world) => stages.filter(s => world.stages.includes(s.id));

  const handleStageClick = (stage, world) => {
    playSound('uiClick');
    setSelectedStage(stage);
    setSelectedWorld(world);
  };

  const handleChallenge = () => {
    if (selectedStage) { playSound('uiClick'); onSelectStage(selectedStage.id); }
  };

  return html`
    <div class="screen worldmap-screen">
      <!-- ヘッダー -->
      <div class="header">
        <div class="map-equip">
          <${LittleKnight} weapon=${slot.weapon} armor=${slot.armor} />
          <div>
            <div class="map-equip__label">いまのそうび</div>
            <div class="map-equip__names">
              ⚔️ ${itemName(slot.weapon)}
              🛡️ ${itemName(slot.armor)}
            </div>
          </div>
        </div>

        <div class="map-header-actions">
          <div class="map-coins">
            <img class="pixel-icon" src="art/shop/coin.png" alt="コイン" /> ${slot.coins}
          </div>
          ${dailyKeysLeft(slot) > 0 && html`<div class="map-daily">きょうの コイン2ばい あと ${dailyKeysLeft(slot)}もじ</div>`}
          <button class="pixel-button" onClick=${onFiveWords}>おなじ5もんチャレンジ</button>
          <button class="pixel-button" onClick=${onOpenShop}>
            <img src="art/ui/stall.png" alt="" /> ショップ <span class="kbd">S</span>
          </button>
          <button class="pixel-button" disabled=${!endlessUnlocked}
            title=${endlessUnlocked ? undefined : 'どうぐやで かえるよ！'} onClick=${onOpenEndless}>
            <img src=${endlessUnlocked ? 'art/shop/endless.png' : 'art/shop/lock.png'} alt="" /> エンドレス
          </button>
        </div>
      </div>

      <!-- ワールド一覧 -->
      <div class="worldmap-body">
        <div class="worldmap-top-actions">
          ${nextWorld && html`<button class="stage-action stage-action--challenge" onClick=${() => handleStageClick(nextStage, nextWorld)}>
            <${PixelText}>${'つづきから　ステージ ' + nextStage.id}<//>
          </button>`}
          <button class="stage-action" onClick=${onOpenRecord}>
            <${PixelText}>じぶんの きろく<//> <span class="kbd">K</span>
          </button>
        </div>
        ${worlds.map(world => html`
          <${WorldSection}
            key=${world.id}
            world=${world}
            stages=${stagesFor(world)}
            slot=${slot}
            onStageClick=${handleStageClick}
          />
        `)}

        <!-- エンドレス記録バッジ -->
        ${endlessUnlocked && slot.endlessRecord && html`
          <div class="endless-record-badge">
            <img class="record-trophy" src="art/ui/trophy.png" alt="" />
            <div>
              <div class="endless-record-badge__title"><${PixelText} color="#885323">エンドレス さいこうきろく<//></div>
              <div class="endless-record-badge__stats">
                <${PixelText}>${`ループ ${slot.endlessRecord.maxLoop}`}<//>
                <${PixelText}>${`Lv.${slot.endlessRecord.maxLevel}`}<//>
                <${PixelText}>${`ザコ ${slot.endlessRecord.totalMobs}たい`}<//>
                <${PixelText}>${`ボス ${slot.endlessRecord.totalBosses}たい`}<//>
              </div>
            </div>
          </div>
        `}
      </div>

      <!-- ステージポップアップ -->
      ${selectedStage && html`
        <${StagePopup}
          stage=${selectedStage}
          world=${selectedWorld} words=${words}
          slot=${slot}
          onChallenge=${handleChallenge}
          onClose=${() => { setSelectedStage(null); setSelectedWorld(null); }}
        />
      `}

      ${notice && html`<div class="map-toast" role="status"><img class="pixel-icon" src="art/shop/coin.png" alt="" /> ${notice}</div>`}

      <!-- チュートリアル（ステップ1-2はワールドマップ） -->
      ${tutorial && html`
        <${TutorialOverlay} text="エンターキーを おしてね！ぼうけんに しゅっぱつ！" target=".stage-node"
          bubbleStyle=${{ top: '410px', left: '40px' }} arrow="top" btn="しゅっぱつ！"
          onNext=${() => onSelectStage(slot.maxUnlocked)} />
      `}
    </div>
  `;
}
