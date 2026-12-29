import { RomajiGuide } from '../components/RomajiGuide.js';
import { JourneyAnimal, journeyEncounter } from '../components/JourneySprites.js';
import { MistSprite, mistEnemy, mistNames } from '../components/MistSprites.js';
import { IslandSprite, islandNames, islandEnemy } from '../components/IslandSprites.js';
import { CaveSprite, caveNames } from '../components/CaveSprites.js';
import { LittleKnight, useKnightReaction } from '../components/LittleKnight.js';
import { ForestBoar } from '../components/ForestSprites.js';
import { html } from 'https://esm.sh/htm/react';
import { weaponAtk } from '../utils/equipment.js';
import { useState, useEffect, useRef } from 'https://esm.sh/react';
import { EnemySVG } from '../components/EnemySVG.js';
import { KeyboardGuide } from '../components/KeyboardGuide.js';
import { TutorialOverlay } from '../components/TutorialOverlay.js';
import { createRomajiQuestion, romajiGuide, romajiFinished } from '../utils/romaji.js';
import { slotGuideLevel } from '../utils/guide.js';
import { useTypingInput } from '../utils/useTypingInput.js';
import { stageQuestionPool, NEW_KEY_RATE } from '../data/stageQuestions.js';
import { getStage, getWords } from '../data/loader.js';
import { playSound, playCombo, startBgm, stopBgm } from '../utils/sound.js';
import { countKey, weakKeys, wordsWithKeys, WEAK_KEY_QUESTION_RATE } from '../utils/weakKeys.js';
import { speedLevel, speedMeter } from '../utils/speed.js';
import { calcStars, calcStageReward, dailyKeysLeft, keyCoinValue, isComboMilestone, nextComboMilestone, comboLevel, comboLabel, comboBonus } from '../utils/reward.js';

const ENEMY_NAMES = {
  slime: 'スライム', mushroom: 'キノコ', goblin: 'ゴブリン',
  bat: 'コウモリ', skeleton: 'ガイコツ', golem: 'ゴーレム',
};

function hpColor(hp, max) {
  const r = hp / max;
  if (r > 0.6) return 'var(--color-success)';
  if (r > 0.3) return 'var(--color-primary)';
  return 'var(--color-error)';
}

function calcCpm(correctKeys, startMs) {
  if (!startMs) return null;
  if (correctKeys < 5) return null;
  const elapsedMin = (Date.now() - startMs) / 60000;
  if (elapsedMin < 2 / 60) return null;
  return Math.round(correctKeys / elapsedMin);
}

// 0.7 を何度も足すと 20.999… になるため、わずかな誤差を吸収して切り捨てる
function wholeCoins(value) {
  return Math.floor(value + 1e-9);
}


const wordEffects = {
  ちずをひらく: 'map',
  ちずをみよう: 'map',
  みずをくもう: 'water',
};

const TUTORIAL_KEYS = 3;

function pickQuestion(stage, words, practiceQueue, weak = []) {
  if (practiceQueue.length) return createRomajiQuestion(practiceQueue.shift());
  const pool = stageQuestionPool(stage, words);
  // にがてなキーを含む問題を ときどき まぜる
  const weakPool = Math.random() < WEAK_KEY_QUESTION_RATE ? wordsWithKeys(pool, weak) : [];
  let list = weakPool.length ? weakPool : pool;
  if (!weakPool.length && stage.newKeys && Math.random() < NEW_KEY_RATE) list = stage.newKeys;
  const word = list[Math.floor(Math.random() * list.length)];
  return createRomajiQuestion(word);
}

