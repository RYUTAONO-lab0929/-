import test from 'node:test'; import assert from 'node:assert/strict'; import {readdirSync, readFileSync, existsSync} from 'node:fs'; import path from 'node:path';
import {checkShipment, inspectJpeg, readFromDisk, ROOT, SHIPPABLE} from '../../tools/art/gate.mjs';

const read = (dir, n) => JSON.parse(readFileSync(path.join(ROOT, 'data', dir, `${n}.json`), 'utf8'));
const data = {artworks: read('parts/c', 'artworks'), variants: read('parts/c', 'variants')};
const works = data.artworks.artworks, vars = data.variants.variants;
const of = a => vars.filter(v => v.artId === a.id);
const strings = (o, out = []) => { if (typeof o === 'string') out.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(v => strings(v, out)); return out; };
const shape = o => Object.keys(o).sort();

test('九作品がそろい、既存の三作品と同じ形で、空の項目がない', () => {
  assert.equal(data.artworks.schemaVersion, 1); assert.equal(data.variants.schemaVersion, 1); assert.equal(works.length, 9);
  for (const k of ['id', 'accession']) assert.equal(new Set(works.map(a => a[k])).size, 9);
  assert.equal(new Set(works.map(a => a.artist.original)).size, 9);
  const base = read('.', 'artworks').artworks.find(a => a.id === 'hokusai-great-wave'), bv = read('.', 'variants').variants[0];
  for (const a of works) {
    assert.deepEqual(shape(a), shape(base), a.id);
    for (const k of ['titles', 'artist', 'date', 'dimensions', 'detail', 'rights', 'image']) assert.deepEqual(shape(a[k]), shape(base[k]), `${a.id}.${k}`);
    assert.equal(a.highlights.length, 3);
    for (const {region: r} of a.highlights) assert.ok(r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 && r.x + r.w <= 1 && r.y + r.h <= 1, a.id);
    assert.ok(a.tags.length >= 5 && a.palette.length >= 5 && a.palette.every(c => /^#[0-9a-f]{6}$/.test(c)) && a.hue);
    assert.ok(Math.abs(a.image.width / a.image.height - a.dimensions.w / a.dimensions.h) < 0.05, `${a.id} の縦横比`);
    assert.ok(Math.max(a.image.width, a.image.height) === 1800);
    assert.ok(!strings(a).some(s => s.trim() === ''));
  }
  for (const v of vars) { assert.deepEqual(Object.keys(v), Object.keys(bv)); assert.deepEqual(Object.keys(v.evidence), Object.keys(bv.evidence)); }
});

test('ほかの台帳と作品がかぶらない', () => {
  const used = read('.', 'artworks').artworks.filter(a => !works.some(w => w.id === a.id));
  for (const a of works) assert.ok(!used.some(b => b.museum === a.museum && b.accession === a.accession), a.id);
});

test('出荷ゲートを通り、権利は出荷できる区分だけ', () => {
  assert.deepEqual(checkShipment(data, readFromDisk), {ok: true, errors: []});
  for (const a of works) { assert.ok(SHIPPABLE.includes(a.rights.status)); assert.match(a.image.sourceUrl, /^https:\/\/(images\.metmuseum\.org|openaccess-cdn\.clevelandart\.org)\//); }
});

test('original が一つ、altered が二つ、やさしい問題があり、難しさに幅がある', () => {
  for (const a of works) {
    assert.equal(of(a).length, 3); const alt = of(a).filter(v => v.truth === 'altered');
    assert.equal(alt.length, 2); assert.ok(alt.some(v => v.difficulty <= 2)); assert.notEqual(alt[0].difficulty, alt[1].difficulty);
  }
  assert.deepEqual([...new Set(vars.filter(v => v.truth === 'altered').map(v => v.difficulty))].sort(), [1, 2, 3, 4]);
  assert.equal(new Set(vars.map(v => v.sha256)).size, vars.length);
});

test('寸法、圧縮、容量、埋め込み情報から答えが分からない', () => {
  for (const a of works) {
    const seen = of(a).map(v => { const j = inspectJpeg(readFromDisk(v.asset)); assert.deepEqual(j.metadata, []); return JSON.stringify([j.width, j.height, j.sampling, j.progressive, j.tables]); });
    assert.equal(new Set(seen).size, 1, a.id);
    const kb = of(a).map(v => readFromDisk(v.asset).length);
    assert.ok(Math.max(...kb) / Math.min(...kb) < 1.02 && Math.max(...kb) < 1.1e6, a.id);
    assert.ok(!of(a).some(v => v.asset === a.image.path || v.sha256 === a.image.sha256));
  }
});

test('名前、並び順、ヒントの文体が真偽を漏らさない', () => {
  for (const v of vars) {
    assert.match(v.asset, /^assets\/art\/[0-9a-f]{12}\.jpg$/); assert.match(v.id, /^v-[0-9a-f]{8}$/);
    assert.equal(v.hints.length, 3); assert.match(v.hints[1], /を、大きくして見てみましょう。$/); assert.match(v.hints[2], /を、館の画像と比べてみましょう。$/);
    for (const h of v.hints) assert.doesNotMatch(h, /模写|改変|真作|本物|偽|原画|正解|違い|original|altered/);
  }
  const order = vars.map(v => v.artId + v.sha256); assert.deepEqual(order, [...order].sort());
  for (const a of works) assert.equal(new Set(of(a).map(v => v.hints[0])).size, 1);
});

test('領域は画面の中で、局所の問題は小さい', () => {
  for (const v of vars) {
    if (v.truth === 'original') { assert.deepEqual(v.regions, []); continue; }
    const area = v.regions.reduce((s, r) => s + r.w * r.h, 0);
    assert.ok(area > 0.0005 && area < (v.difficulty >= 2 ? 0.05 : 0.2), v.id);
  }
});

test('絵文字、個人の情報、実在品を疑う言い方がない', () => {
  const dir = path.join(ROOT, 'tools/art/parts/c');
  for (const s of strings(data)) { assert.doesNotMatch(s, /\p{Extended_Pictographic}/u); assert.doesNotMatch(s, /\/Users\/|\/home\/|\S+@\S+\.\S+|偽物|贋作|にせもの/); }
  for (const f of readdirSync(dir).filter(f => f.endsWith('.py'))) assert.doesNotMatch(readFileSync(path.join(dir, f), 'utf8'), /\/Users\/|\/private\/tmp|[\w.]+@[\w-]+\.\w+/);
  assert.ok(existsSync(path.join(dir, 'make_c.py')));
});
