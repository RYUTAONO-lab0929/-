# 名画と模写の組を足す

一つの担当ファイル（`d.py` から `h.py`）が6作品を持ち、各作品に模写を5点（難度1・2・3・4・5を一点ずつ）付ける。道具は `set_kit.py`。模写の約束と言葉の決まりは `../hard/README.md` と同じ（hints の一つめだけは `hint` に一度書けば、全部に入る）。

難度1は離れて見ても分かる大きな差（長いほうが画面の10〜40%、面積20%まで）、難度2は8〜24%で面積5%まで、難度3は5〜14%、難度4は3.5〜10%、難度5は2〜6.5%。五点は、画面の別々の場所にする。

```python
from set_kit import *
WORKS = [dict(
 id='artist-short-title', key='nga-1991.67.1', crop=None,   # crop は元画像の画素。余白、額、撮影の台紙を外して、絵だけにする
 titles={'ja': '', 'original': ''}, artist={'ja': '', 'original': '', 'aliases': ['不明'], 'born': 1853, 'died': 1890, 'country': 'オランダ'},
 date={'text': '1890年', 'from': 1890, 'to': 1890, 'certainty': '館の記録による'}, medium='油彩', technique='', support='カンヴァス', movement='',
 dimensions={'h': 71.0, 'w': 90.0, 'd': '不明', 'unit': 'cm'}, signature='なし', place='', hitokoto='',
 highlights=[('見出し', '説明。', (x, y, w, h)), ...],       # 3つ。四角は出品画像の画素
 detail={'composition': '', 'color': '', 'iconography': '', 'history': '', 'provenance': '', 'exhibitions': '不明', 'conservation': '不明', 'comparisons': '不明', 'bibliography': ''},
 tags=['5つ以上'], hue='緑', motifs=['flower'], hint='1890年、…の絵です。…',
 original=dict(visual='', altClue='', explanation='', hints=['…を見てみましょう。', '…を、館の画像と比べてみましょう。']),
 edits=[dict(key='rose-gone', difficulty=3, edit=lambda img: clone(img, oval(img, 100, 100, 30, 20), (60, 0)), visual='', altClue='', explanation='', hints=['…を見てみましょう。', '…を、館の画像と比べてみましょう。'])],
)]
if __name__ == '__main__': main(WORKS, 'd')
```

- 文は、館の記録（`rec/<key>.json`）と、画像に見えることだけから書く、独自のやさしい日本語。記録の英文を長く訳し写さない。確かめられない項目は「不明」。
- `hue` は 黄 緑 青 黒 赤 茶 桃 橙 金 紫 白 のどれか。`motifs` は `data/tastes.json` の `motifs` の英語名から、絵に見えるものを1〜5つ。
- 画家の生没年が分からない時は、`born` `died` に '不明' を入れる。作品名の `ja` は、日本で通っている題があればそれを使う。
