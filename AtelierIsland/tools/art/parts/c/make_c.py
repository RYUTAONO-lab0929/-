#!/usr/bin/env python3
"""担当C(アジア・古代・平面装飾)の9作品。原寸画像から、参照用・出品用・改変した複製を作る。

使い方: python tools/art/parts/c/make_c.py <作業フォルダ> [--dry] [作品名 ...]
必要: Pillow, numpy, opencv-python-headless。作業フォルダは fetch_c.py と同じ場所。
撮影の台紙や余白を CROP で落としてから編集し、全画像を同じ縮小と同じJPEG設定で書く。
座標は切り出したあとの原寸の画素。領域は書き出したJPEGどうしの実際の画素差から計算する。
"""
import hashlib, io, json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from make_variants import decode, ease, regions   # 既存3作品と同じ差分の測り方

ROOT = Path(__file__).resolve().parents[4]
LONG = 1800
ENCODE = dict(format='JPEG', quality=86, subsampling=2, optimize=True, progressive=True)
REFERENCE = {**ENCODE, 'quality': 88}
CROP = {'hiroshige': (62, 60, 2205, 3322), 'utamaro': (0, 0, 2272, 3400), 'sharaku': (72, 60, 2203, 3325),
        'songbird': (98, 114, 3288, 3210), 'merian': (78, 58, 3340, 2590), 'korin': (8, 8, 1992, 965),
        'birds': (870, 215, 2215, 3070), 'bouquet': (88, 85, 2480, 3310), 'unicorn': (70, 44, 2636, 3786)}


# ---- 道具 ----

def poly(img, pts):
    m = np.zeros(img.shape[:2], np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pts)).astype(np.int32)], 255)
    return m


def oval(img, cx, cy, rx, ry, angle=0):
    m = np.zeros(img.shape[:2], np.uint8)
    cv2.ellipse(m, (int(cx), int(cy)), (int(rx), int(ry)), angle, 0, 360, 255, -1)
    return m


def grow(m, px):
    return cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * px + 1,) * 2)) if px > 0 else m


