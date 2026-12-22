#!/usr/bin/env python3
"""手順3: 館の表示用画像を取り、メモリの中で縮めて、完成JPEGだけを書く。元画像は残さない。

使い方: python images.py <作業フォルダ> <cma|aic> [番号/分け数]   -> images-<館>.jsonl に1件ずつ追記（続きから再開できる）
"""
import colorsys, hashlib, io, json, os, shutil, sys, urllib.error
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from net import get, UA
from PIL import Image, ImageOps, ImageStat

W, SRC = Path(sys.argv[1]), sys.argv[2]
PART, PARTS = map(int, (sys.argv[3] if len(sys.argv) > 3 else '0/1').split('/'))
ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'assets/catalog'
LOG = W / f'images-{SRC}.jsonl'
FREE_MIN, CAP = 3 * 10 ** 9, 200_000


def colours(im):
    """画素から、面積の広い5色と、いちばん目立つ色相を求める。"""
    s = im.resize((96, 96), Image.Resampling.BOX)
    q = s.quantize(5, Image.Quantize.MEDIANCUT)
    pal, n = q.getpalette(), sorted(q.getcolors(), reverse=True)
    hexes = ['#%02x%02x%02x' % tuple(pal[i * 3:i * 3 + 3]) for _, i in n]
    bins = [0.0] * 36
    for r, g, b in s.getdata():
        h, l, sat = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        bins[int(h * 36) % 36] += sat * (1 - abs(2 * l - 1))
    return hexes, bins.index(max(bins)) * 10 + 5


done = {json.loads(l)['sid'] for l in LOG.read_text().splitlines()} if LOG.exists() else set()
fails = 0
with LOG.open('a') as log:
    for r in json.loads((W / 'picked.json').read_text()):
        if r['src'] != SRC or r['sid'] in done or r['sid'] % PARTS != PART:
            continue
        if shutil.disk_usage(ROOT).free < FREE_MIN:
            sys.exit('空き容量が3GBを切ったので止めた')
        rec = {'sid': r['sid']}
        try:
            raw = get(r['img'], headers={'AIC-User-Agent': UA} if SRC == 'aic' else None)
            im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert('RGB')
            if max(im.size) < 400:
                raise ValueError(f'小さすぎる {im.size}')
            im.thumbnail((640, 640), Image.Resampling.LANCZOS)
            im.info = {}   # 元の画像のコメント欄も引きつがない
            if max(ImageStat.Stat(im).stddev) < 6:
                raise ValueError('ほぼ無地')
            for q in (78, 70, 62, 54):
                b = io.BytesIO()
                im.save(b, 'JPEG', quality=q, optimize=True, progressive=True)   # EXIFやICCは渡さない
                if b.tell() <= CAP:
                    break
            data = b.getvalue()
            sha = hashlib.sha256(data).hexdigest()
            rel = f'{sha[:2]}/{sha[:12]}.jpg'
            (OUT / sha[:2]).mkdir(parents=True, exist_ok=True)
            tmp = OUT / (rel + '.part')
            tmp.write_bytes(data)
            os.replace(tmp, OUT / rel)
            pal, hue = colours(im)
            rec.update(path=rel, width=im.width, height=im.height, sha256=sha, bytes=len(data), palette=pal, hue=hue)
            fails = 0
        except urllib.error.HTTPError as e:
            rec['error'] = f'HTTP {e.code}'
            fails += 1
        except (OSError, ValueError, Image.DecompressionBombError) as e:
            rec['error'] = str(e)[:120]
        log.write(json.dumps(rec, ensure_ascii=False) + '\n'); log.flush()
        if fails >= 8:
            sys.exit('続けて断られたので止めた')
