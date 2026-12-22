#!/usr/bin/env python3
"""テーマB(18世紀から20世紀初めの西洋絵画)の参照用・出品用・改変した複製を作る。

使い方: python tools/art/parts/b/make_variants.py <作業フォルダ> [--dry] [改変の名前 ...]
必要: Pillow, numpy, opencv-python-headless。作業フォルダは同じ場所の get_sources.py が書いたもの。
編集の道具(clone, warp, poly など)は tools/art/make_variants.py と共通。座標は長辺1400の目盛り。
全画像を「取得画像で編集 -> 同じ縮小 -> 同じJPEG設定」で書く。--dry は作業フォルダの preview/ にだけ書く。
"""
import hashlib, io, json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from make_variants import clone, decode, ease, grid, paper_base, plateau, poly, regions, warp  # noqa: E402

LONG = 1800
ENCODE = dict(format='JPEG', quality=86, subsampling=2, optimize=True, progressive=True)
REFERENCE = {**ENCODE, 'quality': 88}   # 参照画像は出品画像のどれとも同じファイルにならない
ROOT = Path(__file__).resolve().parents[4]
CROP = {'degas': (112, 108, 3618, 3912)}   # 館の画像に写るカンヴァスの縁と背景を外す(取得画像の画素)


def rect(img, x0, y0, x1, y1):
    return poly(img, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])


def blend(over, under, m, soft=5):
    a = cv2.GaussianBlur(m, (soft, soft), 0)[..., None] / 255.0
    return np.round(over * a + under * (1 - a)).astype(np.uint8)


def move(img, dx, dy):
    """絵やマスクの全体を、画素の補間なしで(dx, dy)目盛りだけ動かす。外から入る所は黒。"""
    s = max(img.shape[:2]) / 1400
    return cv2.warpAffine(img, np.float32([[1, 0, round(dx * s)], [0, 1, round(dy * s)]]), img.shape[1::-1],
                          flags=cv2.INTER_NEAREST)


