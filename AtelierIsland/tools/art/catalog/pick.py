#!/usr/bin/env python3
"""手順2: 候補を、権利・全年齢・かたよりの三つの条件でしぼる。

使い方: python pick.py <作業フォルダ> <多めに選ぶ件数>   -> <作業フォルダ>/picked.json
言葉による除外は粗いふるい。最後は人の目（一覧画像）で全件を見る。
"""
import glob, gzip, hashlib, json, re, sys
from collections import Counter, defaultdict
from pathlib import Path

W, WANT = Path(sys.argv[1]), int(sys.argv[2])
ROOT = Path(__file__).resolve().parents[3]
CMA, AIC = 'クリーブランド美術館', 'シカゴ美術館'

# 題名・解説・分類語のどこかにあれば外す（裸体、暴力、遺体、信仰の対象、差別的な図像、扱いに配慮がいる物）
BAD = re.compile(r"""\b(
nudes?|naked|nudity|nakedness|undress\w*|bath(er|ers|ing)|bather|breasts?|topless|erotic\w*|sexual\w*|sexy|genital\w*|phall\w*|seduc\w*|rape[ds]?|
prostitut\w*|courtesans?|brothel\w*|concubine\w*|harem|odalisque\w*|lovers|lovemaking|amorous|ravish\w*|shunga|geisha|yoshiwara|pleasure\ (quarter|house|district)s?|licensed\ quarter|
venus|aphrodite|leda|danae|dana[eë]|susanna|bathsheba|lucretia|adam|eve|satyrs?|nymphs?|bacch\w*|andromeda|diana|cupids?|eros|psyche|hercules|galatea|lot\ and\ his|
bacchanal\w*|priap\w*|graces|ganymede|europa|io|apollo|mars|perseus|sirens?|mermaids?|tritons?|nereids?|
kill\w*|murder\w*|massacre\w*|slaughter\w*|behead\w*|decapitat\w*|sever\w*|execut(ed|ion|ions|ioner)|hang(ed|man)|tortur\w*|flagellat\w*|flay\w*|martyr\w*|crucif\w*|calvary|golgotha|
blood\w*|gore|corpse\w*|cadaver\w*|dead|death|dying|suicide\w*|skulls?|skeletons?|skeletal|mummy|mummies|funer\w*|burial\w*|grave|tomb|entombment|anatom\w*|dissect\w*|lamentation|piet[aà]|deposition|
war|wars|warfare|battles?|combat|stab\w*|wound\w*|assassin\w*|sacrific\w*|cannibal\w*|witch\w*|demons?|devils?|hell|satan|monster\w*|
slave\w*|slavery|enslav\w*|negro\w*|negress|blackamoor\w*|mulatto|colou?red\ (man|woman|people)|minstrel|savage\w*|squaw|indians?|gypsy|gypsies|orientalis\w*|cannibals?|mammy|plantation|lynch\w*|
nazi|swastika|holocaust|jews?|jewish|
qur.?an\w*|koran\w*|muhammad|prophet|kaaba|mecca|torah|mandala\w*|thangka|tangka|tantr\w*|buddh\w*|bodhisattva\w*|guanyin|kannon|avalokit\w*|amida|amitabha|jizo|kshiti\w*|manjus\w*|maitreya|fudo|myoo|sutras?|
vishnu|shiva|siva|krishna|devi|durga|kali|ganesh\w*|brahma|rama|sita|hanuman|lakshmi|radha|jina|jain\w*|tirthankara\w*|linga\w*|deity|deities|gods?|goddess\w*|
christ|jesus|savio[u]?r|crucifix\w*|holy|trinity|pantocrator|resurrection|passion|man\ of\ sorrows|veronica|eucharist|last\ supper|mocking|scourging|icon|altarpiece|reliquar\w*|relics?|
shaman\w*|moksha|salvation|avatars?|puja|incarnation|ritual\w*|ceremonial|sacred|kachina|katsina|totem|medicine\ man|ancestor\w*|worship\w*|shroud|chasuble|vestment\w*|cope|dalmatic|altar|
bullfight\w*|bull.?fight|tauromaquia|disasters\ of|cockfight\w*|whip\w*|drunk\w*|opium|gun|hanging\ man
)\b""", re.I | re.X)
# 題名だけで外す（内容が分かりにくい、または飾る絵として成り立たない物）
BAD_TITLE = re.compile(r"\b(verso|recto|text|bookplate|title page|untitled|unknown|colophon|blank|leaf from|folio|initial|binding|cover|sample book|"
                       r"saints?|st(?=\.\ )|virgin|madonna|annunciation|apostle\w*|angel|god|samson|judith|salome|david|cain|abel|allegor\w*|temptation|penitent|magdalen\w*|"
                       r"hunt|hunting|slave|torso|male|model|academy|academic|figure stud(y|ies)|anatomy|study of (a )?(man|woman|figure)|reclining|sleeping|toilet\w*|"
                       r"nude|bath|woman washing|breast|nursing|fragments?|swatch|sampler|strip|edging|insertion|trimming|border|collar|cuff|lappet|flounce)\b", re.I)
