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

## 遊ぶ・書き出す
1. Unity 6000.6.12f1 でこのフォルダを開き、`Assets/Scenes/Island.unity` を再生する。
2. Mac用のアプリは、`Unity -batchmode -quit -projectPath <このフォルダ> -executeMethod Build.Mac` で `Build/AtelierIsland.app` にできる（約550MB。`../AtelierIsland` の台帳、絵、曲を中へ写す）。

操作: 左スティック・WASD 歩く / A・E 決める / B・Esc もどる / X・Space 見くらべる、外の飾りつけ / Y・Tab 手帳 / LB・RB 頁

## 画面の確かめ
アプリに次を付けて起動すると、人と同じ操作で自動で遊び、画面の写真と `result.txt` を残す。記録は出力先の `save` に置き、ふだんの記録には触れない。
|付けるもの|確かめること|
|---|---|
|`-autoplay <出力先>`|最初の一日（購入、鑑定、展示、来訪、翌日の絵葉書）|
|`-autoplay <出力先> -tour museum,abroad,painting,sculpture,musichall`|部屋と全部の画面。`save` に記録が必要|
|`-autoplay <出力先> -story 2 -until 11 -at <記録の時刻ms>`|物語。`save` にその章の記録が必要|

短くしているのは、歩く道のりと、日が変わるのを待つ時間だけ。
