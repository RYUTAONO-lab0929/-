#!/usr/bin/env python3
"""原寸画像から、参照用・出品用・改変した複製を作り、画像と画素差の記録を書く。

使い方: python tools/art/make_variants.py <作業フォルダ> [--dry]
必要: Pillow, numpy, opencv-python-headless。作業フォルダは fetch.py と同じ場所。
全画像を「原寸で編集 -> 同じ縮小 -> 同じJPEG設定」で書くので、圧縮や寸法から答えは分からない。
領域は、書き出したJPEGどうしの実際の画素差から計算する。座標の指定は長辺1400の目盛り。
--dry は作業フォルダの preview/ にだけ書く。
"""
import hashlib, io, json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

LONG = 2400
ENCODE = dict(format='JPEG', quality=88, subsampling=2, optimize=True, progressive=True)
REFERENCE = {**ENCODE, 'quality': 90}   # 参照画像は出品画像のどれともURLとハッシュが一致しない
Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[2]


def grid(img):
    """長辺1400の目盛りでの座標と、1目盛りの画素数。"""
    h, w = img.shape[:2]
    s = max(h, w) / 1400
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return x / s, y / s, s


def warp(img, dx, dy, s):
    """出力の(x,y)に、元の(x+dx, y+dy)を置く。"""
    h, w = img.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    out = cv2.remap(img, x + (dx * s).astype(np.float32), y + (dy * s).astype(np.float32),
                    cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT_101)
    still = (np.abs(dx) + np.abs(dy)) * s < 0.02
    out[still] = img[still]
    return out


def ease(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def hump(v, lo, peak, hi):
    """lo で0、peak で1、hi で0 のなめらかな山。"""
    return np.where(v < peak, ease((v - lo) / (peak - lo)), ease((hi - v) / (hi - peak)))


def plateau(v, a, b, c, d):
    return ease((v - a) / (b - a)) * ease((d - v) / (d - c))


def poly(img, pts):
    s = max(img.shape[:2]) / 1400
    m = np.zeros(img.shape[:2], np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pts) * s).astype(np.int32)], 255)
    return m


def clone(img, m, off):
    """マスク部分に、off だけ離れた同じ絵の筆致をポアソン合成で移す。"""
    s = max(img.shape[:2]) / 1400
    shift = np.float32([[1, 0, -off[0] * s], [0, 1, -off[1] * s]])
    src = cv2.warpAffine(img, shift, img.shape[1::-1], flags=cv2.INTER_NEAREST, borderMode=cv2.BORDER_REFLECT_101)
    x, y, w, h = cv2.boundingRect(m)
    p = 12
    x0, y0, x1, y1 = max(x - p, 0), max(y - p, 0), min(x + w + p, img.shape[1]), min(y + h + p, img.shape[0])
    # 画面の端に近くても合成できるよう、外側へ折り返してから切り出す
    pad = 40
    big = [cv2.copyMakeBorder(a[y0:y1, x0:x1], pad, pad, pad, pad, t) for a, t in
           ((src, cv2.BORDER_REFLECT_101), (img, cv2.BORDER_REFLECT_101), (m, cv2.BORDER_CONSTANT))]
    bx, by, bw, bh = cv2.boundingRect(big[2])
    res = cv2.seamlessClone(*big, (bx + bw // 2, by + bh // 2), cv2.NORMAL_CLONE)[pad:-pad, pad:-pad]
    out = img.copy()
    soft = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3), np.uint8)), (5, 5), 0)[y0:y1, x0:x1, None] / 255.0
    out[y0:y1, x0:x1] = np.round(res * soft + img[y0:y1, x0:x1] * (1 - soft)).astype(np.uint8)
    return out


def paper_base(img, ink, sigma):
    """墨や線を除いた、紙の地色のなだらかな面。"""
    keep = (ink == 0).astype(np.float32)
    num = cv2.GaussianBlur(img.astype(np.float32) * keep[..., None], (0, 0), sigma)
    den = cv2.GaussianBlur(keep, (0, 0), sigma)
    return num / np.maximum(den, 1e-4)[..., None]


# ---- 改変 ----

def gogh_crown(img):
    """帽子の山を低くする。"""
    x, y, s = grid(img)
    d = -52 * plateau(x, 250, 430, 800, 960) * hump(y, 0, 165, 345)
    return warp(img, d * 0, d, s)


def gogh_gaze(img):
    """両目の瞳を画面の左へ寄せる。"""
    x, y, s = grid(img)
    d = 0
    for cx, cy, a in ((396, 552, 11), (603, 562, 13)):
        r = np.hypot((x - cx + a / 2) / 46, (y - cy) / 26)
        d = d + a * (1 - ease((r - .18) / .82))
    return warp(img, d, d * 0, s)


