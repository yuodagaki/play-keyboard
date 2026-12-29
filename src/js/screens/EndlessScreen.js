import { RomajiGuide } from '../components/RomajiGuide.js';
import { html } from 'https://esm.sh/htm/react';
import { baseItemId, weaponAtk, armorCoinBonus } from '../utils/equipment.js';
import { useState, useEffect, useRef } from 'https://esm.sh/react';
import { LittleKnight, useKnightReaction } from '../components/LittleKnight.js';
import { ForestBoar } from '../components/ForestSprites.js';
import { CaveSprite, caveNames } from '../components/CaveSprites.js';
import { IslandSprite, islandNames } from '../components/IslandSprites.js';
import { MistSprite, mistNames } from '../components/MistSprites.js';
import { JourneyAnimal, journeys, journeyNames } from '../components/JourneySprites.js';
import { KeyboardGuide } from '../components/KeyboardGuide.js';
import { createRomajiQuestion, romajiGuide, romajiFinished } from '../utils/romaji.js';
import { START_INTERVAL_MS, nextInterval, enemyTimerMs } from '../utils/endlessTimer.js';
import { countKey } from '../utils/weakKeys.js';
import { useTypingInput } from '../utils/useTypingInput.js';
import { getWords } from '../data/loader.js';
import { ENDLESS } from '../data/endlessConstants.js';
import { playSound, playCombo, startBgm, stopBgm } from '../utils/sound.js';
import { calcEndlessReward, dailyKeysLeft, isComboMilestone, comboBonus, comboLevel, comboLabel } from '../utils/reward.js';

const ARMOR_XP_MULT = { hat:1.0, helmet:1.1, cape:1.2, armor:1.3, robe:1.5, shield:1.6, divine:1.7, vest:1.8, radiant:1.9 };
const encounters = [
  { sprite: ForestBoar, mobs: ['boar'], boss: 'chief', names: { boar: 'うりぼう', chief: 'おおイノシシ' } },
  { sprite: CaveSprite, mobs: ['bat', 'mole'], boss: 'chief', names: caveNames },
  { sprite: IslandSprite, mobs: ['tanuki', 'fox'], boss: 'pair', names: islandNames },
  { sprite: MistSprite, mobs: ['frog', 'otter'], boss: 'deer', names: mistNames },
  ...Object.values(journeys).map(({ cast: [first, second, boss] }) => ({
    sprite: JourneyAnimal, mobs: [first, second], boss, names: journeyNames,
  })),
];

function mobHP(loop)   { return Math.min(9999,  Math.ceil(ENDLESS.MOB_HP_BASE  * Math.pow(ENDLESS.MOB_HP_SCALE,   loop - 1))); }
function mobAtk(loop)  { return Math.min(999,   ENDLESS.MOB_ATK_BASE + (loop - 1) * ENDLESS.MOB_ATK_STEP); }
function bossHP(loop)  { return Math.min(99999, Math.ceil(ENDLESS.BOSS_HP_BASE * Math.pow(ENDLESS.BOSS_HP_SCALE,  loop - 1))); }
function bossAtk(loop) { return Math.min(999,   Math.ceil(ENDLESS.BOSS_ATK_BASE * Math.pow(ENDLESS.BOSS_ATK_SCALE, loop - 1))); }

function hpColor(hp, max) {
  const r = hp / max;
  if (r > 0.6) return 'var(--color-success)';
  if (r > 0.3) return 'var(--color-primary)';
  return 'var(--color-error)';
}

function pickQuestion(words, heroLevel) {
  let poolA, poolB;
  if      (heroLevel <= 10) { poolA = words['2'].easy;   poolB = words['3'].easy; }
  else if (heroLevel <= 20) { poolA = words['3'].normal; poolB = words['4'].easy; }
  else if (heroLevel <= 30) { poolA = words['4'].normal; poolB = words['5'].easy; }
  else if (heroLevel <= 50) { poolA = words['5'].normal; poolB = words.sentences.easy; }
  else                      { poolA = words.sentences.normal; poolB = words.sentences.hard; }
  const pool = Math.random() < 0.5 ? poolA : poolB;
  const word = pool[Math.floor(Math.random() * pool.length)];
  return createRomajiQuestion(word);
}

