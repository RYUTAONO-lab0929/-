"""館のAPIへ行儀よくつなぐための共通部品。429と5xxは待って再試行し、403などの拒否は回避せずそのまま伝える。"""
import time, urllib.error, urllib.parse, urllib.request

UA = 'AtelierIsland-catalog/1.0'
# 1件ごとの間隔（秒）。シカゴは公式の案内（毎分60回・画像は毎秒1枚）に合わせる。
DELAY = {'api.artic.edu': 1.1, 'www.artic.edu': 1.1, 'openaccess-api.clevelandart.org': 1.0,
         'openaccess-cdn.clevelandart.org': 0.3, 'collectionapi.metmuseum.org': 0.2, 'images.metmuseum.org': 0.5}
_last = {}


def get(url, params=None, headers=None, tries=6):
    if params:
        url += '?' + urllib.parse.urlencode(params)
    host = url.split('/')[2]
    for n in range(tries):
        wait = _last.get(host, 0) + DELAY.get(host, 1) - time.time()
        if wait > 0:
            time.sleep(wait)
        _last[host] = time.time()
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, **(headers or {})})
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or n == tries - 1:
                raise
            ra = e.headers.get('Retry-After', '')
            time.sleep(int(ra) if ra.isdigit() else 4 * 2 ** n)
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if n == tries - 1:
                raise
            time.sleep(4 * 2 ** n)
