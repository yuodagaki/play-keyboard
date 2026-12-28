# リトルナイト アニメーション刷新 仕様・作業手順

主人公（リトルナイト）の攻撃・被弾アニメーションを、全身を使ったコマ送りに作り直すための仕様と、ChatGPT への画像生成依頼の手順。

## 1. 決定事項

| 項目 | 決定 |
|------|------|
| 攻撃 | 2パターン（A: 振り下ろし / B: 切り返し）を連続入力で交互に再生し、連続技に見せる |
| 攻撃のコマ数 | 各6コマ・約0.36秒 |
| ミス（被弾） | 4コマ・約0.32秒。コミカルに痛がる（目が「><」、汗）。画面の赤フラッシュ・揺れは追加しない |
| マグナム | 撃つ専用ポーズを別に作る（4コマ） |
| 盾を持つ防具 | 振るときも左手に盾を持ったまま、体に引きつける |
| 防具の範囲 | まず基本の防具（`hat` たびびとのふく）だけで作って組み込み、見え方を確認してから残り8種を判断 |
| 背景 | マゼンタ（#FF00FF）一色。透明化はツール側で行う |
| 適用する画面 | バトル・エンドレスのみ（タイトル・マップ・ショップは今の1枚絵のまま） |

## 2. 構成（本体と武器を分ける）

- ChatGPT には **本体だけ** を描いてもらう（防具ごと）。武器は今の `src/art/forest/*.png` を重ねる
- 武器の位置・角度を自動で取るため、本体には **仮の剣** を持たせる
  - 刃: シアン一色 `#00FFFF`
  - 柄（つば＋握り）: 緑一色 `#00FF00`
- 確認ツールが仮の剣を検出 → 柄の位置・刃の角度・長さを記録 → 仮の剣を消して本物の武器を重ねる

## 3. サイズ仕様

### ゲーム内（論理サイズ）

| 項目 | 値 |
|------|-----|
| 1コマ | **112 × 96 px**（今の 80×80 から拡張。振りかぶり・踏み込みの余白） |
| 足元の線 | 上から **92 px**（靴底がこの線に乗る。下に 4px 余白） |
| 待機ポーズの位置 | 今の 80×80 の絵を (x=2, y=15) に置いた位置。体の中心は左から約 44 px |
| キャラの高さ（立ち） | **76 px**（羽飾りの先〜靴底）、幅 約58 px |
| 表示倍率 | ゲーム内で ×1.35（今と同じ） |

### ChatGPT に依頼する画像（4倍で描いてもらう）

| 項目 | 値 |
|------|-----|
| 画像全体 | **1536 × 1024 px**（横長） |
| ドットの大きさ | 1ドット = **4 × 4 px** |
| 1コマの枠 | **448 × 384 px**（= 112×96 の4倍） |
| 6コマの枠の左上座標 | (48,80) (544,80) (1040,80) / (48,560) (544,560) (1040,560) |
| 4コマの枠の左上座標 | (224,80) (864,80) / (224,560) (864,560) |
| 足元の線 | 各枠の上から **368 px**（枠の下から 16 px） |
| キャラの高さ（立ち） | **304 px**、幅 約232 px |
| 立ち位置 | 体の中心が枠の左から約 176 px（右側に踏み込みの余白） |
| 仮の剣 | 刃 長さ約 180 px・太さ約 24 px（シアン）、柄 長さ約 40 px（緑） |

### 添付する画像（`tools/knight-anim/refs/`）

| ファイル | 内容 |
|---------|------|
| `ref_<防具>_448x384.png` | 防具ごとの待機ポーズを、1コマの枠と同じ大きさ・同じ位置で4倍にしたもの |
| `template_6frames_1536x1024.png` | 6コマ用の枠と足元の線（紫の線・番号はレイアウト用。描き込ませない） |
| `template_4frames_1536x1024.png` | 4コマ用の枠と足元の線 |

## 4. 各アニメーションのコマ構成

### こうげきA（振り下ろし）6コマ