export function EndlessScreen({ slot, onGameOver, onBack }) {
  const [words, setWords] = useState(null);
  const [question, setQuestion] = useState(null);
  const [typed, setTyped] = useState('');
  const guide = question ? romajiGuide(question.tokens, typed) : '';

  // Enemy
  const [loop, setLoop] = useState(1);
  const [mobCount, setMobCount] = useState(0);
  const [isBoss, setIsBoss] = useState(false);
  const [enemyHP, setEnemyHP] = useState(() => mobHP(1));
  const [enemyMaxHP, setEnemyMaxHP] = useState(() => mobHP(1));
  const [enemyAtkVal, setEnemyAtkVal] = useState(() => mobAtk(1));
  const [fallingEnemy, setFallingEnemy] = useState(false);
  const [flashEnemy, setFlashEnemy] = useState(false);
  const [done, setDone] = useState(false);
  const [loopBanner, setLoopBanner] = useState(false);

  // Hero
  const [heroHP, setHeroHP] = useState(ENDLESS.HERO_HP_INIT);
  const [heroMaxHP, setHeroMaxHP] = useState(ENDLESS.HERO_HP_INIT);
  const [heroDef, setHeroDef] = useState(ENDLESS.HERO_DEF_INIT);
  const [heroAtkBonus, setHeroAtkBonus] = useState(0);
  const [heroLevel, setHeroLevel] = useState(1);
  const [heroXP, setHeroXP] = useState(0);
  const [heroFlash, setHeroFlash] = useState(false);

  // Progress
  const [charCount, setCharCount] = useState(0);
  const [sessionMobs, setSessionMobs] = useState(0);
  const [sessionBosses, setSessionBosses] = useState(0);

  // Visual
  const [reaction, reactKnight] = useKnightReaction();
  const [dmgFloats, setDmgFloats] = useState([]);
  const [heroDmgFloats, setHeroDmgFloats] = useState([]);
  const [flashError, setFlashError] = useState(false);
  const [wrongKey, setWrongKey] = useState(null); // ミスで おしたキー
  const [peek, setPeek] = useState(false); // ミスの あと ガイドを ぜんぶ 見せる
  const [timerKey, setTimerKey] = useState(0);
  const [levelUpMsg, setLevelUpMsg] = useState('');

  // Refs for stable timer callbacks
  const timerRef    = useRef(null);
  const intervalRef = useRef(START_INTERVAL_MS); // 打つ間隔の 平均
  const lastKeyRef  = useRef(0);
  const timerMsRef  = useRef(enemyTimerMs(START_INTERVAL_MS));
  const enemyAtkRef = useRef(mobAtk(1));
  const heroDefRef  = useRef(ENDLESS.HERO_DEF_INIT);
  const gameDoneRef = useRef(false);
  const fallingRef  = useRef(false);

  // コイン（ステージと同じく 小数のまま積み上げ、切り捨てて わたす）
  const keyCoinRef   = useRef(0);
  const killCoinRef  = useRef(0);
  const comboRef     = useRef(0);
  const comboCoinRef = useRef(0);
  const dailyLeftRef = useRef(dailyKeysLeft(slot));
  const dailyUsedRef = useRef(0);
  const keyStatsRef = useRef({}); // キーごとの せいかい・ミス
  const rewardedRef  = useRef(false);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [combo, setCombo] = useState(0);
  const [comboBurst, setComboBurst] = useState(null);
  const [coinFloats, setCoinFloats] = useState([]);

  const currentReward = () => calcEndlessReward({
    keyCoins: Math.floor(keyCoinRef.current + 1e-9),
    killCoins: killCoinRef.current,
    comboCoins: comboCoinRef.current,
    armor: slot.armor,
  });
  const earnedNow = () => Math.floor(keyCoinRef.current + 1e-9) + killCoinRef.current + comboCoinRef.current;
  // とちゅうでやめても、それまでの コインは もらえる（1回だけ）
  const handleQuit = () => {
    if (rewardedRef.current) return;
    rewardedRef.current = true;
    onBack({ reward: currentReward(), dailyKeys: dailyUsedRef.current, keyStats: keyStatsRef.current });
  };

  // Keep refs current
  useEffect(() => { enemyAtkRef.current = enemyAtkVal; }, [enemyAtkVal]);
  useEffect(() => { heroDefRef.current  = heroDef;     }, [heroDef]);

  // Load words, init first question
  useEffect(() => {
    getWords().then(w => {
      setWords(w);
      setQuestion(pickQuestion(w, 1));
    });
    return () => { gameDoneRef.current = true; clearTimer(); };
  }, []);

  useEffect(() => {
    startBgm(isBoss ? 'finalBoss' : 'battle');
    return stopBgm;
  }, [isBoss]);

  // Game over when HP hits 0
  useEffect(() => {
    if (heroHP <= 0 && !gameDoneRef.current && !done) {
      gameDoneRef.current = true;
      clearTimer();
      setDone(true);
      setTimeout(() => {
        if (rewardedRef.current) return;
        rewardedRef.current = true;
        onGameOver({ loop, sessionMobs, sessionBosses, heroLevel, reward: currentReward(), dailyKeys: dailyUsedRef.current, keyStats: keyStatsRef.current });
      }, 400);
    }
  }, [heroHP]);

  // ─── Timer ──────────────────────────────────────────────────

  function clearTimer() {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  }

  function startTimer() {
    clearTimer();
    if (gameDoneRef.current || fallingRef.current) return;
    timerMsRef.current = enemyTimerMs(intervalRef.current);
    setTimerKey(k => k + 1);
    timerRef.current = setTimeout(() => {
      if (gameDoneRef.current || fallingRef.current) return;
      const dmg = Math.max(1, enemyAtkRef.current - heroDefRef.current);
      const id = Date.now();
      setHeroDmgFloats(f => [...f, { id, value: dmg }]);
      setTimeout(() => setHeroDmgFloats(f => f.filter(x => x.id !== id)), 700);
      setHeroFlash(true);
      setTimeout(() => setHeroFlash(false), 350);
      setHeroHP(prev => Math.max(0, prev - dmg));
      startTimer();
    }, timerMsRef.current);
  }

  // ─── Keydown handler ────────────────────────────────────────

  // Esc で やめる
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape' && !fallingEnemy && !done) handleQuit(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  const input = useTypingInput((key) => {
      if (!question || !words || fallingEnemy || done) return;
      if (typed.length >= guide.length) return;

      const newTyped = typed + key;
      const nextGuide = romajiGuide(question.tokens, newTyped);
      const finished = romajiFinished(question.tokens, newTyped);

      if (nextGuide !== null) {
        playSound('correct');
        countKey(keyStatsRef.current, key, true);
        setPeek(false);
        const isDailyBonus = dailyUsedRef.current < dailyLeftRef.current;
        if (isDailyBonus) dailyUsedRef.current += 1;
        keyCoinRef.current += ENDLESS.COIN_PER_KEY * (isDailyBonus ? 2 : 1);
        const newCombo = comboRef.current + 1;
        comboRef.current = newCombo;
        setCombo(newCombo);
        if (isComboMilestone(newCombo)) {
          const bonus = comboBonus({ coinPerKey: ENDLESS.COIN_PER_KEY }, newCombo);
          comboCoinRef.current += bonus;
          setComboBurst({ id: newCombo, combo: newCombo, label: comboLabel(newCombo), value: bonus });
          playCombo(comboLevel(newCombo));
        }
        setEarnedCoins(earnedNow());
        const newCharCount = charCount + 1;
        setCharCount(newCharCount);
        const now = Date.now();
        if (lastKeyRef.current) intervalRef.current = nextInterval(intervalRef.current, now - lastKeyRef.current);
        lastKeyRef.current = now;
        startTimer();

        // 10-char attack
        if (newCharCount % ENDLESS.ATTACK_EVERY_N === 0) {
          const atk = weaponAtk(slot.weapon) + heroAtkBonus;
          const newEnemyHP = Math.max(0, enemyHP - atk);

          reactKnight('attack');

          const fid = Date.now();
          setDmgFloats(f => [...f, { id: fid, value: atk }]);
          setTimeout(() => setDmgFloats(f => f.filter(x => x.id !== fid)), 700);

          setFlashEnemy(true);
          setTimeout(() => setFlashEnemy(false), 180);
          setEnemyHP(newEnemyHP);

          if (newEnemyHP <= 0) {
            const baseXP = isBoss ? ENDLESS.XP_BOSS : ENDLESS.XP_MOB;
            // いろちがいは もとの装備より上の段階なので、コインボーナスに あわせて けいけんちも ふやす
            const xpMult = baseItemId(slot.armor) !== slot.armor ? 1 + armorCoinBonus(slot.armor) : (ARMOR_XP_MULT[slot.armor] ?? 1.0);
            const xpGain = Math.ceil(baseXP * xpMult);
            handleEnemyDeath(xpGain, newCharCount);
            return;
          }
        }

        if (finished) {
          input.skipExtraN(finished === 'short');
          setTyped(nextGuide);
          const nextWord = () => {
            setTyped('');
            setQuestion(pickQuestion(words, heroLevel));
          };
          if (newTyped.length > 1) input.later(nextWord);
          else nextWord();
        } else {
          setTyped(newTyped);
        }
      } else {
        playSound('miss');
        countKey(keyStatsRef.current, guide[typed.length], false);
        comboRef.current = 0;
        setCombo(0);
        // Typo → enemy attacks (keep typed as-is, retry from wrong character)
        setFlashError(true);
        setWrongKey(key);
        setPeek(true);
        setTimeout(() => setFlashError(false), 350);

        const dmg = Math.max(1, Math.ceil(enemyAtkVal * ENDLESS.MISS_DMG_RATE) - heroDef);
        const id = Date.now();
        setHeroDmgFloats(f => [...f, { id, value: dmg }]);
        setTimeout(() => setHeroDmgFloats(f => f.filter(x => x.id !== id)), 700);
        setHeroFlash(true);
        setTimeout(() => setHeroFlash(false), 350);
        setHeroHP(prev => Math.max(0, prev - dmg));
        startTimer();
      }
  });

  // Start timer when question is ready
  useEffect(() => {
    if (question && words && !fallingEnemy && !done) {
      startTimer();
    }
    return clearTimer;
  }, [question, fallingEnemy, done]);

  // ─── Enemy death & progression ───────────────────────────────

  function handleEnemyDeath(xpGain, currentCharCount) {
    clearTimer();
    fallingRef.current = true;
    setFallingEnemy(true);

    const killCoins = isBoss ? ENDLESS.COIN_BOSS_PER_LOOP * loop : ENDLESS.COIN_MOB;
    killCoinRef.current += killCoins;
    setEarnedCoins(earnedNow());
    const floatId = Date.now();
    setCoinFloats(f => [...f, { id: floatId, value: killCoins }]);
    setTimeout(() => setCoinFloats(f => f.filter(x => x.id !== floatId)), 900);

    // XP & level up
    const rawNewXP = heroXP + xpGain;
    let newLevel = heroLevel;
    let newHeroHP = heroHP;
    let newHeroMaxHP = heroMaxHP;
    let newHeroDef = heroDef;
    let newHeroAtkBonus = heroAtkBonus;
    let lvlMsg = '';

    if (rawNewXP >= ENDLESS.XP_PER_LEVEL && heroLevel < ENDLESS.MAX_LEVEL) {
      newLevel = heroLevel + 1;
      const [rollA, rollB] = [0, 1, 2].sort(() => Math.random() - 0.5);
      const lvlParts = [];
      for (const roll of [rollA, rollB]) {
        if (roll === 0) {
          newHeroAtkBonus = Math.min(ENDLESS.MAX_STAT, newHeroAtkBonus + ENDLESS.LEVELUP_ATK);
          lvlParts.push(`こうげき +${ENDLESS.LEVELUP_ATK}`);
        } else if (roll === 1) {
          newHeroDef = Math.min(ENDLESS.MAX_STAT, newHeroDef + ENDLESS.LEVELUP_DEF);
          heroDefRef.current = newHeroDef;
          lvlParts.push(`まもり +${ENDLESS.LEVELUP_DEF}`);
        } else {
          newHeroMaxHP = Math.min(ENDLESS.MAX_STAT, newHeroMaxHP + ENDLESS.LEVELUP_HP);
          newHeroHP = Math.min(newHeroMaxHP, newHeroHP + ENDLESS.LEVELUP_HP);
          lvlParts.push(`HP +${ENDLESS.LEVELUP_HP}`);
        }
      }
      newHeroHP = newHeroMaxHP; // レベルアップ時はHP全回復
      lvlMsg = `Lv.${newLevel} ▲ ${lvlParts.join(' / ')} / HPが まんたん！`;
    }
    const newXP = rawNewXP % ENDLESS.XP_PER_LEVEL;

    setHeroXP(newXP);
    setHeroLevel(newLevel);
    if (newHeroAtkBonus !== heroAtkBonus) setHeroAtkBonus(newHeroAtkBonus);
    if (newHeroDef !== heroDef) setHeroDef(newHeroDef);
    if (newHeroMaxHP !== heroMaxHP) setHeroMaxHP(newHeroMaxHP);
    if (newHeroHP !== heroHP) setHeroHP(newHeroHP);

    if (lvlMsg) {
      setLevelUpMsg(lvlMsg);
      setTimeout(() => setLevelUpMsg(''), 1700);
    }

    if (isBoss) {
      setSessionBosses(prev => prev + 1);
    } else {
      setSessionMobs(prev => prev + 1);
    }

    setTimeout(() => {
      setFallingEnemy(false);
      fallingRef.current = false;

      if (isBoss) {
        const nextLoop = loop + 1;
        setLoop(nextLoop);
        setMobCount(0);
        setIsBoss(false);
        setLoopBanner(true);
        setTimeout(() => setLoopBanner(false), 1200);
        const hp   = mobHP(nextLoop);
        const atk  = mobAtk(nextLoop);
        setEnemyHP(hp); setEnemyMaxHP(hp);
        setEnemyAtkVal(atk); enemyAtkRef.current = atk;
      } else {
        const nextMobCount = mobCount + 1;
        if (nextMobCount >= ENDLESS.MOB_COUNT) {
          setMobCount(nextMobCount);
          setIsBoss(true);
          const hp   = bossHP(loop);
          const atk  = bossAtk(loop);
          setEnemyHP(hp); setEnemyMaxHP(hp);
          setEnemyAtkVal(atk); enemyAtkRef.current = atk;
        } else {
          setMobCount(nextMobCount);
          const hp   = mobHP(loop);
          const atk  = mobAtk(loop);
          setEnemyHP(hp); setEnemyMaxHP(hp);
          setEnemyAtkVal(atk); enemyAtkRef.current = atk;
        }
      }

      setTyped('');
      setQuestion(pickQuestion(words, newLevel));
    }, 520);
  }

  // ─── Render ─────────────────────────────────────────────────

  if (!question || !words) {
    return html`
      <div class="screen endless-loading screen--loading">
        <div class="screen-loading__text screen-loading__text--light">よみこみちゅう...</div>
      </div>
    `;
  }

  const hpRatio      = Math.max(0, heroHP / heroMaxHP);
  const enemyHpRatio = Math.max(0, enemyHP / enemyMaxHP);
  const xpRatio      = heroXP / ENDLESS.XP_PER_LEVEL;
  const progress = charCount % ENDLESS.ATTACK_EVERY_N;
  const striking = flashEnemy && progress === 0;
  const litSegments = striking ? ENDLESS.ATTACK_EVERY_N : progress;
  const nextChar     = guide[typed.length]?.toUpperCase() ?? '';
  const heroAtk      = weaponAtk(slot.weapon) + heroAtkBonus;
  const encounter = encounters[(loop - 1) % encounters.length];
  const actor = isBoss ? encounter.boss : encounter.mobs[mobCount % encounter.mobs.length];
  const enemyDisplayName = encounter.names[actor];
  const mobLabel     = isBoss
    ? 'ボス！'
    : `ザコ ${mobCount + 1} / ${ENDLESS.MOB_COUNT}`;

  return html`
    <div class="screen battle-screen endless-screen">

      <!-- ステータスバー -->
      <div class="battle-status">
        <button class="pixel-button" onClick=${handleQuit}><img src="art/ui/back.png" alt="" /> もどる <span class="kbd">Esc</span></button>
        <div class="endless-status-lv">
          Lv.${heroLevel}
          <div class="endless-status-xp-track">
            <div class="endless-status-xp-fill" style=${{ width: `${xpRatio * 100}%` }} />
          </div>
        </div>
        <span class="endless-status__loop">ループ ${loop}</span>
        ${!isBoss && html`<div class="boss-preview">
          <div class=${'boss-portrait' + (mobCount < ENDLESS.MOB_COUNT - 1 ? ' silhouette' : '')} aria-hidden="true">
            <${encounter.sprite} kind=${encounter.boss} actor=${encounter.boss} boss=${true} />
          </div>
          つぎのボス　${mobCount < ENDLESS.MOB_COUNT - 1 ? '？？？' : encounter.names[encounter.boss]}
        </div>`}
        <span class="endless-status__stats">ATK ${heroAtk} / DEF ${heroDef}</span>
        <span class="battle-status__earned"><img class="pixel-icon" src="art/shop/coin.png" alt="コイン" /> +${earnedCoins}</span>
      </div>

      <!-- バトルゾーン -->
      <div class="battle-zone">

        <!-- ゆうしゃ -->
        <div class="battle-hero">
          <div class="battle-hero__label">リトルナイト</div>
          ${combo >= 2 && html`
            <div class=${'combo-counter combo-counter--lv' + comboLevel(combo)}>
              <span class="combo-counter__count">${combo}</span> コンボ
            </div>
          `}
          ${comboBurst && html`
            <div key=${comboBurst.id} class=${'combo-burst combo-burst--lv' + comboLevel(comboBurst.combo)}
              onAnimationEnd=${() => setComboBurst(current => current === comboBurst ? null : current)}>
              <div class="combo-burst__label">${comboBurst.label}</div>
              <div class="combo-burst__coins">${comboBurst.combo}コンボ <img class="pixel-icon" src="art/shop/coin.png" alt="コイン" />+${comboBurst.value}</div>
            </div>
          `}
          ${coinFloats.map(f => html`
            <div key=${f.id} class="coin-float"><img class="pixel-icon" src="art/shop/coin.png" alt="" />+${f.value}</div>
          `)}

          <!-- ゆうしゃHP -->
          <div class="endless-hero-hp">
            <div class="endless-hero-hp__header">
              <span>HP</span>
              <span>${heroHP} / ${heroMaxHP}</span>
            </div>
            <div class="endless-hero-hp__track">
              <div class="endless-hero-hp__fill" style=${{
                width: `${hpRatio * 100}%`,
                background: hpColor(heroHP, heroMaxHP),
              }} />
            </div>
          </div>

          <div class="endless-hero__sprite">
            <div class=${heroFlash ? 'endless-hero--hit' : ''}><${LittleKnight} key=${reaction.id} weapon=${slot.weapon} armor=${slot.armor} pose=${reaction.pose} variant=${reaction.variant} /></div>
            ${heroDmgFloats.map(f => html`
              <div key=${f.id} class="float-layer float-layer--hero">
                <div class="hero-dmg-float">-${f.value}</div>
              </div>
            `)}
          </div>
        </div>

        <div class="battle-zone__divider" />

        <!-- てき -->
        <div class="battle-enemy">
          <div class="battle-enemy__label">${enemyDisplayName}（${mobLabel}）</div>

          <div class="battle-enemy__hp-wrap">
            <div class="battle-enemy__hp-header">
              <span>HP</span>
              <span>${Math.max(0, enemyHP)} / ${enemyMaxHP}</span>
            </div>
            <div class="battle-enemy__hp-track">
              <div class="battle-enemy__hp-fill" style=${{
                width: `${enemyHpRatio * 100}%`,
                background: hpColor(enemyHP, enemyMaxHP),
              }} />
            </div>

            <!-- 攻撃タイマーバー -->
            <div class="endless-timer-wrap">
              <div class="endless-timer-label">こうげきまで</div>
              <div class="endless-timer-track">
                <div key=${timerKey} class="endless-timer-bar"
                     style=${{ '--timer-dur': `${timerMsRef.current}ms` }} />
              </div>
            </div>
          </div>

          <div class="endless-opponent">
            <${encounter.sprite} key=${actor} kind=${actor} actor=${actor} flash=${flashEnemy} falling=${fallingEnemy} boss=${isBoss} />
            ${dmgFloats.map(f => html`
              <div key=${f.id} class="float-layer float-layer--enemy">
                <div class="dmg-float">-${f.value}</div>
              </div>
            `)}
          </div>
        </div>
      </div>

      <!-- 出題エリア -->
      <div class=${'battle-question' + (flashError ? ' battle-question--miss' : '')}>
        <div class="battle-question__hira">${question.text}</div>
        <${RomajiGuide} guide=${guide} typed=${typed} />


        <div class=${'endless-charge' + (striking ? ' striking' : '')}>
          <span>${striking ? 'こうげき！' : 'あと ' + (ENDLESS.ATTACK_EVERY_N - progress) + ' もじ'}</span>
          <div class="charge-sword" aria-hidden="true">
            ${Array.from({ length: ENDLESS.ATTACK_EVERY_N }, (_, i) => html`<i key=${i} class=${i < litSegments ? 'lit' : ''} />`)}
          </div>
        </div>
      </div>

      <!-- キーボードガイド -->
      <${KeyboardGuide} nextChar=${nextChar} availableKeys="" flashError=${flashError}
        wrongKey=${wrongKey}
        peek=${peek} />

      <!-- ループバナー -->
      ${loopBanner && html`
        <div class="endless-loop-banner">ループ ${loop} かいめ！</div>
      `}

      <!-- レベルアップフロートテキスト -->
      ${levelUpMsg && html`
        <div key=${levelUpMsg} class="endless-levelup-msg">${levelUpMsg}</div>
      `}
    </div>
  `;
}