def monet_arch(img):
    """橋の弧を平らにし、頂点を画面の上端から離す。"""
    x, y, s = grid(img)
    d = -46 * hump(x, 90, 745, 1395)
    top = 45 + 95 * ((x - 740) / 660) ** 2
    beam = top + 285
    v = np.where(y < top + 46, ease(y / (top + 46)) * .35 + np.clip(y / (top + 46), 0, 1) * .65, 1 - ease((y - beam) / 190))
    return warp(img, d * 0, d * v, s)


def monet_post(img):
    """奥の欄干の細い柱を1本なくす。"""
    return clone(img, poly(img, [(1064, 122), (1092, 128), (1092, 288), (1064, 282)]), (-34, -6))


def monet_date(img):
    """署名の下の年記だけをなくす。"""
    m = poly(img, [(1313, 1091), (1358, 1091), (1358, 1126), (1313, 1126)])
    soft = cv2.GaussianBlur(img, (0, 0), 1.5).astype(np.int16)
    ink = ((soft[..., 0] - soft[..., 1] > -8) & (soft.max(axis=2) < 125) & (m > 0)).astype(np.uint8)
    ink = cv2.morphologyEx(ink, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return clone(img, cv2.dilate(ink, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))) * 255, (-39, 0))


def hokusai_fuji(img):
    """富士だけを高く、斜面を急にする。空と手前の舟は動かさない。"""
    x, y, s = grid(img)
    slope = [(815, 664), (828, 657), (835, 649), (848, 641), (860, 631.5), (870, 619), (880, 607.5), (882, 604.8),
             (889, 605.3), (897, 604.3), (900, 608), (907, 618), (916, 630), (926, 641.5), (939, 653.5), (949, 658.5),
             (958, 663), (967, 671), (976, 675), (984, 677.3)]
    boat = [(976, 677), (965, 679), (955, 682), (940, 683), (910, 685), (890, 686), (868, 684.5), (850, 678), (815, 664.5)]
    rim = boat[::-1]
    base = np.interp(x, [p[0] for p in rim] + [984], [p[1] for p in rim] + [677.5]).astype(np.float32)
    d = (y - base) / 1.6 + base - y
    tall = warp(img, d * 0, d, s)
    m = warp(poly(img, slope + boat), d * 0, d, s)
    m[y > base] = 0
    # 輪郭線の外に残る元の空(無彩色の灰)は写さない
    rim = (m > 0) & (cv2.erode(m, np.ones((19, 19), np.uint8)) == 0)
    rgb = tall.astype(np.int16)
    sky = (np.abs(rgb[..., 0] - rgb[..., 2]) < 26) & (rgb[..., 1] > 88) & (rgb[..., 1] < 200)
    m[rim & sky & (y < base - 6)] = 0
    m = cv2.GaussianBlur(m, (5, 5), 0)[..., None] / 255.0
    return np.round(tall * m + img * (1 - m)).astype(np.uint8)


def hokusai_stern(img):
    """奥の舟の船尾にある木の枠をなくす。"""
    s = max(img.shape[:2]) / 1400
    m = poly(img, [(1206.5, 536.3), (1207, 529), (1231, 496.5), (1240, 496.5), (1240, 503), (1244.6, 522.4),
                   (1228.6, 538.8), (1222, 539), (1219, 534.4), (1211, 534.7)])
    # 空の地色だけを手がかりにするため、線・着物・舟・手前の波を除く
    rgb = img.astype(np.int16)
    other = ((cv2.cvtColor(img, cv2.COLOR_RGB2GRAY) < 165) | (rgb[..., 0] - rgb[..., 2] > 50)).astype(np.uint8)
    sea = poly(img, [(1150, 622), (1229, 538), (1254, 509), (1300, 455), (1400, 455), (1400, 622)])
    ink = np.maximum.reduce([cv2.dilate(other, np.ones((9, 9), np.uint8)), (m > 0).astype(np.uint8), (sea > 0).astype(np.uint8)])
    return paper_fill(img, m, ink, (-45, -50), 9 * s)


def paper_fill(img, m, ink, off, sigma):
    s = max(img.shape[:2]) / 1400
    base = paper_base(img, ink, sigma)
    grain = img.astype(np.float32) - base
    shift = np.float32([[1, 0, -off[0] * s], [0, 1, -off[1] * s]])
    grain = cv2.warpAffine(grain, shift, img.shape[1::-1], flags=cv2.INTER_NEAREST)
    soft = cv2.GaussianBlur(m, (5, 5), 0)[..., None] / 255.0
    return np.clip(np.round((base + grain) * soft + img * (1 - soft)), 0, 255).astype(np.uint8)


