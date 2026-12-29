import { FiveWordScreen } from './screens/FiveWordScreen.js';
import { html } from 'https://esm.sh/htm/react';
import { useState, useEffect } from 'https://esm.sh/react';
import { createRoot } from 'https://esm.sh/react-dom/client';

import { saveSlot } from './utils/save.js';
import { todayKey, dailyKeysUsed } from './utils/reward.js';
import { mergeKeyStats, learnedKeys } from './utils/weakKeys.js';
import { BADGES, earnedBadges } from './utils/badges.js';
import { itemPrice } from './utils/price.js';
import { preloadAll } from './data/loader.js';
import { isMuted, toggleMute } from './utils/sound.js';

import { TitleScreen }            from './screens/TitleScreen.js';
import { WorldMapScreen }         from './screens/WorldMapScreen.js';
import { BattleScreen }           from './screens/BattleScreen.js';
import { StageClearScreen }       from './screens/StageClearScreen.js';
import { ShopScreen }             from './screens/ShopScreen.js';
import { EndlessScreen }          from './screens/EndlessScreen.js';
import { EndlessGameOverScreen }  from './screens/EndlessGameOverScreen.js';
import { RecordScreen }           from './screens/RecordScreen.js';
import { RestNotice }             from './components/RestNotice.js';
import { InputModeNotice }        from './components/InputModeNotice.js';

// キーの 記録を 足した セーブに バッジを つける。fresh は こんかい とれた バッジの 名前
function withBadges(before, after) {
  const badges = earnedBadges(after);
  const fresh = BADGES.filter(b => badges.includes(b.id) && !before.badges?.includes(b.id)).map(b => b.name);
  return { slot: { ...after, badges }, fresh };
}