def tone(img, keep, sigma):
    """keep の画素だけから作る、地色のなだらかな面。手がかりが遠い所は、広くぼかした面で補う。"""
    k = keep.astype(np.float32)
    far = np.full(img.shape, img[keep].mean(axis=0) if keep.any() else 0, np.float32)
    h, w = k.shape
    for s in (sigma * 4, sigma):
        n = max(1, int(s / 8))                       # 広いぼかしは縮めて計算する
        small = (max(1, w // n), max(1, h // n))
        a, b = (cv2.resize(v, small, interpolation=cv2.INTER_AREA) for v in (img * k[..., None], k))
        a, b = (cv2.resize(cv2.GaussianBlur(v, (0, 0), s / n), (w, h), interpolation=cv2.INTER_LINEAR) for v in (a, b))
        far = (a + .01 * far) / (b + .01)[..., None]
    return far


def blend(img, new, m, soft):
    a = cv2.GaussianBlur(m, (0, 0), soft)[..., None] / 255.0 if soft else m[..., None] / 255.0
    return np.clip(np.round(new * a + img * (1 - a)), 0, 255).astype(np.uint8)


def around(m, off, pad):
    ys, xs = np.nonzero(m)
    h, w = m.shape
    dx, dy = off
    x0, x1 = min(xs.min(), xs.min() + dx) - pad, max(xs.max(), xs.max() + dx) + pad
    y0, y1 = min(ys.min(), ys.min() + dy) - pad, max(ys.max(), ys.max() + dy) + pad
    return slice(int(max(y0, 0)), int(min(y1, h))), slice(int(max(x0, 0)), int(min(x1, w)))


def fill(img, m, off, sigma=30, soft=1.2, ink=None):
    """マスク部分に、off だけ離れた同じ絵の地を置く。質感はそのまま、地色だけまわりに合わせる。
    ink は地色を測るときに無視する部分(ほかの物や線)。"""
    ys, xs = around(m, off, int(sigma * 3))
    a, mm = img[ys, xs].astype(np.float32), m[ys, xs]
    no = grow(mm, 6) > 0
    other = ink[ys, xs] > 0 if ink is not None else np.zeros_like(no)
    M = np.float32([[1, 0, -off[0]], [0, 1, -off[1]]])
    size = a.shape[1::-1]
    src = cv2.warpAffine(a, M, size, flags=cv2.INTER_NEAREST, borderMode=cv2.BORDER_REFLECT_101)
    sbad = cv2.warpAffine((no | other).astype(np.uint8), M, size, flags=cv2.INTER_NEAREST, borderValue=1) > 0
    new = src + (tone(a, ~(no | other), sigma) - tone(src, ~sbad, sigma) if sigma else 0)
    out = img.copy()
    out[ys, xs] = blend(img[ys, xs], new, mm, soft)
    return out


def carry(img, back, m, to, flip=False, sigma=30, soft=1.0, matte=None):
    """img の m の部分を、back の上の to だけ離れた所へ移す。flip は左右反転(m の外接矩形の中で)。
    sigma が0なら色をそのまま写す。matte は m のかわりに使う、ぼかしずみの濃さ(0..1)。"""
    x, y, w, h = cv2.boundingRect(m)
    a = img.astype(np.float32)
    lift = a - tone(a, grow(m, 4) == 0, sigma) if sigma else a
    k = matte if matte is not None else cv2.GaussianBlur(m, (0, 0), soft).astype(np.float32) / 255
    M = np.float32([[-1, 0, 2 * x + w - 1 + to[0]], [0, 1, to[1]]]) if flip else np.float32([[1, 0, to[0]], [0, 1, to[1]]])
    size = img.shape[1::-1]
    lift, k = (cv2.warpAffine(v, M, size, flags=cv2.INTER_NEAREST) for v in (lift, k))
    if sigma:
        lift = lift + tone(back.astype(np.float32), np.ones(m.shape, bool), sigma)
    return np.clip(np.round(lift * k[..., None] + back * (1 - k[..., None])), 0, 255).astype(np.uint8)


def remap(img, sx, sy):
    return cv2.remap(img, sx.astype(np.float32), sy.astype(np.float32), cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT_101)


def xy(img):
    y, x = np.mgrid[0:img.shape[0], 0:img.shape[1]].astype(np.float32)
    return x, y


# ---- 改変 ----

def hiroshige_walker(img):
    """橋の右で、むしろをかぶって歩く人をなくす。空は上の雨の線をそのまま下へ伸ばし、
    欄干はとなりの一間ぶんを傾きを合わせて写し、床は足の形だけを埋める。"""
    x, y = xy(img)
    cols = np.arange(img.shape[1], dtype=np.float32)
    top = np.polyfit([1400, 1480, 1640, 1700, 1800, 1850, 1900], [1900, 1884, 1865.5, 1852, 1833, 1826, 1818], 2)
    low = np.polyfit([1400, 1480, 1570, 1640, 1700, 1800, 1850, 1900], [1998, 1984, 1968, 1957, 1945, 1924, 1915, 1907], 2)
    # 欄干
    body = poly(img, [(1474, 1874), (1486, 1852), (1520, 1828), (1590, 1792), (1630, 1790), (1644, 1828), (1644, 1904), (1614, 1910), (1612, 1932),
                      (1584, 1952), (1578, 1990), (1500, 2002), (1488, 1990), (1494, 1964), (1480, 1960)])
    X = x + 163
    t = np.clip((y - np.polyval(top, x)) / (np.polyval(low, x) - np.polyval(top, x)), 0, 1)
    up, dn = np.polyval(top, X) - np.polyval(top, x), np.polyval(low, X) - np.polyval(low, x)
    # 中と下の横木は、両はしの継ぎ目で元の線と高さがそろうように、少しだけずらす
    shift = np.interp(cols, [1484, 1580, 1612, 1650], [3.4, -2.8, -3.6, -3.2]) * np.clip((t - .15) / .25, 0, 1)
    rail = remap(img, X, y + up * (1 - t) + dn * t - shift)
    m = body.copy()
    m[y < np.polyval(top, x) - 7] = 0
    m[y > np.polyval(low, x) + 5] = 0
    out = blend(img, rail, m, .8)
    # 空
    start = 1480.
    edge = np.polyval(top, cols) - 7
    head = np.interp(cols, [1440, 1488, 1520, 1590, 1628, 1644, 1740], [edge[1440], 1848, 1824, 1788, 1784, 1786, edge[1740]])
    head = np.where((cols < 1440) | (cols > 1740), edge, np.minimum(head, edge))
    head = cv2.GaussianBlur(head[None].astype(np.float32), (0, 0), 4)[0]
    gray = img.astype(np.float32).mean(axis=2)
    at = np.arange(1400, 1780, 40)
    sl = cv2.GaussianBlur(np.interp(cols, at, [rain_slope(gray, c, 1600, 1770, 50) for c in at])[None].astype(np.float32), (0, 0), 40)[0]
    sy = start + (y - start) * (head - start) / (edge - start)
    sky = ((y > start) & (y < edge + 1) & (x > 1440) & (x < 1740)).astype(np.uint8) * 255
    out = blend(out, remap(img, x + sl * (sy - y), sy), sky, 0)
    # 床に残る足
    feet = grow(poly(img, [(1503, 1960), (1522, 1960), (1521, 1984), (1500, 2004), (1490, 2022), (1494, 2045), (1470, 2038), (1476, 2020), (1488, 1998), (1503, 1982)]) |
                poly(img, [(1548, 1950), (1573, 1950), (1570, 1980), (1566, 2004), (1584, 2020), (1582, 2026), (1552, 2033), (1548, 2000)]), 4)
    feet[y < np.polyval(low, x) + 3] = 0
    line = grow((gray < cv2.GaussianBlur(gray, (0, 0), 12) - 14).astype(np.uint8), 1)
    deck = poly(img, [(1400, 2006), (1900, 1915), (1900, 1990), (1700, 2040), (1400, 2090)])
    rough = 1. * (line > 0) + 20. * (deck == 0) + 20. * (body > 0) + 20. * (feet > 0)
    for part in (x < 1535, x >= 1535):
        p = feet & part.astype(np.uint8) * 255
        out = fill(out, p, clean_offset(rough, p, 2), 14, .8, line | feet | (deck == 0))
    return out


RAFT = [(140, 1702), (230, 1694), (345, 1660), (338, 1632), (380, 1624), (420, 1660), (424, 1700), (560, 1722), (700, 1735), (840, 1752),
        (960, 1770), (1072, 1788), (1062, 1796), (900, 1790), (760, 1780), (560, 1760), (400, 1740), (290, 1728), (216, 1746), (206, 1736), (240, 1722), (140, 1712)]


def rain_slope(gray, x, y0, y1, half=70):
    """雨の線のかたむき(縦1画素あたりの横のずれ)を、縦にそろえたときいちばん濃淡が立つ値として測る。"""
    best = (-1, -.1)
    ys = np.arange(y0, y1)
    xs = np.arange(max(int(x) - half, 40), min(int(x) + half, gray.shape[1] - 40))
    for sl in np.arange(-.24, .01, .01):
        rows = [gray[yy, np.clip((xs + sl * (yy - y0)).round().astype(int), 0, gray.shape[1] - 1)] for yy in ys]
        best = max(best, (float(np.mean(rows, axis=0).std()), sl))
    return best[1]


def hiroshige_raft(img):
    """川のいかだを、船頭ごと右の上流へ移す。跡は、上と下の雨の線をそのまま伸ばして閉じる。"""
    m = grow(poly(img, RAFT), 6)
    x, y = xy(img)
    cols = np.arange(img.shape[1])
    has = m.any(axis=0)
    top, bot = np.argmax(m > 0, axis=0).astype(np.float32), (m.shape[0] - np.argmax(m[::-1] > 0, axis=0)).astype(np.float32)
    lo, hi = cols[has].min(), cols[has].max()
    top, bot = (cv2.GaussianBlur(np.interp(cols, cols[has], v[has])[None].astype(np.float32), (0, 0), 6)[0] for v in (top, bot))
    top, bot = top - 3, bot + 3
    gray = img.astype(np.float32).mean(axis=2)
    at = np.arange(lo, hi + 1, 60)
    sl = np.interp(cols, at, [rain_slope(gray, c, int(top[c]) - 110, int(top[c]) - 5) for c in at])
    sl = cv2.GaussianBlur(sl[None].astype(np.float32), (0, 0), 50)[0]
    R = 170.
    mid = (top + bot) / 2 + 9 * np.sin(cols / 23.) + 6 * np.sin(cols / 7.)
    up = top - R + (y - (top - R)) * R / (R + mid - top)
    dn = bot + R - (bot + R - y) * R / (R + bot - mid)
    sy = np.where(y < mid, up, dn)
    inside = (y > top - R) & (y < bot + R) & (x >= lo) & (x <= hi)
    clean = np.where(inside[..., None], remap(img, x + sl * (sy - y), np.where(inside, sy, y)), img)
    return carry(img, clean, poly(img, RAFT), (610, -110), sigma=40, soft=.8)


def utamaro_cage(img):
    """男の子が提げている虫かごをなくす。"""
    m = poly(img, [(2036, 2489), (2047, 2464), (2057, 2459), (2066, 2464), (2080, 2468), (2092, 2466), (2100, 2452), (2108, 2452),
                   (2110, 2484), (2200, 2508), (2200, 2648), (2186, 2652), (2100, 2674), (2068, 2672), (2003, 2652), (1999, 2612), (1994, 2580), (1993, 2508)])
    ink = grow(((img[..., 0].astype(int) - img[..., 2] < 35) | (img.max(axis=2) < 150)).astype(np.uint8) * 255, 4) | poly(img, [(1700, 2300), (1997, 2300), (1994, 2510), (2000, 2700), (1700, 2700)])
    return fill(img, m, (-90, 578), 40, 1.0, ink | m)


def utamaro_pin(img):
    """立って扇をかかげる女性の、長いかんざしをなくす。"""
    pin = poly(img, [(1124, 926), (1168, 860), (1194, 790), (1258, 730), (1282, 732), (1282, 754), (1246, 804), (1204, 858), (1150, 938)])
    hair = (pin | poly(img, [(1150, 890), (1176, 878), (1202, 862), (1190, 878), (1174, 896), (1160, 912)])) & poly(img, [(1100, 884), (1150, 870), (1172, 865), (1204, 851), (1240, 960), (1100, 960)])
    ink = poly(img, [(1000, 866), (1130, 862), (1200, 840), (1260, 840), (1400, 900), (1400, 1100), (1000, 1100)])
    out = fill(img, pin & ~hair, (-80, -24), 24, 1.0, ink | pin)
    light = grow((img.max(axis=2) > 118).astype(np.uint8), 1) | (hair > 0)
    return fill(out, hair, clean_offset(light, hair, 0), 0, .8)


def sharaku_lock(img):
    """耳の前へ長くのびる髪を短くする。"""
    m = poly(img, [(1326, 960), (1412, 988), (1424, 1000), (1432, 1090), (1462, 1190), (1492, 1290), (1484, 1314), (1455, 1312), (1395, 1212), (1340, 1080)])
    skin = fill(img, m, (-125, 40), 26, 1.5, poly(img, [(1310, 700), (1700, 700), (1700, 950), (1412, 990), (1330, 990)]))
    x, y = xy(img)
    k = (y - 990) / 185 * 316                       # 990..1175 に、元の 990..1306 を縮めて置く
    v = np.clip((y - 990) / 185, 0, 1)
    hair = remap(img, x + 34 * v ** 1.6, np.where(y > 990, 990 + k, y))
    light = tone(skin.astype(np.float32), np.ones(x.shape, bool), 12)
    ratio = np.clip(hair.astype(np.float32).mean(axis=2) / light.mean(axis=2), 0, 1)
    a = np.clip((.82 - ratio) / .42, 0, 1)
    zone = (y > 985) & (y < 1190) & (x > 1300) & (x < 1500)
    a[~zone] = 0
    out = skin * (1 - a[..., None]) + hair * a[..., None]
    keep = (y <= 990)[..., None]
    return np.clip(np.round(np.where(keep, img, out)), 0, 255).astype(np.uint8)


def sharaku_gaze(img):
    """左右の瞳を、画面の右へ寄せる。"""
    out = img
    for pupil, d, opening in (
            (oval(img, 836, 1057, 25, 23) & poly(img, [(800, 1030), (870, 1030), (870, 1090), (848, 1079), (838, 1076), (826, 1068), (813, 1060), (806, 1055)]), (13, 4),
             [(813, 1059), (816, 1046), (828, 1034), (842, 1029), (856, 1033), (868, 1045), (873, 1060), (871, 1074), (862, 1079), (850, 1078), (838, 1077), (826, 1070)]),
            (oval(img, 1102, 1070, 27, 26) & poly(img, [(1070, 1030), (1135, 1030), (1135, 1078), (1127, 1081), (1100, 1086), (1078, 1093), (1070, 1093)]), (17, -4),
             [(1075, 1090), (1077, 1066), (1086, 1049), (1100, 1037), (1116, 1034), (1132, 1039), (1143, 1052), (1145, 1066), (1141, 1072), (1128, 1077), (1100, 1086), (1079, 1091)])):
        hole = grow(pupil, 3) & poly(img, opening)
        white = fill(out, hole, (0, 95), 10, .8, grow((img.max(axis=2) < 130).astype(np.uint8), 3))
        a = np.float32(img)
        M = np.float32([[1, 0, d[0]], [0, 1, d[1]]])
        s, sm = cv2.warpAffine(a, M, img.shape[1::-1]), cv2.warpAffine(pupil, M, img.shape[1::-1])
        dark = np.clip((165 - s.mean(axis=2)) / 90, 0, 1) * (sm & grow(poly(img, opening), 1)) / 255
        out = np.clip(np.round(white * (1 - dark[..., None]) + s * dark[..., None]), 0, 255).astype(np.uint8)
    return out


def songbird_tail(img):
    """鳥の尾を短くする。付け根はそのまま、途中を抜いて、先の形を保つ。"""
    old = poly(img, [(664, 1690), (768, 1690), (728, 1820), (700, 1980), (640, 2164), (490, 2122), (486, 2085), (590, 1820)])
    ink = poly(img, [(560, 1450), (930, 1450), (900, 1650), (740, 1720), (640, 2160), (490, 2115), (590, 1700)])
    bare = fill(img, old, (-200, 10), 40, 1.5, ink)
    x, y = xy(img)
    cut = 150
    sy = y + cut
    mid = lambda v: np.interp(v, [1600, 1700, 1840, 1900, 2000, 2100, 2200], [722, 702, 661, 641, 605, 567, 529])
    sx = x + mid(sy) - mid(y)
    a = cv2.GaussianBlur(remap(old, sx, sy), (0, 0), 1.5).astype(np.float32)[..., None] / 255
    near = tone(img.astype(np.float32), grow(ink, 6) == 0, 60)
    new = remap(img.astype(np.float32), sx, sy) - remap(near, sx, sy) + near
    out = np.clip(np.round(new * a + bare * (1 - a)), 0, 255).astype(np.uint8)
    k = ease((y - 1893) / 60)[..., None]             # 横の折れ線より下だけを入れかえる
    out = np.clip(np.round(out * k + img * (1 - k)), 0, 255).astype(np.uint8)
    return out


def songbird_bud(img):
    """左上の枝先にある、右側の白いつぼみをなくす。"""
    m = oval(img, 612, 937, 53, 55) | poly(img, [(553, 950), (590, 955), (612, 985), (600, 992), (553, 975)])
    return fill(img, m, (125, -20), 30, 1.5, poly(img, [(380, 800), (556, 800), (556, 1150), (900, 1300), (900, 1040), (640, 1060), (380, 960)]))


def merian_pupa(img):
    """右下の黒いさなぎを、影ごとなくす。"""
    m = poly(img, [(2334, 1846), (2370, 1808), (2440, 1784), (2540, 1770), (2620, 1780), (2646, 1812), (2646, 1840), (2680, 1858), (2670, 1885), (2560, 1898), (2420, 1896), (2350, 1868)])
    return fill(img, m, (-10, 150), 45, 2.5)


def merian_moth(img):
    """左上の淡い色のガを、左右逆向きにする。"""
    m = poly(img, [(334, 520), (395, 440), (490, 372), (605, 350), (622, 356), (605, 420), (572, 480), (590, 490), (592, 545), (520, 548), (514, 600), (500, 600), (470, 588), (462, 556), (380, 556), (334, 536)])
    clean = fill(img, grow(m, 4), (15, 270), 45, 2.0)
    return carry(img, clean, m, (0, 0), flip=True, sigma=45, soft=1.5)


def korin_piles(img):
    """橋の右寄りの下にある、格子に組んだ杭をなくす。"""
    m = poly(img, [(1016, 257), (1183, 257), (1183, 302), (1166, 306), (1166, 333), (1034, 333), (1034, 306), (1016, 302)])
    v = img.astype(int)
    ink = grow(((v[..., 0] - v[..., 2] < 60) | (v.max(axis=2) < 150)).astype(np.uint8) * 255, 4)
    return fill(img, m, (-203, -180), 18, .8, ink | m)


def korin_sprout(img):
    """中央の折り目の下に離れて生える、葉だけのひと株をなくす。"""
    ink = ((img[..., 1].astype(int) > img[..., 0].astype(int) - 8) | (img.max(axis=2) < 95)).astype(np.uint8) * 255
    ink = grow(ink, 3)
    a = poly(img, [(953, 704), (962, 706), (978, 752), (990, 718), (993, 718), (993, 790), (948, 790), (948, 748), (953, 742)])
    b = poly(img, [(948, 780), (993, 780), (993, 913), (958, 913)])
    c = poly(img, [(1000, 740), (1022, 742), (1018, 800), (1012, 913), (1000, 913)])
    out = fill(img, a, (-42, 78), 14, .8, ink)
    out = fill(out, b, (-50, 0), 14, .8, ink)
    return fill(out, c, (30, 0), 14, .8, ink)


def birds_crow(img):
    """右下の黒いカラスをなくす。"""
    m = poly(img, [(985, 2100), (988, 2040), (1010, 2008), (1027, 2012), (1027, 2062), (1056, 2072), (1100, 2108), (1175, 2140), (1174, 2157), (1088, 2153),
                   (1072, 2158), (1084, 2198), (1050, 2206), (1032, 2198), (1046, 2168), (1000, 2176), (994, 2146), (1010, 2140)])
    m = grow(m, 4) & ~poly(img, [(1071, 2151), (1084, 2156), (1115, 2230), (1092, 2230)])
    v = img.astype(int)
    sky = (v[..., 2] - v[..., 0] > -6) & (v.max(axis=2) > 120) & (v.max(axis=2) < 215)
    ink = grow((~cv2.morphologyEx(sky.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)).astype(bool)).astype(np.uint8) * 255, 2) | m
    far = np.abs(img.astype(np.float32) - np.median(img[1960:2060, 950:1000].reshape(-1, 3), axis=0)).max(axis=2)
    rough = np.clip((far - 25) / 12, 0, 8) + 20. * (m > 0)      # 地の青むらさきから遠い色ほど避ける
    x, y = xy(img)
    out = img
    for part in ((x < 1030) & (y < 2075), (x < 1030) & (y >= 2075), (x >= 1030) & (x < 1085), x >= 1085):
        p = m & grow(part.astype(np.uint8), 5) * 255
        out = fill(out, p, clean_offset(rough, p), 12, 1.2, ink)
    return out


def clean_offset(bad, m, edge=12):
    """マスクと同じ形で、ほかの物がいちばん少なく、なるべく近い所を探す。"""
    x, y, w, h = cv2.boundingRect(m)
    k = (grow(m, edge)[y - edge:y + h + edge, x - edge:x + w + edge] > 0).astype(np.float32)
    score = cv2.matchTemplate(bad.astype(np.float32), k, cv2.TM_CCORR)
    H, W = np.mgrid[0:score.shape[0], 0:score.shape[1]]
    near = np.hypot(W - (x - edge), H - (y - edge))
    best = np.argmin(score / k.sum() + near / 60000)
    by, bx = np.unravel_index(best, score.shape)
    return int(bx - x + edge), int(by - y + edge)


def birds_dove(img):
    """右の岩の上の白いハトを、左右逆向きにする。"""
    bird = poly(img, [(1160, 1762), (1166, 1754), (1180, 1756), (1196, 1768), (1200, 1788), (1230, 1806), (1262, 1826), (1272, 1838), (1262, 1845), (1238, 1840), (1218, 1836), (1216, 1852), (1196, 1852),
                   (1198, 1838), (1182, 1828), (1170, 1806), (1172, 1780)])
    m = grow(bird, 6)
    clean = fill(img, m & poly(img, [(1100, 1700), (1300, 1700), (1300, 1870), (1247, 1870), (1247, 1838), (1100, 1838)]), (-20, -78), 16, 1.0, poly(img, [(1130, 1836), (1300, 1840), (1300, 1960), (1100, 1960)]))
    clean = fill(clean, m & poly(img, [(1190, 1835), (1250, 1835), (1250, 1862), (1190, 1862)]), (-26, 5), 0, 1.0)
    return carry(img, clean, bird, (-8, 0), flip=True, sigma=0, soft=.8)


def bouquet_spray(img):
    """花束のてっぺんから左へたれる、つぼみの枝をなくす。"""
    m = poly(img, [(738, 590), (738, 350), (800, 335), (845, 315), (890, 303), (945, 293), (1000, 288), (1060, 303), (1092, 320), (1080, 345), (1072, 385), (1070, 405), (1059, 408), (1061, 440),
                   (1068, 458), (1062, 467), (1046, 474), (1036, 492), (1008, 508), (900, 525), (830, 545), (790, 592)])
    ink = grow(((img[..., 0].astype(int) - img[..., 1] > 22) | (img[..., 1].astype(int) - img[..., 2] > 45) | (img.max(axis=2) < 95)).astype(np.uint8) * 255, 3)
    return fill(img, m, (-400, -95), 40, 1.2, ink | m)


def bouquet_bloom(img):
    """左下の草に咲く、だいだい色の花をなくす。"""
    m = poly(img, [(186, 2482), (202, 2452), (238, 2450), (246, 2440), (258, 2442), (284, 2486), (282, 2552), (262, 2552), (240, 2536), (204, 2524)])
    return fill(img, m, (105, -55), 30, 1.0)


def unicorn_horn(img):
    """一角獣の角を短くする。"""
    base, tip = np.array([1008., 1395.]), np.array([788., 762.])
    axis = tip - base
    L = np.hypot(*axis)
    u = axis / L
    x, y = xy(img)
    t = (x - base[0]) * u[0] + (y - base[1]) * u[1]
    side = -(x - base[0]) * u[1] + (y - base[1]) * u[0]
    keep = .56
    old = ((t > 26) & (t < L + 10) & (np.abs(side) < 28 - 20 * t / L)).astype(np.uint8) * 255
    out = img
    for lo, hi, off in ((0, 220, (-74, 30)), (200, 420, (-82, -30)), (400, 720, (62, 40))):
        out = fill(out, (old > 0).astype(np.uint8) * 255 & ((t >= lo) & (t < hi)).astype(np.uint8) * 255, off, 0, 1.0)
    T = np.where(t > 26, 26 + (t - 26) / keep, t)
    horn = remap(img, base[0] + T * u[0] - side * u[1], base[1] + T * u[1] + side * u[0])
    lum = remap(img.astype(np.float32).mean(axis=2), base[0] + T * u[0] - side * u[1], base[1] + T * u[1] + side * u[0])
    a = np.clip((lum - 75) / 45, 0, 1) * ((T > 20) & (T < L + 6) & (np.abs(side) < 26 - 19 * T / L))
    a = cv2.GaussianBlur(a.astype(np.float32), (0, 0), .8)[..., None]
    new = np.clip(np.round(horn * a + out * (1 - a)), 0, 255).astype(np.uint8)
    new[t <= 20] = img[t <= 20]
    return new


def unicorn_cipher(img):
    """右下の飾り文字と赤いひもをなくし、花の茂みにする。"""
    return seam_patch(img, (2040, 3150, 2525, 3706), poly(img, [(2125, 3330), (2210, 3320), (2310, 3330), (2325, 3205), (2380, 3200), (2385, 3310), (2430, 3310), (2505, 3370), (2510, 3520), (2430, 3590), (2350, 3580),
                      (2350, 3650), (2520, 3680), (2520, 3706), (2050, 3706), (2060, 3660), (2140, 3625), (2290, 3630), (2290, 3580), (2125, 3590)]), (-570, 4))


def seam_patch(img, box, must, off):
    """must を必ず含み、box の中で、二つの絵の差がいちばん小さい所を境目にして写す(グラフカット)。"""
    x0, y0, x1, y1 = box
    a = img[y0:y1, x0:x1].astype(np.float32)
    b = img[y0 + off[1]:y1 + off[1], x0 + off[0]:x1 + off[0]].astype(np.float32)
    must = grow(must, 5)[y0:y1, x0:x1] > 0
    cost = cv2.GaussianBlur(np.abs(a - b).sum(axis=2) + .35 * (a.sum(axis=2) + b.sum(axis=2)), (0, 0), 1.2) + 4
    # must からの最短の「高さ」を洪水のように広げ、枠と出会う尾根ではなく谷を境にする
    marks = np.zeros(a.shape[:2], np.int32)
    marks[must] = 1
    marks[:4], marks[:, :4], marks[:, -4:] = 2, 2, 2
    marks[must] = 1
    hill = np.clip(255 - cost / cost.max() * 255 * 2.2, 0, 255).astype(np.uint8)
    cv2.watershed(cv2.merge([hill] * 3), marks)
    m = np.zeros(img.shape[:2], np.uint8)
    m[y0:y1, x0:x1] = cv2.morphologyEx(((marks == 1) | must).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) * 255
    full = img.astype(np.float32).copy()
    full[y0:y1, x0:x1] = b
    return blend(img, full, m, .8)


WORKS = {
    'hiroshige': [hiroshige_raft, hiroshige_walker],
    'utamaro': [utamaro_cage, utamaro_pin],
    'sharaku': [sharaku_lock, sharaku_gaze],
    'korin': [korin_sprout, korin_piles],
    'songbird': [songbird_tail, songbird_bud],
    'birds': [birds_crow, birds_dove],
    'bouquet': [bouquet_spray, bouquet_bloom],
    'unicorn': [unicorn_horn, unicorn_cipher],
    'merian': [merian_pupa, merian_moth],
}


def encode(arr, opts=ENCODE):
    im = Image.fromarray(arr)
    k = LONG / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, **opts)
    return buf.getvalue()


