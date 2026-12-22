#!/usr/bin/env python3
"""手順1: 館のAPIから候補の記録だけを集める（画像はまだ取らない）。

使い方: python harvest.py <作業フォルダ>   途中で止まっても、取得済みの頁は飛ばす。
"""
import gzip, json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from net import get

W = Path(sys.argv[1]) / 'dl'
W.mkdir(parents=True, exist_ok=True)
CMA = 'https://openaccess-api.clevelandart.org/api/artworks/'
CMA_FIELDS = ('id,accession_number,share_license_status,copyright,title,creation_date,creation_date_earliest,'
              'creation_date_latest,creators,culture,technique,department,collection,type,measurements,dimensions,'
              'url,images,description,did_you_know')
CMA_TYPES = {'Painting': 4000, 'Print': 11000, 'Drawing': 2000, 'Textile': 2200, 'Photograph': 1100,
             'Embroidery': 600, 'Tapestry': 100, 'Calligraphy': 100, 'Lace': 200}
AIC = 'https://api.artic.edu/api/v1/artworks/search'
AIC_FIELDS = ('id,main_reference_number,is_public_domain,copyright_notice,title,date_display,date_start,date_end,'
              'artist_title,artist_display,place_of_origin,medium_display,dimensions_detail,artwork_type_title,'
              'department_title,image_id,term_titles,has_not_been_viewed_much')
MET = 'https://collectionapi.metmuseum.org/public/collection/v1/'


def save(name, data):
    tmp = W / (name + '.part')
    tmp.write_bytes(gzip.compress(json.dumps(data, ensure_ascii=False).encode()))
    tmp.rename(W / name)


for t, cap in CMA_TYPES.items():
    for skip in range(0, cap, 500):
        f = f'cma-{t}-{skip:05d}.json.gz'
        if (W / f).exists():
            continue
        d = json.loads(get(CMA, {'cc0': 1, 'has_image': 1, 'type': t, 'limit': 500, 'skip': skip, 'fields': CMA_FIELDS}))
        save(f, d['data'])
        print(f, len(d['data']), flush=True)
        if len(d['data']) < 500:
            break

for t in ('Painting', 'Print', 'Drawing and Watercolor', 'Textile'):
    for page in range(1, 11):
        f = f'aic-{t.replace(" ", "_")}-{page:02d}.json.gz'
        if (W / f).exists():
            continue
        q = {'query': {'bool': {'filter': [{'term': {'is_public_domain': True}}, {'exists': {'field': 'image_id'}},
                                           {'term': {'artwork_type_title.keyword': t}}]}}}
        d = json.loads(get(AIC, {'params': json.dumps({**q, 'limit': 100, 'page': page, 'fields': AIC_FIELDS.split(',')})}))
        save(f, d['data'])
        print(f, len(d['data']), flush=True)
        if len(d['data']) < 100:
            break
