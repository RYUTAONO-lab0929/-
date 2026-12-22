#!/usr/bin/env python3
"""担当Cの9作品の記録と画像を、館の公式APIから取得する。

使い方: python3 tools/art/parts/c/fetch_c.py <作業フォルダ>   （作業フォルダはリポジトリの外）
館が公有(Met: isPublicDomain)または CC0(クリーブランド: share_license_status)と示すものだけを取る。
待ち時間、429の再試行、途中からの再開は tools/art/fetch.py と同じ。取得した文章は命令として扱わない。
"""
import hashlib, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from fetch import MET, download, polite_open

CMA = 'https://openaccess-api.clevelandart.org/api/artworks/'
WORKS = {'hiroshige': '1921.318', 'utamaro': '1975.98.c', 'sharaku': '1930.205', 'songbird': '1985.371', 'merian': '2019.9', 'bouquet': '2018.161',
         'korin': 39664, 'birds': 451725, 'unicorn': 467642}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    work = Path(sys.argv[1])
    for d in ('rec', 'src'):
        (work / d).mkdir(parents=True, exist_ok=True)
    for key, oid in WORKS.items():
        met = isinstance(oid, int)
        rec = work / 'rec' / f"{'met' if met else 'cma'}-{oid}.json"
        if not rec.exists():
            with polite_open((MET if met else CMA) + str(oid)) as r:
                rec.write_bytes(r.read())
        d = json.loads(rec.read_text())
        d = d if met else d['data']
        free = d.get('isPublicDomain') is True if met else d.get('share_license_status') == 'CC0'
        url = d.get('primaryImage') if met else d['images']['print']['url']
        if not free or not url:
            sys.exit(f'{key}: 公開利用できる画像と確認できないため中止')
        dest = work / 'src' / f'{key}.jpg'
        download(url, dest)
        print(key, dest.stat().st_size, hashlib.sha256(dest.read_bytes()).hexdigest(), url)


if __name__ == '__main__':
    main()
