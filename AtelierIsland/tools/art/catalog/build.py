"""5番目の手順: 選んだ作品、画像の記録、日本語の訳、目で見て外した一覧を合わせて data/catalog を作る。

使い方: python -I build.py <作業フォルダ> [上限の点数] [--clean]
"""
import collections, json, os, re, sys
from PIL import Image

S = sys.argv[1]
LIMIT = next((int(a) for a in sys.argv[2:] if a.isdigit()), 10**9)
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
CHECKED = '2026-12-22'
UNKNOWN = '不明'
PER_ARTIST = 25
SHARD = 200


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


# ---- 文化 ----
COUNTRY = [
    (r'France or Italy', 'フランスまたはイタリア'), (r'United States or England', 'アメリカまたはイギリス'),
    (r'Tang dynasty.*or Japan', '中国または日本'), (r'Iran or Iraq', 'イランまたはイラク'),
    (r'(Egypt or Syria|Syria or Egypt)', 'エジプトまたはシリア'), (r'Peru.*or Chile', 'ペルーまたはチリ'),
    (r'France or the Burgundian Netherlands', 'フランスまたはネーデルラント'),
    (r'United States|America\b|New England|New York|Philadelphia|Pennsylvania|Boston|Roxbury|Florida|New Hampshire|Newport|Long Island|'
     r'Virginia|New Jersey|Bennington|York Harbor|Gloucester|Prouts Neck|Ipswich|Nantucket|Indiana|Minnesota|Ohio|Hawaii|Niagara', 'アメリカ'),
    (r'British India|India', 'インド'), (r'Chin(a|ese)', '中国'), (r'Japan', '日本'), (r'Korea', '朝鮮'),
    (r'Franc|French|Paris|Saint-R|Trouville|Brittany', 'フランス'),
    (r'Ital(y|ian)|Venice|Frascati|Urbino|Perugia|Florence', 'イタリア'),
    (r'England|London|Britain|British|United Kingdom|Spitalfields|Greenwich|Shropshire|Scotland|Wales', 'イギリス'),
    (r'Ireland|Carrickmacross', 'アイルランド'), (r'Flanders|Flemish', 'フランドル'),
    (r'Netherland|Holland|Dutch|Delft|Dordrecht', 'オランダ'), (r'Belgium|Bruges|Brussels', 'ベルギー'),
    (r'German|Munich|Schleswig|Berlin', 'ドイツ'), (r'Austria|Vienna', 'オーストリア'), (r'Switzerland|Swiss', 'スイス'),
    (r'Spain|Spanish|Seville', 'スペイン'), (r'Bohemia', 'ボヘミア'), (r'Czechoslovakia', 'チェコスロヴァキア'), (r'Czech', 'チェコ'),
    (r'Norway', 'ノルウェー'), (r'Sweden', 'スウェーデン'), (r'Denmark', 'デンマーク'), (r'Finland', 'フィンランド'),
    (r'Hungar', 'ハンガリー'), (r'Russia', 'ロシア'), (r'Poland', 'ポーランド'), (r'Greece', 'ギリシャ'),
    (r'Iran|Shiraz|Persia', 'イラン'), (r'Turkey|Ottoman', 'トルコ'), (r'Byzanti(um|ne)(?!.*Egypt)', 'ビザンティン'),
    (r'Egypt', 'エジプト'), (r'Syria', 'シリア'), (r'Yemen', 'イエメン'), (r'Morocc', 'モロッコ'), (r'Tunisia', 'チュニジア'),
    (r'Central Asia', '中央アジア'), (r'Indonesia', 'インドネシア'), (r'Cambodia', 'カンボジア'), (r'Peru', 'ペルー'), (r'Sri Lanka', 'スリランカ'),
    (r'Andes', 'アンデス'), (r'Bolivia', 'ボリビア'), (r'Mexic', 'メキシコ'), (r'Canad', 'カナダ'), (r'Europe', 'ヨーロッパ'),
]
PERIOD = {
    '中国': [('Southern Song', '南宋時代'), ('Northern Song', '北宋時代'), ('Song dyn', '宋時代'), ('Tang', '唐時代'), ('Liao', '遼時代'),
             ('Jin dyn', '金時代'), ('Yuan', '元時代'), ('Ming', '明時代'), ('Qing', '清時代')],
    '日本': [('Kamakura', '鎌倉時代'), ('Nanbokuch', '南北朝時代'), ('Muromachi', '室町時代'), ('Momoyama', '桃山時代'), ('Edo', '江戸時代'),
             ('Meiji', '明治時代'), ('Taish', '大正時代'), ('Sh[oō]wa', '昭和時代')],
    '朝鮮': [('(Joseon|Choson)', '朝鮮王朝時代')],
}