def main():
    args = [a for a in sys.argv[1:] if a != '--dry']
    if not args:
        sys.exit(__doc__)
    work, dry, only = Path(args[0]), '--dry' in sys.argv, args[1:]
    dest = work / 'preview' if dry else ROOT / 'assets' / 'art'
    dest.mkdir(parents=True, exist_ok=True)
    made = {}

    def write(data, name):
        sha = hashlib.sha256(data).hexdigest()
        fn = (name if dry else sha[:12]) + '.jpg'
        (dest / fn).write_bytes(data)
        w, h = Image.open(io.BytesIO(data)).size
        return {'asset': f'assets/art/{fn}', 'sha256': sha, 'width': w, 'height': h}

    for key, edits in WORKS.items():
        if only and key not in only:
            continue
        src = (work / 'src' / f'{key}.jpg').read_bytes()
        img = np.asarray(Image.open(io.BytesIO(src)).convert('RGB').crop(CROP[key]))
        base = encode(img)
        made[key] = {'sourceSha256': hashlib.sha256(src).hexdigest(), 'reference': write(encode(img, REFERENCE), key + '_ref'), 'original': write(base, key)}
        for fn in edits:
            data = encode(fn(img.copy()))
            regs, cover = regions(decode(base), decode(data))
            print(fn.__name__, regs, f'差の{cover:.1%}が領域内', len(data) // 1024, 'KB', flush=True)
            if not regs or cover < .98:
                print('  注意: 領域が実際の画素差を覆っていない')
                if not dry:
                    sys.exit(1)
            made[key][fn.__name__] = {**write(data, fn.__name__), 'regions': regs}
    if not dry:
        log = work / 'made.json'   # 一部の作品だけ作り直したときは、ほかの作品の記録を残す
        old = json.loads(log.read_text()) if log.exists() else {}
        log.write_text(json.dumps({k: v for k, v in {**old, **made}.items() if k in WORKS}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
