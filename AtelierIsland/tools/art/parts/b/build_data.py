#!/usr/bin/env python3
"""台帳の文章と made.json から data/parts/b/artworks.json と variants.json を書く。

使い方: python tools/art/parts/b/build_data.py <作業フォルダ>
文章は館の記録をもとにした独自の日本語。確かめられない項目は「不明」。
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from get_sources import NGA

ROOT = Path(__file__).resolve().parents[4]
DAY = '2026-12-22'
N = '不明'
VIA = '（本文は検索索引に載った館の文で確認）'
NGA_DATA = 'https://github.com/NationalGalleryOfArt/opendata/blob/main/data/'
NGA_OPEN = 'https://www.nga.gov/artworks/free-images-and-open-access'
MET_OPEN = 'https://www.metmuseum.org/policies/image-resources'


def src(label, url):
    return {'label': label, 'url': url, 'checkedOn': DAY}


def nga(page, about, *more):
    return [src('NGA Open Data objects.csv（作品名、年、寸法、館番号、来歴、署名）', NGA_DATA + 'objects.csv'),
            src(f'NGA 作品ページ：{about}' + VIA, page),
            src('NGA Open Data objects_text_entries.csv（展覧会歴、文献）', NGA_DATA + 'objects_text_entries.csv'),
            src('NGA Open Data published_images.csv（openaccess=1、画像の所在）', NGA_DATA + 'published_images.csv'),
            *more, src('NGA 画像の利用方針：CC0' + VIA, NGA_OPEN)]


def at(*pts):
    return list(pts)


W = 'ワシントン・ナショナル・ギャラリー'
OIL = dict(medium='油彩', support='カンヴァス')
SURE = '館の記録による'
ABOUT = '推定（館の表記は c.）'

# box は長辺1400の目盛りで (左, 上, 右, 下)
ART = {
 'seurat': dict(
  id='seurat-lighthouse-honfleur', museum=W, accession='1983.1.33',
  titles={'ja': 'オンフルールの灯台', 'original': 'The Lighthouse at Honfleur'},
  artist={'ja': 'ジョルジュ・スーラ', 'original': 'Georges Seurat', 'aliases': [N], 'born': 1859, 'died': 1891, 'country': 'フランス'},
  date={'text': '1886年', 'from': 1886, 'to': 1886, 'certainty': SURE}, **OIL,
  technique='混ぜない色の小さな点をならべ、離れて見たときに色が合わさるように描く', movement='新印象派',
  dimensions={'h': 66.7, 'w': 81.9, 'd': N, 'unit': 'cm'}, signature='左下に「Seurat」（館の記録）', place='フランス、オンフルール',
  hitokoto='小さな点が集まって、夏の浜べの光になりました。',
  highlights=[('空にのびる白い灯台', '灯台は空の上のほうまで高くのびます。左は青い影、右はクリーム色の光で、点の色だけで丸みを出しています。', (580, 0, 700, 540)),
              ('沖にうかぶ帆の船', '左の水平線のそばに、小さな帆の船がいます。桟橋の先と、すこし間をあけてうかんでいます。', (55, 395, 165, 510)),
              ('木の台と小舟', '黒っぽい木の台のむこうに、小舟が見えます。ななめの木の線が、静かな浜べにリズムを作ります。', (925, 440, 1200, 800))],
  detail=dict(
   composition='灯台のまっすぐな線と、水平線の横の線を組み合わせる。浜の大きな曲線が、左の海から右の建物へ目を運ぶ。',
   color='砂の黄やだいだいの中にも、青や緑の点がまじる。館は、光と色の理論をもとにした、混ぜない色の小さな点の描き方だと紹介している。',
   iconography='灯台のほか、右に四階建ての建物、浜に小舟、沖に帆船が見える。館は、灯台と施療院をこの土地の名所として挙げている。',
   history='《グランド・ジャット島の日曜日の午後》を仕上げたあと、1886年の夏を海辺の町オンフルールですごした。館の教材によると、六点のカンヴァスを持ち帰り、これはその一つ。',
   provenance='1887年に画家から詩人エミール・ヴェルハーレンへ渡る。のちにポール・メロン夫妻の収集品となり、1983年の番号で館に収蔵。途中の細かな経緯は館の記録を参照。',
   exhibitions='1887年のパリの独立派の展覧会、1910年から1911年のロンドン「マネとポスト印象派の画家たち」など。2011年には東京の国立新美術館と京都市美術館でも展示。',
   conservation=N, comparisons='同じ年の夏のオンフルールの風景が、ほかにも残る。同じ館には1888年の《ポール＝アン＝ベッサンの海景》（1972.9.21）がある。',
   bibliography='John Oliver Hand, National Gallery of Art: Master Paintings from the Collection, 2004, no. 327。'),
  page='https://www.nga.gov/artworks/61383-lighthouse-honfleur', about='オンフルールの夏、点描、灯台と帆船',
  more=[src('NGA 教材 Picturing France 1830-1900：六点のカンヴァス' + VIA, 'https://www.nga.gov/sites/default/files/migrate_images/content/dam/ngaweb/education/learning-resources/teaching-packets/pdfs/picturing_france.pdf')],
  credit='National Gallery of Art, Washington. Collection of Mr. and Mrs. Paul Mellon',
  tags=['灯台', '浜べ', '海', '帆船', '小さな点', '木の台', '夏の光'], hue='青', picks=at((300, 120), (620, 250), (700, 680), (1210, 330), (1330, 395), (300, 560))),
 'renoir': dict(
  id='renoir-madame-monet-son', museum=W, accession='1970.17.60',
  titles={'ja': 'モネ夫人とその息子', 'original': 'Madame Monet and Her Son'},
  artist={'ja': 'ピエール＝オーギュスト・ルノワール', 'original': 'Auguste Renoir', 'aliases': [N], 'born': 1841, 'died': 1919, 'country': 'フランス'},
  date={'text': '1874年', 'from': 1874, 'to': 1874, 'certainty': SURE}, **OIL,
  technique='やわらかく速い筆づかいで、草と服の光をとらえる', movement='印象派',
  dimensions={'h': 50.4, 'w': 68.0, 'd': N, 'unit': 'cm'}, signature='署名の記録なし（館の記録）', place='フランス、アルジャントゥイユ（館の展覧会歴にある別題による）',
  hitokoto='緑の庭で、おかあさんと男の子がひと休み。',
  highlights=[('緑の上の白い服', '白い服には、水色や桃色、灰色の筆の線が重なります。白だけではないところが見どころです。', (75, 250, 940, 1029)),
              ('色とりどりの扇', '扇の端は赤く、右には青がのぞきます。骨の線は、細い筆でさっと引かれています。', (285, 375, 525, 530)),
              ('通りかかったにわとり', '右から、黄色と茶色の大きなにわとりがやってきます。左の草の上にも、小さな鳥たちが点のように描かれます。', (965, 290, 1400, 725))],
  detail=dict(
   composition='大きくすわる母と、寄りかかって足をのばす子が、ななめの線を作る。空は描かず、画面のほとんどを草の緑でうめる。',
   color='緑の広い面に、白と水色の服が明るくうかぶ。帽子の花、扇、にわとりの赤が、画面のあちこちで呼び合う。',
   iconography='描かれたのは画家の友人クロード・モネの妻カミーユと息子ジャン。扇の意味についての館の説明は未確認で、不明。',
   history='印象派の画家たちが初めてまとまって展覧会を開いた1874年の作品。館の展覧会歴では「アルジャントゥイユの庭のモネ夫人とその息子」の題でも紹介された。',
   provenance='画家からモネへ渡り、息子ミシェルが受けつぐ。1952年にモリヌー、1955年にアイルサ・メロン・ブルースの手に渡り、1970年に遺贈で収蔵。',
   exhibitions='1913年パリのベルネーム＝ジューヌ画廊、1933年オランジュリー美術館、2000年「アルジャントゥイユの印象派」など。2011年には東京の国立新美術館と京都市美術館でも展示。',
   conservation=N, comparisons='同じ館の、モネ《日傘の女性、モネ夫人と息子》（1983.1.29）にも同じ母と子が描かれている。',
   bibliography='Paul Hayes Tucker, The Impressionists at Argenteuil, 2000, no. 21。'),
  page='https://www.nga.gov/artworks/52204-madame-monet-and-her-son', about='草の上の母子とにわとり、来歴',
  more=[], credit='National Gallery of Art, Washington. Ailsa Mellon Bruce Collection',
  tags=['母と子', '緑の草', '白い服', '扇', 'にわとり', '麦わら帽子', '庭'], hue='緑', picks=at((950, 600), (300, 700), (740, 465), (1240, 420), (850, 700), (340, 450))),
 'cezanne': dict(
  id='cezanne-milk-jug-fruit', museum=W, accession='1972.9.5',
  titles={'ja': 'ミルク入れと果物のある静物', 'original': 'Still Life with Milk Jug and Fruit'},
  artist={'ja': 'ポール・セザンヌ', 'original': 'Paul Cezanne', 'aliases': ['Paul Cézanne'], 'born': 1839, 'died': 1906, 'country': 'フランス'},
  date={'text': '1900年ごろ', 'from': 1900, 'to': 1900, 'certainty': ABOUT}, **OIL,
  technique='短い筆の面をならべ、青い線で輪郭をくり返し確かめながら描く', movement='ポスト印象派',
  dimensions={'h': 45.8, 'w': 54.9, 'd': N, 'unit': 'cm'}, signature='署名の記録なし（館の記録）', place=N,
  hitokoto='ころがりそうで、ころがらない。果物たちのふしぎな机です。',
  highlights=[('背のびしたミルク入れ', '角ばった白いミルク入れに、緑の葉のもようがあります。口は左を向き、上のふちは布のもようの下におさまります。', (268, 140, 580, 600)),
              ('お皿の上の果物の山', 'かたむいて見えるお皿に、だいだいや赤の果物が五つ積まれます。丸みは、色の面のつなぎ方で表されています。', (500, 385, 1110, 825)),
              ('引き出しの丸い取っ手', '机の引き出しの左よりに、丸い取っ手が一つ。右へのびる短い影が、果物の丸さとひびき合います。', (150, 1020, 315, 1135))],
  detail=dict(
   composition='机の面を少し上から見せ、お皿は手前へかたむく。机の右のななめの線と、ミルク入れの縦の線が、果物の丸い形を支える。',
   color='果物のだいだいと、輪郭や影の青が向き合う。館も、机や布や器が青い線でふちどられていると説明している。',
   iconography='九つの果物、ミルク入れ、足つきのグラス、お皿が、花もようの布の前にならぶ。それぞれの物の意味は不明。',
   history='館の紹介では、画家は1880年代の中ごろから1895年の初の個展までに、線をそろえた独自の筆づかいを育てた。これはそのあとの時期の作品。',
   provenance='アントワーヌ・ビベスコ公、クロード・モネ、ポール・ギヨームらを経て、1930年にハリマン夫妻のもとへ。1972年にハリマン財団の寄贈で収蔵。',
   exhibitions='1930年ニューヨークのマリー・ハリマン画廊の開廊展、1977年「セザンヌ 晩年の作品」など。1974年には東京の国立西洋美術館、2012年には国立新美術館でも展示。',
   conservation=N, comparisons='同じ館には《りんごと桃のある静物》（1959.15.1）もある。器や布の置き方をくらべて楽しめる。',
   bibliography='John Rewald, The Paintings of Paul Cézanne: a catalogue raisonné, 1996, no. 849。'),
  page='https://www.nga.gov/artworks/53123-still-life-milk-jug-and-fruit', about='九つの果物と器、青い輪郭、来歴',
  more=[src('NGA 作家ページ Paul Cezanne：筆づかいと時期' + VIA, 'https://www.nga.gov/artists/1115-paul-cezanne')],
  credit='National Gallery of Art, Washington. Gift of the W. Averell Harriman Foundation in memory of Marie N. Harriman',
  tags=['果物', '静物', 'ミルク入れ', '木の机', 'お皿', '青い輪郭', '引き出し'], hue='橙', picks=at((400, 660), (690, 700), (100, 200), (300, 860), (1000, 300), (370, 300))),
 'degas': dict(
  id='degas-dance-class', museum='メトロポリタン美術館', accession='1987.47.1',
  titles={'ja': 'ダンス教室', 'original': 'The Dance Class'},
  artist={'ja': 'エドガー・ドガ', 'original': 'Edgar Degas', 'aliases': [N], 'born': 1834, 'died': 1917, 'country': 'フランス'},
  date={'text': '1874年', 'from': 1874, 'to': 1874, 'certainty': SURE}, **OIL,
  technique='うすい白を重ねて衣装の布をすかし、床の線で奥ゆきを作る', movement='印象派',
  dimensions={'h': 83.5, 'w': 77.2, 'd': N, 'unit': 'cm'}, signature='画像の左下に「Degas」と読める。館による記録は未確認', place=N,
  hitokoto='みんなが見守る中、ひとりの踊り子がポーズを決めます。',
  highlights=[('つえを持つ先生', '白い髪の先生が、長いつえに手をのせて立っています。館は、名高いバレエ教師ジュール・ペローだと説明しています。', (1035, 415, 1235, 1005)),
              ('ふわりと広がる白い衣装', '手前の踊り子の衣装は、うすい白を重ねて描かれます。むこうがすけて見えそうな軽さです。', (240, 455, 785, 1345)),
              ('鏡にうつる窓の外', '壁の大きな鏡には、窓と町の景色がうつっています。せまい部屋に、外の光を運んでいます。', (450, 100, 700, 430))],
  detail=dict(
   composition='手前の踊り子を大きく、奥の人々を小さく置く。ななめに走る床と壁の線の先で、右の先生と中央の踊り子が向かい合う。',
   color='壁の緑と床の茶色の中に、衣装の白がうかぶ。髪かざりや帯の赤と水色が、小さなアクセントになる。',
   iconography='館の説明では、二十四人ほどの踊り子とその母親たちが待つ中、ひとりが試験のポーズ「アティチュード」を見せている。場所は、火事で失われた古いパリ・オペラ座の稽古場とされる。',
   history='オペラ歌手ジャン＝バティスト・フォールが1873年に注文した。館は、オルセー美術館にあるもう一つの絵とならび、画家が踊りを描いた中で最も意欲的な作品だとしている。',
   provenance='注文したフォールのための作品。1986年、ハリー・ペイン・ビンガム夫人の遺贈により収蔵。その間の来歴は未確認。', exhibitions=N, conservation=N,
   comparisons='よく似た場面の絵が、パリのオルセー美術館にもある。どちらも画家自身の作品で、人の並びや向きがそれぞれちがう。', bibliography=N),
  page='https://www.metmuseum.org/art/collection/search/438817',
  sources=[src('Met Collection API 438817（作品名、年、寸法、館番号、公開区分、画像の所在）', 'https://collectionapi.metmuseum.org/public/collection/v1/objects/438817'),
           src('Met 作品ページ：注文、先生、試験の場面' + VIA, 'https://www.metmuseum.org/art/collection/search/438817'),
           src('Met 画像とデータの利用方針：CC0' + VIA, MET_OPEN)],
  credit='The Metropolitan Museum of Art, New York. Bequest of Mrs. Harry Payne Bingham, 1986',
  tags=['バレエ', '踊り子', '白い衣装', '先生', '鏡', '緑の壁', '楽譜'], hue='緑', picks=at((250, 200), (650, 1150), (550, 850), (1120, 500), (520, 495), (720, 575))),
 'cassatt': dict(
  id='cassatt-blue-armchair', museum=W, accession='1983.1.18',
  titles={'ja': '青いひじかけ椅子の少女', 'original': 'Little Girl in a Blue Armchair'},
  artist={'ja': 'メアリー・カサット', 'original': 'Mary Cassatt', 'aliases': [N], 'born': 1844, 'died': 1926, 'country': 'アメリカ'},
  date={'text': '1878年', 'from': 1878, 'to': 1878, 'certainty': SURE}, **OIL,
  technique='青い布の面に、短く勢いのある筆でもようを散らす', movement='印象派',
  dimensions={'h': 89.5, 'w': 129.8, 'd': N, 'unit': 'cm'}, signature='左下に「Mary Cassatt」（館の記録）', place=N,
  hitokoto='ちょっとたいくつ。女の子も子犬も、椅子でひと休み。',
  highlights=[('のびのびすわる女の子', '片手を頭の後ろに回し、足を投げ出しています。きちんとしたポーズではない、くつろいだ姿です。', (560, 85, 1220, 930)),
              ('となりの椅子でねむる子犬', '左の椅子で、黒と茶色の子犬が丸くなっています。館は、画家が飼っていたバティストという犬だと紹介しています。', (0, 355, 300, 480)),
              ('部屋いっぱいの青い椅子', '青緑の布に、赤や黄緑の短い線が花のように散ります。椅子がならぶだけで、部屋の広さが伝わります。', (455, 0, 940, 355))],
  detail=dict(
   composition='椅子を画面のふちで大きく切り、低い所から見たように部屋を広げる。空いた床の形が、女の子と子犬の間をつなぐ。',
   color='部屋をおおう青緑に、白い服と格子もようの布が映える。床の灰色が、青をいっそう明るく見せる。',
   iconography='女の子が椅子でくつろぎ、向かいの椅子では子犬がねむる。館によると、犬は画家のブリュッセル・グリフォンで、見つけるのをドガが手伝った。',
   history='画家は手紙の中で、背景にドガが手を入れたと書いている。館は、洗浄と筆あとの観察、X線と赤外線の画像から、そのあとが確かめられたと発表した。',
   provenance='画家から画商ヴォラールが買い、エクトル・ブラムを経て、1963年にポール・メロン夫妻へ。1983年に寄贈で収蔵。',
   exhibitions='1879年の第4回印象派展に出た可能性がある（館の記録）。2014年「ドガとカサット」など。日本では2011年に東京と京都、2017年に国立西洋美術館で展示。',
   conservation='館が洗浄と、X線・赤外線の調査を行っている（2013年の館の発表）。', comparisons='2014年の館の展覧会の冊子は、画家が犬を床に置く案もためし、もとの椅子の上へもどしたと伝えている。',
   bibliography='Kimberly A. Jones, "Mary Cassatt\'s Little Girl in a Blue Armchair: Unraveling an Impressionist Puzzle," Archives of American Art Journal 53, 2014。'),
  page='https://www.nga.gov/artworks/61368-little-girl-blue-armchair', about='女の子と子犬、来歴',
  more=[src('NGA 記事 Mary Cassatt Brings Girls and Women into the Museum：犬の名前' + VIA, 'https://www.nga.gov/stories/articles/mary-cassatt-brings-girls-and-women-museum'),
        src('NGA 2014年「Degas/Cassatt」冊子：背景の描き直し、犬の位置' + VIA, 'https://www.nga.gov/sites/default/files/2025-06/degas-cassatt-brochure.pdf'),
        src('NGA 発表資料 2013年12月16日：洗浄とX線・赤外線の調査' + VIA, 'https://www.nga.gov/sites/default/files/migrate_images/content/dam/ngaweb/research/gallery-archives/pressreleases/2012-2010/2013/14a11_98487_20131216.pdf')],
  credit='National Gallery of Art, Washington. Collection of Mr. and Mrs. Paul Mellon',
  tags=['女の子', '子犬', '青い椅子', '格子もよう', '部屋の中', 'くつろぐ', '白い服'], hue='青', picks=at((800, 200), (470, 420), (900, 460), (120, 410), (1000, 370), (330, 560))),
 'turner': dict(
  id='turner-mortlake-terrace', museum=W, accession='1937.1.109',
  titles={'ja': 'モートレイク・テラス', 'original': 'Mortlake Terrace'},
  artist={'ja': 'ジョゼフ・マロード・ウィリアム・ターナー', 'original': 'Joseph Mallord William Turner', 'aliases': [N], 'born': 1775, 'died': 1851, 'country': 'イギリス'},
  date={'text': '1827年', 'from': 1827, 'to': 1827, 'certainty': SURE}, **OIL,
  technique='うすく明るい黄を重ね、空気ごと光らせるように描く', movement='ロマン主義',
  dimensions={'h': 92.1, 'w': 122.2, 'd': N, 'unit': 'cm'}, signature='署名の記録なし（館の記録）', place='イギリス（描かれた場所はロンドン西部、テムズ川ぞいのモートレイク）',
  hitokoto='夕日にとける川べりを、黒い犬がのぞいています。',
  highlights=[('塀の上の黒い犬', '低い塀の上に、黒い犬が立っています。その下では、白い小さな犬が塀に前足をかけています。', (738, 775, 825, 875)),
              ('光る夕日と川', '小さな白い太陽から光が広がり、川と塀のふちまでとかすように照らします。', (570, 480, 780, 840)),
              ('川をゆく舟と茶色の帆', '右の川には、人を乗せた舟がいくつもいます。大きな茶色の帆が、空を背に立ち上がります。', (1090, 615, 1385, 890))],
  detail=dict(
   composition='左から奥へつづく並木と、低い塀の曲線が、まん中の夕日へ目をみちびく。右の一本の木が、光の広い空を引きしめる。',
   color='空も川も黄と金色でまとめ、木や塀の茶色と犬の黒でしめる。芝生には木の長い影がのびる。',
   iconography='館の説明では、邸宅から西を向き、しずむ太陽を見た景色。庭の椅子や輪、塀の犬が、人のいた気配を伝える。',
   history='モートレイクの邸宅「ザ・ライムズ」の持ち主ウィリアム・モファットのために描かれた。館によると、画家が描いたこのテラスの二つの景色の一つ。',
   provenance='モファットのために制作。1838年と1843年のロンドンの競売、トマス・アグニュー商会などを経て、アンドリュー・W・メロンの収集品として1937年に収蔵。',
   exhibitions='1827年、ロンドンのロイヤル・アカデミー展300番。1857年マンチェスターの美術名宝博覧会、1974年から1975年の「ターナー」展など。',
   conservation=N, comparisons='このテラスを描いたもう一つの景色も残る。朝と夕方、見る向きのちがいをくらべて楽しまれている。所在の詳細は未確認。',
   bibliography='John Oliver Hand, National Gallery of Art: Master Paintings from the Collection, 2004, no. 277。'),
  page='https://www.nga.gov/collection/art-object-page.116.html', about='夕日の眺め、塀の犬、二つの景色の一つ',
  more=[], credit='National Gallery of Art, Washington. Andrew W. Mellon Collection',
  tags=['夕日', '川', '並木', '黒い犬', '舟', '金色の空', '長い影'], hue='黄', picks=at((640, 450), (1250, 500), (550, 960), (900, 660), (640, 760), (1228, 700))),
 'homer': dict(
  id='homer-breezing-up', museum=W, accession='1943.13.1',
  titles={'ja': 'そよ風（順風）', 'original': 'Breezing Up (A Fair Wind)'},
  artist={'ja': 'ウィンスロー・ホーマー', 'original': 'Winslow Homer', 'aliases': [N], 'born': 1836, 'died': 1910, 'country': 'アメリカ'},
  date={'text': '1873年から1876年', 'from': 1873, 'to': 1876, 'certainty': SURE}, **OIL,
  technique='波は速く、人と舟はしっかりと、場所ごとに筆を使い分ける', movement='写実主義',
  dimensions={'h': 61.5, 'w': 97.0, 'd': N, 'unit': 'cm'}, signature='右下に「HOMER 1876.」、左下に「HOMER」（館の記録）', place='アメリカ合衆国',
  hitokoto='風をつかまえた小舟が、ぐいっとかたむきます。',
  highlights=[('かたむく舟と乗り手たち', '風を受けた舟がかたむき、男の人と少年たちは体を使ってつり合いをとります。船尾には「GLOUCESTER」の文字があります。', (210, 345, 930, 785)),
              ('水平線の帆船', '右の遠くに、二本の帆柱の船が見えます。手前の小舟との大きさの差が、海の広さを感じさせます。', (1168, 380, 1346, 622)),
              ('雲の前の小さな鳥', '右上の灰色の雲の前を、白い鳥が一羽とんでいます。とても小さいので、近づいてさがしてみましょう。', (1050, 212, 1096, 260))],
  detail=dict(
   composition='左の大きな帆とかたむく舟を、右の遠い帆船が受け止める。舟の線は、画面の外へ進む動きを作る。',
   color='海の深い緑と雲の灰色の中で、赤い服と日に当たる帆があたたかく見える。',
   iconography='船首に見える錨は、下絵にあたる《たわむれ》（1874年）では人のいた所に置かれた、と館は説明している。',
   history='三年ほどかけて仕上げ、アメリカ独立百年の1876年に「順風」の題で発表した。館の赤外線の調査では、とちゅうで何度も描き直したことが分かっている。',
   provenance='1878年までに、チャールズ・スチュアート・スミスが画家から買ったとされる。息子が受けつぎ、1943年に館が収蔵（W・L・メロン夫妻の財団の寄贈）。',
   exhibitions='1876年ニューヨークのナショナル・アカデミー・オブ・デザイン展194番。1995年から1996年の「ウィンスロー・ホーマー」展など。',
   conservation='館の1995年の年次報告に、処置と調査の際の赤外線の画像で多くの構図の変更が分かったとある。',
   comparisons='同じ館の《たわむれ》（2014.18.18）は、この作品の構図を考えるための一枚とされる。乗っている人や船首の様子がちがう。',
   bibliography='Franklin Kelly, "A Lasting Legacy," National Gallery of Art Bulletin 51, 2014。'),
  page='https://www.nga.gov/artworks/30228-breezing-fair-wind', about='舟と乗り手、錨、来歴',
  more=[src('NGA 記事 A New View for America’s Centennial：三年の制作と描き直し' + VIA, 'https://www.nga.gov/stories/articles/new-view-americas-centennial-winslow-homer-breezing-up'),
        src('NGA 年次報告 1995年：赤外線の調査' + VIA, 'https://www.nga.gov/sites/default/files/migrate_images/content/dam/ngaweb/About/pdf/annual-reports/annual-reports/annual-report-1995.pdf')],
  credit='National Gallery of Art, Washington. Gift of the W. L. and May T. Mellon Foundation',
  tags=['小舟', '海', '少年たち', '帆', '波', '雲', '風'], hue='緑', picks=at((1150, 790), (500, 150), (690, 560), (60, 380), (760, 700), (950, 320))),
 'gogh': dict(
  id='gogh-farmhouse-provence', museum=W, accession='1970.17.34',
  titles={'ja': 'プロヴァンスの農家', 'original': 'Farmhouse in Provence'},
  artist={'ja': 'フィンセント・ファン・ゴッホ', 'original': 'Vincent van Gogh', 'aliases': [N], 'born': 1853, 'died': 1890, 'country': 'オランダ'},
  date={'text': '1888年', 'from': 1888, 'to': 1888, 'certainty': SURE}, **OIL,
  technique='絵の具をあつく置き、草は縦の短い線、空はうねる線で描き分ける', movement='ポスト印象派',
  dimensions={'h': 46.1, 'w': 60.9, 'd': N, 'unit': 'cm'}, signature='署名の記録なし（館の記録）', place='フランス、アルル',
  hitokoto='夏の草をかきわけて、農家へ帰る人がいます。',
  highlights=[('草の中を歩く人', '青い上着の人が、背中を見せて歩いています。まわりの草は、縦の短い線でびっしりとうめられています。', (180, 545, 310, 790)),
              ('だいだい色の屋根の農家', '黄色い壁とだいだいの屋根が、水色の空にくっきりとうかびます。右の屋根には、白い煙突がちょこんと立ちます。', (120, 180, 465, 445)),
              ('石の門と積みわら', '石の門のむこうに、大きな積みわらがならびます。下には青緑のとびらも見えます。', (740, 245, 1200, 545))],
  detail=dict(
   composition='白い道と石の塀が、右手前から門へつづく。左には広い草地をとり、歩く人をぽつんと置く。',
   color='草の赤い花と緑、わらのだいだいと遠くの青のように、向かい合う色をとなりに置く。館は、強い日ざしの暑さを伝えるための組み合わせだと紹介している。',
   iconography='石の門、積みわら、農家、草の中の人が描かれる。人物がだれかは不明。',
   history='南フランスのアルルにいた1888年の夏の作品。館は、日本の版画の平らな色の面にひかれた画家が、アルルを「南の日本」と呼んだと伝えている。',
   provenance='弟の妻ヨハンナ・ファン・ゴッホ＝ボンゲルが1890年に売却。画家マリア・スラヴォナ、モリヌーらを経て、1955年にアイルサ・メロン・ブルースへ。1970年の番号で収蔵。',
   exhibitions='1905年アムステルダム市立美術館、1984年「アルルのファン・ゴッホ」など。日本では1999年に京都と東京、2011年に東京と京都で展示。',
   conservation=N, comparisons='館は、歌川広重の桜の版画などからの影響を動画で紹介している。',
   bibliography='Eliza E. Rathbone ほか, Van Gogh Repetitions, 2013, no. 8。'),
  page='https://www.nga.gov/artworks/52178-farmhouse-provence', about='夏のアルル、積みわら、日本の版画',
  more=[src('NGA 動画 広重と《プロヴァンスの農家》' + VIA, 'https://www.nga.gov/stories/videos/ando-hiroshige-secret-behind-vincent-van-goghs-farmhouse-provence')],
  credit='National Gallery of Art, Washington. Ailsa Mellon Bruce Collection',
  tags=['農家', '積みわら', '草原', '石の門', '赤い花', '水色の空', '歩く人'], hue='黄', picks=at((400, 140), (200, 850), (1000, 850), (200, 300), (700, 470), (1200, 690))),
 'fragonard': dict(
  id='fragonard-girl-reading', museum=W, accession='1961.16.1',
  titles={'ja': '読書する娘', 'original': 'Young Girl Reading'},
  artist={'ja': 'ジャン＝オノレ・フラゴナール', 'original': 'Jean Honoré Fragonard', 'aliases': [N], 'born': 1732, 'died': 1806, 'country': 'フランス'},
  date={'text': '1769年ごろ', 'from': 1769, 'to': 1769, 'certainty': ABOUT}, **OIL,
  technique='やわらかくすばやい筆で、布やリボンのつやを一息に描く', movement='ロココ',
  dimensions={'h': 81.1, 'w': 64.8, 'd': N, 'unit': 'cm'}, signature='署名の記録なし（館の記録）', place=N,
  hitokoto='本の世界に入りこんで、まわりの音も聞こえません。',
  highlights=[('片手で持つ小さな本', '開いた本を、片手で軽くささえています。左右どちらのページにも、文字の行が灰色の線で表されています。', (30, 610, 335, 865)),
              ('ふっくらしたクッション', '背中のうしろに、うす紫のクッション。白や水色の長い筆のあとが、つやを作ります。', (710, 480, 1090, 1085)),
              ('黄色い服と白いえり', '明るい黄色の服に、波うつ白いえりが重なります。胸と髪のリボンは、うす紫でそろえられています。', (280, 495, 830, 1260))],
  detail=dict(
   composition='横顔の娘を画面いっぱいに置く。うしろの暗い壁と明るい壁の境目が縦に通り、顔と本のまわりを静かに保つ。',
   color='あざやかな黄色の服を、暗い緑茶の壁が引き立てる。クッションとリボンのうす紫が、黄色とやさしく向き合う。',
   iconography='本に見入る若い女性の横顔。描かれた人がだれかは不明。館は、空想の肖像の連作「幻想の人物像」との結びつきを紹介している。',
   history='館の調査によると、はじめは羽根かざりをつけてこちらを見る女性の顔だったが、画家があとで読書する横顔に描きかえた。2012年に見つかった素描にも、この絵にあたる小さな図がある。',
   provenance='1776年からパリの競売の記録がある。いくつもの手を経て、1961年にアイルサ・メロン・ブルースが父アンドリュー・W・メロンをしのんで寄贈。',
   exhibitions='1910年ベルリンの18世紀フランス美術展、1987年から1988年の「フラゴナール」展、2017年「フラゴナール 幻想の人物像」など。1980年には東京の国立西洋美術館と京都市美術館でも展示。',
   conservation='館がX線などの調査を行い、描きかえの前の顔を確かめている。修復の記録は未確認。',
   comparisons='「幻想の人物像」と呼ばれる一連の作品と、筆の速さや大きさをくらべて語られる。',
   bibliography='Richard Rand, "Fragonard\'s Fantasy Figures," The Burlington Magazine 159, no. 1377, 2017。'),
  page='https://www.nga.gov/artworks/46303-young-girl-reading', about='横顔の娘、本、来歴',
  more=[src('NGA 記事 The Mysterious Fantasy：描きかえの前の顔、幻想の人物像' + VIA, 'https://www.nga.gov/stories/articles/mysterious-fantasy-fragonard-young-girl-reading'),
        src('NGA 目録 French Paintings of the Fifteenth through Eighteenth Centuries' + VIA, 'https://www.nga.gov/research/publications/french-paintings-fifteenth-through-eighteenth-centuries/french-paintings-fifteenth-through-eighteenth-centuries-young-girl-reading-c-1769')],
  credit='National Gallery of Art, Washington. Gift of Mrs. Mellon Bruce in memory of her father, Andrew W. Mellon',
  tags=['読書', '本', '黄色い服', '横顔', 'クッション', 'リボン', '白いえり'], hue='黄', picks=at((600, 760), (250, 500), (830, 850), (950, 250), (640, 570), (500, 300))),
}

# 作品ごとに共通の、最初のヒント(時代)
ERA = {
 'seurat': '1886年の夏、海べの町での作品です。小さな点の集まりで、たてと横の線をていねいに組み立てています。',
 'renoir': '1874年、友人の家族を庭で描いた作品です。人のまわりに何がいるかも見どころです。',
 'cezanne': '1900年ごろの静物です。画家は、物の高さや置き場所のつり合いを、じっくり考えました。',
 'degas': '1874年の作品です。広い稽古場の中で、人や物の置き方が細かく考えられています。',
 'cassatt': '1878年の作品です。画家は、部屋の中の何をどこに置くかを、何度も考え直しました。',
 'turner': '1827年に発表された、夕方の川べりの景色です。光の中に、小さなものがいくつも描かれています。',
 'homer': '1870年代のアメリカの海の絵です。近くのものと遠くのものの組み合わせが、広さを作っています。',
 'gogh': '1888年の夏、南フランスでの作品です。広い景色の中に、人や建物の細かな形が見えます。',
 'fragonard': '1769年ごろの作品です。人物だけでなく、うしろの壁や手もとの小物も、画面のつり合いを作っています。'}


def look(area):
    return f'{area}を見てみましょう。'


def compare(point):
    return f'{point}を、館の画像と比べてみましょう。'


# 難度、見える根拠、別の手がかり、解説、ヒントの領域、ヒントの該当点
VAR = {
 'seurat': {
  'original': (1, '灯台は画面の上の端の近くまでのび、左の沖に帆の船がいる。', '灯台のてっぺんを、右の建物の屋根の高さとくらべても確かめられます。', '灯台の高さも、沖の船も、館の画像とそろっています。', '画面の上のほう、空のあたり', '灯台のてっぺんと画面の上の端とのすきま、それから左の水平線のあたり'),
  'seurat_tower': (1, '灯台が低く、てっぺんの上に空が広く残っている。', '右の建物の屋根とくらべると、灯台の頭があまり高く出ていません。', 'この模写では、灯台が低くなっています。館の作品では、灯台のてっぺんは画面の上の端のすぐ近くまでのびます。', '画面の上のほう、空のあたり', '灯台のてっぺんと画面の上の端とのすきま'),
  'seurat_sail': (2, '左の沖に、帆の船がいない。', '桟橋の左がわが、水平線と空だけになっています。', 'この模写では、沖の帆の船がなくなっています。館の作品では、桟橋の左に小さな船がうかび、静かな海のアクセントになります。', '画面の左、水平線のあたり', '桟橋の先よりも左の海')},
 'renoir': {
  'original': (1, '右に大きなにわとりがいて、その左の草の上に小さな鳥たちがいる。', '母と子の右がわに、動きのある形がいくつも見えます。', 'にわとりも、草の上の小さな鳥たちも、館の画像とそろっています。', '画面の右半分、草の上', '親子の右がわにいるものの数と場所'),
  'renoir_rooster': (1, '右の草の上に、大きなにわとりがいない。', '画面の右がわが広く空き、小さな鳥たちだけが残っています。', 'この模写では、右の大きなにわとりがいません。館の作品では、にわとりが親子のほうを向いて立ち、画面の右を引きしめます。', '画面の右半分、草の上', '親子の右がわ、画面の端に近いところ'),
  'renoir_chicks': (3, 'にわとりの左の草の上に、小さな鳥たちがいない。', '木の幹とにわとりの間が、草だけになっています。', 'この模写では、にわとりの左にいる小さな鳥たちがいません。館の作品では、白と黒の小さな形が草の上に見えます。', '木の幹とにわとりの間の草', 'にわとりのくちばしの、左がわの草の上')},
 'cezanne': {
  'original': (1, 'ミルク入れの口は布の葉のもようのそばにあり、引き出しの取っ手は左よりにある。', 'グラスのふちとミルク入れのふちの高さが、近くそろっています。', 'ミルク入れの高さも、取っ手の場所も、館の画像とそろっています。', '机の上と、机の引き出し', 'ミルク入れとグラスの高さの差、それから取っ手の場所'),
  'cezanne_jug': (1, 'ミルク入れの背が高く、口が画面の上の端に近い。', '右のグラスのふちより、ミルク入れの口がずっと高い所にあります。', 'この模写では、ミルク入れの背が高くなっています。館の作品では、口の高さはグラスのふちより少し上にとどまります。', '机の上、左がわの器', 'ミルク入れの口とグラスのふちの高さの差'),
  'cezanne_knob': (2, '引き出しの丸い取っ手が、右へずれている。', '取っ手が、上にならぶ左の果物のま下から外れています。', 'この模写では、取っ手が画面のまん中のほうへ動いています。館の作品では、黄色い果物のほぼま下、左よりに付いています。', '画面の下のほう、机の引き出し', '丸い取っ手と、引き出しの右の端とのすきま')},
 'degas': {
  'original': (1, '先生は床までとどく長いつえを持ち、奥の緑の壁に四角い扉の形がある。', '先生の手の下から床まで、暗い一本の線が通っています。', '先生のつえも、奥の壁の扉も、館の画像とそろっています。', '画面の右がわ、先生と奥の壁', '先生の手の下と、腕を上げた踊り子のうしろの壁'),
  'degas_stick': (2, '先生の手の下に、長いつえがない。', '先生の前の床が、線にさえぎられずに見えています。', 'この模写では、先生のつえがありません。館の作品では、長いつえが手から床までまっすぐのび、先生の立ち姿を支えます。', '画面の右がわ、先生のまわり', '先生の手の下から床までのあいだ'),
  'degas_panel': (3, '奥の緑の壁に、四角い扉の形がない。', '鏡の右がわの壁が、何もない緑の面になっています。', 'この模写では、奥の壁にあるはずの四角い形がありません。館の作品では、腕を上げた踊り子のうしろに、暗い線でかこまれた形が見えます。', '画面の奥、鏡の右がわの壁', '腕を上げた踊り子の、頭の上にある壁')},
 'cassatt': {
  'original': (1, '左の椅子で子犬がねむり、左下に画家の署名がある。', '女の子の向かいの椅子に、暗い色のかたまりが見えます。', '左の椅子の子犬も、左下の署名も、館の画像とそろっています。', '画面の左がわ、手前の椅子', '椅子の上にいるものと、下のすみに書かれているもの'),
  'cassatt_dog': (1, '左の椅子に、子犬がいない。', '左の椅子の座るところまで、青い布のもようだけがつづいています。', 'この模写では、左の椅子でねむる子犬がいません。館の作品では、黒と茶色の子犬が丸くなり、女の子と向かい合います。', '画面の左がわ、手前の椅子', '左の椅子の、ひじかけの下の座るところ'),
  'cassatt_name': (4, '左下に、画家の署名がない。', '椅子のすその布に、文字の黒い線が見当たりません。', 'この模写には、左下の署名がありません。館の記録では、左下に「Mary Cassatt」と書かれています。', '画面の下のほう、左の椅子のすそ', '左下のすみに書かれているもの')},
 'turner': {
  'original': (1, '右の川に大きな茶色の帆が立ち、塀の上に黒い犬がいる。', '塀の犬と川の帆の両方が、明るい水と空を背に暗く見えます。', '川の帆も、塀の上の犬も、館の画像とそろっています。', '画面の右半分、塀と川のあたり', '塀の上にいるものと、川に立つ帆の数'),
  'turner_sail': (2, '右の川に、いちばん大きな茶色の帆がない。', '右の空が広く空き、小さな三角の帆だけが目立っています。', 'この模写では、右の川の大きな帆がありません。館の作品では、小さな三角の帆のすぐ左に、四角い大きな帆が立ちます。', '画面の右がわ、川の上', '小さな三角の帆の、すぐ左の空'),
  'turner_dog': (3, '低い塀の上に、黒い犬がいない。', '塀に前足をかけた白い小さな犬だけが、残っています。', 'この模写では、塀の上の黒い犬がいません。館の作品では、光る川を背に黒い犬が立ち、手前と遠くをつなぎます。', '画面のまん中より少し右、低い塀の上', '白い小さな犬の右上、塀の上')},
 'homer': {
  'original': (1, '右の水平線に二本の帆柱の船がいて、右上の雲の前を白い鳥がとぶ。', '小舟の右がわに、遠くの船と小さな鳥の両方が見えます。', '遠くの帆船も、小さな鳥も、館の画像とそろっています。', '画面の右半分、空と水平線', '水平線の上にいるものと、雲の前にいるもの'),
  'homer_ship': (1, '右の水平線に、帆船がいない。', '右の空が、横に流れる雲だけになっています。', 'この模写では、遠くの帆船がいません。館の作品では、二本の帆柱の船が右に見え、左の大きな帆とつり合います。', '画面の右半分、水平線のあたり', '小舟の右、水平線の上'),
  'homer_gull': (4, '右上の雲の前に、白い鳥がいない。', '灰色の雲の広い面に、白い点が一つもありません。', 'この模写では、雲の前の小さな鳥がいません。館の作品では、白い鳥が一羽、灰色の雲を背にとんでいます。', '画面の右上、灰色の雲のあたり', '青空の切れ間の右がわ、雲の前')},
 'gogh': {
  'original': (1, '左の草の中に青い上着の人がいて、農家の右の屋根に白い煙突がある。', '草の中の青と、屋根の上の白が、それぞれ小さく目立ちます。', '歩く人も、屋根の煙突も、館の画像とそろっています。', '画面の左半分、草地と農家', '草の中にいるものと、屋根の上に立つもの'),
  'gogh_man': (1, '左の草の中に、歩く人がいない。', '赤い花の左が、縦の草の線だけになっています。', 'この模写では、草の中の人がいません。館の作品では、青い上着の人が背中を見せて、農家のほうへ歩いています。', '画面の左がわ、草の中', '赤い花の株の、左上の草地'),
  'gogh_chimney': (3, '農家の右の屋根に、白い煙突がない。', '屋根の上の線が、とぎれずに横へつづいています。', 'この模写では、屋根の白い煙突がありません。館の作品では、右の屋根のてっぺんに、白く小さな煙突が立ちます。', '画面の左上、農家の屋根', '右の屋根の、いちばん高いところ')},
 'fragonard': {
  'original': (1, 'うしろの壁の境目はクッションの角のま上にあり、本の左右のページに文字の線がある。', '暗い壁と明るい壁の境目をたどると、クッションの先に行き着きます。', '壁の境目も、本の文字も、館の画像とそろっています。', 'うしろの壁と、手もとの本', '壁の境目とクッションの角の並び、それから本の右のページ'),
  'fragonard_wall': (1, 'うしろの壁の境目が右へずれ、暗い壁が広い。', '壁の境目をたどると、クッションの角ではなく椅子の背に行き着きます。', 'この模写では、壁の境目が右へずれ、明るい壁がせまくなっています。館の作品では、境目はクッションの角のま上に通ります。', '人物のうしろ、画面の右上の壁', '暗い壁と明るい壁の境目と、クッションの角の並び'),
  'fragonard_page': (3, '本の右のページに、文字の線がない。', '左のページには灰色の線があるのに、右だけが白いままです。', 'この模写では、右のページが白い紙のままです。館の作品では、左右どちらのページにも、文字の行が灰色の線で描かれます。', '手もとの、開いた本', '本の左のページと右のページ')},
}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    work = Path(sys.argv[1])
    made = json.loads((work / 'made.json').read_text())
    images = {x['depictstmsobjectid']: x['iiifurl'] for x in json.loads((work / 'nga.record.json').read_text())['images']}
    urls = {k: images[i] + '/full/!3600,3600/0/default.jpg' for k, i in NGA.items()}
    urls['degas'] = json.loads((work / 'degas.record.json').read_text())['primaryImage']
    works, variants = [], []
    for key, a in ART.items():
        a = dict(a)
        m, ref = made[key], made[key]['reference']
        img = np.asarray(Image.open(ROOT / ref['asset']).convert('RGB'))
        h, w = img.shape[:2]
        s = max(h, w) / 1400
        page, about, more, credit = a.pop('page'), a.pop('about', None), a.pop('more', []), a.pop('credit')
        sources = a.pop('sources', None) or nga(page, about, *more)
        tags, hue, picks, lights, detail = (a.pop(k) for k in ('tags', 'hue', 'picks', 'highlights', 'detail'))
        colors = []
        for x, y in picks:
            x, y = int(x * s), int(y * s)
            colors.append('#%02x%02x%02x' % tuple(int(v) for v in np.median(img[y - 5:y + 6, x - 5:x + 6].reshape(-1, 3), axis=0)))
        marks = []
        for title, text, (x0, y0, x1, y1) in lights:
            x0, y0, x1, y1 = x0 * s / w, y0 * s / h, min(x1 * s / w, 1), min(y1 * s / h, 1)
            marks.append({'title': title, 'text': text, 'region': {'x': round(x0, 4), 'y': round(y0, 4), 'w': round(x1 - x0, 4), 'h': round(y1 - y0, 4)}})
        works.append({**a, 'highlights': marks, 'detail': detail, 'sources': sources,
                      'rights': {'status': 'CC0', 'url': MET_OPEN if key == 'degas' else NGA_OPEN, 'modifiable': True, 'shippable': True, 'checkedOn': DAY, 'credit': credit},
                      'image': {'path': ref['asset'], 'width': ref['width'], 'height': ref['height'], 'sha256': ref['sha256'],
                                'sourceUrl': urls[key], 'sourceSha256': m['sourceSha256']},
                      'tags': tags, 'palette': colors, 'hue': hue, 'updatedOn': DAY})
        for name, (level, visual, alt, why, area, point) in VAR[key].items():
            v = m[name]
            variants.append({
                'id': 'v-' + v['sha256'][:8], 'artId': a['id'], 'asset': v['asset'], 'sha256': v['sha256'],
                'width': v['width'], 'height': v['height'], 'truth': 'original' if name == 'original' else 'altered', 'difficulty': level,
                'regions': [{'id': f'r{i + 1}', **r} for i, r in enumerate(v.get('regions', []))],
                'evidence': {'visual': visual, 'source': f"{a['museum']}の作品画像（{a['accession']}）", 'sourceUrl': page, 'altClue': alt, 'explanation': why},
                'hints': [ERA[key], look(area), compare(point)]})
    variants.sort(key=lambda v: (v['artId'], v['sha256']))   # 並び順から真偽が分からないように
    out = ROOT / 'data' / 'parts' / 'b'
    out.mkdir(parents=True, exist_ok=True)
    for fn, body in (('artworks', {'schemaVersion': 1, 'artworks': works}), ('variants', {'schemaVersion': 1, 'variants': variants})):
        (out / f'{fn}.json').write_text(json.dumps(body, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