# 題名の和訳表。null は、題名を人が読んで外すと決めた物
JA = json.loads((Path(__file__).parent / 'titles-ja.json').read_text())
NOTE = re.compile(r'\b(erotic|nude|naked|nudity|courtesan|prostitute|slave|slavery|enslaved|racist|stereotyp\w*|caricature of|minstrel|sexual|brothel|corpse|suicide|severed|sacred|ritual)\w*', re.I)


NOBODY = {'anonymous', 'artist unknown', 'unknown artist', 'unknown', 'han-chinese', 'manchu', 'english', 'french', 'german', 'italian', 'mughal', 'islamic',
          'ancient egyptian', 'dutch', 'flemish', 'netherlandish', 'spanish', 'chimú', 'inca', 'nasca', 'wari', 'tosa school', 'french school',
          'nuremberg school', 'dutch school', 'american', 'chinese', 'japanese', 'indian', 'egyptian', 'coptic', 'persian', 'turkish', 'carlo', 'le nain family'}


def years(s):
    """作者表記のかっこの中から、館が書いた生没年だけを取り出す。"""
    s = s or ''
    m = re.search(r'(?<!\d)(?:(c\.|about|ca\.)\s*)?(1[0-9]{3}|[5-9]\d\d)(?:/\d+)?\s*[–—-]\s*(?:(?:c\.|about|ca\.|after|before)\s*)?(1[0-9]{3}|20\d\d|[5-9]\d\d)(?!\d)', s)
    if not m or 'active' in s.lower() or re.search(r'\bc\.|\bca\.|about|after|before|/', m.group(0)):
        return '不明', '不明'
    a, b = int(m.group(2)), int(m.group(3))
    return (a, b) if 10 < b - a < 110 else ('不明', '不明')