def culture(c):
    c = c or ''
    for rx, ja in COUNTRY:
        if re.search(rx, c):
            hits = [p for k, p in PERIOD.get(ja, []) if re.search(k, c, re.I)]
            # 時代が二つ以上書かれているときは、決めつけずに国だけにする
            return (ja + '、' + hits[0]) if len(hits) == 1 and ' or ' not in c and '?' not in c else ja, ja
    return UNKNOWN, UNKNOWN


# ---- 年代 ----
def cent(y):
    return (y - 1) // 100 + 1


def year(y):
    return f'紀元前{-y}年' if y < 0 else f'{y}年'


def hundred(y):
    """1800s は 19世紀、1630s は 1630年代"""
    return f'{y // 100 + 1}世紀' if y % 100 == 0 else f'{y}年代'


PART = {'early': '初め', 'mid': '半ば', 'late': '終わりごろ', 'later': '終わりごろ', '': ''}


def date_text(t, a, b):
    s = (t or '').strip()
    s = re.sub(r'[‒−–—]', '-', s)
    s = re.sub(r'\s*\((?:printed|later|not later|inscription|radiocarbon|\d+ A\.H\.)[^)]*\)?', '', s)
    s = re.sub(r'\s*-\s*', '-', s).strip()
    low = s.lower()
    guess = bool(re.search(r'\?|possibly|probably', low))
    low = re.sub(r'\(\?\)|\?|possibly |probably ', '', low).strip()
    ca = bool(re.match(r'(c\.? ?|ca\. ?|about |around |c \.)(?=[\dlem])', low))
    low = re.sub(r'^(c\.? ?|ca\. ?|about |around |c \.)(?=[\dlem])', '', low)
    low = re.sub(r'^[^,()]*(?:dynasty|period) ?\([^)]*\), ?|, [^,()]*(?:dynasty|period) \([^)]*\)$|^(?:published|dated) (?=\d{4}\D)|\bdated |(?<=\ds) ce$', '', low).strip()
    if re.match(r'(c\. ?|about )\d', low):
        ca, low = True, re.sub(r'^(c\. ?|about )', '', low)
    out = None
    m = re.fullmatch(r'(?:the )?(first|second|last) half (?:of (?:the )?)?(?:(\d{2})00s|(\d{1,2})th century)', low)
    if m:
        out = f"{int(m[2]) + 1 if m[2] else m[3]}世紀の{'前半' if m[1] == 'first' else '後半'}"
    m = re.fullmatch(r'(\d{3,4})', low)
    if m:
        out = f'{m[1]}年'
    if not out:
        m = re.fullmatch(r'(\d{3,4})[-/](\d{1,4})', low)
        if m:
            x, y = m[1], m[2]
            y = x[:len(x) - len(y)] + y if len(y) < len(x) else y
            if int(y) > int(x):
                out = f'{x}年から{y}年'
    if not out:
        m = re.fullmatch(r"(?:(early|mid|late|later)[- ])?(\d{3,4})'?s", low)
        if m and int(m[2]) % 10 == 0:
            out = hundred(int(m[2])) + ('の' + PART[m[1]] if m[1] else '')
    if not out:
        m = re.fullmatch(r'(?:(early|mid|late)[- ])?(\d{1,2})th century', low)
        if m:
            out = f'{m[2]}世紀' + ('の' + PART[m[1]] if m[1] else '')
    if not out:
        m = re.fullmatch(r'(early|mid|late) (\d{4})s-(early|mid|late)[- ](\d{4})s', low)
        if m:
            out = f'{hundred(int(m[2]))}の{PART[m[1]]}から{hundred(int(m[4]))}の{PART[m[3]]}'
    if not out:
        m = re.fullmatch(r'(before|after) (\d{4})', low)
        if m:
            out = f'{m[2]}年より' + ('前' if m[1] == 'before' else 'あと')
            ca = False
    if not out:
        if a is None or b is None:
            return UNKNOWN
        if a == b:
            return year(a)
        return f'{year(a)}から{year(b)}の間'
    if ca and not out.endswith('ごろ'):
        out += 'ごろ'
    return out + ('（推定）' if guess else '')


