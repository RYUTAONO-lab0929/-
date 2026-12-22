#!/usr/bin/env python3
"""担当Cの台帳。文章と make_c.py の記録(made.json)から data/parts/c/ の artworks.json と variants.json を書く。

使い方: python tools/art/parts/c/build_c.py <作業フォルダ>
文章は館の公式記録をもとにした独自の日本語。確かめられない項目は「不明」。
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

from make_c import CROP

ROOT = Path(__file__).resolve().parents[4]
DAY = '2026-12-22'
MET, MET_API = 'https://www.metmuseum.org/art/collection/search/', 'https://collectionapi.metmuseum.org/public/collection/v1/objects/'
CMA, CMA_API = 'https://clevelandart.org/art/', 'https://openaccess-api.clevelandart.org/api/artworks/'
MET_POLICY, CMA_POLICY = 'https://www.metmuseum.org/policies/image-resources', 'https://www.clevelandart.org/open-access'
VIA = '（本文は検索索引に載った館の文で確認）'
MET_JA, CMA_JA = 'メトロポリタン美術館', 'クリーブランド美術館'


def src(label, url):
    return {'label': label, 'url': url, 'checkedOn': DAY}


def met(oid, *more):
    return [src(f'Met Collection API {oid}（作品名、年代、素材、寸法、館番号、公開区分、画像の所在）', MET_API + str(oid)), *more,
            src('Met 画像とデータの利用方針：CC0' + VIA, MET_POLICY)]


def cma(no):
    return [src(f'Cleveland Museum of Art Open Access API {no}（作品名、年代、技法、寸法、署名、解説、来歴、展覧会、CC0の表示）', CMA_API + no),
            src('Cleveland Museum of Art 作品ページ', CMA + no), src('Cleveland Museum of Art Open Access：CC0の画像は許可なしで利用と改変ができる', CMA_POLICY)]


def rights(policy, credit):
    return dict(status='CC0', url=policy, modifiable=True, shippable=True, checkedOn=DAY, credit=credit)


def person(ja, original, born, died, country, aliases=('不明',)):
    return {'ja': ja, 'original': original, 'aliases': list(aliases), 'born': born, 'died': died, 'country': country}


def size(h, w, d='不明'):
    return {'h': h, 'w': w, 'd': d, 'unit': 'cm'}


def when(text, a, b, sure):
    return {'text': text, 'from': a, 'to': b, 'certainty': sure}


CMA_IMG = 'https://openaccess-cdn.clevelandart.org/{0}/{0}_print.jpg'
JP_CMA = '日本、江戸（制作の場所の詳細は不明）'

# highlights の box と picks は、切り出したあとの原寸の画素
ART = {
 'hiroshige': dict(
  id='hiroshige-ohashi-shower', museum=CMA_JA, accession='1921.318',
  titles={'ja': '名所江戸百景 大はしあたけの夕立', 'original': 'Sudden Shower over Shin-Ōhashi Bridge and Atake, from One Hundred Famous Views of Edo'},
  artist=person('歌川広重', 'Utagawa Hiroshige', 1797, 1858, '日本', ['安藤広重（Ando Hiroshige）']),
  date=when('1857年', 1857, 1857, '館の記録による'), medium='多色摺木版画', technique='輪郭、色面、雨の線の版を重ねて摺る木版', support='紙', movement='浮世絵',
  dimensions=size(35.3, 23.2), signature='「廣重画」（館の記録は Signature: Hiroshige ga）。版元は魚屋栄吉、検閲印は改', place=JP_CMA,
  hitokoto='急な夕立です。橋の上の人たちが、かさやむしろをかぶって急いでいます。',
  highlights=[
   ('二つの向きの雨', '細い黒い線が、少しだけ向きを変えて何本も重なります。線だけで、強い雨の音まで聞こえそうです。', (300, 300, 1500, 1500)),
   ('橋をわたる人たち', 'かさを分け合う人、むしろをかぶる人。顔は見えなくても、足の運びで急いでいることが分かります。', (380, 1760, 1680, 2480)),
   ('雨の中のいかだ', '広い川に、いかだが一つだけうかびます。船頭もみのとかさを着けています。', (130, 1590, 1100, 1830))],
  detail=dict(
   composition='橋を右上がりの弧で大きく置き、向こう岸を逆の右下がりにする。二つの斜めの線が、画面をゆらす。',
   color='空の上はしの黒いぼかし、川の青緑、橋の黄みのある色、下の水の濃い藍。明るい橋が雨の中にうき上がる。',
   iconography='隅田川にかかる新大橋と、遠くの安宅のあたり。題は右上の赤い札と色紙形に入る。',
   history='1855年の大地震と火災の二年後に出た図で、建てなおされたばかりの大橋を描くと館は説明している。',
   provenance='C・W・シュラウプシュタッター（ニューヨーク）の旧蔵。1921年2月の競売、山中商会を経て、同年に館が収蔵。',
   exhibitions='1934年の館蔵日本版画展をはじめ、1959〜60年、1980年、1984年、1988年、2004〜05年、2025〜26年などの館内展に出品。', conservation='不明',
   comparisons='木版画なので同じ図の摺りが何枚も残る。メトロポリタン美術館にも一枚ある（JP643）。どれも広重の図の摺りとして大切にされている。', bibliography='不明'),
  sources=cma('1921.318') + [src('Met Collection API 36461（同じ図の別の摺り）', MET_API + '36461')],
  rights=rights(CMA_POLICY, 'The Cleveland Museum of Art. Gift from J. H. Wade, 1921.318'), sourceUrl=CMA_IMG.format('1921.318'),
  tags=['夕立', '雨の線', '木の橋', 'かさをさす人', 'いかだ', '川', '木版画'], hue='青',
  picks=[(1000, 90), (900, 700), (1100, 1500), (900, 2250), (1300, 3080), (1910, 520)]),
 'utamaro': dict(
  id='utamaro-firefly-catching', museum=CMA_JA, accession='1975.98.c',
  titles={'ja': '柳の下の蛍狩り（三枚つづきの左）', 'original': 'Catching Fireflies Beneath a Willow Tree (left)'},
  artist=person('喜多川歌麿', 'Kitagawa Utamaro', 1754, 1806, '日本'),
  date=when('1796年から1797年ごろ', 1796, 1797, '推定（館の表記は c.）'), medium='多色摺木版画', technique='墨の輪郭と色の版を重ね、夜空をぼかして摺る木版', support='紙', movement='浮世絵',
  dimensions=size(38.2, 25.6), signature='「哥麿筆」（館の記録は Utamaro hitsu）。版元は和泉屋市兵衛、検閲印は極', place=JP_CMA,
  hitokoto='夏の夜、うちわを高く上げてホタルを追いかけています。',
  highlights=[
   ('高くのびた腕とうちわ', '女の人は体をそらせ、うちわを空へ突き上げます。見上げる顔と腕が、一つの長い線になります。', (980, 150, 2250, 1650)),
   ('虫かごを持つ男の子', '小さな子が空を見上げています。さげた手には、つかまえたホタルを入れるかごがあります。', (1540, 1660, 2210, 3010)),
   ('柳の木と夜空', '黒いぼかしの夜空に、柳の枝と細い葉がうかびます。幹の線は太く、着物の線は細く刷り分けられています。', (0, 0, 1350, 1300))],
  detail=dict(
   composition='左に太い幹とこしかけた女性、中央に立つ女性、右に子どもを置く。空へ上がるうちわが、視線を画面の外へ引っぱる。',
   color='夜空の黒と、灰色がかった地に、布と着物の赤みのある色をしぼって使う。黒地に模様のある布が中央を引きしめる。',
   iconography='夏の楽しみである蛍狩り。うちわ、虫かご、柳がそろう。三枚つづき全体では、流れに入る男の子や、かごの虫をながめる娘も描かれる。',
   history='寛政の終わりごろの美人画。館は、風にゆれるそでが動きを伝えると紹介している。',
   provenance='ジェプサ・H・ウェイド三世の旧蔵。1975年に館へ寄贈。', exhibitions='1980年の日本木版画展（三枚つづきとして）、2017年の館の日本展示室に出品。', conservation='不明',
   comparisons='中央（1975.98.b）と右（1975.98.a）の二枚と合わせて一つの場面になる。館の寸法は三枚つづきで縦38.2、横76.8センチ。ここでの一枚の横は、全体を三等分した計算の値。',
   bibliography='Sherman E. Lee, "The Year in Review for 1975", The Bulletin of the Cleveland Museum of Art 63-2, 1976, cat. no. 165。'),
  sources=cma('1975.98.c') + [src('Cleveland Museum of Art Open Access API 1975.98（三枚つづき全体の記録）', CMA_API + '1975.98')],
  rights=rights(CMA_POLICY, 'The Cleveland Museum of Art. Gift of Jeptha H. Wade in honor of Emily V. Wade, 1975.98.c'), sourceUrl=CMA_IMG.format('1975.98.c'),
  tags=['ホタル', 'うちわ', '柳の木', '虫かご', '夏の夜', '着物', '子ども', '木版画'], hue='黒',
  picks=[(1700, 200), (1500, 700), (1400, 1350), (1250, 1900), (760, 2350), (1700, 2650)]),
 'sharaku': dict(
  id='sharaku-ebizo', museum=CMA_JA, accession='1930.205',
  titles={'ja': '四代目市川鰕蔵の竹村定之進', 'original': "Ichikawa Ebizō IV (Danjurō) as Takemura Sadanoshin in The Loving Wife's Parti-Colored Reins"},
  artist=person('東洲斎写楽', 'Tōshūsai Sharaku', '不明', '不明', '日本'),
  date=when('1794年', 1794, 1794, '館の記録による'), medium='多色摺木版画', technique='人物を大きく切り取り、暗い地の上に摺る木版', support='紙', movement='浮世絵',
  dimensions=size(36, 23.6), signature='「東洲斎写楽画」（館の記録は Toshusai Sharaku ga）。版元は蔦屋重三郎、検閲印は極', place=JP_CMA,
  hitokoto='ぐっと見開いた目と、結んだ手。歌舞伎役者の大きな顔です。',
  highlights=[
   ('見得をきる目', '黒くふちどった目の中で、小さな瞳が画面の左へ寄ります。上がったまゆと合わせて、強い気持ちが伝わります。', (730, 740, 1260, 1130)),
   ('組み合わせた手', '指の線は細く、少しぎこちなく曲がります。顔のはげしさに、手の静けさが向き合います。', (330, 2700, 1440, 3260)),
   ('三つ重ねの四角の紋', '着物にある入れ子の四角は、市川家のしるしです。館も、この紋で役者が分かると説明しています。', (1780, 2880, 2110, 3260))],
  detail=dict(
   composition='胸から上を画面いっぱいに置く。顔は左、体は右へ広がり、えりの線が顔から手へ流れる。',
   color='暗い灰色の地に、だいだい色の着物と白い顔。使う色が少ないので、髪とまゆの黒が強く見える。',
   iconography='芝居「恋女房染分手綱」の竹村定之進。追放される娘と、最後に同じ舞台に立つことを許された役だと館は説明している。',
   history='人気の役者を描く「役者絵」の一枚。歌舞伎の見せ場でとる決めのしぐさを見得という。写楽が活動したのは1794年から翌年までと館は記している。',
   provenance='山中商会からエドワード・L・ウィットモアへ。1930年、同氏の遺贈により館が収蔵。',
   exhibitions='1934年、1944〜45年、1973年、1984年、2004〜05年、2025〜26年の館内展に出品。', conservation='不明',
   comparisons='同じ図の摺りはメトロポリタン美術館にもある（JP2650）。色や地の調子は一枚ごとに少しずつ違う。',
   bibliography='Howard C. Hollis, "The Edward Loder Whittemore Collection of Japanese Prints", The Bulletin of the Cleveland Museum of Art 17-4, 1930。'),
  sources=cma('1930.205') + [src('Met Collection API 37353（同じ図の別の摺り）', MET_API + '37353')],
  rights=rights(CMA_POLICY, 'The Cleveland Museum of Art. Bequest of Edward L. Whittemore, 1930.205'), sourceUrl=CMA_IMG.format('1930.205'),
  tags=['歌舞伎役者', '大きな顔', 'にらむ目', 'だいだい色の着物', '四角の紋', '組んだ手', '木版画'], hue='赤',
  picks=[(500, 500), (1200, 450), (1150, 1250), (300, 2250), (1750, 2150), (1200, 2300)]),
 'korin': dict(
  id='korin-yatsuhashi', museum=MET_JA, accession='53.7.1, .2',
  titles={'ja': '八橋図屏風（一双のうち一隻）', 'original': 'Irises at Yatsuhashi (Eight Bridges)'},
  artist=person('尾形光琳', 'Ogata Kōrin', 1658, 1716, '日本'),
  date=when('1709年より後', 1710, 1716, '推定（館の表記は after 1709）'), medium='墨と彩色', technique='金箔の地に、群青や緑の面で花と葉を平らに描く', support='紙（六曲屏風）', movement='琳派',
  dimensions=size(179.1, 371.5), signature='画面の右下に署名と赤い印。館による翻刻は未確認', place='日本（制作の場所の詳細は不明）',
  hitokoto='金色の水べに、カキツバタと折れまがる橋。人はだれもいません。',
  highlights=[
   ('折れまがる橋', '灰色の橋が、左下から右上へ、角をつけて曲がります。墨のにじみが、古い板のように見えます。', (30, 40, 1390, 670)),
   ('青い花のくり返し', '花は濃い青と明るい青の二色ほど。似た形が高くなり低くなり、音楽のようにつづきます。', (690, 60, 1950, 840)),
   ('何も描かない金色', '水も空も描かれず、金箔だけが広がります。見る人が、水の光を思いうかべるところです。', (1330, 560, 1900, 910))],
  detail=dict(
   composition='橋が画面を大きく折れて横切り、花の群れが高さを変えて並ぶ。折り目で六つの面に分かれ、立てると奥行きが生まれる。',
   color='金、群青、緑、灰色がほとんどすべて。面をぬり分けるだけで、花の重なりを見せる。',
   iconography='「伊勢物語」の八橋の場面。都をはなれた男がカキツバタを見て、花の名を各句の頭に置いた歌をよむ。光琳は人物を描かず、花と橋だけにした。',
   history='昔からの描き方では水べにすわる一行が描かれたが、光琳は花と長い板の橋だけにしぼったと館は説明している。',
   provenance='1953年、山中商会を通じて館が購入（ルイーザ・エルドリッジ・マクバーニー基金）。最初の注文主までの来歴は不明。',
   exhibitions='2012年、根津美術館で同館の燕子花図屏風と並べて展示。ほかは不明。', conservation='不明',
   comparisons='根津美術館の《燕子花図屏風》（国宝）は、橋を描かない、光琳の先の作品。どちらも大切な別々の作品である。この台帳では一双のうち一隻だけをのせ、寸法は一隻の外側のもの。',
   bibliography='Designing Nature: The Rinpa Aesthetic in Japanese Art, The Metropolitan Museum of Art。'),
  sources=met(39664, src('Met Heilbrunn Timeline：八橋の場面、花と橋だけの構成' + VIA, 'https://www.metmuseum.org/toah/works-of-art/53.7.1-2'),
              src('Met 論考 The Rinpa Experience of Nature：来歴、根津美術館での展示' + VIA, 'https://www.metmuseum.org/perspectives/japan-rinpa-school-screens')),
  rights=rights(MET_POLICY, 'The Metropolitan Museum of Art, New York. Purchase, Louisa Eldridge McBurney Gift, 1953'), sourceUrl='https://images.metmuseum.org/CRDImages/as/original/DT231.jpg', page=MET + '39664',
  tags=['カキツバタ', '折れた橋', '金箔', '青い花', '緑の葉', '屏風', '水べ'], hue='金',
  picks=[(1500, 780), (840, 230), (1760, 120), (850, 660), (420, 300), (1150, 890)]),
 'songbird': dict(
  id='song-bird-plum', museum=CMA_JA, accession='1985.371',
  titles={'ja': '白梅と小鳥', 'original': '白梅與禽 / Bird on a Flowering Branch'},
  artist=person('作者不明（南宋の画家）', 'Unidentified artist, Southern Song dynasty', '不明', '不明', '中国'),
  date=when('12世紀', 1100, 1199, '推定（館の表記は 1100s）'), medium='墨と彩色', technique='細い筆で羽を重ね、花びらを淡い白でぬる', support='絹（画帖の一枚を掛軸に仕立てる）', movement='南宋の宮廷風の花鳥画',
  dimensions=size(23.8, 24.5), signature='不明。左上に元代の公印、右下に読みきれない印の一部がある', place='中国、杭州（館の推定）',
  hitokoto='白い梅の枝で、小鳥がふっくらと体を丸めています。',
  highlights=[
   ('ふくらんだ小鳥', 'オスのジョウビタキの仲間です。黒い羽、だいだいのおなか、細い尾が、短い筆の線で描き分けられています。', (480, 830, 1320, 2150)),
   ('咲く花とつぼみ', '開いた花、横を向いた花、丸いつぼみ。早い春の、少しずつ進む時間が見えます。', (2150, 1200, 2860, 2000)),
   ('左上の赤い印', '館によると、元の時代に宮中の書画に使われた公の印です。絵がたどった道のりを伝えます。', (120, 15, 620, 510))],
  detail=dict(
   composition='枝は左下から右上へのび、鳥は左の枝先で右を向く。広く残した絹の地が、冷たい空気を感じさせる。',
   color='茶色の絹に、鳥のだいだいと黒、花の白。時間がたって絹の色が深くなり、白がやわらかく見える。',
   iconography='花をつけた梅と、枝にとまる鳥。早春の場面だと館は説明している。',
   history='もとは小さな画帖の一枚で、のちに日本で掛軸になった。茶の湯の床の間で楽しむためだろうと館は考えている。羽の細かな描写は、南宋の宮廷の絵の特色だという。',
   provenance='井上侯爵家、J・P・デュボスク（パリ）、ケルヴィン・スミス夫妻を経て、1985年に館が収蔵。',
   exhibitions='1980〜82年「Eight Dynasties of Chinese Painting」（カンザスシティ、クリーブランド、東京国立博物館）、1988年、2004年、2017年の館内展に出品。', conservation='不明',
   comparisons='不明', bibliography='Wai-kam Ho ほか, Eight Dynasties of Chinese Painting, 1980, cat. no. 44。'),
  sources=cma('1985.371'), rights=rights(CMA_POLICY, 'The Cleveland Museum of Art. The Kelvin Smith Collection, given by Mrs. Kelvin Smith, 1985.371'), sourceUrl=CMA_IMG.format('1985.371'),
  tags=['小鳥', '白い梅', 'つぼみ', '赤い印', '枝', '絹の絵', '早春'], hue='茶',
  picks=[(1700, 700), (1150, 1300), (850, 1250), (2700, 1820), (700, 2790), (180, 440)]),
 'birds': dict(
  id='habiballah-concourse-birds', museum=MET_JA, accession='63.210.11',
  titles={'ja': '鳥たちの集い（「鳥の言葉」の一葉）', 'original': '"The Concourse of the Birds", Folio 11r from a Mantiq al-Tayr (Language of the Birds)'},
  artist=person('ハビーブッラー（サーヴェの）', 'Habiballah of Sava', '不明', '不明', 'イラン'),
  date=when('1600年ごろ', 1590, 1610, '推定（館の表記は ca. 1600）'), medium='墨、不透明水彩、金、銀', technique='細い筆で小さな鳥や草を描き、金をちらした紙に合わせる', support='紙', movement='サファヴィー朝の写本絵画',
  dimensions=size(25.4, 11.4), signature='画家の署名があると館は説明している。画面での位置は未確認', place='イラン、イスファハーン',
  hitokoto='いろいろな鳥が集まって、長い旅の相談をしています。',
  highlights=[
   ('話をするヤツガシラ', '右の岩に立つ、冠のある茶色い鳥です。館によると、旅に出る前の仲間たちに語りかけています。', (985, 1700, 1290, 1880)),
   ('羽を広げたクジャク', '丸い尾羽の一枚一枚に、目のような模様があります。まわりの鳥はみな、ちがう種類の姿です。', (440, 1520, 700, 1900)),
   ('わくの外へのびる木', '木は金色の空を越え、青い紙の余白までのびています。絵の世界が、外へつながっていくようです。', (20, 60, 1080, 1950))],
  detail=dict(
   composition='縦長の画面を、左上の木と、斜めに流れる暗い小川が分ける。鳥は輪を描くように散らばり、右の岩へ目が向かう。',
   color='青むらさきの地に、金の空、岩の桃色と黄土色。余白の紺の紙にも金がちらされている。',
   iconography='詩人アッタールの「鳥の言葉」の場面。鳥は一つ一つの魂を、ヤツガシラは導き手を表し、鳥の王シームルグを探す旅は神を求める道のたとえとされる。右はしの人は狩人の姿。',
   history='本そのものは15世紀に作られ、この絵はおよそ百年あとに加えられた。写本の中で、中心の物語を描く絵はこれだけだと館は説明している。',
   provenance='1963年、フレッチャー基金により収蔵。それより前の来歴は、今回の確認では不明。', exhibitions='不明', conservation='不明',
   comparisons='同じ画家の《牡馬》（1992.51）もメトロポリタン美術館にある。この台帳の画像は、33×20.8センチの頁のうち、木がのびた部分をふくむ絵のまわりだけを切り出したもの。寸法は館が示す絵の部分の値。', bibliography='不明'),
  sources=met(451725, src('Met 作品ページ：署名、場面、制作の時期' + VIA, MET + '451725'), src('Met 論考：ヤツガシラ、鳥の旅の意味' + VIA, 'https://www.metmuseum.org/perspectives/conference-birds-seeking-unity-with-divine')),
  rights=rights(MET_POLICY, 'The Metropolitan Museum of Art, New York. Fletcher Fund, 1963'), sourceUrl='https://images.metmuseum.org/CRDImages/is/original/DP234083.jpg', page=MET + '451725',
  tags=['たくさんの鳥', 'クジャク', 'ヤツガシラ', '金色の空', '大きな木', '小川', '物語の絵'], hue='紫',
  picks=[(200, 250), (110, 1350), (780, 1620), (560, 1790), (850, 2260), (200, 2230)]),
 'bouquet': dict(
  id='bundi-flower-bouquet', museum=CMA_JA, accession='2018.161',
  titles={'ja': '草地からのびる花束', 'original': 'Still Life: Bouquet of Flowers Emerging from the Grass'},
  artist=person('作者不明（ブンディの画家）', 'Unidentified artist, Rajput Kingdom of Bundi', '不明', '不明', 'インド'),
  date=when('1750年ごろ', 1740, 1760, '推定（館の表記は c. 1750、範囲は1740年から1760年）'), medium='ゴムテンペラ', technique='不透明な絵の具で花をぬり、細い線で花びらと葉の筋を描く', support='紙', movement='ラージプート絵画（ブンディ）',
  dimensions=size(32.4, 23.5), signature='不明（館の記録に銘文の記載はない）', place='インド北西部、ラージャスターン、ブンディ王国',
  hitokoto='一本の茎から、ちがう花がつぎつぎに咲いています。',
  highlights=[
   ('まん中の赤いケシ', 'いちばん大きな花は、赤いケシだと館は説明しています。ぎざぎざの花びらが、火のように広がります。', (920, 1650, 1700, 2380)),
   ('うず巻きの黄色い花', '丸い線を何重にも重ねた花が、大小二つならびます。本物そっくりというより、もようのような花です。', (690, 1260, 1140, 1715)),
   ('草地からのびる葉', '花びんはありません。大きく切れこんだ葉と茎が、暗い草地からそのまま立ち上がります。', (530, 2300, 2030, 2960))],
  detail=dict(
   composition='赤い花をまん中の低い所に置き、上へ行くほど花を小さくして、山の形にまとめる。まわりの空は広く残す。',
   color='うすい青緑の空に、赤、黄、もも色、青むらさきの花。下の草地は深い緑で、外わくの赤が全体をひきしめる。',
   iconography='一本の茎に、いろいろな種類の花が咲く。花束が、魔法のように地面から育つ姿だと館は説明している。',
   history='ヨーロッパ風の花の絵は、ムガル皇帝ジャハーンギールの時代（1605年から1627年）にインドの細密画で好まれるようになった。外国から来た版画をもとに、インドの画家が自分たちのやり方で描いたという。この絵は、その後ラージャスターンの宮廷で描かれた。',
   provenance='キャサリン・グリン・ベンカイムとバーバラ・ティマー（ビバリーヒルズ）の旧蔵。2018年、一部購入、一部寄贈により館が収蔵。',
   exhibitions='2023〜24年「Nature Supernatural」（クリーブランド美術館）。', conservation='不明。画面には、絵の具がはがれた所や紙のしわが見える。',
   comparisons='不明', bibliography='不明'),
  sources=cma('2018.161'), rights=rights(CMA_POLICY, 'The Cleveland Museum of Art. Purchase and partial gift from the Catherine and Ralph Benkaim Collection; Severance and Greta Millikin Purchase Fund, 2018.161'), sourceUrl=CMA_IMG.format('2018.161'),
  tags=['花束', '赤いケシ', '黄色い花', '草地', '赤いわく', 'インドの細密画', '大きな葉'], hue='緑',
  picks=[(400, 1900), (1000, 2050), (950, 1650), (1200, 1270), (1500, 2640), (1000, 3090)]),
 'unicorn': dict(
  id='unicorn-rests-garden', museum=MET_JA, accession='37.80.6',
  titles={'ja': '囲いの中の一角獣（連作「一角獣のタペストリー」）', 'original': 'The Unicorn Rests in a Garden (from the Unicorn Tapestries)'},
  artist=person('作者不明（下絵はフランス、織りは南ネーデルラント）', 'Unidentified; French (cartoon), South Netherlandish (woven)', '不明', '不明', '南ネーデルラント'),
  date=when('1495年から1505年', 1495, 1505, '館の記録による'), medium='タペストリー（つづれ織り）', technique='毛のたて糸に、毛、絹、銀、金めっきの糸を織りこむ', support='織物', movement='中世末期の千花模様のタペストリー',
  dimensions=size(368, 251.5), signature='飾り文字「A」と「E」のしるしがあるが、だれを指すかは不明', place='南ネーデルラント（織った場所）',
  hitokoto='花でいっぱいの庭で、白い一角獣が静かにすわっています。',
  highlights=[
   ('長い一本の角', '白い角は、らせんの模様をつけてまっすぐのびます。暗い花の庭を背に、いちばん目立つ線です。', (760, 740, 1060, 1450)),
   ('まるい木の柵', '柵は低く、とびこえられそうです。首輪は金の鎖で木につながれています。', (380, 1430, 2050, 2920)),
   ('数えきれない花', '地面も空もなく、画面いっぱいに草花が織られています。一本一本、葉の形がちがいます。', (60, 2900, 2500, 3680))],
  detail=dict(
   composition='中央に木、一角獣、柵を重ね、まわりを花で同じ密さにうめる。奥行きより、模様の広がりを大切にした画面。',
   color='黒に近い紺と緑の地に、一角獣の白、柵のだいだい、花の赤と黄。',
   iconography='体の赤いしずくは傷ではなく、上の木のザクロの汁だと館は説明している。飾り文字のAとEは、連作のどれにも織りこまれている。',
   history='一角獣を追う物語をふくむ連作の一枚。はじめの注文主は分かっていない。',
   provenance='1680年、フランソワ六世・ド・ラ・ロシュフーコーのパリの財産目録にのる。のちヴェルトゥイユの城へ。革命期に持ち出され、1850年代に取りもどされた。1920年代にロックフェラー二世が購入し、1937年に館へ寄贈。',
   exhibitions='不明', conservation='不明', comparisons='同じ連作の《一角獣は小川をわたる》なども館にある。', bibliography='The Unicorn Tapestries, The Metropolitan Museum of Art。'),
  sources=met(467642, src('Met 作品ページ：鎖、ザクロ、柵、来歴' + VIA, MET + '467642'), src('Met 作品ページ 467639：連作と飾り文字' + VIA, MET + '467639')),
  rights=rights(MET_POLICY, 'The Metropolitan Museum of Art, New York. Gift of John D. Rockefeller Jr., 1937'), sourceUrl='https://images.metmuseum.org/CRDImages/cl/original/DP118991.jpg', page=MET + '467642',
  tags=['一角獣', '白い角', '花の庭', '木の柵', 'ザクロの木', '織物', '飾り文字'], hue='緑',
  picks=[(1300, 2080), (560, 2600), (1190, 1050), (1500, 560), (1460, 3300), (2160, 950)]),
 'merian': dict(
  id='merian-convolvulus-moth', museum=CMA_JA, accession='2019.9',
  titles={'ja': 'ヒルガオとスズメガの変態', 'original': 'Convolvulus and Metamorphosis of the Convolvulus Hawk Moth'},
  artist=person('マリア・ジビーラ・メーリアン', 'Maria Sibylla Merian', 1647, 1717, 'ドイツ（オランダで活動）'),
  date=when('1670年から1690年ごろ', 1670, 1690, '推定（館の表記は c. 1670–90）'), medium='水彩、一部に不透明水彩', technique='黒チョークか黒鉛の下描きの上に、細い筆で彩色する', support='ヴェラム（動物の皮を加工した紙）', movement='博物画',
  dimensions=size(28.9, 37.2), signature='右下に茶色のインクで「M. Sybilla Merian」', place='オランダ（館の区分。描いた場所の詳細は不明）',
  hitokoto='いもむしが、さなぎになり、大きなガになります。',
  highlights=[
   ('羽を広げたスズメガ', '灰色の羽の細かな模様と、赤い帯のある体。ぐるぐる巻いた口まで描かれています。', (1170, 110, 2110, 800)),
   ('大きないもむし', '体の節、もよう、しっぽの角。生きているものを育ててながめた人の目が感じられます。', (950, 1230, 2080, 1790)),
   ('さなぎの姿', 'つるの下や右がわに、色のちがうさなぎが置かれています。影があるので、紙の上に本当にあるようです。', (2320, 1750, 2700, 1910))],
  detail=dict(
   composition='横にのびるつるを軸に、虫と花を重ならないように置く。上の大きなガと中央のいもむしが、画面の中心になる。',
   color='うすい灰色の地に、花の桃色と青、葉の緑。黒いいもむしと灰色のガが、まわりの淡い色を引きしめる。',
   iconography='スズメガの一生と、その虫が好むヒルガオ。画面をにぎやかにするため、ほかの種類の虫も加えられていると館は説明している。',
   history='メーリアンは、いもむしを自分で育てて観察した、17世紀の大切な昆虫研究者。まま父から細密画を学び、絵と科学を結びつけた。',
   provenance='1999年7月、ロンドンの競売。アムステルダムの個人蔵を経て、2019年に館が収蔵。',
   exhibitions='2023〜24年「Making Her Mark」（ボルティモア美術館、オンタリオ美術館）に出品。', conservation='不明',
   comparisons='金色のふちは台紙の飾り。館の寸法は絵の部分が縦28.9、横37.2センチ、台をふくむ全体が縦41、横54.7センチ。',
   bibliography='Ella Reitsma, Maria Sibylla Merian & Daughters: Women of Art and Science, 2008, pp. 110-111。'),
  sources=cma('2019.9'), rights=rights(CMA_POLICY, 'The Cleveland Museum of Art. John L. Severance Fund, 2019.9'), sourceUrl=CMA_IMG.format('2019.9'),
  tags=['スズメガ', 'いもむし', 'さなぎ', 'ヒルガオ', '青い花', '虫の絵', '観察'], hue='白',
  picks=[(700, 2300), (1300, 400), (1100, 2170), (1970, 1650), (1000, 900), (2480, 1830)]),
}

ERA = {
 'hiroshige': '1857年の木版画です。建てなおされたばかりの大きな橋と、急な雨が題材です。',
 'utamaro': '1796年ごろの木版画です。夏の夜の蛍狩りに、うちわや小さな道具がいくつも出てきます。',
 'sharaku': '1794年の木版画です。舞台の役者の顔を、少ない線で大きく見せています。',
 'korin': '1709年より後の屏風です。橋と花だけを、金色の地にくり返して並べています。',
 'songbird': '12世紀の中国の絵です。鳥の羽や花のつぼみまで、細かく見て描かれています。',
 'birds': '1600年ごろのイランの写本の絵です。旅に出る前の鳥たちが、一羽ずつちがう姿で集まります。',
 'bouquet': '1750年ごろのインドの宮廷の絵です。一本の茎に、いろいろな花が山の形に集まって咲きます。',
 'unicorn': '1500年ごろの大きな織物です。暗い花の庭に、一角獣と飾り文字が織りこまれています。',
 'merian': '17世紀の終わりごろの、虫と花の観察の絵です。一ぴきずつ、向きや姿を描き分けています。',
}
LOOK, COMPARE = 'を、大きくして見てみましょう。', 'を、館の画像と比べてみましょう。'

# (難度, 見た目, 別の手がかり, 解説, 領域, 該当点)
VAR = {
 'hiroshige': {
  'original': (1, 'いかだは川の左よりにうかび、橋の右よりに、むしろをかぶって一人で歩く人がいる。', 'いかだの場所と、橋の上の人の数の二つがそろっています。',
   'いかだの場所も、橋をわたる人たちも、館の画像とそろっています。', '川の水面と橋の上', 'いかだがうかぶ場所と、橋の右よりを歩く人'),
  'hiroshige_raft': (1, 'いかだが川の中ほどから右よりにあり、左の水面には雨だけがある。', 'いかだの右はしが、かさを分け合う二人よりも右まで来ています。',
   'この模写では、いかだが右へ動いています。館の作品では、いかだは川の左よりにあり、右はしは画面の中ほどで終わります。', '川の水面', 'いかだと船頭がうかぶ、左右の場所'),
  'hiroshige_walker': (2, '橋の右よりに人がいなく、欄干がとぎれずにつづく。', '橋の上の人の組は、左から三つで終わっています。',
   'この模写では、むしろをかぶって歩く人が一人足りません。館の作品では、二人連れの右ななめ上に、その人がいます。', '橋の右半分', '二人連れの右がわを歩く人と、うしろの欄干')},
 'utamaro': {
  'original': (1, '男の子の手に四角い虫かごがあり、立つ女性の髪に長いかんざしが一本出ている。', '虫かごと、長いかんざしの二つがそろっています。',
   '男の子の持ちものも、髪かざりも、館の画像とそろっています。', '立っている女の人と男の子', '髪にさした長いかんざしと、男の子が手にさげたもの'),
  'utamaro_cage': (1, '男の子のにぎった手の下に、何もさがっていない。', '手は、ものをつまむ形のままです。',
   'この模写では、虫かごがありません。館の作品では、男の子は四角い虫かごをさげています。つかまえたホタルを入れる道具です。', '右がわの男の子', '男の子が手にさげたもの'),
  'utamaro_pin': (3, '空を見上げる女性の頭の上に、地の色だけが広がる。', 'すわった女性の髪には、かんざしが何本もさしてあります。',
   'この模写では、立つ女性の長いかんざしが一本ありません。館の作品では、髪からななめ上へ、細く長くつき出ています。', '空を見上げる女の人の頭', '髪からななめ上へ出ているもの')},
 'sharaku': {
  'original': (1, 'もみあげは耳たぶの高さまで長くのび、瞳は左右とも画面の左へ寄っている。', 'もみあげの長さと、瞳の向きの二つがそろっています。',
   '髪の長さも、瞳の向きも、館の画像とそろっています。', '顔のまわり', '耳の前の髪の長さと、左右の瞳の場所'),
  'sharaku_lock': (2, '耳の前の黒い髪が、耳の中ほどの高さで終わる。', '髪の先とほおの下の線との間に、広い白い所があります。',
   'この模写では、耳の前の髪が短くなっています。館の作品では、髪の先が耳たぶの近くまで長くのびます。', '耳の前', '黒い髪の先が、耳のどの高さまで届くか'),
  'sharaku_gaze': (4, '左右の瞳が画面の右へ寄り、左がわの白目が広い。', '顔は左を向いているのに、目だけが右へもどっています。',
   'この模写では、瞳が右へ寄っています。館の作品では、瞳は左右とも画面の左へ寄り、右がわの白目が広く残ります。', '左右の目', '瞳の両わきに残る、白目の広さ')},
 'korin': {
  'original': (1, '中央の折り目の下に、葉だけの小さな株がある。橋の右よりの下に、格子に組んだ杭がある。', 'はなれた小さな株と、橋の下の杭の二つがそろっています。',
   '小さな株も、橋の下の杭も、館の画像とそろっています。', '画面の中央の折り目のまわり', '下のはしに生える葉と、橋の下の杭'),
  'korin_sprout': (2, '中央の折り目の下のはしに、金色の地だけが見える。', '右がわの二つの面と同じように、下が広くあいています。',
   'この模写では、はなれて生える葉の株がありません。館の作品では、中央の折り目をまたいで、下のはしに葉だけの株があります。', '画面の中央の下のほう', '折り目のまわりで、下のはしから生える葉'),
  'korin_piles': (3, '橋が平らになる所の、右よりの下に杭がない。', '橋のほかの曲がりかどには、格子の杭が見えています。',
   'この模写では、橋をささえる杭が一組足りません。館の作品では、橋の右よりの下に、四本の杭が格子に組まれています。', '橋の右半分', '平らな橋げたのすぐ下にある杭')},
 'songbird': {
  'original': (1, '尾は細長く、体の下へ大きくのびる。左上の枝先に、つぼみが二つある。', '尾の長さと、左上のつぼみの数の二つがそろっています。',
   '尾の長さも、つぼみの数も、館の画像とそろっています。', '小鳥と、左上の枝', '尾の先が届く高さと、枝先のつぼみの数'),
  'songbird_tail': (2, '尾が短く、先が下の白い花まで届かない。', '尾の先と、左下のつぼみとの間が広くあいています。',
   'この模写では、尾が短くなっています。館の作品では、尾の先は、中ほどに咲く白い花と同じ高さまで届きます。', '小鳥の体の下のほう', '尾の先と、となりの白い花の高さ'),
  'songbird_bud': (4, '左上の枝先に、白いつぼみが一つしかない。', '赤い芽の右がわに、絹の地だけが見えます。',
   'この模写では、つぼみが一つ足りません。館の作品では、赤い小さな芽をはさんで、左右に一つずつつぼみがあります。', '左上の枝先', '赤い小さな芽の両わきにある、白いつぼみの数')},
 'birds': {
  'original': (1, '緑のオウムの下に黒いカラスが立ち、右の岩の上の白いハトは左を向く。', 'カラスの姿と、ハトの向きの二つがそろっています。',
   'カラスも、ハトの向きも、館の画像とそろっています。', '右下の鳥たち', '緑のオウムの下にいる鳥と、岩の上の白いハトの向き'),
  'birds_crow': (2, '緑のオウムの下に、青むらさきの地だけが見える。', '長いくちばしのサギの上に、何もいません。',
   'この模写では、黒いカラスがいません。館の作品では、オウムと白い水鳥の間に、大きな黒いカラスが立っています。', '右下の、緑のオウムのまわり', 'オウムの下、サギのくちばしの先にいる鳥'),
  'birds_dove': (3, '右の岩の上の白いハトが、金のわくのある右を向く。', '茶色いヤツガシラと、尾を向け合う形になっています。',
   'この模写では、白いハトが右を向いています。館の作品では、ハトは左を向き、話をするヤツガシラの方を見ています。', '右の岩の上', 'ヤツガシラのとなりにいる、白いハトの向き')},
 'bouquet': {
  'original': (1, '花束のてっぺんから、つぼみの並ぶ枝が左へたれる。左下の草には、だいだい色の花が咲く。', '左上の枝と、左下の花の二つがそろっています。',
   'てっぺんの枝も、左下の草の花も、館の画像とそろっています。', '花束のてっぺんと、左下の草地', '左へたれるつぼみの枝と、草の先の花'),
  'bouquet_spray': (2, '花束のてっぺんの左がわに、青緑の空だけが見える。', 'いちばん上の赤い花が、花束の先になっています。',
   'この模写では、つぼみの枝がありません。館の作品では、てっぺんの赤い花から、もも色のつぼみをつけた枝が左へたれています。', '花束のてっぺんのまわり', 'いちばん上の赤い花から、左へのびるもの'),
  'bouquet_bloom': (3, '左下の細い草に、花がついていない。', '右の草地では、赤い花が草の上に咲いています。',
   'この模写では、だいだい色の花が一つ足りません。館の作品では、左の細い草の先に、上向きの花が咲いています。', '画面の左下の草地', '細い草の、いちばん上')},
 'unicorn': {
  'original': (1, '角は木の葉の近くまで長くのび、右下のすみに飾り文字と赤いひもがある。', '角の長さと、右下の飾り文字の二つがそろっています。',
   '角の長さも、飾り文字も、館の画像とそろっています。', '一角獣の頭の上と、右下のすみ', '角の先が届く高さと、花の間の飾り文字'),
  'unicorn_horn': (1, '角が短く、先が木の幹の飾り文字の中ほどで終わる。', '角の先の左上に、草花がとぎれずにつづいています。',
   'この模写では、角が短くなっています。館の作品では、角の先は、幹の飾り文字より高い所まで届きます。', '一角獣の頭の上', '角の先と、木の幹にある飾り文字の高さ'),
  'unicorn_cipher': (3, '右下のすみが花だけでうまり、飾り文字も赤いひももない。', '左右の上のすみと、木の幹には飾り文字があります。',
   'この模写では、右下の飾り文字がありません。館の作品では、赤いひもで結ばれた二つの文字が、花の間に織りこまれています。', '画面の右下のすみ', '花の間に織りこまれた文字とひも')},
 'merian': {
  'original': (1, '右がわに黒いさなぎがあり、左上の淡い色のガは、羽の先を右上へ向ける。', '黒いさなぎと、左上のガの向きの二つがそろっています。',
   'さなぎも、左上のガの向きも、館の画像とそろっています。', '画面の左上と右がわ', '左上のガの羽の向きと、右がわのさなぎ'),
  'merian_pupa': (1, '右の緑のいもむしの下に、紙の地だけが見える。', '黒っぽい影も見あたりません。',
   'この模写では、黒いさなぎがありません。館の作品では、右がわに、つやのある黒いさなぎが影をつけて描かれています。', '画面の右がわ', '緑のいもむしの下、ハートの形の葉の右にあるもの'),
  'merian_moth': (3, '左上の淡い色のガの羽の先が、左上を向いている。', '小さな頭とあしが、体の左よりにあります。',
   'この模写では、左上のガが左右逆向きです。館の作品では、大きな羽の先が右上へのび、頭は右よりにあります。', '画面の左上', '淡い色のガの、羽の先が向く方向')},
}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    made = json.loads((Path(sys.argv[1]) / 'made.json').read_text())
    works, variants = [], []
    for key, a in ART.items():
        a = dict(a)
        x0, y0, x1, y1 = CROP[key]
        W, H = x1 - x0, y1 - y0
        m, ref = made[key], made[key]['reference']
        img = np.asarray(Image.open(ROOT / ref['asset']).convert('RGB'))
        s = img.shape[1] / W
        a['highlights'] = [{'title': t, 'text': b, 'region': {'x': round(r[0] / W, 4), 'y': round(r[1] / H, 4), 'w': round((r[2] - r[0]) / W, 4), 'h': round((r[3] - r[1]) / H, 4)}}
                           for t, b, r in a['highlights']]
        colors = []
        for x, y in a.pop('picks'):
            x, y = int(x * s), int(y * s)
            colors.append('#%02x%02x%02x' % tuple(int(v) for v in np.median(img[y - 5:y + 6, x - 5:x + 6].reshape(-1, 3), axis=0)))
        tags, hue, url, page = a.pop('tags'), a.pop('hue'), a.pop('sourceUrl'), a.pop('page', CMA + a['accession'])
        works.append({**a, 'image': {'path': ref['asset'], 'width': ref['width'], 'height': ref['height'], 'sha256': ref['sha256'], 'sourceUrl': url, 'sourceSha256': m['sourceSha256']},
                      'tags': tags, 'palette': colors, 'hue': hue, 'updatedOn': DAY})
        for name, (level, visual, alt, why, area, point) in VAR[key].items():
            v = m[name]
            variants.append({
                'id': 'v-' + v['sha256'][:8], 'artId': a['id'], 'asset': v['asset'], 'sha256': v['sha256'], 'width': v['width'], 'height': v['height'],
                'truth': 'original' if name == 'original' else 'altered', 'difficulty': level,
                'regions': [{'id': f'r{i + 1}', **r} for i, r in enumerate(v.get('regions', []))],
                'evidence': {'visual': visual, 'source': f"{a['museum']}の作品画像（{a['accession']}）", 'sourceUrl': page, 'altClue': alt, 'explanation': why},
                'hints': [ERA[key], area + LOOK, point + COMPARE]})
    variants.sort(key=lambda v: (v['artId'], v['sha256']))   # 並び順から真偽が分からないように
    out = ROOT / 'data' / 'parts' / 'c'
    out.mkdir(parents=True, exist_ok=True)
    for fn, body in (('artworks', {'schemaVersion': 1, 'artworks': works}), ('variants', {'schemaVersion': 1, 'variants': variants})):
        (out / f'{fn}.json').write_text(json.dumps(body, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