def cma(d, kind):
    if d.get('share_license_status') != 'CC0' or d.get('copyright'):
        return
    web = ((d.get('images') or {}).get('web') or {})
    if not web.get('url') or not web['url'].startswith('https://openaccess-cdn.clevelandart.org/'):
        return
    if d.get('department') in ('Art of the Americas', 'African Art') or 'Native' in (d.get('collection') or ''):
        return
    cs = [c for c in d.get('creators') or [] if (c.get('role') or '') in ('artist', 'painter', 'printer', 'designer', 'weaver', 'calligrapher', 'photographer', '')]
    c = cs[0] if cs else None
    name, born, died = '不明', '不明', '不明'
    if c and not c.get('qualifier'):
        name = re.sub(r'\s*\(.*', '', c['description']).strip()
        born, died = years(c['description'])
    elif c:
        return   # 「〜の工房」「〜に帰属」は取り違えやすいので使わない
    dims = d.get('dimensions') or {}
    h = w = '不明'
    for k in ('unframed', 'image', 'painting', 'painting only', 'platemark', 'sheet', 'overall',
              'image and sheet', 'image and paper', 'plate', 'miniature', 'painted surface', 'canvas', 'panel', 'page', 'paper', 'each painting', 'painting (each)', 'each leaf', 'each page', 'each', 'average', 'No Extent Specified'):
        v = dims.get(k) or {}
        shape = int(web.get('width') or 1) / int(web.get('height') or 1)
        # 写真と縦横の比が大きく違う寸法は、別の部分の寸法かもしれないので使わない
        if v.get('height') and v.get('width') and (k in ('unframed', 'image', 'painting', 'painting only', 'platemark', 'sheet', 'overall')
                                                   or abs(v['width'] / v['height'] / shape - 1) < .12):
            h, w = round(v['height'] * 100, 1), round(v['width'] * 100, 1)
            break
    text = ' '.join([d.get('title') or '', d.get('description') or '', d.get('did_you_know') or ''])
    return dict(src='cma', sid=d['id'], museum=CMA, accession=d['accession_number'], title=d['title'], artist=name, born=born, died=died,
                date=d.get('creation_date') or '不明', frm=d.get('creation_date_earliest'), to=d.get('creation_date_latest'),
                medium=d.get('technique') or '不明', kind=kind, culture='; '.join(d.get('culture') or []) or '不明', h=h, w=w,
                url=d['url'], img=web['url'], ratio=int(web.get('width') or 1) / int(web.get('height') or 1), text=text, dept=d.get('department') or '')


def aic(d, kind):
    if d.get('is_public_domain') is not True or d.get('copyright_notice') or not d.get('image_id'):
        return
    if d.get('department_title') in ('Arts of the Americas', 'Arts of Africa') and kind == 'Textile':
        return
    disp = d.get('artist_display') or ''
    if re.search(r'\b(attributed|workshop|follower|circle|school of|after|imitator|manner|copy)\b', disp, re.I):
        return
    born, died = years(disp) if d.get('artist_title') else ('不明', '不明')
    h = w = '不明'
    for k in d.get('dimensions_detail') or []:
        if k.get('height') and k.get('width'):   # 単位はcm
            h, w = round(k['height'], 1), round(k['width'], 1)
            break
    text = ' '.join([d.get('title') or '', *(d.get('term_titles') or [])])   # 解説文はCC BYなので使わない
    return dict(src='aic', sid=d['id'], museum=AIC, accession=d['main_reference_number'], title=d['title'], artist=d.get('artist_title') or '不明', born=born, died=died,
                date=d.get('date_display') or '不明', frm=d.get('date_start'), to=d.get('date_end'), medium=d.get('medium_display') or '不明', kind=kind,
                culture=d.get('place_of_origin') or '不明', h=h, w=w, url=f"https://www.artic.edu/artworks/{d['id']}",
                img=f"https://www.artic.edu/iiif/2/{d['image_id']}/full/843,/0/default.jpg", ratio=(w / h if h != '不明' else 1), text=text, dept=d.get('department_title') or '')


used = set()
for f in [ROOT / 'data/artworks.json', *ROOT.glob('data/parts/*/artworks.json')]:
    for a in json.loads(f.read_text())['artworks']:
        used.add((a['museum'], a['accession']))
        used.add(a['titles']['original'].lower())