| コマ | ポーズ | 表示時間 |
|-----|-------|---------|
| 1 | 構え: 膝を曲げて腰を落とす。剣は胸の前 | 50ms |
| 2 | 振りかぶり: 上体を後ろへ反らし、両手で剣を頭の後ろ高くへ | 70ms |
| 3 | 踏み込み: 前足を大きく出し、体ごと前へ。剣を振り下ろし始める | 40ms |
| 4 | 振り抜き（当たり）: 腕を前下へ伸ばしきる。剣は前下向き | 80ms |
| 5 | 残心: 振り抜いた姿勢のまま、少し前かがみ | 60ms |
| 6 | 戻り: 力を抜いて立ちポーズへ戻る途中 | 60ms |

### こうげきB（切り返し）6コマ

| コマ | ポーズ | 表示時間 |
|-----|-------|---------|
| 1 | 構え: 剣を低く後ろへ下げ、腰をひねる | 50ms |
| 2 | 溜め: さらに体をひねり、剣先は後ろ下 | 70ms |
| 3 | 踏み込み: 前足を出し、下から上へ振り上げ始める | 40ms |
| 4 | 振り抜き（当たり）: 前上方向へ斜めに斬り上げきる。剣は前上向き | 80ms |
| 5 | 残心: 剣を高く掲げたまま | 60ms |
| 6 | 戻り: 剣を下ろしながら立ちポーズへ | 60ms |

- 0.5秒以内に次の攻撃が来たら A → B → A … と交互、間が空いたら A から

### ミス（被弾）4コマ

| コマ | ポーズ | 表示時間 |
|-----|-------|---------|
| 1 | 被弾: 頭が後ろへのけぞる。目が「><」 | 80ms |
| 2 | よろけ: 後ろへ半歩、片足が浮く。汗の粒 | 80ms |
| 3 | こらえる: 前かがみで踏ん張る | 80ms |
| 4 | 戻り: 立ちポーズへ戻る途中 | 80ms |

- 剣は手に持ったまま（仮の剣を緩く握る）。次のキー入力で途中でも止める

### マグナム（撃つ）4コマ

| コマ | ポーズ | 表示時間 |
|-----|-------|---------|
| 1 | 狙う: 腕をまっすぐ前へ伸ばし、銃を水平に | 60ms |
| 2 | 発射: 反動で腕が上へ跳ね、上体が少し後ろへ | 90ms |
| 3 | 戻り: 腕を下ろしながら体勢を戻す | 90ms |
| 4 | 戻り: 立ちポーズへ戻る途中 | 80ms |

- 仮の銃: 銃身をシアン、握りを緑の簡単なシルエットで。発射の光はゲーム側で付ける（絵には描かない）

## 5. 作業手順

| # | 作業 | 担当 |
|---|------|------|
| 1 | 添付用の参照画像・テンプレートを用意 | 済（`tools/knight-anim/refs/`） |
| 2 | 確認ツールを用意 | 済（`tools/knight-anim/preview.html`） |
| 3 | `hat` のこうげきAを生成 → ツールで確認 → OKが出るまで修正依頼 | ChatGPT → ツールで確認 |
| 4 | `hat` のこうげきB・ミス・マグナムを生成（OKが出たこうげきAを一緒に添付） | 同上 |
| 5 | ツールで書き出し（PNG＋JSON）→ ゲームに組み込み（`hat` のみ） | Claude |
| 6 | 実際に打って速さ・見え方を確認 | ユーザー |
| 7 | 残りの防具を §6.6 の依頼文で「服だけ描き替え」（1防具 = 1会話で4枚） | ChatGPT → ツールで確認 |

### ChatGPT との会話の分け方（1会話で数枚が限度のため）

| 会話 | 生成するもの | 添付する画像 |
|------|------------|------------|
| 1 | hat こうげきA | `ref_hat_448x384.png`、`template_6frames_1536x1024.png` |
| 2 | hat こうげきB | 上の2枚 ＋ OKが出たこうげきA |
| 3 | hat ミス | `ref_hat_448x384.png`、`template_4frames_1536x1024.png`、OKが出たこうげきA |
| 4 | hat マグナム | 会話3と同じ |

- 1会話につき「最初の生成＋修正2回」までを目安に。崩れてきたら新しい会話でやり直す
- 生成画像は `tools/knight-anim/raw/<防具>_<種類>.png`（例: `hat_attackA.png`）に保存する（Git には入れない）

### 生成結果の記録

