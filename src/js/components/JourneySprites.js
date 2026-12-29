import { html } from 'https://esm.sh/htm/react';

export const journeyNames = {
  rabbit: 'ほしみみウサギ', glider: 'ほしくずモモンガ', owl: 'つきかげフクロウ',
  mouse: 'しおりヤマネ', penguin: 'インクペンギン', turtle: 'おおじてんガメ',
  hedgehog: 'やりもちハリネズミ', cat: 'まほうつかいネコ', lion: 'たてがみきしだんちょう',
  rhino: 'はんこのサイ', snake: 'まきものヘビ', peacock: 'クジャクのことばおう',
  swallow: 'かざきりツバメ', gorilla: 'たいこゴリラ', whale: 'くもくじらせんちょう',
  armadillo: 'いわよろいアルマジロ', iguana: 'ようがんイグアナ', elephant: 'だいちのゾウおう',
};

export const journeys = {
  5: { first: 26, last: 30, cast: ['rabbit','glider','owl'], route: [0,1,2,2,2], scenes: ['stars','meteor'] },
  6: { first: 31, last: 36, cast: ['mouse','penguin','turtle'], route: [0,0,0,1,1,1], scenes: ['shelves','study'] },
  7: { first: 37, last: 42, cast: ['hedgehog','cat','lion'], route: [0,0,0,1,1,1], scenes: ['bridge','hall'] },
  8: { first: 43, last: 46, cast: ['rhino','snake','peacock'], route: [0,1,0,1], scenes: ['gate','throne'] },
  9: { first: 47, last: 51, cast: ['swallow','gorilla','whale'], route: [0,0,1,1,1], scenes: ['clouds','storm'] },
  10: { first: 52, last: 56, cast: ['armadillo','iguana','elephant'], route: [0,0,1,1,1], scenes: ['canyon','crater'] },
};

export function journeyEncounter(stage, index) {
  const world = journeys[stage.world];
  if (!world) return null;
  const group = world.route[stage.id - world.first];
  const boss = stage.id === world.last && index === stage.enemyCount - 1;
  const actor = world.cast[boss ? 2 : group === 2 ? index % 2 : group];
  const scene = world.scenes[group === 0 ? 0 : 1];
  return { actor, scene, boss, name: journeyNames[actor] };
}

export function JourneyAnimal({ actor, boss, flash, falling }) {
  return html`<span class=${'journey-animal animal-' + actor + (boss ? ' journey-boss' : '') + (falling ? ' journey-fall' : flash ? ' journey-hit' : '')}>
    <img src=${'art/journey/' + actor + '.png'} alt=${journeyNames[actor]} />
  </span>`;
}

const scenes = {
  owl: ['ほしの ようせいを はねで まもる', 'くしゃみを しながら みちあんない'],
  turtle: ['ほんだなに かくれた カメの しっぽを ひく ヤマネ', 'ほんの えと おなじ かちの ポーズ'],
  lion: ['なかにわで けいれいの おけいこ', 'ひかりの なかを きしが かえる'],
  peacock: ['はねを ひろげて おでむかえ', 'はねの きっぷを わたす'],
  whale: ['しまに みえたのは せんちょうの せなか', 'せんちょうの せなかで しゅっぱつ'],
  elephant: ['まるたばしを わたる アルマジロを うけとめる', 'みんなで かちどき'],
};

export function JourneyScene({ world, children }) {
  const [first, second, boss] = world.cast;
  const ending = Boolean(children);
  const companions = ending || boss === 'elephant' || boss === 'lion' || boss === 'whale' || boss === 'turtle';
  return html`<div class=${'journey-scene vignette-' + boss + (ending ? ' journey-ending' : ' journey-map')}
    aria-label=${scenes[boss][Number(ending)]} role="img"
    style=${{backgroundImage: 'url(art/journey/' + world.scenes[ending ? 1 : 0] + '.png)'}}>
    <div class="journey-company">
      ${companions && html`<${JourneyAnimal} actor=${first} />`}
      ${ending && html`<${JourneyAnimal} actor=${second} />`}
      <${JourneyAnimal} actor=${boss} boss=${true} />
      ${children}
      ${(boss !== 'peacock' || ending) && html`
        <span class="journey-prop" aria-hidden="true">${boss === 'peacock' ? 'ぼうけんのそら' : ''}</span>
      `}
    </div>
  </div>`;
}