function useViewportScale() {
  const calc = () => Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  const [scale, setScale] = useState(calc);
  useEffect(() => {
    const update = () => setScale(calc());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return scale;
}

function App() {
  const scale = useViewportScale();
  const [screen, setScreen] = useState('title');
  const [muted, setMuted] = useState(isMuted());

  useEffect(() => {
    const syncMute = event => {
      if (event.key === 'kba-mute') setMuted(isMuted());
    };
    window.addEventListener('storage', syncMute);
    return () => window.removeEventListener('storage', syncMute);
  }, []);

  const handleToggleMute = () => {
    const next = toggleMute();
    setMuted(next);
  };
  const [slot, setSlot] = useState(null);
  const [selectedStageId, setSelectedStageId] = useState(null);
  const [clearResult, setClearResult] = useState(null);
  const [endlessResult, setEndlessResult] = useState(null);
  const [tutorial, setTutorial] = useState(() => !localStorage.getItem('kba-tutorial-done'));

  // Preload JSON data on mount
  useEffect(() => { preloadAll(); }, []);

  // ─── ハンドラー ───────────────────────────────────────────

  const handleSelectSlot = (s) => {
    setSlot(s);
    setScreen('worldmap');
  };

  const handleSelectStage = (stageId) => {
    setSelectedStageId(stageId);
    setScreen('battle');
  };

  const handleBattleClear = (result) => {
    const { stageId, stars, reward, dailyKeys = 0, cpm = 0, maxCombo = 0 } = result;
    const isFail = stars === 0;

    const previous = slot.progress?.[stageId] ?? {};
    const record = {
      ...previous,
      lastAttempt: { accuracy: result.accuracy, cpm, misses: result.misses },
      // さいだいコンボは しっぱいしても きろくする
      bestCombo: Math.max(previous.bestCombo ?? 0, maxCombo),
    };
    const today = todayKey();
    const newSlot = {
      ...slot,
      progress: { ...slot.progress, [stageId]: record },
      // 1もじコインは しっぱいしても もらえる（がんばったぶん）
      coins: slot.coins + reward.total,
      daily: { date: today, keys: dailyKeysUsed(slot, today) + dailyKeys },
      keyStats: mergeKeyStats(slot.keyStats, result.keyStats),
    };
    if (!isFail) {
      record.stars = Math.max(previous.stars ?? 0, stars);
      record.bestCpm = Math.max(previous.bestCpm ?? 0, cpm);
      if (stageId === slot.maxUnlocked) newSlot.maxUnlocked = Math.min(stageId + 1, 56);
    }
    const { slot: saved, fresh } = withBadges(slot, newSlot);
    setSlot(saved);
    saveSlot(saved);
    setClearResult({ badges: fresh, ...result, prevBestCpm: previous.bestCpm ?? 0, prevBestCombo: previous.bestCombo ?? 0, previous: previous.lastAttempt, learned: learnedKeys(slot.keyStats, newSlot.keyStats, result.keyStats) });
    setScreen('stageclear');
  };

  const handleBattleBack = () => setScreen('worldmap');

  const [mapNotice, setMapNotice] = useState(null);
  useEffect(() => {
    if (!mapNotice) return;
    const timer = setTimeout(() => setMapNotice(null), 2800);
    return () => clearTimeout(timer);
  }, [mapNotice]);

  // バトルを とちゅうでやめたとき: それまでの もじコイン（＋そうびボーナス）を渡す
  const handleBattleQuit = ({ stageId, reward, dailyKeys, maxCombo = 0, keyStats = {} }) => {
    const previous = slot.progress?.[stageId] ?? {};
    const isNewBestCombo = maxCombo > (previous.bestCombo ?? 0);
    if (reward.total > 0 || dailyKeys > 0 || isNewBestCombo || Object.keys(keyStats).length) {
      const today = todayKey();
      const newSlot = {
        ...slot,
        progress: isNewBestCombo
          ? { ...slot.progress, [stageId]: { ...previous, bestCombo: maxCombo } }
          : slot.progress,
        coins: slot.coins + reward.total,
        daily: { date: today, keys: dailyKeysUsed(slot, today) + dailyKeys },
        keyStats: mergeKeyStats(slot.keyStats, keyStats),
      };
      const { slot: saved } = withBadges(slot, newSlot);
      setSlot(saved);
      saveSlot(saved);
      if (reward.total > 0) setMapNotice('がんばったぶん +' + reward.total + ' コイン');
    }
    setScreen('worldmap');
  };

  const handleClearNext = () => {
    const nextId = clearResult.stageId + 1;
    if (nextId <= 56) {
      handleSelectStage(nextId);
    } else {
      setScreen('worldmap');
    }
  };

  const handleClearWorldMap = () => setScreen('worldmap');

  const handleClearRetry = () => {
    setSelectedStageId(clearResult.stageId);
    setScreen('battle');
  };

  const handleOpenShop    = () => setScreen('shop');
  const handleOpenEndless = () => setScreen('endless');

  const handleEndlessGameOver = (result) => {
    const { loop, sessionMobs, sessionBosses, heroLevel, reward, dailyKeys = 0 } = result;
    const prev = slot.endlessRecord;
    const newRecord = {
      maxLoop:     Math.max(prev?.maxLoop    ?? 0, loop),
      maxLevel:    Math.max(prev?.maxLevel   ?? 0, heroLevel),
      totalMobs:   (prev?.totalMobs   ?? 0) + sessionMobs,
      totalBosses: (prev?.totalBosses ?? 0) + sessionBosses,
    };
    const isBest = newRecord.maxLoop > (prev?.maxLoop ?? 0) || newRecord.maxLevel > (prev?.maxLevel ?? 0);
    const today = todayKey();
    const newSlot = {
      ...slot,
      endlessRecord: newRecord,
      coins: slot.coins + (reward?.total ?? 0),
      daily: { date: today, keys: dailyKeysUsed(slot, today) + dailyKeys },
      keyStats: mergeKeyStats(slot.keyStats, result.keyStats),
    };
    const { slot: saved, fresh } = withBadges(slot, newSlot);
    setSlot(saved);
    saveSlot(saved);
    setEndlessResult({ badges: fresh, ...result, isBest, learned: learnedKeys(slot.keyStats, newSlot.keyStats, result.keyStats) });
    setScreen('endlessgameover');
  };

  // エンドレスを とちゅうでやめたとき: それまでの コインを渡す
  const handleEndlessQuit = ({ reward, dailyKeys, keyStats }) => handleBattleQuit({ reward, dailyKeys, keyStats });

  const handleEndlessRetry    = () => setScreen('endless');
  const handleEndlessWorldMap = () => setScreen('worldmap');

  const handleWish = (id) => {
    const newSlot = { ...slot, wishItemId: slot.wishItemId === id ? null : id };
    setSlot(newSlot);
    saveSlot(newSlot);
  };

  const handleBuy = (type, item) => {
    const newSlot = type === 'weapon'
      ? {
          ...slot,
          coins: slot.coins - item.cost,
          weapon: item.id,
          ownedWeapons: [...(slot.ownedWeapons ?? []), item.id],
        }
      : {
          ...slot,
          coins: slot.coins - item.cost,
          armor: item.id,
          ownedArmors: [...(slot.ownedArmors ?? []), item.id],
        };
    if (newSlot.wishItemId === item.id) newSlot.wishItemId = null;
    setSlot(newSlot);
    saveSlot(newSlot);
  };

  const handleEquip = (type, item) => {
    const newSlot = type === 'weapon'
      ? { ...slot, weapon: item.id }
      : { ...slot, armor: item.id };
    setSlot(newSlot);
    saveSlot(newSlot);
  };

  const handleBuySpecial = (item) => {
    const newSlot = {
      ...slot,
      coins: slot.coins - itemPrice(item, slot),
      ownedSpecials: [...(slot.ownedSpecials ?? []), item.id],
    };
    setSlot(newSlot);
    saveSlot(newSlot);
  };

  // キーボードガイドを かくした・みせた（ファイルごとに おぼえる）
  const handleGuideLevel = (guideLevel) => {
    setSlot(current => {
      const newSlot = { ...current, guideLevel };
      saveSlot(newSlot);
      return newSlot;
    });
  };

  // おいわいセールの セリフを 見た（2回めからは 言わない）
  const handleSaleAnnounced = () => {
    const newSlot = { ...slot, saleAnnounced: true };
    setSlot(newSlot);
    saveSlot(newSlot);
  };

  const handleShopClose = () => setScreen('worldmap');

  const handleTutorialDone = () => {
    localStorage.setItem('kba-tutorial-done', '1');
    setTutorial(false);
  };

  // ─── レンダリング ─────────────────────────────────────────

  const renderScreen = () => {
    if (screen === 'title') {
      return html`<${TitleScreen} onSelectSlot=${handleSelectSlot} />`;
    }
    if (screen === 'fivewords' && slot) {
      const record = slot.fiveWordsV1;
      const finish = (lastMs, keyStats) => {
        const updated = { ...slot, keyStats: mergeKeyStats(slot.keyStats, keyStats), fiveWordsV1: { lastMs, bestMs: Math.min(record?.bestMs ?? lastMs, lastMs) } };
        const { slot: saved } = withBadges(slot, updated);
        saveSlot(saved);
        setSlot(saved);
        return learnedKeys(slot.keyStats, updated.keyStats, keyStats);
      };
      return html`<${FiveWordScreen} record=${record} onFinish=${finish} onBack=${handleBattleBack} />`;
    }
    if (screen === 'worldmap' && slot) {
      return html`
        <${WorldMapScreen}
          slot=${slot}
          onSelectStage=${handleSelectStage}
          onFiveWords=${() => setScreen('fivewords')}
          onOpenShop=${handleOpenShop}
          onOpenRecord=${() => setScreen('record')}
          onOpenEndless=${handleOpenEndless}
          notice=${mapNotice}
          tutorial=${tutorial}
        />
      `;
    }
    if (screen === 'record' && slot) {
      return html`<${RecordScreen} slot=${slot} onClose=${() => setScreen('worldmap')} />`;
    }
    if (screen === 'battle' && slot && selectedStageId) {
      return html`
        <${BattleScreen}
          stageId=${selectedStageId}
          slot=${slot}
          onClear=${handleBattleClear}
          onBack=${handleBattleQuit}
          onGuideLevel=${handleGuideLevel}
          tutorial=${tutorial}
          onTutorialDone=${handleTutorialDone}
        />
      `;
    }
    if (screen === 'stageclear' && clearResult && slot) {
      return html`
        <${StageClearScreen}
          result=${clearResult}
          slot=${slot}
          onOpenShop=${handleOpenShop}
          onNext=${handleClearNext}
          onWorldMap=${handleClearWorldMap}
          onRetry=${handleClearRetry}
        />
      `;
    }
    if (screen === 'shop' && slot) {
      return html`
        <${ShopScreen}
          slot=${slot}
          onWish=${handleWish}
          onBuy=${handleBuy}
          onEquip=${handleEquip}
          onBuySpecial=${handleBuySpecial}
          onSaleAnnounced=${handleSaleAnnounced}
          onClose=${handleShopClose}
        />
      `;
    }
    if (screen === 'endless' && slot) {
      return html`
        <${EndlessScreen}
          slot=${slot}
          onGameOver=${handleEndlessGameOver}
          onBack=${handleEndlessQuit}
        />
      `;
    }
    if (screen === 'endlessgameover' && endlessResult && slot) {
      return html`
        <${EndlessGameOverScreen}
          result=${endlessResult}
          slot=${slot}
          onRetry=${handleEndlessRetry}
          onWorldMap=${handleEndlessWorldMap}
        />
      `;
    }
    return null;
  };

  return html`
    <div class="game-viewport" style=${{
      transform: `scale(${scale})`,
      transformOrigin: 'center center',
    }}>
      ${renderScreen()}
      <${InputModeNotice} />
      <${RestNotice} screen=${screen} calm=${['worldmap', 'stageclear', 'endlessgameover'].includes(screen)} />
      <button
        class="pixel-button btn-mute"
        onClick=${handleToggleMute}
        title=${muted ? '音をオンにする' : '音をオフにする'}
        aria-label=${muted ? '音をオンにする' : '音をオフにする'}
      >
        <img src=${muted ? 'art/ui/sound-off.png' : 'art/ui/sound-on.png'} alt="" />
      </button>
    </div>
  `;
}

const root = createRoot(document.getElementById('root'));
root.render(html`<${App} />`);
