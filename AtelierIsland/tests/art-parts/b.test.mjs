import test from 'node:test'; import assert from 'node:assert/strict'; import {readdirSync, readFileSync} from 'node:fs'; import path from 'node:path';
import {checkShipment, inspectJpeg, readFromDisk, ROOT, SHIPPABLE} from '../../tools/art/gate.mjs';

const load = (dir, n) => JSON.parse(readFileSync(path.join(ROOT, dir, `${n}.json`), 'utf8'));
const data = {artworks: load('data/parts/b', 'artworks'), variants: load('data/parts/b', 'variants')};
const works = data.artworks.artworks, vars = data.variants.variants;
const base = load('data', 'artworks').artworks.find(a => a.id === 'gogh-straw-hat'), baseVar = load('data', 'variants').variants[0];
const of = a => vars.filter(v => v.artId === a.id);
const strings = (o, out = []) => { if (typeof o === 'string') out.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(v => strings(v, out)); return out; };
const keys = o => Object.keys(o).sort();

test('九作品、九人の画家。既存の作品と重ならない', () => {
  assert.equal(data.artworks.schemaVersion, 1); assert.equal(data.variants.schemaVersion, 1);
  assert.equal(works.length, 9); assert.equal(vars.length, 27);
  for (const f of [a => a.id, a => a.accession, a => a.artist.original]) assert.equal(new Set(works.map(f)).size, 9);
  assert.ok(!works.some(a => ['67.187.70a', '1992.9.1', 'JP1847'].includes(a.accession)));
});

test('項目が既存の台帳と同じ形で、空らんがない', () => {
  for (const a of works) {
    assert.deepEqual(keys(a), keys(base), a.id);
    for (const k of ['titles', 'artist', 'date', 'dimensions', 'detail', 'rights', 'image']) assert.deepEqual(keys(a[k]), keys(base[k]), `${a.id}.${k}`);
    assert.equal(a.highlights.length, 3);
    for (const h of a.highlights) { assert.ok(h.title && h.text); const r = h.region; assert.ok(r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 && r.x + r.w <= 1.0001 && r.y + r.h <= 1.0001, `${a.id} ${h.title}`); }
    assert.ok(a.tags.length >= 5); assert.ok(a.palette.length >= 5 && a.palette.every(c => /^#[0-9a-f]{6}$/.test(c)));
    assert.match(a.hue, /^(赤|橙|黄|緑|青緑|青|紫|桃|茶)$/);
    assert.ok(a.date.from >= 1700 && a.date.to <= 1930);
    assert.ok(Math.abs(a.image.width / a.image.height - a.dimensions.w / a.dimensions.h) < 0.05, `${a.id} の縦横比`);
    assert.equal(Math.max(a.image.width, a.image.height), 1800);
    assert.ok(!strings(a).some(s => s.trim() === ''));
  }
  for (const v of vars) { assert.deepEqual(keys(v), keys(baseVar)); assert.deepEqual(keys(v.evidence), keys(baseVar.evidence)); }
});

test('権利は館の公開区分だけ', () => { for (const a of works) assert.ok(SHIPPABLE.includes(a.rights.status) && a.rights.shippable && a.rights.modifiable); });

test('出荷ゲートを通る', () => assert.deepEqual(checkShipment(data, readFromDisk), {ok: true, errors: []}));

test('original 一つ、altered 二つ。やさしい問題が必ずあり、難度に幅がある', () => {
  for (const a of works) {
    assert.equal(of(a).filter(v => v.truth === 'original').length, 1);
    const alt = of(a).filter(v => v.truth === 'altered'); assert.equal(alt.length, 2);
    assert.ok(alt.some(v => v.difficulty <= 2)); assert.ok(alt.every(v => v.difficulty >= 1 && v.difficulty <= 4));
  }
  assert.deepEqual([...new Set(vars.filter(v => v.truth === 'altered').map(v => v.difficulty))].sort(), [1, 2, 3, 4]);
  assert.equal(new Set(vars.map(v => v.sha256)).size, vars.length);
});

test('寸法、圧縮設定、容量、埋め込み情報から答えが分からない', () => {
  for (const a of works) {
    const files = of(a).map(v => readFromDisk(v.asset));
    const seen = files.map(b => { const j = inspectJpeg(b); assert.deepEqual(j.metadata, []); return JSON.stringify([j.width, j.height, j.sampling, j.progressive, j.tables]); });
    assert.equal(new Set(seen).size, 1, a.id);
    const kb = files.map(b => b.length); assert.ok(Math.max(...kb) / Math.min(...kb) < 1.05, a.id); assert.ok(Math.max(...kb) < 1.1e6);
    assert.ok(!of(a).some(v => v.asset === a.image.path || v.sha256 === a.image.sha256));
  }
});

test('ID、画像名、並び順、ヒントが真偽を漏らさない', () => {
  assert.equal(new Set(vars.map(v => JSON.stringify([Object.keys(v), Object.keys(v.evidence)]))).size, 1);
  for (const v of vars) {
    assert.match(v.id, /^v-[0-9a-f]{8}$/); assert.equal(v.hints.length, 3);
    for (const h of v.hints) assert.doesNotMatch(h, /模写|改変|真作|本物|偽|原画|正解|違い|ない|original|altered/);
    assert.match(v.hints[1], /を見てみましょう。$/); assert.match(v.hints[2], /を、館の画像と比べてみましょう。$/);
  }
  const order = vars.map(v => v.artId + v.sha256); assert.deepEqual(order, works.flatMap(a => of(a)).map(v => v.artId + v.sha256).sort());
  for (const a of works) assert.equal(new Set(of(a).map(v => v.hints[0])).size, 1);
});

test('領域は画面の中にあり、局所の問題は十分に小さく、見えないほど小さくはない', () => {
  for (const v of vars) {
    if (v.truth === 'original') { assert.deepEqual(v.regions, []); continue; }
    const area = v.regions.reduce((s, r) => s + r.w * r.h, 0);
    assert.ok(area < (v.difficulty >= 2 ? 0.05 : 0.2), v.id);
    for (const r of v.regions) assert.ok(r.w * v.width >= 40 && r.h * v.height >= 40, v.id);
  }
});

test('文に絵文字、個人の情報、実在品を疑う言い方がない', () => {
  for (const s of strings(data)) { assert.doesNotMatch(s, /\p{Extended_Pictographic}/u); assert.doesNotMatch(s, /\/Users\/|\/home\/|\S+@\S+\.\S+/); assert.doesNotMatch(s, /偽物|贋作|にせもの/); }
  for (const f of readdirSync(path.join(ROOT, 'tools/art/parts/b')).filter(f => f.endsWith('.py'))) assert.doesNotMatch(readFileSync(path.join(ROOT, 'tools/art/parts/b', f), 'utf8'), /\/Users\/|\/private\/tmp|[\w.]+@[\w-]+\.\w+/);
});

test('ゲートは、画像の中身が変わったときや出典がないときに拒む', () => {
  const flip = p => { const b = Buffer.from(readFromDisk(p)); b[b.length - 100] ^= 1; return b; };
  assert.ok(checkShipment(data, flip).errors.some(e => e.code === 'HASH_MISMATCH'));
  const d = structuredClone(data); d.artworks.artworks[0].sources = [];
  assert.ok(checkShipment(d, readFromDisk).errors.some(e => e.code === 'MISSING_SOURCE'));
});