def clone_from(src, dst, m, off=(0, 0)):
    """src の絵を、dst のマスク部分へポアソン合成で移す。画面の外に接する側は src の色のままにする。"""
    t = move(src, -off[0], -off[1])
    pad = 40
    a = cv2.copyMakeBorder(t, pad, pad, pad, pad, cv2.BORDER_REFLECT_101)
    b, c = a.copy(), cv2.copyMakeBorder(m, pad, pad, pad, pad, cv2.BORDER_CONSTANT)
    b[pad:-pad, pad:-pad] = dst
    x, y, w, h = cv2.boundingRect(c)
    return cv2.seamlessClone(a, b, c, (x + w // 2, y + h // 2), cv2.NORMAL_CLONE)[pad:-pad, pad:-pad]


def seurat_tower(img):
    """灯台を低くする。胴の一部を抜いて、上の部分をそのままの形で下ろす。"""
    down = 88
    sky = clone(img, poly(img, [(590, 0), (690, 0), (690, 330), (590, 330)]), (-104, 0))
    m = poly(img, [(634, 0), (641, 0), (642, 26), (658, 40), (660, 86), (677, 92), (677, 112), (670, 118), (678, 262),
                   (598, 262), (604, 118), (598, 112), (598, 92), (617, 86), (620, 40), (633, 26)])
    out = img.copy()
    top = poly(img, [(0, 0), (1400, 0), (1400, 262), (0, 262)])
    out[top > 0] = sky[top > 0]
    out = blend(sky, img, rect(img, 588, 0, 692, 262), 9)
    return blend(move(img, 0, down), out, move(m, 0, down))


def seurat_sail(img):
    """左の沖の帆船をなくす。"""
    return clone(img, poly(img, [(60, 462), (108, 398), (134, 398), (156, 462), (156, 482), (146, 504), (62, 500)]), (92, 0))


def renoir_rooster(img):
    """右のおんどりをなくす。"""
    out = clone(img, poly(img, [(1166, 288), (1226, 288), (1226, 352), (1166, 352)]), (-70, -40))
    clean = clone(out, rect(out, 1262, 218, 1300, 258), (40, 6))
    s = max(img.shape[:2]) / 1400
    hole = poly(out, [(1128, 318), (1250, 318), (1330, 392), (1400, 440), (1400, 712), (1330, 735), (1185, 735), (1150, 650), (1128, 520)])
    # 地の色は周りの草から補い、筆致だけを上の草地と下の草地から移す
    ink = (hole > 0).astype(np.uint8)
    base = paper_base(clean, ink, 55 * s)
    stroke = clean.astype(np.float32) - paper_base(clean, ink, 30 * s)
    a = cv2.GaussianBlur(rect(out, 0, 608, 1400, 1029), (51, 51), 0)[..., None] / 255.0
    stroke = move(stroke, 60, -128) * a + move(stroke, 0, 285) * (1 - a)
    fill = np.clip(np.round(base + stroke), 0, 255).astype(np.uint8)
    return blend(fill, out, hole, 61)


def renoir_chicks(img):
    """おんどりの左にいる小さな鳥たちをなくす。"""
    return clone(img, poly(img, [(962, 330), (1055, 330), (1100, 392), (1100, 436), (1035, 440), (962, 398)]), (-20, 118))


def cezanne_knob(img):
    """引き出しの丸い取っ手を、画面の中央の側へ移す。"""
    m = poly(img, [(152, 1026), (238, 1026), (310, 1090), (310, 1130), (240, 1132), (152, 1130)])
    out = clone(img, m, (245, 0))
    k = move(m, 208, 0)
    return clone_from(img, out, k, (-208, 0))


def cezanne_jug(img):
    """水差しを高くする。"""
    x, y, s = grid(img)
    fx = plateau(x, 195, 262, 560, 640)
    up = 72
    fy = np.where(y < 205 - up, np.clip(y / (205 - up), 0, 1), 1 - np.clip((y - (205 - up)) / (400 - (205 - up)), 0, 1))
    fy = cv2.GaussianBlur(fy.astype(np.float32), (0, 0), 8 * s)
    d = up * fx * fy
    return warp(img, d * 0, d, s)


def cassatt_dog(img):
    """左の椅子で眠る犬をなくす。"""
    m = poly(img, [(0, 388), (90, 358), (200, 352), (252, 350), (300, 420), (300, 484), (150, 492), (0, 492)])
    return clone_from(img, img, m, (115, 235))


def cassatt_name(img):
    """左下の署名をなくす。"""
    return clone(img, poly(img, [(10, 852), (190, 846), (194, 896), (60, 912), (10, 900)]), (250, -95))


def turner_dog(img):
    """低い塀の上の黒い犬をなくす。"""
    return clone(img, poly(img, [(748, 776), (820, 776), (820, 808), (812, 832), (770, 832), (748, 806)]), (-62, -3))


def turner_sail(img):
    """右の川に立つ大きな帆をなくす。"""
    return clone(img, poly(img, [(1190, 615), (1262, 640), (1262, 762), (1194, 756)]), (-88, 0))


def homer_ship(img):
    """水平線の帆船をなくす。"""
    clean = clone(img, rect(img, 1096, 590, 1122, 616), (-34, 0))   # 小さな白い帆を二重に写さない
    return clone_from(clean, img, poly(img, [(1168, 440), (1205, 382), (1232, 382), (1346, 592), (1346, 622), (1172, 622)]), (-190, 0))


def homer_gull(img):
    """雲の前を飛ぶ白い鳥をなくす。"""
    return clone(img, rect(img, 1056, 218, 1090, 254), (-42, 4))


def gogh_man(img):
    """草の中を歩く人をなくす。"""
    return clone(img, poly(img, [(186, 660), (215, 552), (268, 552), (302, 650), (302, 784), (214, 772), (186, 700)]), (-128, 0))


def gogh_chimney(img):
    """農家の屋根の白い煙突をなくす。"""
    return clone(img, poly(img, [(353, 221), (378, 221), (378, 252), (362, 254), (350, 243), (355, 234)]), (25, 0))


def fragonard_wall(img):
    """奥の壁の境目を右へ動かす。暗い壁はそのままの筆致で広げ、クッションと人物は動かさない。"""
    x, y, s = grid(img)
    far = 66
    edge = [(850, 485), (857, 495), (867, 502), (877, 510), (889, 521), (898, 535), (909, 543), (920, 547), (941, 555), (961, 564), (981, 579),
            (1001, 597), (1016, 617), (1031, 637), (1046, 651), (1061, 679), (1076, 704), (1091, 734), (1113, 774)]

    def back(d):
        """壁を d だけずらす。人物やいすの上に当たる所は、すぐ上の壁を折り返して使う。"""
        limit = np.interp(x + d, [790, 850] + [p[0] for p in edge[1:]], [452, 452] + [p[1] - 14 for p in edge[1:]])
        limit = cv2.GaussianBlur(limit.astype(np.float32), (0, 0), 6 * s)
        return warp(img, d, np.where(y > limit, np.maximum(2 * limit - y, 200), y) - y, s)

    moved = back(np.where(x < 855 + far, -far, -far * np.clip((1113 - x) / (1113 - 855 - far), 0, 1)).astype(np.float32))
    wall = blend(back(np.zeros_like(x)), moved, rect(img, 0, 0, 838, 1400), 41)
    front = poly(img, [(0, 1400), (0, 534), (801, 534), (804, 518), (815, 509), (826, 499), (837, 491)] + edge + [(1113, 1400)])
    hard = cv2.GaussianBlur(front, (7, 7), 0)
    soft = cv2.GaussianBlur(rect(img, 0, 0, 803, 540), (41, 41), 0)   # 暗い壁どうしの継ぎ目は広くぼかす
    a = np.maximum(hard, soft)[..., None] / 255.0
    return np.round(img * a + wall * (1 - a)).astype(np.uint8)


def fragonard_page(img):
    """本の右のページの文字をなくし、何も書かれていない紙にする。"""
    s = max(img.shape[:2]) / 1400
    page = poly(img, [(172, 626), (184, 630), (215, 657), (262, 695), (278, 708), (272, 724), (258, 734), (240, 720), (229, 706), (216, 708),
                      (212, 716), (214, 742), (205, 747), (178, 716), (150, 690), (130, 679), (138, 662), (158, 645)])
    gray = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_RGB2GRAY), (0, 0), 2)
    ink = ((cv2.morphologyEx(gray, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61))) > 12) | (page == 0)).astype(np.uint8)
    base = paper_base(img, ink, 9 * s)
    grain = img.astype(np.float32) - cv2.GaussianBlur(img, (0, 0), 1.6)
    a = cv2.GaussianBlur(cv2.erode(page, np.ones((7, 7), np.uint8)), (11, 11), 0)[..., None] / 255.0
    return np.clip(np.round((base + grain) * a + img * (1 - a)), 0, 255).astype(np.uint8)