pool, why, seen = [], Counter(), set()
for f in sorted(glob.glob(str(W / 'dl/*.json.gz'))):
    src, kind, _ = Path(f).name.split('-')
    for d in json.loads(gzip.open(f).read()):
        r = (cma if src == 'cma' else aic)(d, kind.split('_')[0])
        if not r:
            why['権利・帰属・部門'] += 1; continue
        key = (r['museum'], r['accession'])
        t = r['title'] or ''
        if key in seen or key in used or (t.lower() in used and len(t) > 12):
            why['重複・既存'] += 1; continue
        seen.add(key)
        if JA.get(t, '') is None or BAD.search(t) or BAD.search(' '.join(r['text'].split()[len(t.split()):])) or BAD_TITLE.search(t) or NOTE.search(r['text']):
            why['全年齢・題名'] += 1; continue
        if not t or len(t) > 75 or not isinstance(r['frm'], int) or not isinstance(r['to'], int) or r['frm'] > r['to'] or r['to'] > 1935 or r['to'] - r['frm'] > 300:
            why['記録不足'] += 1; continue
        if r['date'].strip().lower() in ('n.d.', 'n.d', '不明') or re.search(r'negative', r['medium']) and not re.search(r'from', r['medium']):
            why['記録不足'] += 1; continue
        if r['artist'].lower() in NOBODY:
            r['artist'], r['born'], r['died'] = '不明', '不明', '不明'
        if re.match(r'(style|imitator|school|follower|circle|workshop) of', r['artist'], re.I):
            why['権利・帰属・部門'] += 1; continue
        # 館のCC0に加え、日本の保護期間（没後の年数と戦時加算）も切れていると言える物だけにする
        if (r['died'] != '不明' and r['died'] > 1957) or (r['artist'] != '不明' and r['died'] == '不明' and r['to'] > 1890):
            why['日本の保護期間'] += 1; continue
        if not .33 < r['ratio'] < 3 and r['kind'] != 'Textile' or not .2 < r['ratio'] < 5:
            why['縦横比'] += 1; continue
        pool.append(r)

QUOTA = {'Painting': .44, 'Print': .27, 'Drawing': .13, 'Textile': .065, 'Embroidery': .02, 'Tapestry': .005, 'Lace': .005, 'Photograph': .06, 'Calligraphy': .005}


def region(r):
    c = (r['culture'] + ' ' + r['dept']).lower()
    for k in ('japan', 'china', 'korea', 'india', 'pakistan', 'iran', 'turk', 'egypt', 'france', 'ital', 'german', 'netherl', 'dutch', 'flem', 'engl', 'brit', 'america', 'united states', 'spain', 'islam', 'peru', 'indones'):
        if k in c:
            return {'united states': 'america', 'dutch': 'netherl', 'brit': 'engl', 'flem': 'netherl', 'pakistan': 'india'}.get(k, k)
    return 'other'


rank = lambda r: hashlib.sha256((r['src'] + r['accession']).encode()).hexdigest()
people, titles, picked = Counter(), Counter(), []
for kind, q in QUOTA.items():
    groups = defaultdict(list)
    for r in sorted((r for r in pool if r['kind'] == kind), key=rank):
        groups[(region(r), (r['frm'] + r['to']) // 200, r['src'])].append(r)
    n, target = 0, round(WANT * q)
    while n < target and groups:
        for g in sorted(groups):          # 地域×世紀×館 の組を順に回り、一つずつ取る
            while groups[g]:
                r = groups[g].pop()
                if (r['artist'] != '不明' and people[r['artist']] >= 25) or titles[r['title'].lower()] >= 3:
                    continue
                people[r['artist']] += 1; titles[r['title'].lower()] += 1
                r['region'] = region(r); picked.append(r); n += 1
                break
            if not groups[g]:
                del groups[g]
            if n >= target:
                break
for r in picked:
    r.pop('text')
(W / 'picked.json').write_text(json.dumps(picked, ensure_ascii=False))
print('候補', len(pool), dict(why)); print('選出', len(picked), len({r['artist'] for r in picked}), '人')
for k in ('kind', 'src', 'region'):
    print(Counter(r[k] for r in picked).most_common(30))
print(Counter(r['kind'] for r in pool), Counter((r['frm'] + r['to']) // 200 + 1 for r in picked), sum(len(r['title']) for r in picked))
