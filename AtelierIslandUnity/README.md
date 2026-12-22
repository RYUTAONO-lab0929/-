# みんなの アトリエじま（Unity版）

Unity 6000.6.12f1。ブラウザ版 `../AtelierIsland` と同じ台帳（data）と規則を使う。

## 決まり
- 規則は `Assets/Scripts/Core`（名前空間 `Atelier.Core`）。UnityEngine を参照しない。JavaScript 版 `src/core` と、同じ入力に同じ結果を返す。
- 状態と台帳は JSON の木で持つ。外部の JSON 部品は使わない。保存の形はブラウザ版の schemaVersion 2 と同じで、互いに読める。
- 島と部屋の形は、ブラウザ版から書き出した `Assets/StreamingAssets/world` を読む。Unity 側では手で直さない。
- 画面と操作は `Assets/Scripts/Game`、書き出した形の読み込みは `Assets/Scripts/World`。
- 個人の名前、メール、端末の絶対パスを書かない。
- 一つのファイルを 95MB 以下にする。

## 規則の確かめ
`Tools/CoreCheck` を、Unity に入っている dotnet で動かす。JavaScript 版が書き出した操作の記録を再生し、一手ごとの結果を比べる。