| シート | 結果 | 1ドット | メモ |
|-------|------|--------|------|
| hat_attackA | OK | 4.8px | 指定より約1.2倍大きいが頭身は参照と同じ。コマ2〜3は腕で顔が一部隠れるが許容。剣の長さはコマ1だけ長い（ツールで固定サイズに置き換えるので問題なし） |
| hat_attackB | OK | 4.8px | こうげきAと同じ大きさ。全コマ顔が見える。下段が約21px下にずれていたがツールで自動補正。剣の角度 -121°→-113°→118°→41°→38°→44° で A からの連続技として自然につながる |
| hat_damage | OK | 5.3px | A/Bより約1.1倍大きい（1ドットを 5.3px にすると待機ポーズと同じ）。目の「><」・汗・よろけが分かりやすい。下段が約24px下にずれていたがツールで自動補正 |
| hat_shoot | OK | 4.8px | 狙う(90°)→反動(60°)→戻り(76°)→戻り(90°)。仮の銃の握りが銃身の下にあるため、向きは銃身の軸から取る（ツール対応済み） |
| helmet_attackA | OK | 4.8px | hat をなぞる方式で成功。剣の角度は hat と同じ（45°/-90°/45°/121°/121°/45°）、大きさも hat と同じ |
| helmet_attackB | OK | 4.8px | 剣の角度は hat と同じ（-121°/-113°/118°/41°/39°/44°）。下段の足元ずれ 21px は自動補正 |
| helmet_damage | OK | 5.3px | 剣の角度は hat とほぼ同じ（72°/71°/78°/73°）。「><」の目・汗・よろけもそのまま。下段の足元ずれ 24px は自動補正 |
| helmet_shoot | OK | 4.8px | 角度は hat と同じ（90°/60°/76°/90°）。→ helmet 4枚をゲームに組み込み済み |
| cape_attackA | OK | 4.8px | 角度は hat と同じ（45°/-90°/45°/121°/121°/45°）。コマ5・6の首元に赤いスカーフの名残が数ドットあるが、ゲームの大きさでは目立たないので許容 |
| cape_attackB | OK | 4.8px | 角度は hat と同じ（-121°/-113°/118°/41°/39°/44°）。「No red scarf」の1行を足したらスカーフの名残は出なかった |
| cape_damage | OK | 5.3px | 角度は hat とほぼ同じ（72°/71°/78°/73°）。表情・汗・よろけもそのまま |
| cape_shoot | 作り直し | 4.8px | 依頼文の誤りで肩の赤いマントが消えていたため、マント版（`*_mantle`）で4枚とも作り直した。最初の版は `raw/cape_*_old.png` |
| cape_attackA_mantle | OK | 4.8px | 肩の赤いマントを指示し直して作り直し。6コマともマントあり、角度は hat と同じ |
| cape_attackB_mantle | OK | 4.8px | 6コマともマントあり、角度は hat と同じ（-121°/-113°/118°/41°/39°/44°） |
| cape_damage_mantle | OK | 5.3px | 4コマともマントあり、角度は hat とほぼ同じ（72°/71°/78°/73°）。表情・汗・よろけもそのまま |
| cape_shoot_mantle | OK | 4.8px | 角度は hat と同じ。→ マント版4枚を `cape_*.png` としてゲームに組み込み済み |
| vest_attackA | OK | 4.8px | キルトのベスト・ボタン・ベルト・明るい袖が参照どおり。角度は hat と同じ |
| vest_attackB | OK | 4.8px | 6コマとも服が参照どおり。角度は hat と同じ（-121°/-113°/118°/41°/39°/44°） |
| vest_damage | OK | 5.3px | 4コマとも服が参照どおり。角度は hat とほぼ同じ（72°/71°/78°/73°）。表情・汗・よろけもそのまま |
| vest_shoot | OK | 4.8px | 角度は hat と同じ（90°/60°/76°/90°）。→ vest 4枚をゲームに組み込み済み |
| robe_attackA | OK | 4.8px | 生成は問題なし。ツールが紫のローブをマゼンタ背景と誤判定して消していたので修正（背景とつながった紫だけ消す・枠線の判定を (150,0,150) 付近に限定）。角度は hat と同じ |
| robe_attackB | OK | 4.8px | コマ2のローブ内に純粋なマゼンタの点が1つあり穴が開いたので、ツールを修正（背景の広がりは外周か大きな塊からだけ）。角度は hat と同じ |
| robe_damage | OK | 5.3px | 4コマともローブが残り、角度は hat とほぼ同じ（72°/71°/78°/73°）。表情・汗・よろけもそのまま |
| robe_shoot | OK | 4.8px | 角度は hat と同じ（90°/60°/76°/90°）。→ robe 4枚をゲームに組み込み済み |
| divine_attackA | OK | 4.8px | 銀の鎧・紫のマント・金の十字が参照どおり。背景に薄いムラ（252,7,251 など）があるが純粋なマゼンタの範囲内で問題なし。角度は hat と同じ |
| divine_attackB | OK | 4.8px | 6コマとも鎧・マント・胴着が参照どおり。角度は hat と同じ（-121°/-113°/118°/41°/39°/44°） |
| divine_damage | OK | 5.3px | 4コマとも鎧・マントが参照どおり。角度は hat とほぼ同じ（72°/71°/78°/73°）。表情・汗・よろけもそのまま |
| divine_shoot | OK | 4.8px | 角度は hat と同じ（90°/60°/76°/90°）。→ divine 4枚をゲームに組み込み済み |
| radiant_attackA | OK | 4.8px | 金の鎧・白いマント・白い前垂れが参照どおり、光の演出なし。角度は hat と同じ |
| radiant_attackB | OK | 4.8px | 6コマとも金の鎧・白いマントが参照どおり。角度は hat と同じ（-121°/-113°/118°/41°/39°/44°） |
| radiant_damage | OK | 5.3px | 4コマとも金の鎧・白いマントが参照どおり。角度は hat とほぼ同じ（72°/71°/78°/73°）。表情・汗・よろけもそのまま |
| radiant_shoot | OK | 4.8px | 角度は hat と同じ（90°/60°/76°/90°）。→ radiant 4枚をゲームに組み込み済み |
| armor_attackA | OK | 4.8px | 鉄の盾が参照と同じ側で体に引き寄せてあり、柄・刃を隠していない。角度は hat と同じ |
| armor_attackB | OK | 4.8px | 盾が柄・刃を隠していない（コマ1・2は柄が盾の左端のすぐ外）。角度は hat と同じ（-121°/-113°/118°/41°/39°/44°） |
| armor_damage | OK | 5.3px | 4コマとも盾・スカーフあり、柄を隠していない。角度は hat とほぼ同じ（72°/71°/78°/73°）。表情・汗・よろけもそのまま |
| armor_shoot | OK | 4.8px | 角度は hat と同じ（90°/60°/76°/90°）。→ armor 4枚をゲームに組み込み済み |
| shield_attackA | OK | 4.8px | 聖なる盾・青いスカーフ・青白の胴着が参照どおり。盾の青や胴着の水色の十字は刃と誤検出されなかった。角度は hat と同じ |
| shield_attackB | OK | 4.8px | 盾が柄・刃を隠していない（コマ1・2は柄が盾の左端のすぐ外）。角度は hat と同じ（-121°/-113°/118°/41°/39°/44°） |
| shield_damage | OK | 5.3px | 4コマとも聖なる盾・青いスカーフ・胴着あり、柄を隠していない。角度は hat とほぼ同じ（72°/71°/78°/73°）。表情・汗・よろけもそのまま |
| shield_shoot | OK | 4.8px | 角度は hat と同じ（90°/60°/76°/90°）。→ shield 4枚をゲームに組み込み済み。これで全9防具そろった |

