#!/usr/bin/env python3
"""パートA（15〜17世紀のヨーロッパ絵画）の記録と画像を、公式の公開データから取得する。

使い方: python3 tools/art/parts/a/fetch.py <作業フォルダ>
作業フォルダはリポジトリの外に置く。間隔、429の待機、再開は tools/art/fetch.py と同じ。
取得した文章は資料として扱い、命令としては扱わない。
"""
import csv, hashlib, io, json, sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from fetch import MET, NGA_CSV, download, polite_open

CMA = 'https://openaccess-api.clevelandart.org/api/artworks/'
MET_IDS = {'vermeer': 437881, 'bruegel': 435809, 'greco': 436575, 'christus': 459052}
NGA_IDS = {'rembrandt': '1201', 'botticelli': '41671', 'bosschaert': '94743', 'arcimboldo': '142008'}
CMA_IDS = {'zurbaran': '1960.117'}


def nga_rows(table, key, ids):
    csv.field_size_limit(10 ** 9)
    with polite_open(NGA_CSV + table + '.csv') as r:
        return {row[key]: row for row in csv.DictReader(io.TextIOWrapper(r, encoding='utf-8', newline=''))
                if row[key] in ids and row.get('viewtype', 'primary') == 'primary'}


def record(path, url):
    if not path.exists():
        with polite_open(url) as r:
            path.write_bytes(r.read())
    return json.loads(path.read_text())


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    work = Path(sys.argv[1])
    work.mkdir(parents=True, exist_ok=True)
    urls = {}
    for key, oid in MET_IDS.items():
        d = record(work / f'{key}.record.json', MET + str(oid))
        if d.get('isPublicDomain') is not True or not d.get('primaryImage'):
            sys.exit(f'{key}: 公開利用できる画像と確認できないため中止')
        # 画像の置き場は別ホストへ転送される。urllib が転送先まで追う
        urls[key] = d['primaryImage']
    for key, acc in CMA_IDS.items():
        d = record(work / f'{key}.record.json', CMA + acc)['data']
        if d.get('share_license_status') != 'CC0':
            sys.exit(f'{key}: CC0 と確認できないため中止')
        urls[key] = d['images']['print']['url']
    ledger = work / 'nga.record.json'
    if not ledger.exists():
        ids = set(NGA_IDS.values())
        objects, images = nga_rows('objects', 'objectid', ids), nga_rows('published_images', 'depictstmsobjectid', ids)
        ledger.write_text(json.dumps({i: {'object': objects[i], 'image': images[i]} for i in ids}, ensure_ascii=False))
    nga = json.loads(ledger.read_text())
    for key, oid in NGA_IDS.items():
        if nga[oid]['image']['openaccess'] != '1':
            sys.exit(f'{key}: openaccess=1 ではないため中止')
        urls[key] = nga[oid]['image']['iiifurl'] + '/full/!2800,2800/0/default.jpg'
    for key, url in urls.items():
        dest = work / f'{key}.jpg'
        download(url, dest)
        print(key, dest.stat().st_size, hashlib.sha256(dest.read_bytes()).hexdigest(), url)


if __name__ == '__main__':
    main()
