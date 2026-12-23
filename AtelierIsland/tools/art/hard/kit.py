"""むずかしい模写を作る道具。変えていない出品画像を編集し、まったく同じ圧縮で書く。

各担当のファイルは EDITS = [dict(art=, key=, edit=関数(img)->img, difficulty=3..5, box=(x,y,w,h)の目安 0..1,
visual=, altClue=, explanation=, hints=[3つ])] を作り、main(EDITS, '担当名') を呼ぶ。座標はすべて参照画像の画素。
使い方: python tools/art/hard/<担当>.py <見本の出力先> [--write] [作品id ...]
--write の時だけ assets/art と data/hard/<担当>.json に書く。領域は、書き出したJPEGと参照画像の実際の画素差から計算する。
"""
import hashlib, io, json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
ART = {a['id']: a for a in json.loads((ROOT/'data/artworks.json').read_text())['artworks']}
VAR = json.loads((ROOT/'data/variants.json').read_text())['variants']
ORIGINAL = {v['artId']: v for v in VAR if v['truth'] == 'original'}


def load(art): return np.asarray(Image.open(ROOT/ORIGINAL[art]['asset']).convert('RGB')).copy()

def poly(img, pts):
    m = np.zeros(img.shape[:2], np.uint8); cv2.fillPoly(m, [np.round(np.array(pts)).astype(np.int32)], 255); return m

def oval(img, cx, cy, rx, ry, angle=0):
    m = np.zeros(img.shape[:2], np.uint8); cv2.ellipse(m, (int(cx), int(cy)), (int(rx), int(ry)), angle, 0, 360, 255, -1); return m

def blend(img, new, m, soft=2):
    a = cv2.GaussianBlur(m, (0, 0), soft)[..., None]/255. if soft else m[..., None]/255.
    return np.clip(np.round(new*a + img*(1-a)), 0, 255).astype(np.uint8)