# ---- 技法 ----
def first(m, table):
    for rx, ja in table:
        if re.search(rx, m):
            return ja
    return None


def every(m, table):
    out = []
    for rx, ja in table:
        if re.search(rx, m) and ja not in out:
            out.append(ja)
    return out


SUPPORT = [(r'pith', '通草紙'), (r'canvas', 'カンヴァス'), (r'copper', '銅板'), (r'cardboard|millboard|composition board|paperboard|\bboard', '厚紙・板'),
           (r'panel|wood|mahogany', '板'), (r'fabric|linen|cloth', '布'), (r'silk', '絹'), (r'paper', '紙')]
FORM = [(r'hanging scroll', '掛軸'), (r'handscroll', '巻物'), (r'screen', '屏風'), (r'fan', '扇面'), (r'fusuma', '襖絵'), (r'album|page', '画帖')]
PRINT = [(r'chiaroscuro', '多色の木版（キアロスクーロ）'), (r'colou?r woodblock|multicolor woodblock|polychrome woodblock', '多色木版'), (r'wood?block', '木版'),
         (r'colou?r woodcut', '多色木版'), (r'colou?r lithograph', '多色リトグラフ'), (r'wood engraving', '木口木版'), (r'woodcut', '木版'),
         (r'lithograph', 'リトグラフ'), (r'etch', 'エッチング'), (r'drypoint|dry point', 'ドライポイント'), (r'aquatint', 'アクアチント'),
         (r'mezzotint', 'メゾチント'), (r'stipple', '点刻銅版'), (r'(?<!wood )engrav', 'エングレーヴィング'), (r'monotype', 'モノタイプ'), (r'screenprint', '孔版')]
PHOTO = [(r'albumen', '鶏卵紙プリント'), (r'platinum', 'プラチナプリント'), (r'salt', '塩化銀紙プリント'), (r'daguerreotype', 'ダゲレオタイプ'),
         (r'ambrotype', 'アンブロタイプ'), (r'tintype', 'ティンタイプ'), (r'gelatin silver', 'ゼラチン・シルバー・プリント'), (r'cyanotype', '青写真（サイアノタイプ）'),
         (r'photogravure', 'フォトグラヴュール'), (r'woodburytype', 'ウッドベリータイプ'), (r'carbon', 'カーボンプリント'), (r'gum bichromate|gum print', 'ゴム印画'),
         (r'autochrome', 'オートクローム')]
DRAW = [(r'silverpoint|metalpoint', '銀筆'), (r'pastel', 'パステル'), (r'charcoal', '木炭'), (r'black chalk|red chalk|chalk', 'チョーク'), (r'graphite|pencil', '鉛筆'),
        (r'crayon', 'クレヨン'), (r'pen\b', 'ペン'), (r'watercolou?r', '水彩'), (r'gouache', 'グワッシュ'), (r'wash', '淡い塗り'), (r'\bink', 'インク'), (r'\boil', '油彩'),
        (r'tempera', 'テンペラ'), (r'gold', '金')]
