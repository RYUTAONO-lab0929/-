# 島の見た目の書き出し（開発専用）

ブラウザ版（`AtelierIsland/src/world`、人物）をそのまま動かし、できあがった形を `Assets/StreamingAssets/world/` へ書き出す道具です。ゲームには入りません。形や色を直す時は、ブラウザ版を直してから書き出し直します。

## 使い方

`playwright-core` と Google Chrome が必要です。`ATELIER_PW` に playwright-core の `index.mjs` の場所を入れます。

```sh
node export.mjs                 # 書き出し（20秒ほど）
node verify.mjs 出力先 [場面…]   # 元の画面(-a)と、書き出しだけで描き直した画面(-b)を並べる(-ab)。数字の答えも書く
dotnet run --project check -- 出力先 ../../Assets/StreamingAssets/world   # C#の決まりと光を、その答えと突き合わせる
Unity -batchmode -quit -projectPath AtelierIslandUnity -executeMethod WorldShots.Run -world-in 出力先 -world-out 写真の出力先   # Unityの画面と元の画面を並べる(-au)
```

- 場面を選んで `verify.mjs` を動かすと、`states.json` はその場面だけになります。`WorldShots` は `states.json` にある場面だけを写します。
- `export.mjs` が使う画面は `page.html` と `page.js`、詰め方は `pack.js`、描き直しは `viewer.html` と `viewer.js`（元のコードは使わない）です。

## 座標

書き出しはすべてブラウザ版と同じで、x が右、y が上、z が手前です。Unity の向きへ直す所は `Assets/Scripts/World/GameSpace.cs` と `Assets/Shaders/AtelierUnity.cginc` の `toGame` だけです。

## ファイル

- `shared.json`、`env.bin`、`tex/`: 共通の絵と、照り返しの表（半精度4成分。先に周りの明るさ、`dfgOffset` から反射の割合）
- `outdoor` `gallery` `museum` `abroad` `painting`: 場所。`.json` に材料・部品・決まり、`.bin` に形
- `cast-名前`: 人物

場所の JSON:

- `materials`: 色、粗さ、使う絵の番号、`shader`（描き方）、`key`（特別な扱い）、`side`（0表 1裏 2両面）、`cast`（影を落とす）
- `nodes`: 部品。`mesh` と `mat` の番号、`when`（見える条件）、`group`（動く物や、飾りの型）、`points`（点の集まり）
- `instances`: 草木など、同じ形をたくさん並べる物。`near` と `far` は見える距離。置き方は `.bin` の `instOffset` から、一つにつき `f32` 15個（3行4列の行列、色3つ）
- `when`: 解放の名前、`lv1`〜`lv3`（美術館の評判）、`fest`（芸術祭）。`+名前` は「ある時」、`-名前` は「ない時」、空白は「かつ」、`|` は「または」
- `solids`、`terrain`、`lamps`、`skyKeys`、`spots`、`interactables`、`gather`、`fishing`: 当たり判定、地面の高さ、灯り、空の色、立つ所、調べる点。`raw` は元の一件をそのままの文字で持つ
- 部屋には `size`、`exit`、`camera` など。`painting` には `viewCamera`、`rings`、`gate`

## バイト列

`.bin` は、4バイトの境目にそろえた配列を並べただけです。数は小さい桁が先です。`meshes` の一件に、頂点の数 `verts`、面の番号の数 `idx`、その場所 `ioff`（`wide` なら u32、ちがえば u16）、`streams` があります。

`streams` の `name`:

- `pos` 位置、`nor` 向き、`uv`、`aw` 水の印、`fx` 特別な面の数
- `col` 色と揺れ。色は `(値/255)^2 × 1.4`、四つ目は揺れで、`値/255 × 3`
- 人物だけ `mat` 材質、`ex` 毛など、`si` 骨の番号、`sw` 骨の重さ（255で1）

`type`:

- `u16`: `min + 値/65535 × ext`
- `oct`: 向きを正八面体に開いた i16 二つ（32767で1）
- `f32`、`u8`: そのまま

人物の動き `clips` は、`off` から u16 が並びます。`tracks` の `at` は何番目からか、`kind` は 0位置 1回り 2大きさ、値は `lo + 値/65535 × ext` です。動かない成分は書きません（位置は骨の初めの所、回りはなし、大きさは1）。歩きの `phase` は一周を0〜1で持ち、`freq` は一秒に何周するかです。
