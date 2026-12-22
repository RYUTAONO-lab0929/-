"""編集用の画面と、筆あとを移す道具。座標はどれも、仕上がり(長辺1800)の画素で書く。"""
import io
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

LONG, WORK = 1800, 2700            # 仕上がりの長辺と、編集するときの長辺
S = WORK / LONG
# 撮影の黒い背景と台枠の縁だけを切り落とす範囲(元画像の長辺を1800としたときの左、上、右、下)
CROP = {'vermeer': (22, 24, 1562, 1776), 'christus': (58, 62, 1503, 1738), 'greco': (8, 10, 1586, 1788), 'bruegel': (13, 12, 1788, 1316)}
Image.MAX_IMAGE_PIXELS = None


def load(work, key):
    im = Image.open(Path(work) / f'{key}.jpg').convert('RGB')
    if key in CROP:
        k = max(im.size) / 1800
        im = im.crop([round(v * k) for v in CROP[key]])
    k = WORK / max(im.size)
    return np.asarray(im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS))


def grid(img):
    y, x = np.mgrid[0:img.shape[0], 0:img.shape[1]].astype(np.float32)
    return x / S, y / S


def ease(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def poly(img, pts, smooth=0):
    m = np.zeros(img.shape[:2], np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pts) * S).astype(np.int32)], 255)
    if smooth:
        m = np.where(cv2.GaussianBlur(m, (0, 0), smooth * S) > 127, 255, 0).astype(np.uint8)
    return m


def oval(img, cx, cy, rx, ry, turn=0):
    m = np.zeros(img.shape[:2], np.uint8)
    cv2.ellipse(m, (round(cx * S), round(cy * S)), (round(rx * S), round(ry * S)), turn, 0, 360, 255, -1)
    return m


def grow(m, r):
    k = 2 * abs(round(r * S)) + 1
    e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    return cv2.dilate(m, e) if r > 0 else cv2.erode(m, e)


def blend(img, new, m, soft=1.5):
    a = cv2.GaussianBlur(m, (0, 0), soft * S)[..., None] / 255.0
    return np.clip(np.round(new * a + img * (1.0 - a)), 0, 255).astype(np.uint8)


def moved(img, off):
    """(x,y) に、元の (x,y)+off を置いた画面。"""
    h, w = img.shape[:2]
    t = np.float32([[1, 0, -round(off[0] * S)], [0, 1, -round(off[1] * S)]])
    return cv2.warpAffine(img, t, (w, h), flags=cv2.INTER_NEAREST, borderMode=cv2.BORDER_REFLECT_101)