FIBER = [(r'silk', '絹'), (r'wool', '羊毛'), (r'camelid', 'ラクダ科の毛'), (r'linen', '麻'), (r'cotton', '木綿'), (r'(gold|gilt|silver|metal)', '金属糸')]
WEAVE = [(r'tapestry', 'つづれ織り'), (r'velvet', 'ビロード'), (r'lampas', 'ランパ織り'), (r'damask', 'ダマスク織り'), (r'brocad', '紋織り'), (r'batik', 'ろうけつ染め'),
         (r'print', 'プリント'), (r'embroider|stitch', '刺繍'), (r'bobbin', 'ボビンレース'), (r'needle ?(point )?lace|needle lace|needlepoint', 'ニードルレース'), (r'lace', 'レース'),
         (r'knotted', '結び織り'), (r'twill', '綾織り'), (r'satin', '繻子織り'), (r'plain weave|tabby|plain cloth', '平織り'), (r'compound|weave', '織物')]
TYPE = {'Painting': '絵画', 'Print': '版画', 'Drawing': '素描', 'Textile': '染織', 'Embroidery': '刺繍', 'Tapestry': 'つづれ織り', 'Lace': 'レース',
        'Photograph': '写真', 'Calligraphy': '書'}


def medium(m, kind):
    m = (m or '').lower()
    if kind == 'Photograph':
        return first(m, PHOTO) or UNKNOWN
    if kind == 'Print':
        r = every(m, PRINT)
        if any('多色木版' == x for x in r):
            r = [x for x in r if x != '木版']
        if '多色リトグラフ' in r:
            r = [x for x in r if x != 'リトグラフ']
        if any('キアロスクーロ' in x for x in r):
            r = r[:1]
        r = '、'.join(r[:3])
        if r and re.search(r'hand.?colou?r', m):
            r += '、手彩色'
        return r or first(m, PHOTO) or UNKNOWN
    if kind in ('Textile', 'Embroidery', 'Tapestry', 'Lace'):
        w = every(m, WEAVE)
        w = [x for x in w if not (x == '織物' and len(w) > 1 or x == 'レース' and any(y.endswith('ンレース') or y.endswith('ルレース') for y in w))]
        return '、'.join(every(m, FIBER)[:3] + w[:2]) or UNKNOWN
    if kind == 'Drawing':
        d = every(m, DRAW)
        return '、'.join([x for x in d if not (x == 'インク' and 'ペン' in d)][:4]) or UNKNOWN
    head = re.split(r'mounted|laid down', m)[0]
    if re.search(r'\boil', m):
        s = first(head, SUPPORT) or first(m, SUPPORT)
        return '油彩' + ('、' + s if s else '')
    form = first(m, FORM)
    sup = '絹本' if 'silk' in m else '紙本' if 'paper' in m else None
    if re.search(r'gum tempera|opaque watercolou?r', m):
        return '不透明水彩' + ('、金' if 'gold' in m else '') + ('、紙' if 'paper' in m else '')
    if re.search(r'\bink|mineral pig|\bcolou?rs? on (silk|paper)', m):
        c = '墨画淡彩' if re.search(r'(slight|light|pale) colou?r', m) else '着色' if re.search(r'colou?r|pigment', m) else '墨書' if kind == 'Calligraphy' else '墨画'
        g = '、金' if re.search(r'gold|gild', m) else ''
        return '、'.join(x for x in (form, (sup or '') + c) if x) + g
    base = first(m, [(r'tempera', 'テンペラ'), (r'pastel', 'パステル'), (r'watercolou?r', '水彩'), (r'gouache', 'グワッシュ'), (r'fresco', 'フレスコ'), (r'encaustic', '蜜ろう画'), (r'colou?r|paint', '彩色')])
    s = first(head, SUPPORT)
    return '、'.join(x for x in (form, base, s) if x) or UNKNOWN