### 確認ツールの使い方

1. `python3 -m http.server` をリポジトリ直下で起動し、`http://localhost:8000/tools/knight-anim/preview.html` を開く
2. 生成画像を該当する枠へドロップ
3. 赤字の警告（サイズ違い・足元のずれ・仮の剣が見つからない等）を確認
4. `Space` で攻撃（連打で A/B 交互）、`M` でミス、「自動で打つ」で子供の打鍵を再現
5. 「スロー」でコマごとの動きを確認。必要ならコマごとに「ずらし」で位置を微調整
   - 大きさはシートごとに「生成画像の1ドット」で合わせる（コマ一覧に薄く重なる待機ポーズと、戻りのコマの兜の大きさが同じになる値）
6. OKなら「書き出し」

### OK の判断基準

- キャラが参照画像と同じ顔・色・頭身に見える（ゲームと同じ大きさで違和感がない）
- 6コマ（4コマ）が枠の中に収まり、足元がそろっている（ツールの警告が出ていない）
- 仮の剣が全コマで検出され、本物の武器に差し替えたときに手と剣がずれない
- 連打したときに A → B が自然につながる

## 6. ChatGPT への依頼文

画像生成は英語の指示のほうが正確に通るため英語で書く。添付画像の順番は依頼文の「image 1 / image 2 …」に合わせる。