export function BattleScreen({ stageId, slot, onClear, onBack, onGuideLevel, tutorial, onTutorialDone }) {
  const [stage, setStage] = useState(null);
  const [words, setWords] = useState(null);
  const [enemies, setEnemies] = useState([]);
  const [enemyIdx, setEnemyIdx] = useState(0);
  const [wordEffect, setWordEffect] = useState(null);
  const [question, setQuestion] = useState(null);
  const [typed, setTyped] = useState('');
  const guide = question ? romajiGuide(question.tokens, typed) : '';
  const [correctKeys, setCorrectKeys] = useState(0);
  const [totalKeys, setTotalKeys] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [flashEnemy, setFlashEnemy] = useState(false);
  const [fallingEnemy, setFallingEnemy] = useState(false);
  const [flashError, setFlashError] = useState(false);
  const [wrongKey, setWrongKey] = useState(null); // ミスで おしたキー
  const [missPulse, setMissPulse] = useState(false);
  const [reaction, reactKnight, settleKnight] = useKnightReaction();
  const [dmgFloats, setDmgFloats] = useState([]);
  const [done, setDone] = useState(false);
  // はじめに 押す ホームの キー。F と J を 両方 押すと はじまる
  const [homeLeft, setHomeLeft] = useState(['f', 'j']);
  const [cpm, setCpm] = useState(null);
  const practiceQueue = useRef([]);
  const battleStartRef = useRef(null);
  // 1もじコイン: 小数のまま積み上げ、表示・付与は切り捨て
  const keyCoinRef = useRef(0);
  const wordCoinStartRef = useRef(0);
  const dailyLeftRef = useRef(0);
  const dailyUsedRef = useRef(0);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [coinFloats, setCoinFloats] = useState([]);
  const [dailyLeft, setDailyLeft] = useState(0);
  const quitRef = useRef(false);
  // このバトルの キーごとの せいかい・ミス
  const keyStatsRef = useRef({});
  const weakRef = useRef(weakKeys(slot.keyStats));
  // ガイドなしボーナス: さいごまで ガイドを 見ずに 打てたか
  // ガイドの 段階は 自分で 選ぶと ファイルごとに 保存（slot.guideLevel）。選ぶまでは おまかせ
  const [guideLevel, setGuideLevel] = useState(() => slotGuideLevel(slot, stageId));
  const [peek, setPeek] = useState(false);
  const guideUsedRef = useRef(false);
  const changeGuide = (next) => {
    onGuideLevel?.(next);
    setGuideLevel(next);
  };
  // コンボ: 打鍵ハンドラが古い state を見ないよう ref で数え、表示用に state へ写す
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const comboCoinRef = useRef(0);
  const [combo, setCombo] = useState(0);
  const [comboBurst, setComboBurst] = useState(null);
  const [comboBreak, setComboBreak] = useState(null);

  const earnedNow = () => wholeCoins(keyCoinRef.current) + comboCoinRef.current;

  // とちゅうでやめても、それまでの もじコインは もらえる
  const handleQuit = () => {
    if (quitRef.current) return;
    quitRef.current = true;
    const reward = stage
      ? calcStageReward({ stage, stars: 0, keyCoins: wholeCoins(keyCoinRef.current), comboCoins: comboCoinRef.current, armor: slot.armor })
      : { total: 0 };
    onBack({ stageId, reward, dailyKeys: dailyUsedRef.current, maxCombo: maxComboRef.current, keyStats: keyStatsRef.current });
  };

  const atk = weaponAtk(slot.weapon);


  // Load stage (and words if needed)
  useEffect(() => {
    getStage(stageId).then(s => {
      setStage(s);
      if (s && ['C', 'D', 'E', 'F', 'G'].includes(s.phase)) {
        getWords().then(setWords);
      }
    });
  }, [stageId]);

  const encounter = stage && journeyEncounter(stage, enemyIdx);
  const boss = stage?.id === 6 && enemyIdx === stage?.enemyCount - 1;
  const caveKind = stage?.id < 10 ? 'bat' : stage?.id === 12 && enemyIdx === stage?.enemyCount - 1 ? 'chief' : 'mole';
  const islandKind = islandEnemy(stage?.id, enemyIdx, stage?.enemyCount);
  const mistKind = mistEnemy(stage?.id, enemyIdx, stage?.enemyCount);
  const isBoss = boss || caveKind === 'chief' || islandKind === 'pair' || mistKind === 'deer' || encounter?.boss;
  const battleMusic = isBoss ? 'finalBoss' : 'battle';
  useEffect(() => {
    startBgm(battleMusic);
    return stopBgm;
  }, [battleMusic]);

  // Init enemies + first question
  useEffect(() => {
    if (!stage) return;
    if (['C', 'D', 'E', 'F', 'G'].includes(stage.phase) && !words) return;
    practiceQueue.current = [...(stage.practiceWords ?? [])];
    setEnemies(Array.from({ length: stage.enemyCount }, () => ({ hp: stage.enemyMaxHP })));
    setEnemyIdx(0);
    keyStatsRef.current = {};
    guideUsedRef.current = false;
    setQuestion(pickQuestion(stage, words, practiceQueue.current, weakRef.current));
    setTyped('');
    setHomeLeft(['f', 'j']);
    setPeek(false);
    setCorrectKeys(0);
    setTotalKeys(0);
    setAccuracy(100);
    keyCoinRef.current = 0;
    wordCoinStartRef.current = 0;
    dailyUsedRef.current = 0;
    dailyLeftRef.current = dailyKeysLeft(slot);
    setDailyLeft(dailyLeftRef.current);
    setEarnedCoins(0);
    comboRef.current = 0;
    maxComboRef.current = 0;
    comboCoinRef.current = 0;
    setCombo(0);
    setComboBurst(null);
    setComboBreak(null);
    setDone(false);
  }, [stage, words]);

  // Esc でやめる: 敵が倒れるアニメーション中なども効くよう、打鍵ハンドラとは別に常に待ち受ける
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') handleQuit();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  // 打鍵（受けつけは useTypingInput。ここは いつも 新しい 画面の 値を 見る）
  const input = useTypingInput((key) => {
      if (!stage || !question || fallingEnemy || done || enemies.length === 0) return;
      // ホームに 指を もどす。せいせきには 数えない
      if (homeLeft.length) {
        if (homeLeft.includes(key)) {
          playSound('correct');
          setHomeLeft(homeLeft.filter(k => k !== key));
        }
        return;
      }

      // 単語完了後の遷移待機中は入力を無視
      if (typed.length >= guide.length) return;

      const expectedKey = guide[typed.length];
      const newTyped = typed + key;
      const nextGuide = romajiGuide(question.tokens, newTyped);
      const finished = romajiFinished(question.tokens, newTyped);

      if (nextGuide !== null) {
        playSound('correct');
        countKey(keyStatsRef.current, key, true);
        if (guideLevel !== 'off') guideUsedRef.current = true;
        setPeek(false);
        settleKnight();
        const newCK = correctKeys + 1;
        const newTK = totalKeys + 1;
        setCorrectKeys(newCK);
        // はじめての バトル: 光るキーを 3回 打てたら チュートリアル おわり
        if (tutorial && newCK >= TUTORIAL_KEYS) onTutorialDone?.();
        setTotalKeys(newTK);
        setAccuracy(Math.round(newCK / newTK * 100));

        const isDailyBonus = dailyUsedRef.current < dailyLeftRef.current;
        if (isDailyBonus) {
          dailyUsedRef.current += 1;
          setDailyLeft(dailyLeftRef.current - dailyUsedRef.current);
        }
        keyCoinRef.current += keyCoinValue(stage, isDailyBonus);

        const newCombo = comboRef.current + 1;
        comboRef.current = newCombo;
        maxComboRef.current = Math.max(maxComboRef.current, newCombo);
        setCombo(newCombo);
        setComboBreak(null);
        if (isComboMilestone(newCombo)) {
          const bonus = comboBonus(stage, newCombo);
          comboCoinRef.current += bonus;
          setEarnedCoins(earnedNow());
          setComboBurst({ id: newCombo, combo: newCombo, label: comboLabel(newCombo), value: bonus });
          playCombo(comboLevel(newCombo));
        }

        if (battleStartRef.current === null) battleStartRef.current = Date.now();
        setCpm(calcCpm(newCK, battleStartRef.current));

        if (finished) {
          input.skipExtraN(finished === 'short');
          // 完了状態を一時表示してから遷移（複数文字のみ遅延）
          setTyped(nextGuide);
          reactKnight('attack');
          const effect = wordEffects[question.text];
          if (effect) setWordEffect({ kind: effect, id: newCK });

          const newEnemies = enemies.map((en, i) =>
            i === enemyIdx ? { hp: Math.max(0, en.hp - atk) } : en
          );
          setEnemies(newEnemies);

          const floatId = Date.now();
          setDmgFloats(f => [...f, { id: floatId, value: atk }]);
          setTimeout(() => setDmgFloats(f => f.filter(x => x.id !== floatId)), 700);

          const coinsNow = wholeCoins(keyCoinRef.current);
          const wordCoins = coinsNow - wordCoinStartRef.current;
          wordCoinStartRef.current = coinsNow;
          setEarnedCoins(earnedNow());
          if (wordCoins > 0) {
            setCoinFloats(f => [...f, { id: floatId, value: wordCoins }]);
            setTimeout(() => setCoinFloats(f => f.filter(x => x.id !== floatId)), 900);
          }

          if (newEnemies[enemyIdx].hp <= 0) {
            playSound('enemyDefeat');
            // Enemy defeated
            setFlashEnemy(true);
            setTimeout(() => {
              setFlashEnemy(false);
              setFallingEnemy(true);
              setTyped('');
              reactKnight('happy');
              setTimeout(() => {
                setFallingEnemy(false);

                const nextIdx = enemyIdx + 1;
                if (nextIdx >= enemies.length) {
                  if (quitRef.current) return;
                  setDone(true);
                  const finalAcc = Math.round(newCK / newTK * 100);
                  const stars = calcStars(finalAcc, maxComboRef.current);
                  const measuredCpm = calcCpm(newCK, battleStartRef.current) ?? 0;
                  // フェーズA は CPM を きろく・ボーナスに つかわない（はやさメーターだけ）
                  const finalCpm = stage.phase === 'A' ? 0 : measuredCpm;
                  const reward = calcStageReward({
                    stage, stars, keyCoins: wholeCoins(keyCoinRef.current), comboCoins: comboCoinRef.current,
                    armor: slot.armor, previous: slot.progress?.[stageId], cpm: finalCpm, noGuide: !guideUsedRef.current,
                  });
                  onClear({ stageId, stars, reward, dailyKeys: dailyUsedRef.current, accuracy: finalAcc, cpm: finalCpm, misses: newTK - newCK, maxCombo: maxComboRef.current, keyStats: keyStatsRef.current, speedLevel: stage.phase === 'A' ? speedLevel(measuredCpm) : 0 });
                } else {
                  setEnemyIdx(nextIdx);
                  setQuestion(pickQuestion(stage, words, practiceQueue.current, weakRef.current));
                }
              }, 450); // やられる演出（boar-tumble 0.45秒）と 同じ
            }, 80);
          } else {
            playSound('wordComplete');
            setFlashEnemy(true);
            setTimeout(() => setFlashEnemy(false), 180);
            const nextWord = () => {
              setTyped('');
              setQuestion(pickQuestion(stage, words, practiceQueue.current, weakRef.current));
            };
            if (nextGuide.length > 1) input.later(nextWord);
            else nextWord();
          }
        } else {
          setTyped(newTyped);
        }
      } else {
        playSound('miss');
        if (expectedKey) countKey(keyStatsRef.current, expectedKey, false);
        // Miss — keep typed as-is (retry from the wrong character)
        const newTK = totalKeys + 1;
        setTotalKeys(newTK);
        setAccuracy(correctKeys === 0 ? 0 : Math.round(correctKeys / newTK * 100));
        setFlashError(true);
        setWrongKey(key);
        setPeek(true);
        setMissPulse(true);
        reactKnight('sad');
        // ミスでコンボは 0 にもどる。区切りまで届いていたら、その回のさいこうを見せてほめる
        if (comboRef.current >= 10) setComboBreak({ id: newTK, best: maxComboRef.current });
        comboRef.current = 0;
        setCombo(0);
        setTimeout(() => {
          setFlashError(false);
          setMissPulse(false);

        }, 350);
      }
  });

  if (!stage || !question || enemies.length === 0) {
    return html`
      <div class="screen battle-screen screen--loading">
        <div class="screen-loading__text">よみこみちゅう...</div>
      </div>
    `;
  }

  const currentEnemy = enemies[enemyIdx] ?? { hp: 0 };
  const hpRatio = Math.max(0, currentEnemy.hp / stage.enemyMaxHP);
  const accClass = accuracy >= 90 ? 'good' : accuracy >= 70 ? 'ok' : 'bad';
  const isPhaseA = stage.phase === 'A';
  const showCpm = !isPhaseA;
  const nextChar = (homeLeft[0] ?? guide[typed.length])?.toUpperCase() ?? '';
  const forest = stage.world === 1;
  const cave = stage.world === 2;
  const island = stage.world === 3;
  const islandScene = stage.id < 16 ? 'shore' : stage.id < 19 ? 'camellia' : 'ring';
  const mist = stage.world === 4;
  const mistScene = stage.id === 22 ? 'pond' : stage.id === 23 ? 'bank' : 'grove';
  const level = comboLevel(combo);
  const comboLeft = nextComboMilestone(combo) - combo;
  const enemyName = encounter ? encounter.name : mist ? mistNames[mistKind] : island ? islandNames[islandKind] : cave ? caveNames[caveKind] : forest ? (boss ? '大イノシシ' : 'うりぼう') : ENEMY_NAMES[stage.enemyType] ?? 'モンスター';

  return html`
    <div class="screen battle-screen">
      <!-- ステータスバー -->
      <div class="battle-status">
        <button class="pixel-button" onClick=${handleQuit}><img src="art/ui/back.png" alt="" /> もどる <span class="kbd">Esc</span></button>
        <span>ステージ ${stage.id}</span>
        <span class=${'battle-status__accuracy--' + accClass}>
          せいかく: ${accuracy}%
        </span>
        ${showCpm ? html`
          <span class="battle-status__cpm">
            ⚡ ${cpm !== null ? cpm : '--'}
          </span>
        ` : html`
          <span class="battle-status__speed" aria-label=${'はやさ ' + speedLevel(cpm) + ' / 5'}>
            はやさ ${cpm !== null ? speedMeter(speedLevel(cpm)) : '--'}
          </span>
        `}
        ${dailyLeft > 0 && html`<span class="battle-status__daily">きょうの コイン2ばい あと ${dailyLeft}もじ</span>`}
        <span class="battle-status__coins"><img class="pixel-icon" src="art/shop/coin.png" alt="コイン" /> ${slot.coins}</span>
        <span class="battle-status__earned">+${earnedCoins}</span>
      </div>

      <!-- バトルゾーン -->
      <div style=${encounter ? { backgroundImage: "url(art/journey/" + encounter.scene + ".png)" } : undefined} class=${encounter ? "battle-zone journey-arena arena-" + encounter.scene + " journey-stage-" + stage.id : mist ? "battle-zone mist-arena mist-" + mistScene : island ? "battle-zone island-scene island-" + islandScene : forest ? "battle-zone forest-clearing" : cave ? "battle-zone cave-arena " + (caveKind === "bat" ? "cave-pool" : "cave-mine") : "battle-zone"}>
        <!-- ヒーロー -->
        <div class="battle-hero">
          ${wordEffect && html`<span key=${wordEffect.id} aria-hidden="true"
            class=${'practice-effect practice-effect--' + wordEffect.kind}
            onAnimationEnd=${() => setWordEffect(current => current === wordEffect ? null : current)} />`}
          ${coinFloats.map(f => html`
            <div key=${f.id} class="coin-float"><img class="pixel-icon" src="art/shop/coin.png" alt="" />+${f.value}</div>
          `)}
          <div class="battle-hero__label">リトルナイト</div>
          ${combo >= 2 && html`
            <div class=${'combo-counter combo-counter--lv' + level} aria-live="polite">
              <span class="combo-counter__count">${combo}</span> コンボ
              ${comboLeft <= 3 && html`<span class="combo-counter__next">あと${comboLeft}！</span>`}
            </div>
          `}
          ${comboBreak && html`
            <div key=${comboBreak.id} class="combo-break"
              onAnimationEnd=${() => setComboBreak(current => current === comboBreak ? null : current)}>
              さいこう ${comboBreak.best}コンボ！
            </div>
          `}
          ${comboBurst && html`
            <div key=${comboBurst.id} class=${'combo-burst combo-burst--lv' + comboLevel(comboBurst.combo)}
              onAnimationEnd=${() => setComboBurst(current => current === comboBurst ? null : current)}>
              <div class="combo-burst__label">${comboBurst.label}</div>
              <div class="combo-burst__coins">${comboBurst.combo}コンボ <img class="pixel-icon" src="art/shop/coin.png" alt="コイン" />+${comboBurst.value}</div>
            </div>
          `}
          <div class=${level >= 3 ? 'combo-aura combo-aura--lv' + level : undefined}>
          <${LittleKnight} key=${reaction.id} weapon=${slot.weapon} armor=${slot.armor} pose=${reaction.pose} variant=${reaction.variant} />
          </div>
        </div>

        <div class="battle-zone__divider" />

        <!-- てき -->
        <div class="battle-enemy">
          <div class="battle-enemy__label">
            ${enemyName}（${enemyIdx + 1} / ${enemies.length}）
          </div>
          <div class="battle-enemy__hp-wrap">
            <div class="battle-enemy__hp-header">
              <span>HP</span>
              <span>${Math.max(0, currentEnemy.hp)} / ${stage.enemyMaxHP}</span>
            </div>
            <div class="battle-enemy__hp-track">
              <div class="battle-enemy__hp-fill" style=${{
                width: `${hpRatio * 100}%`,
                background: hpColor(currentEnemy.hp, stage.enemyMaxHP),
              }} />
            </div>
          </div>

          <div class="battle-enemy__sprite">
            ${encounter ? html`<${JourneyAnimal} actor=${encounter.actor} boss=${encounter.boss} flash=${flashEnemy} falling=${fallingEnemy} />` : mist ? html`<${MistSprite} kind=${mistKind} flash=${flashEnemy} falling=${fallingEnemy} />` : island ? html`<${IslandSprite} kind=${islandKind} flash=${flashEnemy} falling=${fallingEnemy} />` : cave ? html`<${CaveSprite} kind=${caveKind} flash=${flashEnemy} falling=${fallingEnemy} />` : forest ? html`<${ForestBoar} boss=${boss} entrance=${boss} flash=${flashEnemy} falling=${fallingEnemy} />` : html`<${EnemySVG} type=${stage.enemyType} flash=${flashEnemy} falling=${fallingEnemy} />`}
            ${dmgFloats.map(f => html`
              <div key=${f.id} class="float-layer float-layer--enemy">
                <div class=${'dmg-float' + (level >= 3 ? ' dmg-float--combo' : '')}>-${f.value}</div>
              </div>
            `)}
          </div>
        </div>
      </div>

      <!-- 出題エリア -->
      <div class=${'battle-question' + (missPulse ? ' battle-question--miss' : '')}>
        ${homeLeft.length ? html`
          <div class="battle-home">
            <div>ひとさしゆびを おいて おしてね</div>
            <div class="battle-home__keys">
              ${['f', 'j'].map(k => html`
                <span key=${k} class=${'battle-home__key' + (homeLeft.includes(k) ? '' : ' battle-home__key--done')}>${k.toUpperCase()}</span>
              `)}
            </div>
          </div>
        ` : isPhaseA ? html`
          <div class="battle-question__alpha">${question.text.toUpperCase()}</div>
        ` : html`
          <div class="battle-question__hira">${question.text}</div>
          <${RomajiGuide} guide=${guide} typed=${typed} />
        `}

        <!-- てき残数ドット -->
        <div class="battle-question__enemy-dots">
          ${enemies.map((_, i) => html`
            <div key=${i} class=${'enemy-dot' + (i < enemyIdx ? ' enemy-dot--done' : i === enemyIdx ? ' enemy-dot--current' : '')} />
          `)}
        </div>
      </div>

      <!-- キーボードガイド -->
      <${KeyboardGuide}
        nextChar=${nextChar}
        availableKeys=${isPhaseA ? stage.availableKeys : ''}
        flashError=${flashError}
        wrongKey=${wrongKey}
        weakKeys=${weakRef.current}
        level=${guideLevel}
        onLevel=${changeGuide}
        peek=${peek}
      />

      <!-- チュートリアル（打ちながら 読める。打つと すすむ） -->
      ${tutorial && html`
        <${TutorialOverlay} target=".hands-area" arrow="bottom"
          bubbleStyle=${{ top: '56px', left: '50%', transform: 'translateX(-50%)' }}
          text=${homeLeft.length ? 'ひとさしゆびを F と J に おいて、おしてみよう！' : 'ひかっている ゆびで、ひかっている キーを おそう！'} />
      `}
    </div>
  `;
}
