# STATUS

M1（最初の10〜15分）のブラウザ3D試遊版。港で額を見くらべて買う → ペルネの鑑定 → 一枚展 → リュミの来訪 → 翌日の絵葉書 → 再開、まで遊べる。

## 遊びかた
`cd AtelierIsland && node tools/play.mjs`（Node.js と Chrome が必要。追加の導入は不要）

Xbox: 左スティック 歩く / A 決める / B もどる / X 見くらべる / Y 手帳 / LT・RT 拡大縮小 / メニュー 設定

## 状態
|ID|範囲|状態|
|---|---|---|
|M1-00|docs/CONTRACT.md|完了|
|M1-01|src/core|完了|
|M1-02|名画3点、鑑定問題11種（原画3・改変8）|完了|
|M1-03|src/world、data/island.json|完了|
|M1-04|src/cast|完了|
|M1-05|src/audio、Suno 31曲|完了（深夜3時と water-lilies は仮の合成音）|
|M1-06|src/ui|完了|
|M1-07|src/main.js 統合|完了|
|M1-08|独立レビュー12件の修正|完了。人による初見の試遊は未実施|

## 検査（2026-12-22、MacBook Air M2 / Chrome）
- `node --test tests/*/*.test.mjs`: 173件合格
- `tests/e2e/playthrough.mjs`: 仮想コントローラーだけの通しプレイ。真作・模写の両ルート合格
- `tests/e2e/recovery.mjs`: 保存失敗、途中終了、抜き差し、二つの窓の6項目合格
- e2e は開発専用。環境変数 `ATELIER_PW` に playwright-core の index.mjs を指定する

## 未確認
- 実物の Xbox コントローラー、Mac mini、4K、Chrome 以外のブラウザ
- 耳での試聴（曲の印象、くり返しのつなぎ目、声の混入）。テンポと調は推定値
- 初めての人による試遊
- 公開前に、Met と NGA の利用条件ページを人が開いて再確認すること

## つぎ
深夜3時の曲、ミモザ・グラノ・ノクタ、島のほかの場所（issue #10）