### 6.1 共通の指定（すべての依頼文の末尾に付ける）

```
STRICT SIZE AND FORMAT RULES
- Output ONE image, exactly 1536 x 1024 pixels (landscape).
- Pixel art on a 4x grid: every art pixel is a solid 4 x 4 pixel block. Hard edges.
  No anti-aliasing, no blur, no gradients between blocks, no motion blur, no smear effects.
- Use the frame cells from the template image. Each cell is 448 x 384 pixels.
  Draw exactly one knight per cell, fully inside its cell. Only the sword may stick out.
- Draw the knight at EXACTLY the same scale as the character reference:
  standing height 304 pixels from boot soles to the tip of the plume (about 232 pixels wide).
  Do not shrink or enlarge him between frames.
- In every frame the boot soles rest on the baseline: 368 pixels below the top of the cell
  (16 pixels above the cell bottom). Bent knees and lunges still keep the feet on this line.
- In the standing pose his body center is about 176 pixels from the left edge of the cell.
  He faces RIGHT. Leave empty space on the right side of the cell for lunging forward.
- Background: one flat solid magenta color #FF00FF everywhere, including between cells.
  No transparency, no ground, no shadow, no dust, no speed lines, no effects, no text.
- The purple cell outlines, baseline lines and numbers in the template are layout guides only.
  Do NOT draw them in the output.
- Character must stay identical to the character reference in every frame:
  same helmet with red plume, dark visor with two glowing yellow eyes, same outfit,
  same colors, same proportions, same outline style and pixel density.
```

### 6.1b 会話2以降の共通指定（OKが出たシートを image 3 として添付するとき）

会話1の結果、ChatGPT はキャラを指定より約1.2倍大きく描いた（確認ツールの「生成画像の1ドット」= 4.8px で待機ポーズと同じ大きさになる）。
会話2以降は、§6.1 の大きさの行を次の2行に置き換え、OKが出たシートと同じ大きさにそろえさせる（大きさの補正はツール側で行う）。

```
- Draw the knight at EXACTLY the same scale as the approved animation in image 3
  (same helmet size, same body size). Do not shrink or enlarge him between frames.
```

### 6.2 こうげきA（会話1）

添付: image 1 = `ref_hat_448x384.png`、image 2 = `template_6frames_1536x1024.png`

```
Image 1 is the character reference: a small chibi knight in pixel art.
Image 2 is the layout template with 6 frame cells (3 columns x 2 rows),
read left-to-right, top-to-bottom: frame 1 to frame 6.

Draw a 6-frame SWORD ATTACK animation of this knight: a big full-body overhead slash.
Side view, facing right.

He holds a PLACEHOLDER SWORD instead of a real sword:
- blade: a plain straight blade filled with ONE flat pure cyan color #00FFFF,
  about 180 px long and 24 px wide, no shading, no outline, no shine
- handle and crossguard: ONE flat pure green color #00FF00, about 40 px long
- his fist grips the green handle; some green stays visible on both sides of the fist
- keep exactly these two flat colors, they are used for automatic detection

Frame 1 - Ready: knees bent, weight low, sword held in front of the chest pointing up-forward.
Frame 2 - Wind-up: torso leans back, both arms lift the sword high behind his head,
          blade pointing backward.
Frame 3 - Step-in: front foot steps far forward, whole body lunges forward,
          sword starts to swing down above his head.
Frame 4 - Impact: full-body slash finished, arms stretched forward and down,
          blade pointing forward-down. Strongest, most dynamic pose.
Frame 5 - Follow-through: holds the finished slash pose, leaning slightly forward.
Frame 6 - Recover: relaxing back toward the standing pose of image 1, sword in front.

Make the motion big and readable for young children: clear silhouettes,
strong weight shift from back foot to front foot.
```