def degas_stick(img):
    """先生の長いつえをなくす。"""
    fill = blend(move(img, 27, -45), move(img, 27, 0), rect(img, 0, 648, 1400, 692), 15)
    fill = blend(move(img, -22, -5), fill, rect(img, 0, 0, 1400, 580), 9)
    return clone_from(fill, img, poly(img, [(1046, 554), (1066, 550), (1075, 580), (1074, 700), (1078, 860), (1082, 972), (1058, 972),
                                            (1052, 850), (1048, 700), (1049, 600)]))


def degas_panel(img):
    """奥の壁の四角い扉をなくす。"""
    return clone(img, poly(img, [(746, 321), (828, 327), (828, 412), (808, 414), (790, 424), (766, 430), (755, 406), (746, 386)]), (0, -98))


WORKS = {
    'seurat': [seurat_tower, seurat_sail], 'renoir': [renoir_rooster, renoir_chicks], 'cezanne': [cezanne_jug, cezanne_knob],
    'degas': [degas_stick, degas_panel], 'cassatt': [cassatt_dog, cassatt_name], 'turner': [turner_sail, turner_dog],
    'homer': [homer_ship, homer_gull], 'gogh': [gogh_man, gogh_chimney], 'fragonard': [fragonard_wall, fragonard_page],
}


