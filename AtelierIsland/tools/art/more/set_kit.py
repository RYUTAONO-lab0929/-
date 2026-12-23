"""名画と模写の組を、まとめて作る道具（四つめから後の組）。編集の道具は ../hard/kit.py と同じもの。

担当のファイルは WORKS = [dict(...)] を作り、main(WORKS, '担当名') を呼ぶ。一つの作品の形は README.md。
使い方: python tools/art/more/<担当>.py <元画像のフォルダ> <見本の出力先> [--write] [作品id ...]
座標を見る: python tools/art/more/set_kit.py <元画像のフォルダ> <作品key> <出力.png> [x y w h]   （目盛りは出品画像の画素。切り抜きは CROP=x0,y0,x1,y1 で渡す）
"""
import hashlib, io, json, os, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'hard'))
from kit import blend, clone, copy, flip, measure, move, oval, poly, recolor, warp  # noqa: F401  担当のファイルが使う
ROOT = Path(__file__).resolve().parents[3]
DAY, LONG = '2026-12-23', 1800
CODE = dict(format='JPEG', quality=86, subsampling=2, optimize=True, progressive=True)
HUES = '黄 緑 青 黒 赤 茶 桃 橙 金 紫 白'.split()
src = lambda label, url: dict(label=label, url=url, checkedOn=DAY)

def load(folder, key, crop=None):
    """元画像を切り抜き、長い辺を1800画素にそろえる。crop は元画像の画素 (x0,y0,x1,y1)。"""
    Image.MAX_IMAGE_PIXELS = None; im = Image.open(Path(folder)/f'{key}.jpg').convert('RGB'); im = im.crop(crop) if crop else im; k = LONG/max(im.size)
    return np.asarray(im.resize((round(im.width*k), round(im.height*k)), Image.LANCZOS)).copy()

def museum(w):
    """館ごとの出典、権利、画像の所在。記録は元画像の隣の rec/ から読む。"""
    kind, no = w['key'].split('-', 1); d = json.loads((Path(sys.argv[1]).parent/'rec'/f"{w['key']}.json").read_text())
    if kind == 'nga':
        page = f"https://www.nga.gov/artworks/{d['objectid']}"; data = 'https://github.com/NationalGalleryOfArt/opendata/blob/main/'; free = 'https://www.nga.gov/artworks/free-images-and-open-access'
        return 'ワシントン・ナショナル・ギャラリー', no, page, d['_image']+'/full/!2800,2800/0/default.jpg', free, 'Courtesy National Gallery of Art, Washington. '+d['creditline'], [
            src(f"NGA Open Data objects.csv {d['objectid']}（作品名、年、素材、寸法、来歴、書き込み、館番号）", data+'data/objects.csv'), src('NGA Open Data published_images.csv（この画像は openaccess=1、IIIFの所在）', data+'data/published_images.csv'),
            src('NGA Data Dictionary（openaccess=1 は利用制限のない公開画像という定義）', data+'documentation/Data%20Dictionary.txt'), src('NGA 作品ページ', page), src('NGA 画像の公開方針：CC0', free)]
    d = d['data']; page = f'https://clevelandart.org/art/{no}'; free = 'https://www.clevelandart.org/open-access'
    return 'クリーブランド美術館', no, page, d['images']['print']['url'], free, 'The Cleveland Museum of Art, '+d['creditline'], [
        src(f'Cleveland Museum of Art Open Access API {no}（作品名、年代、技法、寸法、署名、解説、来歴、展覧会、CC0の表示）', 'https://openaccess-api.clevelandart.org/api/artworks/'+no),
        src('Cleveland Museum of Art 作品ページ', page), src('Cleveland Museum of Art Open Access：CC0の画像は許可なしで利用と改変ができる', free)]

