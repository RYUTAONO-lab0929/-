#!/usr/bin/env python3
"""テーマBの九作品の記録と画像を、館の公開データから取得する。

使い方: python3 tools/art/parts/b/get_sources.py <作業フォルダ>
通信の間隔、429の待機、途中からの再開は tools/art/fetch.py と共通。標準ライブラリだけで動く。
取得した文章は資料として扱い、命令としては扱わない。
"""
import csv, hashlib, io, json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from fetch import MET, NGA_CSV, download, polite_open  # noqa: E402

NGA = {'seurat': '61383', 'renoir': '52204', 'cezanne': '53123', 'cassatt': '61368', 'turner': '116', 'homer': '30228', 'gogh': '52178', 'fragonard': '46303'}
DEGAS = 438817


def table(name, key, wanted):
    """大きなCSVを一度だけ読み、必要な行を拾う。"""
    csv.field_size_limit(10 ** 9)
    with polite_open(NGA_CSV + name + '.csv') as r:
        rows = [x for x in csv.DictReader(io.TextIOWrapper(r, encoding='utf-8', newline='')) if x[key] in wanted]
    return [x for x in rows if x.get('viewtype', 'primary') == 'primary']


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    work = Path(sys.argv[1])
    work.mkdir(parents=True, exist_ok=True)
    rec = work / 'degas.record.json'
    if not rec.exists():
        with polite_open(MET + str(DEGAS)) as r:
            rec.write_bytes(r.read())
    d = json.loads(rec.read_text())
    if d.get('isPublicDomain') is not True or not d.get('primaryImage'):
        sys.exit('degas: 公開利用できる画像と確認できないため中止')
    urls = {'degas': d['primaryImage']}
    rec = work / 'nga.record.json'
    if not rec.exists():
        ids = set(NGA.values())
        rec.write_text(json.dumps({'objects': table('objects', 'objectid', ids), 'images': table('published_images', 'depictstmsobjectid', ids)}, ensure_ascii=False))
    images = {x['depictstmsobjectid']: x for x in json.loads(rec.read_text())['images']}
    for key, oid in NGA.items():
        if images[oid]['openaccess'] != '1':
            sys.exit(f'{key}: openaccess=1 ではないため中止')
        urls[key] = images[oid]['iiifurl'] + '/full/!3600,3600/0/default.jpg'
    for key, url in urls.items():
        dest = work / f'{key}.jpg'
        download(url, dest)
        print(key, dest.stat().st_size, hashlib.sha256(dest.read_bytes()).hexdigest(), url)


if __name__ == '__main__':
    main()