（この後に §6.1 を付ける）

### 6.3 こうげきB（会話2）

添付: image 1 = `ref_hat_448x384.png`、image 2 = `template_6frames_1536x1024.png`、image 3 = OKが出たこうげきA

```
Image 1 is the character reference. Image 2 is the layout template with 6 frame cells.
Image 3 is the approved first attack (overhead slash) of the same knight.
Match image 3 exactly in size, position, pixel style and the placeholder sword.

Draw a 6-frame RETURN SLASH animation: a rising diagonal slash from low-back to high-front.
It is played right after the attack in image 3 as a combo. Side view, facing right.

Use the same PLACEHOLDER SWORD as image 3:
blade flat cyan #00FFFF (about 180 x 24 px), handle and crossguard flat green #00FF00
(about 40 px). Fist grips the green handle. Only these two flat colors on the sword.

Frame 1 - Ready: sword lowered behind him, blade pointing back and down, hips twisted.
Frame 2 - Coil: body twists further back, knees bent, tip of the blade near the ground behind.
Frame 3 - Step-in: front foot steps forward, sword starts to swing up from below.
Frame 4 - Impact: rising slash finished, arms stretched forward and up,
          blade pointing forward-up diagonally. Strongest, most dynamic pose.
Frame 5 - Follow-through: holds the sword high in front, chest open.
Frame 6 - Recover: lowering the sword back toward the standing pose of image 1.
```

（この後に §6.1 を付ける）

### 6.4 ミス（会話3）

添付: image 1 = `ref_hat_448x384.png`、image 2 = `template_4frames_1536x1024.png`、image 3 = OKが出たこうげきA

```
Image 1 is the character reference. Image 2 is the layout template with 4 frame cells
(2 columns x 2 rows), read left-to-right, top-to-bottom: frame 1 to frame 4.
Image 3 is an approved animation of the same knight: match its size, pixel style
and the placeholder sword exactly.

Draw a 4-frame HURT animation: the knight gets bonked and says "ouch!".
It must be comical and cute, NOT scary or violent. This is a typing game for young children.
Side view, facing right (the hit comes from the right).

He keeps holding the same PLACEHOLDER SWORD loosely in his hand:
blade flat cyan #00FFFF, handle and crossguard flat green #00FF00, only these two flat colors.

Frame 1 - Hit: head snaps back, body jolts backward, his two glowing eyes become ">" "<"
          squeezed shut shapes.
Frame 2 - Stagger: half a step backward, one foot slightly lifted, arms flail a little,
          two small sweat drops next to the helmet.
Frame 3 - Hold on: leaning forward, knees bent, bracing himself, eyes still squeezed.
Frame 4 - Recover: straightening up toward the standing pose of image 1, eyes back to normal.

The sweat drops are the only extra element allowed (small, light blue, pixel art).
```

（この後に §6.1 を付ける。「only the sword may stick out」はそのままでよい）

### 6.5 マグナム（会話4）

添付: 会話3と同じ

```
Image 1 is the character reference. Image 2 is the layout template with 4 frame cells
(2 columns x 2 rows). Image 3 is an approved animation of the same knight:
match its size and pixel style exactly.

Draw a 4-frame SHOOTING animation: the knight fires a toy ray gun with one hand.
Side view, facing right. Fun and cartoonish.

Instead of a real gun he holds a PLACEHOLDER GUN, a simple pistol silhouette:
- barrel: one flat pure cyan color #00FFFF, about 100 px long and 28 px tall, pointing forward
- grip: one flat pure green color #00FF00, about 40 px, held in his fist
- no other details, no shading, only these two flat colors
- do NOT draw a muzzle flash, bullets or any effect

Frame 1 - Aim: arm stretched straight forward, gun level, feet planted, body steady.
Frame 2 - Fire: recoil kicks the arm up about 30 degrees, upper body leans back a little.
Frame 3 - Settle: arm coming back down, body returning upright.
Frame 4 - Recover: relaxing back toward the standing pose of image 1.
```

（この後に §6.1 を付ける）

### 6.6 残りの防具（「服だけ描き替え」）

