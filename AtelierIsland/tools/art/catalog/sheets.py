#!/usr/bin/env python3
"""手順4: 全画像の一覧（100枚ずつ、番号つき）を作る。人が全部見て、外す物を removed.json に書く。

使い方: python sheets.py <作業フォルダ> [開始番号]   番号は見る順番。対応表は sheet-keys.json
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw

W = Path(sys.argv[1]); ROOT = Path(__file__).resolve().parents[3]
imgs = {}
for s in ('cma', 'aic'):
    for l in (W / f'images-{s}.jsonl').read_text().splitlines():
        r = json.loads(l)
        if 'path' in r:
            imgs[(s, r['sid'])] = r
kf = W / 'sheet-keys.json'
keys = [tuple(k) for k in json.loads(kf.read_text())] if kf.exists() else []
have = set(keys)
for r in json.loads((W / 'picked.json').read_text()):
    k = (r['src'], r['sid'])
    if k in imgs and k not in have:
        keys.append(k)
final = '--all' in sys.argv
start = int(sys.argv[2]) if len(sys.argv) > 2 else 0
if not final:
    keys = keys[:start + (len(keys) - start) // 100 * 100]
kf.write_text(json.dumps(keys))
N, C, H = 100, 150, 162
for a in range(start, len(keys), N):
    sh = Image.new('RGB', (C * 10, H * 10), 'white'); d = ImageDraw.Draw(sh)
    for i, k in enumerate(keys[a:a + N]):
        im = Image.open(ROOT / 'assets/catalog' / imgs[k]['path']); im.thumbnail((C - 4, H - 14))
        x, y = i % 10 * C, i // 10 * H
        sh.paste(im, (x + (C - im.width) // 2, y + 12)); d.text((x + 3, y), str(a + i), fill='red')
    sh.save(W / f'sheet-{a:04d}.jpg', quality=82)
print(len(keys))