# ---- 色 ----
def hue_word(path):
    """絵の画素を色の名前で分けて数える。紙や木の茶色はどの絵にも多いので、はっきりした色が1割あまりあればそちらを選ぶ"""
    im = Image.open(path).convert('RGB').resize((64, 64), Image.BOX).convert('HSV')
    c = collections.Counter()
    px = im.tobytes()
    for n in range(0, len(px), 3):
        h, s, v = px[n] * 360 / 255, px[n + 1] / 255, px[n + 2] / 255
        chroma = s * v
        if v < .2:
            w = '黒'
        elif chroma < .09:
            w = '白' if v > .82 else '灰'
        elif h >= 345 or h < 16:
            w = '赤' if chroma > .33 else '茶'
        elif h < 45:
            w = '橙' if chroma > .5 else '白' if v > .84 and chroma < .2 else '茶'
        elif h < 68:
            w = '黄' if chroma > .33 else '白' if v > .84 and chroma < .2 else '茶' if h < 55 else '緑' if chroma > .15 else '灰'
        else:
            w = next(x for lim, x in ((158, '緑'), (190, '青緑'), (250, '青'), (300, '紫'), (345, '桃')) if h < lim)
        c[w] += 1
    vivid = [(k, n) for k, n in c.most_common() if k not in ('黒', '白', '灰', '茶')]
    if vivid and vivid[0][1] >= 4096 * .12:
        return vivid[0][0]
    return c.most_common(1)[0][0]


# ---- 題名から見つける言葉 ----
SUBJECT = [
    (r'\bcats?\b|kitten', '猫'), (r'\bdogs?\b|hound|puppy|puppies', '犬'), (r'horse|mare\b|stallion', '馬'), (r'\bbirds?\b|crane|heron|sparrow|magpie|geese|goose|duck|hawk|eagle|owl|peacock|parrot|swallow', '鳥'),
    (r'\bfish\b|\bcarp\b', '魚'), (r'tiger|lion\b|lions\b', '猛獣'), (r'\bcows?\b|cattle|oxen|\box\b|buffalo', '牛'), (r'sheep|lamb', '羊'), (r'monkey|gibbon', '猿'),
    (r'flower|\broses?\b|peony|peonies|iris|chrysanthemum|lotus|lily|lilies|tulip|orchid|blossom|bouquet', '花'), (r'\btrees?\b|forest|\bwoods?\b|\bpines?\b|\boaks?\b|willow|bamboo', '木'),
    (r'fruit|apples?\b|grapes?\b|peach|pears?\b|lemon|orange', '果物'), (r'still life', '静物'), (r'landscape', '風景'), (r'mountain|\bmt\.|\bmount\b|\bhills?\b|\bpeaks?\b', '山'),
    (r'\brivers?\b|stream|brook|seine|thames', '川'), (r'\bsea\b|ocean|coast|beach|shore|harbou?r|\bbay\b|\bport\b', '海'), (r'\blakes?\b|pond', '湖'), (r'waterfall|cascade|\bfalls\b', '滝'),
    (r'\bboats?\b|\bships?\b|sailing|fishing|ferry', '船'), (r'bridge', '橋'), (r'snow|winter', '冬'), (r'\bspring\b(?!s)', '春'), (r'summer', '夏'), (r'autumn', '秋'), (r'\bmoon', '月'), (r'\bnight|evening|sunset|twilight', '夕べと夜'),
    (r'\brain\b|storm', '雨と嵐'), (r'portrait|self-portrait', '肖像'), (r'\bmother\b', '母と子'), (r'\bchild|\bboys?\b|\bgirls?\b|children', '子ども'), (r'danc', '踊り'), (r'music|violin|piano|flute|guitar|concert|\blute\b|sing', '音楽'),
    (r'garden|\bpark\b', '庭'), (r'street|\bcity\b|town|village|\bplace\b|square', '町'), (r'church|cathedral|temple|abbey|chapel|castle|palace|ruins', '建物'), (r'market|\bshop\b', '市場と店'), (r'read|\bbook\b|letter', '読書と手紙'), (r'actor|theat|stage|opera', '芝居'),
]


