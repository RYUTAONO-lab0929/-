#!/usr/bin/env python3
"""パートAの参照用・出品用・改変した複製を作り、画像と画素差の記録 made.json を書く。

使い方: python tools/art/parts/a/make_variants.py <作業フォルダ>
必要: Pillow, numpy, opencv-python-headless。作業フォルダは fetch.py と同じ場所。
どの画像も「同じ編集用の画面 -> 同じ縮小 -> 同じJPEG設定」で書くので、圧縮や寸法から答えは分からない。
領域は、書き出したJPEGどうしの実際の画素差から計算する。前回このパートで書いた画像だけを片づける。
"""
import hashlib, json, sys
from pathlib import Path
sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE)]
import cv2
import numpy as np
from canvas import encode, load
from edits import WORKS
from PIL import Image
import io

ENCODE = dict(format='JPEG', quality=86, subsampling=2, optimize=True, progressive=True)
REFERENCE = {**ENCODE, 'quality': 88}   # 参照画像は出品画像のどれともハッシュが一致しない
ROOT = HERE.parents[3]


def decode(b):
    return np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.int16)


def regions(a, b):
    """画素差のまとまりごとに囲む。0..1 の正規化座標。暗い絵でも拾えるよう、しきい値は低め。"""
    diff = np.abs(a - b).max(axis=2).astype(np.float32)
    h, w = diff.shape
    hot = (cv2.GaussianBlur(diff, (0, 0), 4) > 4).astype(np.uint8)
    n, lab = cv2.connectedComponents(cv2.dilate(hot, np.ones((61, 61), np.uint8)))
    out, inside = [], np.zeros_like(hot)
    for i in range(1, n):
        ys, xs = np.nonzero(hot * (lab == i))
        if len(ys) < 200:
            continue
        x0, y0, x1, y1 = (int(v) for v in (max(xs.min() - 6, 0), max(ys.min() - 6, 0), min(xs.max() + 7, w), min(ys.max() + 7, h)))
        inside[y0:y1, x0:x1] = 1
        out.append({'x': round(x0 / w, 4), 'y': round(y0 / h, 4), 'w': round((x1 - x0) / w, 4), 'h': round((y1 - y0) / h, 4)})
    out.sort(key=lambda r: (r['x'], r['y']))
    return out, float(diff[inside > 0].sum() / max(diff.sum(), 1))


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    work, dest = Path(sys.argv[1]), ROOT / 'assets' / 'art'
    record, made, keep = work / 'made.json', {}, set()
    old = {v['asset'] for m in json.loads(record.read_text()).values() for v in m.values() if isinstance(v, dict)} if record.exists() else set()

    def write(data):
        sha = hashlib.sha256(data).hexdigest()
        asset = f'assets/art/{sha[:12]}.jpg'
        (ROOT / asset).write_bytes(data)
        keep.add(asset)
        w, h = Image.open(io.BytesIO(data)).size
        return {'asset': asset, 'sha256': sha, 'width': w, 'height': h}

    for key, edits in WORKS.items():
        img = load(work, key)
        base = encode(img, ENCODE)
        made[key] = {'sourceSha256': hashlib.sha256((work / f'{key}.jpg').read_bytes()).hexdigest(),
                     'reference': write(encode(img, REFERENCE)), 'original': write(base)}
        for fn in edits:
            data = encode(fn(img), ENCODE)
            regs, cover = regions(decode(base), decode(data))
            if not regs or cover < .98:
                sys.exit(f'{fn.__name__}: 領域が実際の画素差を覆っていない ({cover:.3f})')
            made[key][fn.__name__] = {**write(data), 'regions': regs}
            print(fn.__name__, regs, f'差の{cover:.1%}が領域内', len(data) // 1024, 'KB')
    for asset in old - keep:
        (ROOT / asset).unlink(missing_ok=True)
    record.write_text(json.dumps(made, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
