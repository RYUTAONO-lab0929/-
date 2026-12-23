import test from 'node:test'; import assert from 'node:assert/strict'; import {readdirSync, readFileSync} from 'node:fs'; import path from 'node:path';
import {checkShipment, inspectJpeg, loadData, readFromDisk, ROOT, SHIPPABLE} from '../../tools/art/gate.mjs';

const data = loadData(), works = data.artworks.artworks, vars = data.variants.variants;
const of = a => vars.filter(v => v.artId === a.id);
const strings = (o, out = []) => { if (typeof o === 'string') out.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(v => strings(v, out)); return out; };

test('六十作品の台帳がそろい、必要な項目が埋まっている', () => {
  assert.equal(data.artworks.schemaVersion, 1); assert.equal(data.variants.schemaVersion, 1);
  assert.equal(works.length, 60);
  assert.equal(new Set(works.map(a => a.id)).size, 60);
  assert.equal(new Set(works.map(a => a.museum + a.accession)).size, 60);
  const top = ['id', 'museum', 'accession', 'titles', 'artist', 'date', 'medium', 'technique', 'support', 'movement', 'dimensions', 'signature', 'place', 'hitokoto', 'highlights', 'detail', 'sources', 'rights', 'image', 'tags', 'palette', 'hue', 'updatedOn'];
  const sub = {titles: ['ja', 'original'], artist: ['ja', 'original', 'aliases', 'born', 'died', 'country'], date: ['text', 'from', 'to', 'certainty'], dimensions: ['h', 'w', 'd', 'unit'],
    detail: ['composition', 'color', 'iconography', 'history', 'provenance', 'exhibitions', 'conservation', 'comparisons', 'bibliography'],
    rights: ['status', 'url', 'credit', 'modifiable', 'shippable', 'checkedOn'], image: ['path', 'width', 'height', 'sha256', 'sourceUrl']};
  for (const a of works) {
    for (const k of top) assert.ok(k in a, `${a.id}.${k}`);
    for (const [k, list] of Object.entries(sub)) for (const f of list) assert.ok(a[k][f] !== undefined && a[k][f] !== null && a[k][f] !== '', `${a.id}.${k}.${f}`);
    assert.equal(a.highlights.length, 3);
    for (const h of a.highlights) { assert.ok(h.title && h.text); const r = h.region; assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1 && r.y + r.h <= 1); }
    assert.ok(a.tags.length >= 5); assert.ok(a.palette.every(c => /^#[0-9a-f]{6}$/.test(c))); assert.ok(a.hue);
    assert.ok(Math.abs(a.image.width / a.image.height - a.dimensions.w / a.dimensions.h) < 0.05, `${a.id} の縦横比`);
    assert.ok(!strings(a).some(s => s.trim() === ''));
  }
});

test('権利は出荷できる区分だけ', () => { for (const a of works) assert.ok(SHIPPABLE.includes(a.rights.status) && a.rights.shippable && a.rights.modifiable); });

test('各作品に original が一つ、altered が二つ以上、やさしい問題が一つ以上', () => {
  for (const a of works) {
    assert.equal(of(a).filter(v => v.truth === 'original').length, 1);
    const alt = of(a).filter(v => v.truth === 'altered');
    assert.ok(alt.length >= 2); assert.ok(alt.some(v => v.difficulty <= 2)); assert.ok(alt.every(v => v.difficulty >= 1 && v.difficulty <= 5));
  }
  assert.equal(new Set(vars.map(v => v.sha256)).size, vars.length);
});

test('出荷ゲートを通る', () => assert.deepEqual(checkShipment(data, readFromDisk), {ok: true, errors: []}));

test('寸法、圧縮設定、埋め込み情報から答えが分からない', () => {
  for (const a of works) {
    const seen = of(a).map(v => { const j = inspectJpeg(readFromDisk(v.asset)); assert.deepEqual(j.metadata, []); return JSON.stringify([j.width, j.height, j.sampling, j.progressive, j.tables]); });
    assert.equal(new Set(seen).size, 1, a.id);
    const kb = of(a).map(v => readFromDisk(v.asset).length);
    assert.ok(Math.max(...kb) / Math.min(...kb) < 1.05, '容量の差が目立つ');
    assert.ok(!of(a).some(v => v.asset === a.image.path || v.sha256 === a.image.sha256), '参照画像と同じファイルを出品しない');
  }
});

test('ID、画像名、項目の順、並び順が真偽を漏らさない', () => {
  assert.equal(new Set(vars.map(v => JSON.stringify([Object.keys(v), Object.keys(v.evidence)]))).size, 1);
  for (const v of vars) {
    assert.match(v.asset, /^assets\/art\/[0-9a-f]{12}\.jpg$/); assert.match(v.id, /^v-[0-9a-f]{8}$/);
    assert.equal(v.hints.length, 3);
    for (const h of v.hints) assert.doesNotMatch(h, /模写|改変|真作|本物|偽|原画|正解|違い|original|altered/);
  }
  const order = vars.map(v => v.artId + v.sha256); assert.deepEqual(order, [...order].sort());
  for (const a of works) assert.equal(new Set(of(a).map(v => v.hints[0])).size, 1);   // 最初のヒントは作品ごとに共通
});

test('領域は画面の中にあり、局所の問題は十分に小さい', () => {
  for (const v of vars) {
    if (v.truth === 'original') { assert.deepEqual(v.regions, []); continue; }
    const area = v.regions.reduce((s, r) => s + r.w * r.h, 0);
    assert.ok(area > 0 && area < (v.difficulty >= 2 ? 0.05 : 0.6), v.id);
  }
});

test('文に絵文字、個人の情報、実在品を疑う言い方がない', () => {
  for (const s of strings(data)) {
    assert.doesNotMatch(s, /\p{Extended_Pictographic}/u); assert.doesNotMatch(s, /\/Users\/|\/home\/|\S+@\S+\.\S+/);
    assert.doesNotMatch(s, /偽物|贋作|にせもの/);
  }
});

test('余分な画像を置いていない', () => {
  const used = new Set([...works.map(a => a.image.path), ...vars.map(v => v.asset)].map(p => path.basename(p)));
  assert.deepEqual(readdirSync(path.join(ROOT, 'assets/art')).filter(f => !f.startsWith('.')).sort(), [...used].sort());
});

test('道具に個人の情報や端末の絶対パスがない', () => {
  for (const f of readdirSync(path.join(ROOT, 'tools/art')).filter(f => /\.(py|mjs)$/.test(f))) assert.doesNotMatch(readFileSync(path.join(ROOT, 'tools/art', f), 'utf8'), /\/Users\/|\/private\/tmp|[\w.]+@[\w-]+\.\w+/);
});

const broken = (change, read = readFromDisk) => { const d = structuredClone(data); change(d); return checkShipment(d, read); };
const rejects = (name, code, change, read) => test(`ゲートが拒む: ${name}`, () => { const r = broken(change, read); assert.equal(r.ok, false); assert.ok(r.errors.some(e => e.code === code), JSON.stringify(r.errors)); });
const none = () => {};
rejects('出典が空', 'MISSING_SOURCE', d => { d.artworks.artworks[0].sources = []; });
rejects('問題に出典がない', 'MISSING_SOURCE', d => { d.variants.variants[0].evidence.sourceUrl = ''; });
rejects('利用条件が不明', 'RIGHTS_NOT_SHIPPABLE', d => { d.artworks.artworks[0].rights.status = '不明'; });
rejects('出荷不可', 'RIGHTS_NOT_SHIPPABLE', d => { d.artworks.artworks[1].rights.shippable = false; });
rejects('改変不可', 'RIGHTS_NOT_SHIPPABLE', d => { d.artworks.artworks[1].rights.modifiable = false; });
rejects('ハッシュの記録違い', 'HASH_MISMATCH', d => { d.variants.variants[0].sha256 = '0'.repeat(64); });
rejects('画像の中身が変わった', 'HASH_MISMATCH', none, p => { const b = Buffer.from(readFromDisk(p)); b[b.length - 100] ^= 1; return b; });
rejects('画像がない', 'MISSING_FILE', none, () => null);
rejects('領域が画面の外', 'BAD_REGIONS', d => { d.variants.variants.find(v => v.truth === 'altered').regions[0].x = 0.99; });
rejects('original が二つ', 'ORIGINAL_COUNT', d => { d.variants.variants.find(v => v.truth === 'altered').truth = 'original'; });
rejects('答えを漏らす画像名', 'BAD_ASSET_NAME', d => { d.variants.variants[0].asset = 'assets/art/altered.jpg'; });
rejects('台帳が空', 'EMPTY', d => { d.artworks.artworks = []; });