def clone(img, m, off, mixed=False):
    """マスクの中へ、off=(dx,dy) だけ離れた同じ絵の筆致を移す(ポアソン合成)。"""
    src = cv2.warpAffine(img, np.float32([[1, 0, -off[0]], [0, 1, -off[1]]]), img.shape[1::-1], flags=cv2.INTER_NEAREST, borderMode=cv2.BORDER_REFLECT_101)
    p = 40; b = [cv2.copyMakeBorder(a, p, p, p, p, t) for a, t in ((src, cv2.BORDER_REFLECT_101), (img, cv2.BORDER_REFLECT_101), (m, cv2.BORDER_CONSTANT))]
    x, y, w, h = cv2.boundingRect(b[2])
    return blend(img, cv2.seamlessClone(*b, (x+w//2, y+h//2), cv2.MIXED_CLONE if mixed else cv2.NORMAL_CLONE)[p:-p, p:-p], cv2.dilate(m, np.ones((3, 3), np.uint8)), 1)

def move(img, m, dx, dy, fill, soft=1.5):
    """マスクの物を (dx,dy) ずらす。元の場所は fill=(dx,dy) の筆致でうめる。"""
    base = clone(img, cv2.dilate(m, np.ones((5, 5), np.uint8)), fill); t = np.float32([[1, 0, dx], [0, 1, dy]]); size = img.shape[1::-1]
    return blend(base, cv2.warpAffine(img, t, size, borderMode=cv2.BORDER_REFLECT_101), cv2.warpAffine(m, t, size), soft)

def copy(img, m, dx, dy, soft=1.5):
    """マスクの物を (dx,dy) の場所に、もう一つ置く。"""
    t = np.float32([[1, 0, dx], [0, 1, dy]]); size = img.shape[1::-1]
    return blend(img, cv2.warpAffine(img, t, size, borderMode=cv2.BORDER_REFLECT_101), cv2.warpAffine(m, t, size), soft)

def recolor(img, m, hue=0, sat=1., val=1., soft=2):
    """筆致を残して色を変える。hue は 0..179 の足し算。"""
    v = cv2.cvtColor(img, cv2.COLOR_RGB2HSV).astype(np.float32); v[..., 0] = (v[..., 0]+hue) % 180; v[..., 1] = np.clip(v[..., 1]*sat, 0, 255); v[..., 2] = np.clip(v[..., 2]*val, 0, 255)
    return blend(img, cv2.cvtColor(v.astype(np.uint8), cv2.COLOR_HSV2RGB), m, soft)

def flip(img, box, soft=3):
    """四角 box=(x,y,w,h) の中を左右に返す。"""
    x, y, w, h = box; new = img.copy(); new[y:y+h, x:x+w] = img[y:y+h, x:x+w][:, ::-1]; e = int(soft*2)
    m = np.zeros(img.shape[:2], np.uint8); m[y+e:y+h-e, x+e:x+w-e] = 255; return blend(img, new, m, soft)

def warp(img, cx, cy, r, dx=0, dy=0, scale=1.):
    """半径 r の中を、なめらかに (dx,dy) ずらす・scale 倍にする。"""
    h, w = img.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); d = np.hypot(x-cx, y-cy)/r; k = np.clip(1-d*d, 0, 1)**2
    return cv2.remap(img, x-dx*k+(x-cx)*(1/scale-1)*k, y-dy*k+(y-cy)*(1/scale-1)*k, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT_101)


def encode(img, art):
    q = Image.open(ROOT/ORIGINAL[art]['asset']); b = io.BytesIO()
    Image.fromarray(img).save(b, 'JPEG', qtables=q.quantization, subsampling=2, optimize=True, progressive=True); return b.getvalue()

def measure(a, b, touched):
    """人の目で分かる差(最大の色で28をこえる)のかたまりを、領域にまとめる。"""
    d = (np.abs(a.astype(int)-b.astype(int)).max(2) > 28) & touched; h, w = d.shape
    n, _, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(d.astype(np.uint8), np.ones((max(9, w//60),)*2, np.uint8)))
    out = [(x/w, y/h, ww/w, hh/h) for x, y, ww, hh, area in st[1:] if d[y:y+hh, x:x+ww].sum() >= 60]
    return [dict(id=f'r{i+1}', x=round(x, 4), y=round(y, 4), w=round(min(ww, 1-x), 4), h=round(min(hh, 1-y), 4)) for i, (x, y, ww, hh) in enumerate(out)], int(d.sum())

def main(edits, name):
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); write = '--write' in sys.argv; only = [a for a in sys.argv[2:] if a[0] != '-']; rows = []; bad = 0
    for e in edits:
        if only and e['art'] not in only: continue
        a = ART[e['art']]; base = load(e['art']); ref = np.asarray(Image.open(ROOT/a['image']['path']).convert('RGB')); new = e['edit'](base.copy()); assert new.shape == ref.shape and new.dtype == np.uint8, e['key']
        touched = cv2.dilate((np.abs(new.astype(int)-base.astype(int)).max(2) > 6).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        data = encode(new, e['art']); got = np.asarray(Image.open(io.BytesIO(data)).convert('RGB')); reg, px = measure(ref, got, touched); h, w = ref.shape[:2]
        kb = len(data)/(ROOT/ORIGINAL[e['art']]['asset']).stat().st_size; size = max([max(r['w'], r['h']) for r in reg] or [0]); ok = 1 <= len(reg) <= 2 and .015 <= size <= .14 and px >= 250 and .955 < kb < 1.045; bad += not ok
        print(('ok ' if ok else 'NG '), e['art'], e['key'], f"難度{e['difficulty']} 領域{len(reg)} 大きさ{size:.3f} 画素{px} 容量{kb:.3f}")
        # 見本: 左=参照、右=模写。まわりも入れて4倍まで
        x0, y0 = min(r['x'] for r in reg)*w if reg else 0, min(r['y'] for r in reg)*h if reg else 0; x1, y1 = max(r['x']+r['w'] for r in reg)*w if reg else w, max(r['y']+r['h'] for r in reg)*h if reg else h
        p = max(x1-x0, y1-y0)*.7+30; c = slice(int(max(0, y0-p)), int(min(h, y1+p))), slice(int(max(0, x0-p)), int(min(w, x1+p))); pair = np.hstack([ref[c], np.full((ref[c].shape[0], 8, 3), 255, np.uint8), got[c]]); k = min(4, 1400/pair.shape[1]); cv2.imwrite(str(out/f"{e['art']}-{e['key']}.png"), cv2.resize(pair, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)[..., ::-1])
        s = hashlib.sha256(data).hexdigest(); path = f'assets/art/{s[:12]}.jpg'; o = ORIGINAL[e['art']]
        if write and ok: (ROOT/path).write_bytes(data)
        rows.append(dict(id='v-'+s[:8], artId=e['art'], asset=path, sha256=s, width=w, height=h, truth='altered', difficulty=e['difficulty'], regions=reg, evidence=dict(visual=e['visual'], source=o['evidence']['source'], sourceUrl=o['evidence']['sourceUrl'], altClue=e['altClue'], explanation=e['explanation']), hints=e['hints']))
    if write:
        assert not bad and not only, 'NG があるか、一部だけ'; (ROOT/f'data/hard/{name}.json').write_text(json.dumps(dict(schemaVersion=1, variants=rows), ensure_ascii=False, indent=1)+'\n')
    print(f'{len(rows)}点、NG {bad}')