def poisson(img, src, m):
    """src の筆致を、まわりの色につながるように m の中へ置く。"""
    p = 40
    a, b, c = (cv2.copyMakeBorder(v, p, p, p, p, t) for v, t in
               ((src, cv2.BORDER_REFLECT_101), (img, cv2.BORDER_REFLECT_101), (m, cv2.BORDER_CONSTANT)))
    x, y, w, h = cv2.boundingRect(c)
    res = cv2.seamlessClone(a, b, c, (x + w // 2, y + h // 2), cv2.NORMAL_CLONE)[p:-p, p:-p]
    return blend(img, res, grow(m, .7), .8)


def heal(img, m, off):
    return poisson(img, moved(img, off), m)


def warp(img, dx, dy):
    x, y = grid(img)
    return cv2.remap(img, ((x + dx) * S).astype(np.float32), ((y + dy) * S).astype(np.float32), cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT_101)


def encode(arr, opts):
    im = Image.fromarray(arr)
    k = LONG / max(im.size)
    buf = io.BytesIO()
    im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).save(buf, **opts)
    return buf.getvalue()


def lowpass(img, bad, sigma):
    """bad を除いてならした地色。"""
    keep = (bad == 0).astype(np.float32)
    num = cv2.GaussianBlur(img.astype(np.float32) * keep[..., None], (0, 0), sigma * S)
    return num / np.maximum(cv2.GaussianBlur(keep, (0, 0), sigma * S), 1e-3)[..., None]


def membrane(img, m, avoid=None, sigma=3):
    """まわりの地色から、マスクの中へなだらかに続く面を作る。avoid は手がかりに使わない。"""
    bad = m if avoid is None else np.maximum(m, avoid)
    pad, q = round(40 * S), 6
    x, y, w, h = cv2.boundingRect(m)
    x0, y0, x1, y1 = max(x - pad, 0), max(y - pad, 0), min(x + w + pad, img.shape[1]), min(y + h + pad, img.shape[0])
    low = lowpass(img, bad, sigma)[y0:y1, x0:x1]
    b = bad[y0:y1, x0:x1]
    size = (max((x1 - x0) // q, 2), max((y1 - y0) // q, 2))
    small = cv2.resize(low, size, interpolation=cv2.INTER_AREA)
    hole = cv2.resize(b, size, interpolation=cv2.INTER_AREA) > 0
    a = small.copy()
    a[hole] = np.median(small[~hole], axis=0)
    for _ in range(6000):
        p = cv2.copyMakeBorder(a, 1, 1, 1, 1, cv2.BORDER_REPLICATE)
        a[hole] = ((p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4)[hole]
    out = img.astype(np.float32)
    up = cv2.resize(a, (x1 - x0, y1 - y0), interpolation=cv2.INTER_CUBIC)
    # ふちでは実際の地色に合わせる
    near = cv2.GaussianBlur((b > 0).astype(np.float32), (0, 0), sigma * S)[..., None]
    out[y0:y1, x0:x1] = up * np.clip(near * 1.6 - .3, 0, 1) + low * (1 - np.clip(near * 1.6 - .3, 0, 1))
    return out


def grain(img, off, sigma):
    """離れた場所の筆あとと布目だけ(地色を引いたもの)。"""
    f = img.astype(np.float32)
    return moved(f - cv2.GaussianBlur(f, (0, 0), sigma * S), off)


def weave(img, box, sigma):
    """何も描かれていない四角(x0, y0, x1, y1)の筆あとと布目を、折り返しながら画面に敷く。"""
    x0, y0, x1, y1 = (round(v * S) for v in box)
    p = img[y0:y1, x0:x1].astype(np.float32)
    p -= cv2.GaussianBlur(p, (0, 0), sigma * S, borderType=cv2.BORDER_REFLECT_101)
    p = np.clip(p, *np.percentile(p, (2, 98)))   # 目立つ点が繰り返し並ばないように
    index = lambda n, k: np.abs((np.arange(n) + k - 1) % (2 * k - 2) - (k - 1))
    return p[index(img.shape[0], y1 - y0)][:, index(img.shape[1], x1 - x0)]


def cover(img, m, tex, avoid=None, sigma=6, gain=1, soft=.8):
    """物を取りのぞき、地色と筆あとで埋める。tex はずらす量 (dx, dy) か、写し元の四角。"""
    g = weave(img, tex, sigma) if len(tex) == 4 else grain(img, tex, sigma)
    return blend(img, membrane(img, m, avoid) + gain * g, m, soft)


def rows(img, m, left, right, tex, hold, sigma=6):
    """横に続く机のため、行ごとに左右の帯の色をつないで埋める。left/right は (x0, x1)。左の帯は hold より下では同じ色を使う。"""
    f = img.astype(np.float32)
    band = [cv2.GaussianBlur(f[:, round(a * S):round(b * S)].mean(axis=1, keepdims=True), (1, 9), sigmaX=.01, sigmaY=1.2) for a, b in (left, right)]
    band[0][round(hold * S):] = band[0][round(hold * S)]
    x = np.arange(img.shape[1], dtype=np.float32) / S
    a, b = sum(left) / 2, sum(right) / 2
    t = np.clip((x - a) / (b - a), 0, 1)[None, :, None]
    return blend(img, band[0] * (1 - t) + band[1] * t + weave(img, tex, sigma), m, 1.2)