def hokusai_signature(img):
    """署名の列を上げ、題の枠と頭をそろえる。"""
    s = max(img.shape[:2]) / 1400
    up = 92
    box = poly(img, [(24, 154), (62, 154), (62, 302), (24, 302)])
    gray = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY)
    ink = cv2.dilate(((gray < 150) & (box > 0)).astype(np.uint8), np.ones((13, 13), np.uint8))
    out = paper_fill(img, ink * 255, ink, (120, -153), 8 * s)
    # 元の墨を紙との比で取り出し、上の紙へ掛ける
    base = paper_base(img, ink, 8 * s)
    ratio = np.where(ink[..., None] > 0, img / np.maximum(base, 1), 1).astype(np.float32)
    ratio = cv2.warpAffine(ratio, np.float32([[1, 0, 0], [0, 1, -round(up * s)]]), img.shape[1::-1],
                           flags=cv2.INTER_NEAREST, borderValue=(1, 1, 1))
    return np.clip(np.round(out * np.minimum(ratio, 1.05)), 0, 255).astype(np.uint8)


WORKS = {
    'gogh': [gogh_crown, gogh_gaze],
    'monet': [monet_arch, monet_post, monet_date],
    'hokusai': [hokusai_fuji, hokusai_stern, hokusai_signature],
}


def encode(arr, opts=ENCODE):
    im = Image.fromarray(arr)
    k = LONG / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, **opts)
    return buf.getvalue()


def decode(b):
    return np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.int16)


def regions(a, b):
    """画素差のまとまりごとに囲む。0..1 の正規化座標。"""
    diff = np.abs(a - b).max(axis=2).astype(np.float32)
    h, w = diff.shape
    hot = (cv2.GaussianBlur(diff, (0, 0), 5) > 7).astype(np.uint8)
    joined = cv2.dilate(hot, np.ones((61, 61), np.uint8))
    n, lab = cv2.connectedComponents(joined)
    out, inside = [], np.zeros_like(hot)
    for i in range(1, n):
        ys, xs = np.nonzero(hot * (lab == i))
        if len(ys) < 400:
            continue
        x0, y0, x1, y1 = (int(v) for v in (max(xs.min() - 8, 0), max(ys.min() - 8, 0), min(xs.max() + 9, w), min(ys.max() + 9, h)))
        inside[y0:y1, x0:x1] = 1
        out.append({'x': round(x0 / w, 4), 'y': round(y0 / h, 4), 'w': round((x1 - x0) / w, 4), 'h': round((y1 - y0) / h, 4)})
    out.sort(key=lambda r: (r['x'], r['y']))
    cover = float(diff[inside > 0].sum() / max(diff.sum(), 1))
    return out, cover


def main():
    args = [a for a in sys.argv[1:] if a != '--dry']
    if len(args) != 1:
        sys.exit(__doc__)
    work, dry = Path(args[0]), '--dry' in sys.argv
    dest = work / 'preview' if dry else ROOT / 'assets' / 'art'
    dest.mkdir(parents=True, exist_ok=True)
    made, keep = {}, set()

    def write(data, name):
        sha = hashlib.sha256(data).hexdigest()
        fn = (name if dry else sha[:12]) + '.jpg'
        (dest / fn).write_bytes(data)
        keep.add(fn)
        w, h = Image.open(io.BytesIO(data)).size
        return {'asset': f'assets/art/{fn}', 'sha256': sha, 'width': w, 'height': h}

    for key, edits in WORKS.items():
        src = (work / f'{key}.jpg').read_bytes()
        img = np.asarray(Image.open(io.BytesIO(src)).convert('RGB'))
        base = encode(img)
        made[key] = {'sourceSha256': hashlib.sha256(src).hexdigest(),
                     'reference': write(encode(img, REFERENCE), key + '_ref'), 'original': write(base, key)}
        for fn in edits:
            data = encode(fn(img))
            regs, cover = regions(decode(base), decode(data))
            if not regs or cover < .98:
                sys.exit(f'{fn.__name__}: 領域が実際の画素差を覆っていない')
            made[key][fn.__name__] = {**write(data, fn.__name__), 'regions': regs}
            print(fn.__name__, regs, f'差の{cover:.0%}が領域内', len(data) // 1024, 'KB')
    if not dry:
        for old in dest.glob('*.jpg'):
            if old.name not in keep:
                # 別の組（data/parts）の画像も同じ場所にある。勝手に消さず知らせるだけにする
                print('この道具の画像ではない:', old.name)
    (work / 'made.json').write_text(json.dumps(made, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