def tags(r, ctry, kind_ja, med, title):
    out = [kind_ja]
    if ctry != UNKNOWN:
        out.append(ctry)
    if r['frm'] is not None and r['to'] is not None and r['frm'] > 0 and cent(r['frm']) == cent(r['to']):
        out.append(f'{cent(r["to"])}世紀')
    low = r['title'].lower()
    out += [ja for rx, ja in SUBJECT if re.search(rx, low)][:4]
    m = med.split('、')[0]
    if m != UNKNOWN and m not in out:
        out.append(m)
    return list(dict.fromkeys(out))


def norm(s):
    return re.sub(r'[^a-z0-9]+', '', (s or '').lower())


def dhash(p):
    im = Image.open(p).convert('L').resize((17, 16), Image.LANCZOS)
    b = im.tobytes()
    n = 0
    for y in range(16):
        for x in range(16):
            n = n << 1 | (b[y * 17 + x] > b[y * 17 + x + 1])
    return n


def main():
    titles, artists = load(f'{HERE}/titles-ja.json'), load(f'{HERE}/artists-ja.json')
    removed = load(f'{HERE}/removed.json')
    imgs = {}
    for s in ('cma', 'aic'):
        with open(f'{S}/images-{s}.jsonl', encoding='utf-8') as f:
            for line in f:
                i = json.loads(line)
                if 'path' in i:
                    imgs[(s, i['sid'])] = i
    used_acc, used_title = set(), set()
    for p in ['data/artworks.json'] + [f'data/parts/{x}/artworks.json' for x in 'abcdefgh']:
        if os.path.exists(f'{ROOT}/{p}'):
            d = load(f'{ROOT}/{p}')
            for w in d.get('artworks', d.get('works', [])) if isinstance(d, dict) else d:
                used_acc.add((w['museum'], w['accession']))
                used_title.add((norm(w['titles']['original']), norm(w['artist']['original'])))
    skip, works, per, ids, shas, hashes = collections.Counter(), [], collections.Counter(), set(), set(), collections.defaultdict(list)
    for r in load(f'{S}/picked.json'):
        key = f"{r['src']}:{r['sid']}"
        i = imgs.get((r['src'], r['sid']))
        ja = titles.get(r['title'])
        if key in removed:
            skip['目で見て外した'] += 1; continue
        # 前に --clean で消した画像（重なりなど）も、無いものとして扱う
        if not i or not os.path.exists(f"{ROOT}/assets/catalog/{i['path'].split('assets/catalog/')[-1]}"):
            skip['画像なし'] += 1; continue
        if not ja:
            skip['題名で外した'] += 1; continue
        if (r['museum'], r['accession']) in used_acc or (norm(r['title']), norm(r['artist'])) in used_title:
            skip['鑑定の作品と重なる'] += 1; continue
        who = artists.get(r['artist'], r['artist']) or UNKNOWN
        known = who != UNKNOWN
        if known and per[who] >= PER_ARTIST:
            skip['同じ作者が多い'] += 1; continue
        path = f"assets/catalog/{i['path'].split('assets/catalog/')[-1]}"
        if i['sha256'] in shas:
            skip['同じ画像'] += 1; continue
        h = dhash(f'{ROOT}/{path}')
        group = who if known else r['title']
        if any(bin(h ^ o).count('1') <= 26 for o in hashes[group]):
            skip['ほぼ同じ絵（刷り違いなど）'] += 1; continue
        wid = f"{r['src']}-{re.sub(r'[^a-z0-9]+', '-', r['accession'].lower()).strip('-')}"
        if wid in ids:
            skip['番号の重なり'] += 1; continue
        cul, ctry = culture(r['culture'])
        kind = TYPE[r['kind']]
        med = medium(r['medium'], r['kind'])
        when = date_text(r['date'], r['frm'], r['to'])
        api = (f"https://openaccess-api.clevelandart.org/api/artworks/{r['sid']}" if r['src'] == 'cma' else f"https://api.artic.edu/api/v1/artworks/{r['sid']}")
        note = f'作者は{who}、' if known else '作者は分かっていませんが、'
        note += ('年代は分かっていない' if when == UNKNOWN else f'年代は{when}の') if known else ('' if when == UNKNOWN else f'年代は{when}の')
        note += ('' if ctry == UNKNOWN else f'{ctry}の') + f'{kind}です。'
        works.append({
            'id': wid, 'museum': r['museum'], 'accession': r['accession'],
            'titles': {'ja': ja, 'original': r['title']},
            'artist': {'ja': who, 'original': r['artist'], 'born': r['born'] if r['born'] is not None else UNKNOWN, 'died': r['died'] if r['died'] is not None else UNKNOWN},
            'date': {'text': when, 'from': r['frm'], 'to': r['to'], 'original': r['date'] or UNKNOWN},
            'medium': med, 'mediumOriginal': r['medium'] or UNKNOWN, 'type': kind, 'culture': cul, 'cultureOriginal': r['culture'] or UNKNOWN,
            'dimensions': {'h': r['h'] or UNKNOWN, 'w': r['w'] or UNKNOWN, 'unit': 'cm'},
            'tags': tags(r, ctry, kind, med, ja), 'hue': hue_word(f'{ROOT}/{path}'), 'palette': i['palette'], 'url': r['url'],
            'rights': {'status': 'CC0', 'url': 'https://creativecommons.org/publicdomain/zero/1.0/', 'source': api, 'checkedOn': CHECKED},
            'image': {'path': path, 'width': i['width'], 'height': i['height'], 'sha256': i['sha256'], 'sourceUrl': r['img']},
            'note': note})
        ids.add(wid); shas.add(i['sha256']); hashes[group].append(h)
        if known:
            per[who] += 1
    works = works[:LIMIT]
    out = f'{ROOT}/data/catalog'
    os.makedirs(out, exist_ok=True)
    shards = []
    for n in range(0, len(works), SHARD):
        part = works[n:n + SHARD]
        name = f'works-{n // SHARD + 1:02d}.json'
        with open(f'{out}/{name}', 'w', encoding='utf-8') as f:
            json.dump({'works': part}, f, ensure_ascii=False, separators=(',', ':'))
        shards.append({'path': f'data/catalog/{name}', 'from': n, 'count': len(part)})
    with open(f'{out}/index.json', 'w', encoding='utf-8') as f:
        json.dump({'schemaVersion': 1, 'count': len(works), 'shards': shards}, f, ensure_ascii=False, indent=1)
    names = {os.path.basename(s['path']) for s in shards} | {'index.json'}
    for x in os.listdir(out):
        if re.fullmatch(r'works-\d+\.json', x) and x not in names:
            os.remove(f'{out}/{x}')
    print('できた数', len(works), dict(skip))
    for f in ('museum', 'type', 'hue'):
        print(f, dict(collections.Counter(w[f] for w in works)))
    print('世紀', dict(sorted(collections.Counter(cent(w['date']['to']) if (w['date']['to'] or 0) > 0 else '紀元前・不明' for w in works).items(), key=lambda x: str(x[0]).zfill(3))))
    if '--clean' in sys.argv:
        keep = {w['image']['path'] for w in works}
        gone = 0
        for d, _, fs in os.walk(f'{ROOT}/assets/catalog'):
            for x in fs:
                p = os.path.join(d, x)
                if os.path.relpath(p, ROOT) not in keep:
                    os.remove(p); gone += 1
            if not os.listdir(d):
                os.rmdir(d)
        print('使わない画像を消した数', gone)


if __name__ == '__main__':
    main()
