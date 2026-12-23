"""曲のタグから作者名だけを外す。音のデータは一バイトも変えない。中身が変わるので、名前と台帳のハッシュも合わせて書きかえる。
使い方: python3 tools/music/untag.py [--write]"""
import collections, hashlib, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]; DROP = {b'TPE1', b'TPE2', b'TCOM', b'TCOP', b'TOPE'}
size = lambda b: b[0] << 21 | b[1] << 14 | b[2] << 7 | b[3]
pack = lambda n: bytes((n >> 21 & 127, n >> 14 & 127, n >> 7 & 127, n & 127))
seen, change = collections.Counter(), {}
for f in sorted((ROOT/'assets/music').glob('*.mp3')):
    b = f.read_bytes()
    if b[:3] != b'ID3': seen['タグなし'] += 1; continue
    assert b[3] == 4 and b[5] == 0, f.name; end = 10+size(b[6:10]); i, keep = 10, b''
    while i+10 <= end and b[i] != 0:
        n = size(b[i+4:i+8]); k = b[i:i+4]; seen[k.decode()] += 1
        if k not in DROP: keep += b[i:i+10+n]
        i += 10+n
    new = b[:6]+pack(len(keep)+(end-i))+keep+b[i:]
    assert new[10+len(keep)+(end-i):] == b[end:]
    if new != b: change[f] = new
for k, n in seen.most_common(): print(n, k)
print(f'作者名のある曲 {len(change)}')
if '--write' in sys.argv:
    swap = {}
    for f, new in change.items():
        a, z = hashlib.sha256(f.read_bytes()).hexdigest(), hashlib.sha256(new).hexdigest(); swap[a] = z; swap[a[:12]] = z[:12]; assert f.stem == a[:12], f.name; (f.parent/f'{z[:12]}.mp3').write_bytes(new); f.unlink()
    rx = re.compile('|'.join(sorted(swap, key=len, reverse=True)))
    for p in [*ROOT.glob('data/*.json'), *ROOT.glob('src/**/*.js'), *ROOT.glob('tests/**/*.mjs'), *ROOT.glob('*.md'), *ROOT.glob('docs/*.md')]:
        t = p.read_text(); u = rx.sub(lambda m: swap[m[0]], t)
        if u != t: p.write_text(u); print('直した', p.relative_to(ROOT))
