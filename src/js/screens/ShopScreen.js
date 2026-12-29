import { LittleKnight, useKnightReaction } from '../components/LittleKnight.js';
import { html } from 'https://esm.sh/htm/react';
import { useState, useEffect, useRef } from 'https://esm.sh/react';
import { getItems } from '../data/loader.js';
import { playSound, startBgm, stopBgm } from '../utils/sound.js';
import { baseItemId, itemArt } from '../utils/equipment.js';
import { isOnSale, itemPrice } from '../utils/price.js';

// エンドレスの おいわいセール（ステージ56 クリアのあと はじめて 来たとき）
const SALE_SPEECH = 'ぜんぶの ステージ クリア、おめでとう！ 56こ ぜんぶ のりこえた きみなら、おわりなき みちでも まいごに ならないね。おいわいに とくべつ やすく するよ！';
// クリア前に たりないのに おしたとき（たかく うりつけつつ、セールを におわせる）
const PRICEY_SPEECH = 'これは めったに ない みちだから たかいよ〜。でも ぜんぶの ステージを クリアした ゆうしゃには…ないしょ！';

function ItemRow({ item, onTry, owned, equipped, coins, canAfford, wished, onWish, onShortfall, onBuy, onEquip, tryLabel = 'ためしぶり' }) {
  const isEquipped = equipped === item.id;
  const isOwned = owned.includes(item.id);

  return html`
    <div class=${'shop-item' + (isEquipped ? ' shop-item--equipped' : '')}>
      <div class="shop-display"><img src=${itemArt(item)} alt="" style=${item.tint ? { filter: item.tint } : undefined} /></div>
      <div class="shop-item__info">
        <div class="shop-item__name">${item.name}</div>
        <div class="shop-item__desc">${item.desc}</div>
        ${!isOwned && !canAfford && html`<div class="coin-gap">あと ${item.cost - coins} まい</div>`}
      </div>
      ${onTry && html`<button class="shop-wish" aria-label=${item.name + 'を' + tryLabel} onClick=${onTry}>${tryLabel}</button>`}
      ${isEquipped ? html`
        <div class="shop-item__badge-equipped">そうびちゅう</div>
      ` : isOwned ? html`
        <button class="shop-item__btn-equip" onClick=${onEquip}>
          そうびする
        </button>
      ` : html`
        <button class="shop-wish" aria-pressed=${wished} onClick=${() => onWish(item.id)}>
          ${wished ? '★ ほしいものからはずす' : '☆ ほしいものにする'}
        </button>
        <button
          class=${'shop-item__btn-buy shop-item__btn-buy--' + (canAfford ? 'available' : 'disabled')}
          onClick=${canAfford ? onBuy : onShortfall}
        >
          <img class="pixel-icon" src="art/shop/coin.png" alt="コイン" /> ${item.cost}
        </button>
      `}
    </div>
  `;
}

