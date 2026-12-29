## 原則（2026-12-29 に 実装に あわせて 書きなおし）

はじめは「画像ファイル禁止・すべてインライン SVG」だったが、「リトルナイトの冒険」のドット絵化（`8ec770e`）から **PNG のドット絵** が 正式な絵の素材になっている。

- キャラクター・敵・背景・UI 部品の絵は **`src/art/` 以下の PNG ドット絵** を使う
  - 例: `art/knight/`（主人公と装備）、`art/forest/` `art/cave/` `art/island/` `art/mist/` `art/journey/`（ワールドごとの敵・背景）、`art/shop/`（コイン・星・鍵・アイテム）、`art/ui/`（ボタン・ウィンドウ枠）、`art/hands/`（手のガイド）
  - 表示は `<img>` か CSS `background` / `border-image`。拡大するときは `image-rendering: pixelated`
- 写真・JPG・GIF は使わない。外部 URL の画像も使わない（すべて `src/art/` に置く）
- 新しい絵を足すときは、同じワールドの既存の PNG と ピクセルの大きさ・色数を そろえる

## 主人公: LittleKnight

ファイル: `src/js/components/LittleKnight.js`（コマ送りは `docs/knight-animation.md`、データは `src/data/knight-anim.json`）

- 装備は PNG パーツを 重ねて表す（防具は `art/knight/<id>.png`、武器は剣・マグナムの絵）
- いろちがいの装備は 新しい絵を作らず、もとの PNG に `items.json` の `tint`（CSS filter）を かける。`equipment.js` の `baseItemId()` / `tintStyle()` を通す
- ポーズ: `idle` / `attack` / `happy` / `sad`。`useKnightReaction()` でバトルの反応を出す

## 敵

ワールドごとの スプライトコンポーネントを使う。どれも `flash`（ダメージ）・`falling`（撃破）を受け取る。

| ワールド | コンポーネント |
|---|---|
| 1 森 | `ForestSprites.js`（`ForestBoar`） |
| 2 洞くつ | `CaveSprites.js` |
| 3 島 | `IslandSprites.js` |
| 4 きり | `MistSprites.js` |
| 5〜10 たび | `JourneySprites.js`（`journeyEncounter()` で 敵と場面を決める） |

- ダメージフラッシュは CSS filter（`brightness(2.8) saturate(0) sepia(1) hue-rotate(310deg)`）
- `EnemySVG.js` / `StickFigure.js` は プロトタイプの インライン SVG。いまは どのワールドにも 専用の絵があるので、`EnemySVG` は 予備として 残っているだけ。新しい敵は SVG ではなく PNG スプライトで 足す

## UI絵文字との使い分け

- ゲームキャラクター（主人公・敵）: 必ず PNG スプライト
- UIアイコン: `art/shop/` `art/ui/` に 絵があれば それを使う。ないものは 絵文字でもよい（⚡ など）

## アニメーション

- `@keyframes` は `animations.css` に置き、class か `style` で 当てる
- コマ送り（主人公）は `knight-anim.json` の フレームを JS で切りかえる
- SVG の `<animate>` は使わない
