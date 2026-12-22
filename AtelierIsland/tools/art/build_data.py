#!/usr/bin/env python3
"""台帳の文章と、make_variants.py の記録(made.json)から data/artworks.json と data/variants.json を書く。

使い方: python tools/art/build_data.py <作業フォルダ>
文章は出典の事実をもとにした独自の日本語。確かめられない項目は「不明」。
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DAY = '2026-12-22'
MET = 'https://www.metmuseum.org/art/collection/search/'
API = 'https://collectionapi.metmuseum.org/public/collection/v1/objects/'
NGA = 'https://www.nga.gov/artworks/74796-japanese-footbridge'
NGA_DATA = 'https://github.com/NationalGalleryOfArt/opendata/blob/main/data/objects.csv'
VIA = '（本文は検索索引に載った館の文で確認）'


def src(label, url):
    return {'label': label, 'url': url, 'checkedOn': DAY}


def box(w, h, x0, y0, x1, y1):
    return {'x': round(x0 / w, 4), 'y': round(y0 / h, 4), 'w': round((x1 - x0) / w, 4), 'h': round((y1 - y0) / h, 4)}


MET_RIGHTS = dict(status='CC0', url='https://www.metmuseum.org/policies/image-resources', modifiable=True, shippable=True, checkedOn=DAY)

ART = {
 'gogh': dict(
  id='gogh-straw-hat', museum='メトロポリタン美術館', accession='67.187.70a',
  titles={'ja': '麦わら帽子の自画像', 'original': 'Self-Portrait with a Straw Hat (obverse: The Potato Peeler)'},
  artist={'ja': 'フィンセント・ファン・ゴッホ', 'original': 'Vincent van Gogh', 'aliases': ['不明'], 'born': 1853, 'died': 1890, 'country': 'オランダ'},
  date={'text': '1887年', 'from': 1887, 'to': 1887, 'certainty': '館の記録による'},
  medium='油彩', technique='短い筆の線を、色を混ぜきらずに並べて描く', support='カンヴァス', movement='ポスト印象派',
  dimensions={'h': 40.6, 'w': 31.8, 'd': '不明', 'unit': 'cm'}, signature='不明', place='フランス、パリ',
  hitokoto='黄色い帽子の下から、画家がこちらをじっと見ています。',
  highlights=[
   dict(title='山の高い麦わら帽子', text='帽子の山は画面の上のほうまで高く盛り上がり、広いつばは左右の端近くまで届きます。黄色い線の向きをたどると、丸みが分かります。', region=box(1125, 1400, 20, 90, 1110, 700)),
   dict(title='こちらを向くまなざし', text='緑と青の線を重ねた瞳です。左右の瞳が白目のどのあたりにあるか、近づいて見てみましょう。', region=box(1125, 1400, 340, 520, 660, 600)),
   dict(title='流れるような背景', text='赤茶、灰色、水色の短い線が、頭のまわりをめぐるように並びます。下地の茶色も、すきまからのぞいています。', region=box(1125, 1400, 20, 560, 340, 900))],
  detail=dict(
   composition='胸から上を縦長の画面いっぱいに描く。帽子の広いつばが横に伸び、上着の襟と斜めの線が顔へ目を導く。',
   color='帽子とひげの黄やだいだいに、上着と背景の青や紫が向き合う。館は、新印象派の技法と色彩の理論への関心がうかがえると紹介している。',
   iconography='麦わら帽子をかぶった画家自身の像。身ぶりや持ち物の意味についての館の説明は未確認で、不明。',
   history='パリにいた1886年から1888年の間に、二十点を超える自画像を描いた。モデルを雇うお金がなく、鏡に映る自分を描いたと館は伝えている。この作品は1887年の夏、以前に描いた農民の習作の裏に描かれた。',
   provenance='1967年、アデレード・ミルトン・デ・グルートの遺贈により収蔵。それより前の来歴は不明。', exhibitions='不明', conservation='不明',
   comparisons='同じカンヴァスのもう一方の面に《じゃがいもの皮をむく人》（1885年、67.187.70b）がある。', bibliography='不明'),
  sources=[src('Met Collection API 436532（作品名、年、寸法、館番号、公開区分、画像の所在）', API + '436532'),
           src('Met 作品ページ：パリ時代の自画像、技法' + VIA, MET + '436532'),
           src('Met Heilbrunn Timeline：1887年夏、裏面の習作' + VIA, 'https://metmuseum.org/toah/hd/gogh/ho_67.187.70a.htm'),
           src('Met Collection API 438722（裏面の作品）', API + '438722'),
           src('Met 画像とデータの利用方針：CC0' + VIA, 'https://www.metmuseum.org/policies/image-resources')],
  rights={**MET_RIGHTS, 'credit': 'The Metropolitan Museum of Art, New York. Bequest of Miss Adelaide Milton de Groot (1876-1967), 1967'},
  sourceUrl='https://images.metmuseum.org/CRDImages/ep/original/DT1502_cropped2.jpg',
  tags=['麦わら帽子', '黄色い帽子', '自画像', '緑の瞳', '赤いひげ', '青い上着', '短い筆の線'], hue='黄',
  picks=[(700, 220), (560, 860), (1000, 1200), (900, 860), (640, 1010), (150, 250)]),
 'monet': dict(
  id='monet-footbridge', museum='ワシントン・ナショナル・ギャラリー', accession='1992.9.1',
  titles={'ja': '日本の歩道橋', 'original': 'The Japanese Footbridge'},
  artist={'ja': 'クロード・モネ', 'original': 'Claude Monet', 'aliases': ['不明'], 'born': 1840, 'died': 1926, 'country': 'フランス'},
  date={'text': '1899年', 'from': 1899, 'to': 1899, 'certainty': '館の記録と、画面の年記による'},
  medium='油彩', technique='小さな筆あとを重ね、水面と草むらを描き分ける', support='カンヴァス', movement='印象派',
  dimensions={'h': 81.3, 'w': 101.6, 'd': '不明', 'unit': 'cm'}, signature='右下に「Claude Monet / 99」', place='フランス、ジヴェルニー',
  hitokoto='青緑の橋が、睡蓮の池の上にゆったりと弧を描いています。',
  highlights=[
   dict(title='上の端に届きそうな橋', text='橋のいちばん高いところは、画面の上の端のすぐ下にあります。残ったわずかな緑が、橋の高さを感じさせます。', region=box(1400, 1128, 380, 0, 1150, 130)),
   dict(title='奥へ続く睡蓮', text='花と葉の帯が、横に折れながら奥へ重なります。手前の花は大きく、遠くの花は小さな点で描かれています。', region=box(1400, 1128, 170, 440, 1220, 960)),
   dict(title='水にうつる緑', text='葉のない水面には、岸の草や木の緑が縦の筆あとでうつっています。水そのものより、うつった景色が水を見せています。', region=box(1400, 1128, 380, 640, 1200, 730))],
  detail=dict(
   composition='浅い弧の橋が画面を横切り、両端は画面の外へ続く。頂点は上の端のすぐ下に置かれ、睡蓮の帯が視線を奥へ運ぶ。',
   color='橋の青緑と紫の影、草木の緑、睡蓮の桃色と淡い黄が響き合う。',
   iconography='モネが自ら形づくったジヴェルニーの水の庭。橋、池、睡蓮や草木の植え込みまで、画家の計画によると館は紹介している。',
   history='1899年、モネは橋と水の庭を同じ場所から見て12点を描いた。この作品はその一つと館は紹介している。',
   provenance='1900年1月に画家からデュラン＝リュエル画廊が購入。1920年にピッツバーグのカーネギー・インスティテュート、1953年にニューヨークのサム・サルツへ渡り、ロサンゼルスのヘンリー・T・マッド、妻のヴィクトリア・ネベカー・コバリーを経て、1992年に館へ贈られた。',
   exhibitions='1900年 デュラン＝リュエル画廊（パリ）、1905年 グラフトン・ギャラリーズ（ロンドン）、1999年 京都市美術館と東京都美術館、2011年 国立新美術館と京都市美術館ほか、2019年 サンフランシスコとフォートワース。館の記録からの抜粋。',
   conservation='不明',
   comparisons='同じ1899年の《睡蓮の池にかかる橋》（メトロポリタン美術館、29.100.113）も橋と池を描く。よく似た構図でも、それぞれがモネの作品。',
   bibliography='Daniel Wildenstein, Claude Monet: Biographie et catalogue raisonné, no. 1517。John Oliver Hand, National Gallery of Art: Master Paintings from the Collection, 2004, no. 321。'),
  sources=[src('NGA Open Data objects.csv 74796（年、寸法、署名、来歴、館番号）', NGA_DATA),
           src('NGA Open Data objects_text_entries.csv（展覧会歴、文献）', 'https://github.com/NationalGalleryOfArt/opendata/blob/main/data/objects_text_entries.csv'),
           src('NGA Open Data published_images.csv（この画像は openaccess=1、IIIFの所在、画面の説明）', 'https://github.com/NationalGalleryOfArt/opendata/blob/main/data/published_images.csv'),
           src('NGA Data Dictionary（openaccess=1 は利用制限のない公開画像という定義）', 'https://github.com/NationalGalleryOfArt/opendata/blob/main/documentation/Data%20Dictionary.txt'),
           src('NGA 作品ページ：12点の連作、庭の計画' + VIA, NGA),
           src('NGA 画像の公開方針：CC0' + VIA, 'https://www.nga.gov/artworks/free-images-and-open-access'),
           src('Met Collection API 437127（比較作品と、画家の生没年）', API + '437127')],
  rights=dict(status='CC0', url='https://www.nga.gov/artworks/free-images-and-open-access',
              credit='Courtesy National Gallery of Art, Washington. Gift of Victoria Nebeker Coberly, in memory of her son John W. Mudd, and Walter H. and Leonore Annenberg',
              modifiable=True, shippable=True, checkedOn=DAY),
  sourceUrl='https://api.nga.gov/iiif/0b9cefb5-1ee4-401a-8154-8d4039191a28/full/3712,/0/default.jpg',
  tags=['太鼓橋', '青緑の橋', '睡蓮', '池', '水にうつる緑', '庭', '桃色の花'], hue='緑',
  picks=[(600, 300), (560, 550), (300, 100), (520, 1080), (1000, 780), (770, 760)]),
 'hokusai': dict(
  id='hokusai-great-wave', museum='メトロポリタン美術館', accession='JP1847',
  titles={'ja': '冨嶽三十六景 神奈川沖浪裏', 'original': 'Under the Wave off Kanagawa (Kanagawa oki nami ura), also known as The Great Wave, from the series Thirty-six Views of Mount Fuji (Fugaku sanjūrokkei)'},
  artist={'ja': '葛飾北斎', 'original': 'Katsushika Hokusai', 'aliases': ['不明'], 'born': 1760, 'died': 1849, 'country': '日本'},
  date={'text': '1830年から1832年ごろ', 'from': 1830, 'to': 1832, 'certainty': '推定（館の表記は ca.）'},
  medium='多色摺木版画', technique='輪郭と色の版を重ねて摺る木版', support='紙', movement='浮世絵',
  dimensions={'h': 25.7, 'w': 37.9, 'd': '不明', 'unit': 'cm'}, signature='画面左上に署名。画像では「北斎改為一筆」と読める。館による翻刻は未確認', place='日本、江戸（制作の場所の詳細は不明）',
  hitokoto='大きな波のむこうに、富士山が小さく見えています。',
  highlights=[
   dict(title='つめのような波がしら', text='波の先は細かく分かれ、つかみかかる手のように曲がります。白いしぶきは空にも散っています。', region=box(1400, 941, 310, 80, 835, 420)),
   dict(title='波のむこうの小さな富士', text='雪をかぶった富士は、なだらかな三角で低く描かれます。手前の波と比べると、遠さがよく分かります。', region=box(1400, 941, 740, 590, 1000, 710)),
   dict(title='波にのまれそうな舟', text='三そうの舟の上で、人々が身を低くしています。舟のそりと波の曲線が、同じ動きを作っています。', region=box(1400, 941, 560, 480, 1290, 910))],
  detail=dict(
   composition='左の大波が高く巻き上がり、波のくぼみの奥に小さな富士を置く。近い波と遠い山の大きさの差が、奥行きと緊張を生む。',
   color='当時新しかったプルシアンブルーと、昔からの藍を組み合わせる。館の研究は、二つの青を混ぜたり摺り重ねたりして濃淡と深みを出したと説明している。',
   iconography='神奈川沖の大波、三そうの舟、雪の富士。題は左上の枠の中に「冨嶽三十六景 神奈川沖 浪裏」と記される。',
   history='富士を題にした連作「冨嶽三十六景」の一枚。館は、所蔵の一枚をこの図の中でも早い時期の摺りだろうと考えている。永寿堂の摺師など、北斎のほかにも多くの作り手が関わった。',
   provenance='1929年、H・O・ハヴマイヤー夫人の遺贈により収蔵。それより前の来歴は不明。', exhibitions='不明',
   conservation='館の科学調査で、青の顔料と摺り重ねが調べられている。修復の記録は不明。',
   comparisons='木版画なので、同じ図の摺りが何枚も残る。メトロポリタン美術館にも複数あり、色や線の調子は一枚ごとに少しずつ違う。どれも北斎の図の摺りとして大切にされている。',
   bibliography='Marco Leona, "The Great Wave: Anatomy of an Icon", The Metropolitan Museum of Art。'),
  sources=[src('Met Collection API 45434（作品名、年代、寸法、館番号、公開区分、画像の所在）', API + '45434'),
           src('Met 作品ページ：波、三そうの舟、富士' + VIA, MET + '45434'),
           src('Met 論考 The Great Wave: Anatomy of an Icon：青の顔料、摺り' + VIA, 'https://www.metmuseum.org/essays/hokusai-great-wave'),
           src('Met 画像とデータの利用方針：CC0' + VIA, 'https://www.metmuseum.org/policies/image-resources')],
  rights={**MET_RIGHTS, 'credit': 'The Metropolitan Museum of Art, New York. H. O. Havemeyer Collection, Bequest of Mrs. H. O. Havemeyer, 1929'},
  sourceUrl='https://images.metmuseum.org/CRDImages/as/original/DP130155.jpg',
  tags=['大きな波', '波しぶき', '富士山', '三そうの舟', '藍色', '木版画', '雪の山'], hue='青',
  picks=[(520, 260), (1300, 850), (450, 110), (700, 680), (780, 850), (60, 20)]),
}

# 改変ごとの根拠と手がかり。ヒントは 時代 -> 領域 -> 該当点 の順で、真偽を言い切らない。
ERA = {
 'gogh': '1887年、パリのころの自画像です。画家は鏡の中の自分を、短い筆の線で描きました。',
 'monet': '1899年、モネは自分の庭の橋と池をくり返し描きました。橋をどの高さに置いたかも見どころです。',
 'hokusai': '1830年ごろの木版画です。輪郭の線がはっきりしているので、形を一つずつ比べられます。'}

VAR = {
 'gogh': {
  'original': (1, '帽子の山は高く、背景は上に少しだけ残る。瞳は左右とも白目のまん中近くにある。', '帽子の山の高さを、つばの上から画面の上の端まで目で測ると確かめられます。',
   '帽子の高さも、瞳の位置も、館の画像とそろっています。',
   '顔だけでなく、帽子の輪郭も見てみましょう。', '帽子の山の頂上と画面の上の端とのすきま、それから瞳の位置を、館の画像と比べてみましょう。'),
  'gogh_crown': (1, '帽子の山が低く、頂上の上の背景が広い。', '山の左側にある緑の線の間隔も、館の画像よりつまっています。',
   'この模写では、帽子の山が低くつぶれています。館の作品では、山は画面の上のほうまで高く盛り上がります。',
   '画面の上半分、帽子のあたりを見てみましょう。', '帽子の山の頂上と画面の上の端とのすきまを、館の画像と比べてみましょう。'),
  'gogh_gaze': (3, '左右の瞳がそろって画面の左へ寄り、右側の白目が広い。', '帽子や上着は同じでも、正面に立ったとき目が合いにくくなります。',
   'この模写では、瞳が画面の左へ寄っています。館の作品では、瞳は白目のまん中近くにあり、こちらを見ています。',
   '顔の中を、大きくして見てみましょう。', '左右の瞳の両わきに、白目がどれだけ見えるかを、館の画像と比べてみましょう。')},
 'monet': {
  'original': (1, '橋の頂点は画面の上の端のすぐ下。奥の細い柱は三本とも立ち、右下に署名と「99」がある。', '橋の弧の高さ、柱の数、右下の年記の三つがそろっています。',
   '橋の高さも、柱の数も、署名と年記も、館の画像とそろっています。',
   '画面の上のほう、橋のまわりを見てみましょう。', '橋のいちばん高いところと画面の上の端とのすきま、それから柱の数を、館の画像と比べてみましょう。'),
  'monet_arch': (1, '橋の弧が平らで、頂点が画面の上の端から離れている。', '橋の下に見える奥の岸も、館の画像よりせまくなっています。',
   'この模写では、橋の弧が平らになり、上に緑が広く残っています。館の作品では、頂点は上の端のすぐ下まで届きます。',
   '画面の上のほう、橋のまわりを見てみましょう。', '橋のいちばん高いところと画面の上の端とのすきまを、館の画像と比べてみましょう。'),
  'monet_post': (2, '右寄りの太い柱のすぐ左にあるはずの、奥の細い柱がない。', '左端と中央の太い柱のそばには、奥の細い柱が見えます。右だけが欠けています。',
   'この模写では、奥の欄干の細い柱が一本足りません。館の作品では、手前の太い柱のそばに細い柱が見えます。',
   '橋の右半分を、大きくして見てみましょう。', '右寄りの太い柱のすぐ左に、細い柱があるかどうかを、館の画像と比べてみましょう。'),
  'monet_date': (4, '右下の署名の下に、年記の「99」がない。', '館の記録では、右下に「Claude Monet / 99」とあります。名前と年の両方がそろうか確かめられます。',
   'この模写には名前だけがあり、年記の「99」がありません。館の作品では、名前の下に1899年を示す「99」が入ります。',
   '画面の下のすみを、大きくして見てみましょう。', '右下の名前の、すぐ下に書かれているものを、館の画像と比べてみましょう。')},
 'hokusai': {
  'original': (1, '富士は低くなだらか。奥の舟の船尾には木の枠があり、署名は題の枠より低い位置から始まる。', '富士、舟の道具、署名の位置の三つがそろっています。',
   '富士の形も、舟の道具も、署名の位置も、館の画像とそろっています。',
   '波のむこう、遠くの景色を見てみましょう。', '富士の高さと斜面のかたむき、それから奥の舟の船尾を、館の画像と比べてみましょう。'),
  'hokusai_fuji': (1, '富士が高くとがり、斜面が急になっている。', '富士の頂上が、散ったしぶきと同じ高さまで届いています。',
   'この模写では、富士が高く急な山になっています。館の作品では、富士は低くなだらかで、波の大きさが引き立ちます。',
   '波のむこう、遠くの景色を見てみましょう。', '富士の高さと斜面のかたむきを、館の画像と比べてみましょう。'),
  'hokusai_stern': (3, '右奥の舟の船尾に、斜めに立つ木の枠がない。', '人々の頭の右上に、空だけが広がっています。',
   'この模写では、右奥の舟の船尾にある木の枠がありません。館の作品では、人々の後ろに斜めの枠が立っています。',
   '右奥の舟を、大きくして見てみましょう。', '人々のすぐ右上、船尾に立っているものを、館の画像と比べてみましょう。'),
  'hokusai_signature': (4, '左の署名が上に寄り、題の枠の上の端とほぼ同じ高さから始まる。', '署名の下の余白が広く、最後の字が題の枠の下の端まで届きません。',
   'この模写では、署名の列が上に寄っています。館の作品では、署名は題の枠の中ほどの高さから始まり、枠の下の端より低いところで終わります。',
   '画面の左上、文字のあるところを見てみましょう。', '署名の書き始めと、となりの題の枠の上の端の高さを、館の画像と比べてみましょう。')},
}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    made = json.loads((Path(sys.argv[1]) / 'made.json').read_text())
    works, variants = [], []
    for key, a in ART.items():
        a = dict(a)
        m, ref = made[key], made[key]['reference']
        img = np.asarray(Image.open(ROOT / ref['asset']).convert('RGB'))
        s = max(img.shape[:2]) / 1400
        colors = []
        for x, y in a.pop('picks'):
            x, y = int(x * s), int(y * s)
            colors.append('#%02x%02x%02x' % tuple(int(v) for v in np.median(img[y - 6:y + 7, x - 6:x + 7].reshape(-1, 3), axis=0)))
        tags, hue, url = a.pop('tags'), a.pop('hue'), a.pop('sourceUrl')
        works.append({**a, 'image': {'path': ref['asset'], 'width': ref['width'], 'height': ref['height'], 'sha256': ref['sha256'],
                                     'sourceUrl': url, 'sourceSha256': m['sourceSha256']},
                      'tags': tags, 'palette': colors, 'hue': hue, 'updatedOn': DAY})
        page = NGA if key == 'monet' else a['sources'][1]['url']
        for name, (level, visual, alt, why, area, point) in VAR[key].items():
            v = m[name]
            variants.append({
                'id': 'v-' + v['sha256'][:8], 'artId': a['id'], 'asset': v['asset'], 'sha256': v['sha256'],
                'width': v['width'], 'height': v['height'], 'truth': 'original' if name == 'original' else 'altered', 'difficulty': level,
                'regions': [{'id': f'r{i + 1}', **r} for i, r in enumerate(v.get('regions', []))],
                'evidence': {'visual': visual, 'source': f"{a['museum']}の作品画像（{a['accession']}）", 'sourceUrl': page, 'altClue': alt, 'explanation': why},
                'hints': [ERA[key], area, point]})
    variants.sort(key=lambda v: (v['artId'], v['sha256']))   # 並び順から真偽が分からないように
    for fn, body in (('artworks', {'schemaVersion': 1, 'artworks': works}), ('variants', {'schemaVersion': 1, 'variants': variants})):
        (ROOT / 'data').mkdir(exist_ok=True)
        (ROOT / 'data' / f'{fn}.json').write_text(json.dumps(body, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