hat の生成画像（`tools/knight-anim/raw/hat_*.png`）をなぞって服だけ替えてもらう。
ポーズ・位置・大きさ・仮の剣が hat と同じになるので、確認ツールの「生成画像の1ドット」も hat と同じ値（A/B/マグナム 4.8、ミス 5.3）が使える。

**会話の分け方**: 1防具 = 1会話で4枚。依頼文は4枚とも同じで、添付する image 2 だけ替える。

| 順 | 添付 image 2 | 保存名 |
|---|------------|-------|
| 1 | `raw/hat_attackA.png` | `raw/<防具>_attackA.png` |
| 2 | `raw/hat_attackB.png` | `raw/<防具>_attackB.png` |
| 3 | `raw/hat_damage.png` | `raw/<防具>_damage.png` |
| 4 | `raw/hat_shoot.png` | `raw/<防具>_shoot.png` |

image 1 はどの回も `refs/ref_<防具>_448x384.png`（毎回添付し直す）。

**進める順番**（崩れにくい順）: helmet → cape → vest → robe → divine → radiant → armor → shield

**依頼文**（`<防具>` `<動き>` を置き換え、`<OUTFIT>` `<REMOVE>` を下の表の英文に置き換える。ChatGPT が play-keyboard 配下を読めるので、画像はパスで指定する）

```
I am making sprite sheets for a pixel-art game. Use these two images:
Image 1: tools/knight-anim/refs/ref_<防具>_448x384.png
  = character reference of the knight in a new outfit.
Image 2: tools/knight-anim/raw/hat_<動き>.png
  = an approved animation sheet of the SAME knight in his old outfit (traveler clothes).

TASK: Redraw image 2 with ONLY the outfit changed to match image 1.

KEEP EXACTLY THE SAME AS IMAGE 2
- Output size exactly 1536 x 1024 pixels (landscape). One image.
- The position of every knight, every pose, the body size and the helmet size.
  Trace over image 2. Do not move, shrink or enlarge any frame.
- The boot soles at exactly the same height as in image 2 in every frame.
- The placeholder sword: blade one flat cyan #00FFFF, handle one flat green #00FF00,
  at the same position and angle. Do not draw a real sword or gun.
  Nothing may cover the green handle or the cyan blade.
- The helmet with red plume, the dark visor with two glowing yellow eyes,
  and the expression of each frame (squinting eyes, sweat drops if present).
- One flat solid magenta #FF00FF background everywhere.
  No ground, no shadow, no dust, no speed lines, no effects, no text, no guide lines.

CHANGE TO MATCH IMAGE 1
- Everything worn below the helmet: <OUTFIT>
- Remove anything from image 2 that image 1 does not have. <REMOVE>

STYLE
- Pixel art with the same pixel size and outline style as image 2.
  Hard edges, no anti-aliasing, no blur, no motion blur, no smear effects.
```

| 防具 | `<OUTFIT>` | `<REMOVE>` |
|-----|-----------|-----------|
| helmet（きのよろい） | `a brown leather-and-wood armored tunic with shoulder pads and a belt, olive green trousers and brown boots.` | `No backpack, no bag, no red scarf.` |
| cape（くさりかたびら） | `a gray chain mail shirt with a brown leather belt, brown trousers and brown boots, and a short red cloth mantle over both shoulders (as in image 1). The red mantle stays on the shoulders in every frame.` | `No backpack, no bag.` |
| vest（ぼうだんチョッキ） | `a dark gray padded quilted vest with a brown belt over a light shirt, dark trousers and brown boots.` | `No backpack, no bag, no red scarf.` |
| robe（まほうのローブ） | `a long purple mage robe with gold trim, a small red gem brooch at the collar, a gold star emblem on the chest and a wide hood collar. The robe hem flows with the motion but stays inside the cell.` | `No backpack, no bag, no red scarf.` |
| divine（しんせいのよろい） | `silver plate armor with gold trim and big shoulder plates, a purple tabard with a gold cross, and a short purple cape. The cape flows with the motion but stays inside the cell.` | `No backpack, no bag, no red scarf.` |
| radiant（ひかりのよろい） | `shining gold plate armor with big shoulder plates, a white cape and a white tabard. No glow effects or light rays. The cape flows with the motion but stays inside the cell.` | `No backpack, no bag, no red scarf.` |
| armor（てつのたて） | `the same traveler clothes and the same red scarf as image 2, PLUS the gray iron kite shield from image 1 strapped to his arm on the same side as in image 1. The shield stays close to his body and moves with that arm. It must never cover the green handle or the cyan blade.` | `No backpack.` |
| shield（せいなるたて） | `a blue scarf, a blue and white tabard with a brown belt, PLUS the gold-trimmed blue holy shield with a white cross from image 1, strapped to his arm on the same side as in image 1. The shield stays close to his body and moves with that arm. It must never cover the green handle or the cyan blade.` | `No backpack, no bag, no red scarf.` |