export function ShopScreen({ slot, onWish, onBuy, onEquip, onBuySpecial, onSaleAnnounced, onClose }) {
  const [items, setItems] = useState(null);
  const [previewWeapon, setPreviewWeapon] = useState(slot.weapon);
  const [previewArmor, setPreviewArmor] = useState(slot.armor);
  const [reaction, react] = useKnightReaction();
  const [foxMessage, setFoxMessage] = useState('');
  const [longSpeech, setLongSpeech] = useState(false);
  const speechTimer = useRef(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    startBgm('shop');
    return () => {
      clearTimeout(speechTimer.current);
      stopBgm();
    };
  }, []);

  useEffect(() => {
    getItems().then(setItems);
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const say = (message, ms = 2400) => {
    clearTimeout(speechTimer.current);
    setFoxMessage(message);
    setLongSpeech(message.length > 20);
    speechTimer.current = setTimeout(() => setFoxMessage(''), ms);
  };

  // ステージ56 を クリアして はじめて 来たら、きつねが セールを 知らせる
  useEffect(() => {
    if (!items || slot.saleAnnounced) return;
    const sale = items.specials?.find(item => isOnSale(item, slot) && !slot.ownedSpecials?.includes(item.id));
    if (!sale) return;
    playSound('stageClear');
    say(SALE_SPEECH, 9000);
    onSaleAnnounced?.();
  }, [items]);

  const showShortfall = () => say('おかねがたりないよー');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const buyEquipment = (type, item) => {
    playSound('uiClick');
    onBuy(type, item);
    showToast(`${item.name} をかった！`);
    if (slot.wishItemId === item.id) say('ついに かえたね！');
    if (type === 'weapon') setPreviewWeapon(item.id);
    else setPreviewArmor(item.id);
  };

  const handleEquipWeapon = (item) => {
    playSound('uiClick');
    onEquip('weapon', item);
    setPreviewWeapon(item.id);
  };

  const handleEquipArmor = (item) => {
    playSound('uiClick');
    onEquip('armor', item);
    setPreviewArmor(item.id);
  };

  return html`
    <div class="screen shop-screen">
      <!-- ヘッダー -->
      <div class="header">
        <button class="pixel-button" onClick=${onClose}>
          <img src="art/ui/back.png" alt="" /> もどる <span class="kbd">Esc</span>
        </button>
        <span style=${{ fontSize:'22px', fontWeight:'900', color:'white', marginLeft:'16px' }}>もりの どうぐや</span>
        <span style=${{ marginLeft:'auto', fontSize:'20px', fontWeight:'900', color:'#FFD700' }}><img class="pixel-icon" src="art/shop/coin.png" alt="コイン" /> ${slot.coins}</span>
      </div>

      <div class="shop-body">
        <!-- キャラクタープレビュー -->
        <div class="shop-preview">
          <div class="shop-counter">
            <img src="art/shop/merchant.png" alt="きつねの店主" />
            <span role="status" class=${'shop-counter__speech' + (longSpeech ? ' shop-counter__speech--long' : '')}
              onClick=${() => setFoxMessage('')}>${foxMessage}</span>
          </div>
          <div class="shop-preview__label">ゆうしゃのすがた</div>
          <div key=${reaction.id} class=${'shop-swing shop-swing--' + baseItemId(previewWeapon) + (reaction.pose === 'attack' ? ' swinging' : '')}>
            <${LittleKnight} weapon=${previewWeapon} armor=${previewArmor} pose=${reaction.pose} />
          </div>
        </div>

        <!-- アイテムリスト -->
        <div class="shop-items">
          ${!items ? html`
            <div style=${{ fontSize:'18px', color:'var(--color-muted)', textAlign:'center', marginTop:'40px' }}>
              よみこみちゅう...
            </div>
          ` : html`
            ${[
              { type: 'weapon', title: 'ぶき', list: items.weapons, owned: slot.ownedWeapons, equipped: slot.weapon },
              { type: 'armor', title: 'ぼうぐ', list: items.armors, owned: slot.ownedArmors, equipped: slot.armor },
            ].flatMap(({ type, title, list, owned, equipped }) => [
              { key: type, title, list: list.filter(i => !i.base), type, owned, equipped },
              { key: type + '-alt', title: title + '（いろちがい）', list: list.filter(i => i.base), type, owned, equipped, all: list },
            ]).map((section, sectionIdx) => {
              // いろちがいは いちばん強い もとの装備（unlockAfter）を買うと あらわれる
              const gate = section.all && section.list[0]?.unlockAfter;
              const gateItem = gate && section.all.find(i => i.id === gate);
              const hidden = gateItem && !section.owned.includes(gate);
              return html`
              <div key=${section.key} class="shop-items__section-title" style=${sectionIdx > 0 ? { marginTop:'24px' } : undefined}>${hidden ? '？？？' : section.title}</div>
              ${hidden ? html`
                <div class="shop-teaser">${gateItem.name}を かうと、もっと つよい いろちがいの ${section.type === 'weapon' ? 'ぶき' : 'ぼうぐ'}が あらわれる！</div>
              ` : section.list.map(item => {
                const isWeapon = section.type === 'weapon';
                return html`
                  <${ItemRow}
                    key=${item.id}
                    item=${item}
                    coins=${slot.coins}
                    owned=${section.owned}
                    onTry=${isWeapon ? () => { setPreviewWeapon(item.id); react('attack'); } : () => setPreviewArmor(item.id)}
                    equipped=${section.equipped}
                    wished=${slot.wishItemId === item.id}
                    onWish=${onWish}
                    onShortfall=${showShortfall}
                    canAfford=${slot.coins >= item.cost}
                    tryLabel=${isWeapon ? 'ためしぶり' : 'きてみる'}
                    onBuy=${() => buyEquipment(section.type, item)}
                    onEquip=${() => (isWeapon ? handleEquipWeapon : handleEquipArmor)(item)}
                  />
                `;
              })}
            `;
            })}

            ${items.specials?.length > 0 && html`
              <div class="shop-items__section-title" style=${{ marginTop:'24px' }}>とくべつ</div>
              ${items.specials.map(item => {
                const owned = slot.ownedSpecials?.includes(item.id);
                const price = itemPrice(item, slot);
                const sale = isOnSale(item, slot);
                const canAfford = slot.coins >= price;
                return html`
                  <div key=${item.id} class=${'shop-item' + (owned ? ' shop-item--equipped' : '')}>
                    <div class="shop-display"><img src="art/shop/endless.png" alt="" /></div>
                    <div class="shop-item__info">
                      <div class="shop-item__name">${item.name}</div>
                      <div class="shop-item__desc">${item.desc}</div>
                      ${!owned && (sale
                        ? html`<div class="shop-item__sale">おいわい セール！</div>`
                        : item.saleCost && html`<div class="shop-item__list-price">ていか</div>`)}
                      ${!owned && !canAfford && html`<div class="coin-gap">あと ${price - slot.coins} まい</div>`}
                    </div>
                    ${owned ? html`
                      <div class="shop-item__badge-equipped">かいほうずみ</div>
                    ` : html`
                      <button
                        class=${'shop-item__btn-buy shop-item__btn-buy--' + (canAfford ? 'available' : 'disabled')}
                        aria-label=${sale ? item.cost + 'コインが ' + price + 'コインに' : undefined}
                        onClick=${canAfford ? () => {
                          playSound('uiClick');
                          onBuySpecial(item);
                          showToast(`${item.name} をかった！`);
                          if (sale) say('まいど！ たのしんでおいで！');
                        } : () => say(item.saleCost && !sale ? PRICEY_SPEECH : 'おかねがたりないよー', item.saleCost && !sale ? 5000 : 2400)}
                      >
                        <img class="pixel-icon" src="art/shop/coin.png" alt="コイン" />
                        ${sale && html`<s class="shop-item__old-price">${item.cost}</s>`} ${price}
                      </button>
                    `}
                  </div>
                `;
              })}
            `}
          `}
        </div>
      </div>

      ${toast && html`<div class="shop-toast">${toast}</div>`}
    </div>
  `;
}
