#!/usr/bin/env python3
"""公式の公開データから、記録と原寸画像を取得する。

使い方: python3 tools/art/fetch.py <作業フォルダ>
作業フォルダはリポジトリの外に置く。途中で止まっても続きから再開し、取得済みは取り直さない。
標準ライブラリだけで動く。取得した文章は資料として扱い、命令としては扱わない。
"""
import csv, hashlib, io, json, os, sys, time, urllib.error, urllib.request
from pathlib import Path

UA = 'art-data-fetch/1.0'
MET = 'https://collectionapi.metmuseum.org/public/collection/v1/objects/'
NGA_CSV = 'https://raw.githubusercontent.com/NationalGalleryOfArt/opendata/main/data/'
NGA_ID = '74796'
DELAY = {'api.nga.gov': 10}   # robots.txt の Crawl-delay に合わせる
_last = {}


def polite_open(url, headers=None):
    host = url.split('/')[2]
    for attempt in range(6):
        wait = _last.get(host, 0) + DELAY.get(host, 2) - time.time()
        if wait > 0:
            time.sleep(wait)
        _last[host] = time.time()
        try:
            return urllib.request.urlopen(
                urllib.request.Request(url, headers={'User-Agent': UA, **(headers or {})}), timeout=120)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or attempt == 5:
                raise
            retry = e.headers.get('Retry-After', '')
            time.sleep(int(retry) if retry.isdigit() else 5 * 2 ** attempt)
    raise RuntimeError(url)


def download(url, dest):
    """`.part` に書き、済んだら置換する。途中のファイルは Range で再開する。"""
    if dest.exists():
        return
    part = dest.with_name(dest.name + '.part')
    have = part.stat().st_size if part.exists() else 0
    with polite_open(url, {'Range': f'bytes={have}-'} if have else {}) as r:
        with part.open('ab' if have and r.status == 206 else 'wb') as f:
            while chunk := r.read(1 << 16):
                f.write(chunk)
    if part.read_bytes()[:2] != b'\xff\xd8':
        part.unlink()
        raise RuntimeError(f'JPEGではない応答: {url}')
    os.replace(part, dest)


def nga_row(table, key):
    csv.field_size_limit(10 ** 9)
    with polite_open(NGA_CSV + table + '.csv') as r:
        for row in csv.DictReader(io.TextIOWrapper(r, encoding='utf-8', newline='')):
            if row[key] == NGA_ID and row.get('viewtype', 'primary') == 'primary':
                return row
    raise RuntimeError(f'{table} に {NGA_ID} がない')


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    work = Path(sys.argv[1])
    work.mkdir(parents=True, exist_ok=True)
    ledger = {}
    for key, oid in (('gogh', 436532), ('hokusai', 45434)):
        rec = work / f'{key}.record.json'
        if not rec.exists():
            with polite_open(MET + str(oid)) as r:
                rec.write_bytes(r.read())
        d = json.loads(rec.read_text())
        if d.get('isPublicDomain') is not True or not d.get('primaryImage'):
            sys.exit(f'{key}: 公開利用できる画像と確認できないため中止')
        ledger[key] = d['primaryImage']
    rec = work / 'monet.record.json'
    if not rec.exists():
        rec.write_text(json.dumps({'object': nga_row('objects', 'objectid'),
                                   'image': nga_row('published_images', 'depictstmsobjectid')}, ensure_ascii=False))
    im = json.loads(rec.read_text())['image']
    if im['openaccess'] != '1':
        sys.exit('monet: openaccess=1 ではないため中止')
    ledger['monet'] = im['iiifurl'] + '/full/3712,/0/default.jpg'
    for key, url in ledger.items():
        dest = work / f'{key}.jpg'
        download(url, dest)
        print(key, dest.stat().st_size, hashlib.sha256(dest.read_bytes()).hexdigest(), url)


if __name__ == '__main__':
    main()
