// コインの稼ぎと装備購入の 周回シミュレーター（→ .claude/rules/reward-system.md）
// 使い方: node tools/economy-sim/sim.mjs
// 前提: CPM A20/B25/B''30/C30/D35/E・F40/G45、正確さ80%、画面遷移25秒、1日1時間（きょうの2ばい）、
//       もとの装備を安い順に買い、そのあと いろちがいを安い順に買う（いろちがいは unlockAfter の装備を持っているときだけ）
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');
const { createRomajiQuestion, romajiGuide } = await import(SRC + '/js/utils/romaji.js');
const { stageQuestionPool } = await import(SRC + '/js/data/stageQuestions.js');
const R = await import(SRC + '/js/utils/reward.js');
const stages = JSON.parse(fs.readFileSync(SRC + '/data/stages.json'));
const words = JSON.parse(fs.readFileSync(SRC + '/data/words.json'));

const CPM = { A: 20, B: 25, B2: 25, B3: 30, C: 30, D: 35, E: 40, F: 40, G: 45 };
const lenCache = new Map();
function keyLen(w) {
  if (!lenCache.has(w)) lenCache.set(w, romajiGuide(createRomajiQuestion(w).tokens, '').length);
  return lenCache.get(w);
}
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function simulate({ items, laps = 4, acc = 0.8, cpmBoost = 0, accGain = 0, transition = 25, minutesPerDay = 60, originalsFirst = true, s = 1 }) {
  seed = s;
  const own = new Set(items.filter(i => i.cost === 0).map(i => i.id));
  let coins = 80, weaponAtk = 1, armorBonus = 0.1, minute = 0, dailyUsed = 0, day = 0;
  const progress = {};
  const lapEnd = [];
  const buy = () => {
    for (;;) {
      const cand = items.filter(i => !own.has(i.id) && (!i.variant || own.has(i.unlockAfter ?? i.variant)))
        .sort((a, b) => (!!a.variant - !!b.variant) * (originalsFirst ? 1 : 0) || a.cost - b.cost)[0];
      if (!cand || coins < cand.cost) return;
      coins -= cand.cost; own.add(cand.id);
      cand.boughtLap = lapNow;
      if (cand.atk) weaponAtk = Math.max(weaponAtk, cand.atk);
      if (cand.coinBonus) armorBonus = Math.max(armorBonus, cand.coinBonus);
    }
  };
  let earned = 0;
  let lapNow = 0;
  for (let lap = 0; lap < laps; lap++) {
    const a = Math.min(0.97, acc + accGain * lap);
    for (const st of stages) {
      lapNow = lap + st.id / 56;
      const d = Math.floor(minute / minutesPerDay);
      if (d !== day) { day = d; dailyUsed = 0; }
      const pool = stageQuestionPool(st, words);
      const wordsNeeded = st.enemyCount * Math.ceil(st.enemyMaxHP / weaponAtk);
      let correct = 0, keyCoins = 0, combo = 0, comboCoins = 0, total = 0;
      for (let w = 0; w < wordsNeeded; w++) {
        const word = pool[Math.floor(rnd() * pool.length)];
        const n = st.phase === 'A' ? 1 : keyLen(word);
        for (let k = 0; k < n; k++) {
          while (rnd() > a) { total++; combo = 0; }
          total++; correct++; combo++;
          const daily = dailyUsed < R.DAILY_BONUS_KEYS;
          if (daily) dailyUsed++;
          keyCoins += R.keyCoinValue(st, daily);
          if (R.isComboMilestone(combo)) comboCoins += R.comboBonus(st, combo);
        }
      }
      const accPct = Math.round(correct / total * 100);
      const stars = accPct >= 90 ? 3 : accPct >= 70 ? 2 : accPct >= 50 ? 1 : 0;
      const cpm = CPM[st.phase] * (1 + cpmBoost * lap);
      const prev = progress[st.id] ?? {};
      const r = R.calcStageReward({ stage: st, stars, keyCoins: Math.floor(keyCoins + 1e-9), comboCoins,
        armor: '__none',  // そうびボーナスは 下で armorBonus から計算する
        previous: prev, cpm: st.phase === 'A' ? 0 : cpm });
      progress[st.id] = { stars: Math.max(prev.stars ?? 0, stars), bestCpm: Math.max(prev.bestCpm ?? 0, st.phase === 'A' ? 0 : cpm) };
      const gain = r.total + Math.floor((r.keyCoins + r.clearCoins) * armorBonus);
      coins += gain; earned += gain;
      minute += correct / cpm + transition / 60;
      buy();
    }
    lapEnd.push({ lap: lap + 1, hours: +(minute / 60).toFixed(1), earned: Math.round(earned), owned: [...own] });
  }
  return { lapEnd, items };
}

if (process.argv[1].endsWith('sim.mjs')) {
  const it = JSON.parse(fs.readFileSync(SRC + '/data/items.json'));
  const make = () => [...it.weapons, ...it.armors].map(i => ({ ...i, variant: i.base }));
  const scenarios = [['想定（正確さ80%）', {}], ['正確（90%）', { acc: 0.9 }], ['上達する子（正確さ+4%/周・速さ+10%/周）', { accGain: 0.04, cpmBoost: 0.1 }]];
  for (const [name, opt] of scenarios) {
    const items = make();
    const { lapEnd } = simulate({ items, laps: 4, ...opt });
    console.log('\n== ' + name);
    let prev = 0;
    for (const l of lapEnd) {
      const orig = items.filter(i => !i.variant && i.cost > 0 && (i.boughtLap ?? 99) <= l.lap).length;
      const alt = items.filter(i => i.variant && (i.boughtLap ?? 99) <= l.lap).length;
      console.log(`${l.lap}周め  累計${l.hours}時間  この周 +${l.earned - prev}  もとの装備 ${orig}/16  いろちがい ${alt}/18`);
      prev = l.earned;
    }
  }
}