def boxes(a, b):
    """画素差のまとまりを囲む。小さな改変でも差の98%以上が入るまで、枠を少しずつ広げる。"""
    regs, cover = regions(a, b)
    diff = np.abs(a - b).max(axis=2).astype(np.float64)
    h, w = diff.shape
    for _ in range(4):
        if cover >= .98:
            break
        inside = np.zeros_like(diff)
        for r in regs:
            x0, y0 = max(r['x'] * w - 6, 0), max(r['y'] * h - 6, 0)
            x1, y1 = min((r['x'] + r['w']) * w + 6, w), min((r['y'] + r['h']) * h + 6, h)
            r.update(x=round(x0 / w, 4), y=round(y0 / h, 4), w=round((x1 - x0) / w, 4), h=round((y1 - y0) / h, 4))
            inside[int(y0):int(np.ceil(y1)), int(x0):int(np.ceil(x1))] = 1
        cover = float((diff * inside).sum() / max(diff.sum(), 1))
    return regs, cover


def load(work, key):
    src = (work / f'{key}.jpg').read_bytes()
    img = np.asarray(Image.open(io.BytesIO(src)).convert('RGB'))
    if key in CROP:
        x0, y0, x1, y1 = CROP[key]
        img = np.ascontiguousarray(img[y0:y1, x0:x1])
    return src, img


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
    work, dry, only = Path(args[0]), '--dry' in sys.argv, set(args[1:])
    if only and not dry:
        sys.exit('名前の指定は --dry のときだけ')
    dest = work / 'preview' if dry else ROOT / 'assets' / 'art'
    dest.mkdir(parents=True, exist_ok=True)
    record = work / 'made.json'
    before = json.loads(record.read_text()) if record.exists() and not dry else {}
    made, names = {}, set()

    def write(data, name):
        sha = hashlib.sha256(data).hexdigest()
        fn = (name if dry else sha[:12]) + '.jpg'
        (dest / fn).write_bytes(data)
        names.add(fn)
        w, h = Image.open(io.BytesIO(data)).size
        return {'asset': f'assets/art/{fn}', 'sha256': sha, 'width': w, 'height': h}

    for key, edits in WORKS.items():
        edits = [f for f in edits if not only or f.__name__ in only]
        if not edits:
            continue
        src, img = load(work, key)
        base = encode(img)
        made[key] = {'sourceSha256': hashlib.sha256(src).hexdigest(),
                     'reference': write(encode(img, REFERENCE), key + '_ref'), 'original': write(base, key)}
        for fn in edits:
            data = encode(fn(img))
            regs, cover = boxes(decode(base), decode(data))
            print(fn.__name__, regs, f'差の{cover:.0%}が領域内', len(data) // 1024, 'KB')
            if not dry and (not regs or cover < .98):
                sys.exit(f'{fn.__name__}: 領域が実際の画素差を覆っていない')
            made[key][fn.__name__] = {**write(data, fn.__name__), 'regions': regs}
    if not dry:
        # 前回この道具が書いた画像だけを片づける。ほかの担当の画像には触れない
        for w in before.values():
            for v in w.values():
                if isinstance(v, dict) and Path(v['asset']).name not in names:
                    (dest / Path(v['asset']).name).unlink(missing_ok=True)
        record.write_text(json.dumps(made, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