def palette(img):
    s = cv2.resize(img, (90, 90), interpolation=cv2.INTER_AREA).reshape(-1, 3).astype(np.float32); cv2.setRNGSeed(1)
    _, lab, c = cv2.kmeans(s, 6, None, (3, 40, .5), 4, cv2.KMEANS_PP_CENTERS); return ['#%02x%02x%02x' % tuple(int(v) for v in c[i]) for i in np.argsort(-np.bincount(lab.ravel(), minlength=6))]

def main(works, name):
    folder, out = sys.argv[1], Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); write = '--write' in sys.argv; only = [a for a in sys.argv[3:] if a[0] != '-']; arts, rows, bad, motifs = [], [], 0, {}
    def put(data):
        s = hashlib.sha256(data).hexdigest(); path = f'assets/art/{s[:12]}.jpg'
        if write: (ROOT/path).write_bytes(data)
        return path, s
    for w in works:
        if only and w['id'] not in only: continue
        img = load(folder, w['key'], w.get('crop')); h, wd = img.shape[:2]; museum_ja, no, page, url, free, credit, sources = museum(w)
        def code(a, q=86): b = io.BytesIO(); Image.fromarray(a).save(b, **{**CODE, 'quality': q}); return b.getvalue()
        first = code(img); refdata = code(img, 88); ref = np.asarray(Image.open(io.BytesIO(refdata)).convert('RGB')); path, sha = put(refdata); D = w['dimensions']
        def say(ok, *t): nonlocal bad; bad += not ok; print('ok ' if ok else 'NG ', w['id'], *t)
        say(abs(wd/h-D['w']/D['h']) < .05, f"縦横比 画像{wd/h:.3f} 寸法{D['w']/D['h']:.3f}"); say(w['hue'] in HUES and len(w['tags']) >= 5 and len(w['highlights']) == 3 and len(w['detail']) == 9, '項目の数'); levels = sorted(e['difficulty'] for e in w['edits']); say(levels == [1, 2, 3, 4, 5], '難度', levels)
        reg = lambda b: dict(x=round(b[0]/wd, 4), y=round(b[1]/h, 4), w=round(b[2]/wd, 4), h=round(b[3]/h, 4)); motifs[w['id']] = w['motifs']
        arts.append({'id': w['id'], 'museum': museum_ja, 'accession': no, **{k: w[k] for k in ('titles', 'artist', 'date', 'medium', 'technique', 'support', 'movement', 'dimensions', 'signature', 'place', 'hitokoto')},
                     'highlights': [dict(title=t, text=x, region=reg(b)) for t, x, b in w['highlights']], 'detail': w['detail'], 'sources': sources+w.get('sources', []),
                     'rights': dict(status='CC0', url=free, modifiable=True, shippable=True, checkedOn=DAY, credit=credit),
                     'image': dict(path=path, width=wd, height=h, sha256=sha, sourceUrl=url, sourceSha256=hashlib.sha256((Path(folder)/f"{w['key']}.jpg").read_bytes()).hexdigest()), 'tags': w['tags'], 'palette': palette(img), 'hue': w['hue'], 'updatedOn': DAY})
        def row(data, truth, e, regions):
            p, s = put(data); rows.append(dict(id='v-'+s[:8], artId=w['id'], asset=p, sha256=s, width=wd, height=h, truth=truth, difficulty=e.get('difficulty', 1), regions=regions,
                evidence=dict(visual=e['visual'], source=f'{museum_ja}の作品画像（{no}）', sourceUrl=page, altClue=e['altClue'], explanation=e['explanation']), hints=[w['hint'], *e['hints']]))
        row(first, 'original', w['original'], [])
        base = np.asarray(Image.open(io.BytesIO(first)).convert('RGB')).astype(int); taken = []
        for e in w['edits']:
            new = e['edit'](img.copy()); assert new.shape == img.shape and new.dtype == np.uint8, (w['id'], e['key'])
            touched = cv2.dilate((np.abs(new.astype(int)-img.astype(int)).max(2) > 6).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
            data = code(new); got = np.asarray(Image.open(io.BytesIO(data)).convert('RGB')); regs, px = measure(ref, got, touched); kb = len(data)/len(first); size = max([max(r['w'], r['h']) for r in regs] or [0]); area = sum(r['w']*r['h'] for r in regs)
            lo, hi = {1: (.1, .4), 2: (.08, .24), 3: (.05, .14), 4: (.035, .1), 5: (.02, .065)}[e['difficulty']]; box = [min([r['x'] for r in regs] or [0]), min([r['y'] for r in regs] or [0]), max([r['x']+r['w'] for r in regs] or [0]), max([r['y']+r['h'] for r in regs] or [0])]
            clash = any(box[0] < b[2] and b[0] < box[2] and box[1] < b[3] and b[1] < box[3] for b in taken); taken.append(box)
            say(1 <= len(regs) <= 2 and lo <= size <= hi and px >= 250 and .955 < kb < 1.045 and area < (.05 if e['difficulty'] > 1 else .2) and not clash, e['key'], f"難度{e['difficulty']} 領域{len(regs)} 大きさ{size:.3f} 面積{area:.4f} 画素{px} 容量{kb:.3f}", 'ほかと重なる' if clash else '')
            row(data, 'altered', e, regs)
            # 見本: 左=参照、右=模写
            x0, y0, x1, y1 = box[0]*wd, box[1]*h, box[2]*wd, box[3]*h; p = max(x1-x0, y1-y0)*.7+30; c = slice(int(max(0, y0-p)), int(min(h, y1+p))), slice(int(max(0, x0-p)), int(min(wd, x1+p)))
            pair = np.hstack([ref[c], np.full((ref[c].shape[0], 8, 3), 255, np.uint8), got[c]]); k = min(4, 1400/pair.shape[1]); cv2.imwrite(str(out/f"{w['id']}-{e['difficulty']}-{e['key']}.png"), cv2.resize(pair, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)[..., ::-1])
    if write:
        assert not bad and not only, 'NG があるか、一部だけ'; to = ROOT/'data/parts'/name; to.mkdir(parents=True, exist_ok=True); rows.sort(key=lambda v: (v['artId'], v['sha256']))   # 並び順から答えが分からないように
        for f, body in (('artworks', dict(schemaVersion=1, artworks=arts)), ('variants', dict(schemaVersion=1, variants=rows)), ('motifs', motifs)): (to/f'{f}.json').write_text(json.dumps(body, ensure_ascii=False, indent=1)+'\n')
    print(f'{len(arts)}作品、{len(rows)}点、NG {bad}')

if __name__ == '__main__':
    crop = tuple(map(int, os.environ['CROP'].split(','))) if os.environ.get('CROP') else None; a = load(sys.argv[1], sys.argv[2], crop); H, B = a.shape[:2]; x, y, w, h = map(int, sys.argv[4:8]) if len(sys.argv) > 7 else (0, 0, B, H)
    k = min(4, 1400/max(w, h)); im = Image.fromarray(a[y:y+h, x:x+w]).resize((round(w*k), round(h*k)), Image.LANCZOS); d = ImageDraw.Draw(im); step = next(s for s in (10, 20, 50, 100, 200) if s*k >= 80)
    for v in range(-(-x//step)*step, x+w, step): d.line([((v-x)*k, 0), ((v-x)*k, im.height)], fill=(255, 0, 255)); d.text(((v-x)*k+2, 1), str(v), fill=(255, 255, 0), stroke_width=2, stroke_fill=(0, 0, 0))
    for v in range(-(-y//step)*step, y+h, step): d.line([(0, (v-y)*k), (im.width, (v-y)*k)], fill=(255, 0, 255)); d.text((1, (v-y)*k+1), str(v), fill=(255, 255, 0), stroke_width=2, stroke_fill=(0, 0, 0))
    im.save(sys.argv[3]); print(B, H, '元画像', Image.open(Path(sys.argv[1])/f'{sys.argv[2]}.jpg').size)
