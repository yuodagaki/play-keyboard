import { html } from 'https://esm.sh/htm/react';
import { useEffect, useRef, useState } from 'https://esm.sh/react';
import { knightAnimsSync } from '../data/loader.js';
import { baseItemId, tintStyle } from '../utils/equipment.js';

const outfits = new Set(['hat', 'helmet', 'cape', 'armor', 'robe', 'shield', 'divine', 'vest', 'radiant']);

// ── コマ送りアニメーション（docs/knight-animation.md） ──
// 座標はすべて .knight の枠（正方形）に対する % で計算する。
// 待機の絵 .knight-body は「幅90%・左-4%・下2%」= 論理1px が枠の 1.125%。
const PX = 90 / 80;                 // 論理1px あたりの %
const BODY_LEFT = -4, BODY_TOP = 8; // 待機の絵（80×80）の左上（%）
const SWORD_H = 50 * PX;            // 剣の高さ（待機時の .knight-blade と同じ 56%）
const SWORD_W = 40;                 // 剣の絵の枠の幅（object-fit: contain）
const GUN_W = 36 * PX;              // マグナムの幅（待機時の .knight-magnum と同じ 41%）
const GUN_H = GUN_W * 48 / 75;      // magnum.png は 75×48
const GUN_GRIP = { x: 0.23, y: 0.78 }; // マグナムの絵の握りの位置

function animName(pose, variant, weapon) {
  if (pose === 'attack') return weapon === 'magnum' ? 'shoot' : variant === 'B' ? 'attackB' : 'attackA';
  if (pose === 'sad') return 'damage';
  return null;
}

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function useFrame(anim) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    setFrame(0);
    if (!anim) return;
    let i = 0, timer;
    const next = () => {
      if (i >= anim.ms.length - 1) return;
      timer = setTimeout(() => { i += 1; setFrame(i); next(); }, anim.ms[i]);
    };
    next();
    return () => clearTimeout(timer);
  }, [anim]);
  return frame;
}

function weaponStyle(weapon, grip) {
  if (weapon === 'magnum') {
    return {
      width: GUN_W + '%', height: 'auto', bottom: 'auto',
      left: grip.x - GUN_W * GUN_GRIP.x + '%', top: grip.y - GUN_H * GUN_GRIP.y + '%',
      transformOrigin: `${GUN_GRIP.x * 100}% ${GUN_GRIP.y * 100}%`,
      transform: `rotate(${grip.angle - 90}deg)`,
    };
  }
  return {
    width: SWORD_W + '%', height: SWORD_H + '%', bottom: 'auto',
    left: grip.x - SWORD_W / 2 + '%', top: grip.y - SWORD_H * 0.85 + '%',
    transform: `rotate(${grip.angle}deg)`,
  };
}

function FramedKnight({ outfit, weapon, name, anim, data, pose, bodyTint, bladeTint }) {
  const frame = useFrame(anim);
  const { cell, idleOffset } = data;
  const cellLeft = BODY_LEFT - idleOffset.x * PX;
  const cellTop = BODY_TOP - idleOffset.y * PX;
  const n = anim.ms.length;
  const f = anim.frames[frame];
  const grip = f && { x: cellLeft + f.x * PX, y: cellTop + f.y * PX, angle: f.angle };
  return html`
    <span class=${'knight knight--frames knight--frames-' + pose} role="img" aria-label="リトルナイト">
      <span class="knight-frames" style=${{
        left: cellLeft + '%', top: cellTop + '%',
        width: cell.w * PX + '%', height: cell.h * PX + '%',
        backgroundImage: `url(art/knight/anim/${outfit}_${name}.png)`,
        backgroundSize: `${n * 100}% 100%`,
        backgroundPositionX: `${n > 1 ? frame / (n - 1) * 100 : 0}%`,
        ...bodyTint,
      }} />
      ${grip && html`<img class=${weapon === 'magnum' ? 'knight-blade knight-magnum' : 'knight-blade'}
        src=${'art/forest/' + weapon + '.png'} alt="" style=${{ ...weaponStyle(weapon, grip), ...bladeTint }} />`}
    </span>
  `;
}

export function LittleKnight({ weapon: weaponId = 'wooden', armor, pose = 'idle', variant = 'A' }) {
  // いろちがいは もとの装備の絵に 色フィルターをかける（体と武器は べつべつに）
  const weapon = baseItemId(weaponId);
  const outfit = outfits.has(baseItemId(armor)) ? baseItemId(armor) : 'hat';
  const bodyTint = tintStyle(armor);
  const bladeTint = tintStyle(weaponId);
  const name = animName(pose, variant, weapon);
  const data = knightAnimsSync();
  const anim = name ? data?.armors?.[outfit]?.[name] : null;
  // コマ送りの絵がある防具だけ切り替える（ない防具・動きを減らす設定のときは今までの1枚絵＋CSS）
  if (anim && !prefersReducedMotion()) {
    return html`<${FramedKnight} outfit=${outfit} weapon=${weapon} name=${name} anim=${anim} data=${data} pose=${pose} bodyTint=${bodyTint} bladeTint=${bladeTint} />`;
  }
  return html`
    <span class=${'knight knight--' + pose} role="img" aria-label="リトルナイト">
      <img class="knight-body" src=${'art/knight/' + outfit + '.png'} alt="" style=${bodyTint} />
      <img class=${weapon === 'magnum' ? 'knight-blade knight-magnum' : 'knight-blade'}
        src=${'art/forest/' + weapon + '.png'} alt="" style=${bladeTint} />
    </span>
  `;
}

// Restart the pose on each reaction, even for two consecutive strikes.
const poseDuration = { attack: 360, happy: 550, sad: 320 };
const COMBO_WINDOW = 500;  // この時間内に次の攻撃が来たら A → B → A … と交互にする

export function useKnightReaction() {
  const [reaction, setReaction] = useState({ pose: 'idle', variant: 'A', id: 0 });
  const timer = useRef(null);
  const queued = useRef(null);
  const current = useRef({ pose: 'idle', endsAt: 0 });
  const lastAttack = useRef({ at: -Infinity, variant: 'B' });
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(queued.current); }, []);

  function start(pose) {
    clearTimeout(timer.current);
    clearTimeout(queued.current);
    const now = performance.now();
    let variant = 'A';
    if (pose === 'attack') {
      variant = now - lastAttack.current.at < COMBO_WINDOW && lastAttack.current.variant === 'A' ? 'B' : 'A';
      lastAttack.current = { at: now, variant };
    }
    current.current = { pose, endsAt: now + (poseDuration[pose] ?? 0) };
    setReaction(prev => ({ pose, variant, id: prev.id + 1 }));
    timer.current = setTimeout(() => {
      current.current = { pose: 'idle', endsAt: 0 };
      setReaction(prev => ({ ...prev, pose: 'idle' }));
    }, poseDuration[pose]);
  }

  function react(pose) {
    // 敵を倒した喜びは、振り抜きを見せてから（攻撃の途中で割り込まない）
    const rest = current.current.endsAt - performance.now();
    if (pose === 'happy' && current.current.pose === 'attack' && rest > 0) {
      clearTimeout(queued.current);
      queued.current = setTimeout(() => start('happy'), rest);
      return;
    }
    start(pose);
  }

  // ミスの動きの途中で次のキーが押されたら、すぐ待機に戻す
  function settle() {
    if (current.current.pose !== 'sad') return;
    clearTimeout(timer.current);
    current.current = { pose: 'idle', endsAt: 0 };
    setReaction(prev => ({ ...prev, pose: 'idle' }));
  }

  return [reaction, react, settle];
}