- `<OUTFIT>` を書く前に必ず参照画像を拡大して小物（スカーフ・マント・ブローチ等）を確認する。cape は肩の赤いマントを見落として「No red scarf」と指示したため、こうげきB以降でマントが消えた

### 6.7 うまくいかなかったときの修正依頼

| 症状 | 修正依頼（同じ会話で送る） |
|------|------------------------|
| キャラが大きすぎる・小さすぎる | `The knight is the wrong size. Redraw all frames with the knight exactly 304 px tall when standing, the same scale as image 1. Keep the poses.` |
| 枠からはみ出す・枠の位置がずれる | `Some frames are outside their cells. Keep each knight fully inside its 448 x 384 cell at the positions of the template, boot soles on the baseline 368 px below the cell top.` |
| 本物の剣を描いた・剣に模様がある | `Replace the sword with the placeholder: blade one flat cyan #00FFFF, handle one flat green #00FF00, no shading and no details. Keep everything else.` |
| 背景が透明・グラデーション・地面がある | `The background must be one flat magenta #FF00FF everywhere. Remove the ground, shadows and any effects. Keep the knight unchanged.` |
| 枠線や番号を描き込んだ | `Remove the purple guide lines and numbers. Only the knights on a flat #FF00FF background.` |
| 顔・色・頭身が変わった | `The knight must look identical to image 1 (helmet with red plume, dark visor with two glowing yellow eyes, same outfit and colors, same proportions). Redraw with the same poses.` |
| ぼやけている・ドットが細かすぎる | `Make it crisp pixel art on a 4 px grid: every art pixel is a solid 4 x 4 block, no anti-aliasing, no blur.` |
| 動きが小さい | `Make the motion much bigger: deeper wind-up, longer forward step, stronger lean. Keep size and positions.` |

## 7. ゲームへの組み込み

### ファイル

| ファイル | 中身 |
|---------|------|
| `src/art/knight/anim/<防具>_<動き>.png` | 112×96 のコマを横に並べた透過PNG（`attackA` `attackB` `damage` `shoot`） |
| `src/data/knight-anim.json` | コマごとの表示時間 `ms` と、武器の握りの位置 `x, y`（コマ内の論理px）・角度 `angle`（真上0°・時計回り）。防具ごとに `armors.<防具>` に置く |
| `src/js/components/LittleKnight.js` | コマ送りの再生、武器の重ね合わせ、連続攻撃・ミスの制御 |

### 手順（防具を追加するとき）

1. `python3 -m http.server` をリポジトリ直下で起動し、`tools/knight-anim/preview.html` で4シートを読み込む（§5 の artPx を各スロットに入れる）
2. 「書き出す」で PNG 4枚と `<防具>_anim.json` を保存
3. PNG を `src/art/knight/anim/` に置き、JSON の各動きを `knight-anim.json` の `armors.<防具>` に `{ms, frames:[{x,y,angle}]}` の形で追加する（`grip.x`→`x`、`grip.y`→`y`）

### 動きのルール

- コマ送りになるのはバトル・エンドレスの「攻撃」「ミス」だけ。他の画面・待機・喜びは今までの1枚絵のまま
- 0.5秒以内に次の攻撃が来たら A → B → A … と交互（マグナムは常に「撃つ」）
- ミスの動きの途中で正しいキーを打ったら、すぐ待機に戻す
- 敵を倒したときの喜びは、攻撃の振り抜きが終わってから始める
- `knight-anim.json` に絵がない防具、OSの「視差効果を減らす」がオンのときは、今までの CSS の動きのまま
- 武器の大きさは一定（剣は高さ50px・握り85%、マグナムは幅36px・握り(23%,78%)）。待機時の `.knight-blade` と同じ大きさになる
