import test from 'node:test'; import assert from 'node:assert/strict'; import {existsSync, readdirSync, readFileSync} from 'node:fs'; import path from 'node:path';
import {checkShipment, inspectJpeg, loadData, readFromDisk, ROOT, SHIPPABLE} from '../../tools/art/gate.mjs';

const read = n => JSON.parse(readFileSync(path.join(ROOT, 'data/parts/a', `${n}.json`), 'utf8'));
const data = {artworks: read('artworks'), variants: read('variants')}, works = data.artworks.artworks, vars = data.variants.variants, first = loadData();
const of = a => vars.filter(v => v.artId === a.id);
const strings = (o, out = []) => { if (typeof o === 'string') out.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(v => strings(v, out)); return out; };
const shape = o => Array.isArray(o) ? 'list' : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, shape(o[k])])) : 'value';

test('九作品がそろい、項目の形が最初の三作品と同じ', () => {
  assert.equal(data.artworks.schemaVersion, 1); assert.equal(data.variants.schemaVersion, 1);
  assert.equal(works.length, 9); assert.equal(vars.length, 27);
  assert.equal(new Set(works.map(a => a.artist.original)).size, 9);
  assert.equal(new Set(works.map(a => a.accession)).size, 9);
  const want = JSON.stringify(shape(first.artworks.artworks[0])), wantVar = JSON.stringify(shape(first.variants.variants[0]));
  for (const a of works) {
    assert.equal(JSON.stringify(shape(a)), want, a.id);
    assert.ok(!strings(a).some(s => s.trim() === ''), a.id);
    assert.equal(a.highlights.length, 3);
    for (const {title, text, region: r} of a.highlights) assert.ok(title && text && r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 && r.x + r.w <= 1.0001 && r.y + r.h <= 1.0001, a.id);
    assert.ok(a.tags.length >= 5); assert.ok(a.palette.length >= 5 && a.palette.every(c => /^#[0-9a-f]{6}$/.test(c)));
    assert.match(a.hue, /^[青黄緑赤茶黒白桃橙紫]$/);
    assert.ok(Math.abs(a.image.width / a.image.height - a.dimensions.w / a.dimensions.h) < 0.05, `${a.id} の縦横比`);
    assert.equal(Math.max(a.image.width, a.image.height), 1800);
  }
  for (const v of vars) assert.equal(JSON.stringify(shape(v)), wantVar, v.id);
});

test('15〜17世紀の作品で、最初の三作品と重ならない', () => {
  for (const a of works) assert.ok(a.date.from >= 1400 && a.date.from <= a.date.to && a.date.to <= 1700, a.id);
  const ids = new Set(first.artworks.artworks.map(a => a.id)), mine = works.map(a => a.id);
  if (!mine.every(i => ids.has(i))) assert.ok(!mine.some(i => ids.has(i)));   // 統合後は全部が入っている
});

test('権利と出典は公式の館だけ', () => {
  const hosts = /^https:\/\/(www\.metmuseum\.org|metmuseum\.org|collectionapi\.metmuseum\.org|www\.nga\.gov|github\.com\/NationalGalleryOfArt|clevelandart\.org|www\.clevelandart\.org|openaccess-api\.clevelandart\.org|api\.artic\.edu)\//;
  for (const a of works) {
    assert.ok(SHIPPABLE.includes(a.rights.status) && a.rights.shippable && a.rights.modifiable);
    for (const s of a.sources) assert.match(s.url, hosts);
    assert.match(a.rights.url, hosts);
    assert.match(a.image.sourceUrl, /^https:\/\/(images\.metmuseum\.org|api\.nga\.gov\/iiif|openaccess-cdn\.clevelandart\.org)\//);
  }
});

test('出荷ゲートを通る', () => assert.deepEqual(checkShipment(data, readFromDisk), {ok: true, errors: []}));

test('各作品に original が一つ、altered が二つ、やさしい問題が一つ以上。難度は1から4に散らばる', () => {
  for (const a of works) {
    assert.equal(of(a).filter(v => v.truth === 'original').length, 1);
    const alt = of(a).filter(v => v.truth === 'altered');
    assert.equal(alt.length, 2); assert.ok(alt.some(v => v.difficulty <= 2)); assert.notEqual(alt[0].difficulty, alt[1].difficulty);
  }
  assert.deepEqual([...new Set(vars.filter(v => v.truth === 'altered').map(v => v.difficulty))].sort(), [1, 2, 3, 4]);
  assert.equal(new Set(vars.map(v => v.sha256)).size, vars.length);
});

test('寸法、圧縮設定、容量、埋め込み情報から答えが分からない', () => {
  for (const a of works) {
    const seen = of(a).map(v => { const j = inspectJpeg(readFromDisk(v.asset)); assert.deepEqual(j.metadata, []); return JSON.stringify([j.width, j.height, j.sampling, j.progressive, j.tables]); });
    assert.equal(new Set(seen).size, 1, a.id);
    const kb = of(a).map(v => readFromDisk(v.asset).length);
    assert.ok(Math.max(...kb) / Math.min(...kb) < 1.05, a.id);
    assert.ok(!of(a).some(v => v.asset === a.image.path || v.sha256 === a.image.sha256), '参照画像と同じファイルを出品しない');
  }
});

test('ID、項目の順、並び順、ヒントが真偽を漏らさない', () => {
  assert.equal(new Set(vars.map(v => JSON.stringify([Object.keys(v), Object.keys(v.evidence)]))).size, 1);
  for (const v of vars) {
    assert.equal(v.id, 'v-' + v.sha256.slice(0, 8)); assert.equal(v.hints.length, 3);
    for (const h of v.hints) assert.doesNotMatch(h, /模写|改変|真作|本物|偽|原画|正解|違い|original|altered/);
    assert.match(v.hints[0], /です。/); assert.match(v.hints[1], /見てみましょう。$/); assert.match(v.hints[2], /館の画像と比べてみましょう。$/);
  }
  const order = vars.map(v => v.artId + v.sha256); assert.deepEqual(order, [...order].sort());
  for (const a of works) assert.equal(new Set(of(a).map(v => v.hints[0])).size, 1);
});

test('領域は画面の中にあり、局所の問題は十分に小さく、小さすぎない', () => {
  for (const v of vars) {
    if (v.truth === 'original') { assert.deepEqual(v.regions, []); continue; }
    const area = v.regions.reduce((s, r) => s + r.w * r.h, 0);
    assert.ok(area > 0 && area < (v.difficulty >= 2 ? 0.05 : 0.3), v.id);
    for (const r of v.regions) assert.ok(r.w * v.width >= 30 && r.h * v.height >= 30, v.id);
  }
});

test('文に絵文字、個人の情報、実在品を疑う言い方がない', () => {
  for (const s of strings(data)) {
    assert.doesNotMatch(s, /\p{Extended_Pictographic}/u); assert.doesNotMatch(s, /\/Users\/|\/home\/|\S+@\S+\.\S+/);
    assert.doesNotMatch(s, /偽物|贋作|にせもの/);
  }
});

test('道具に個人の情報や端末の絶対パスがない', () => {
  const dir = path.join(ROOT, 'tools/art/parts/a');
  assert.ok(existsSync(dir));
  for (const f of readdirSync(dir).filter(f => f.endsWith('.py'))) assert.doesNotMatch(readFileSync(path.join(dir, f), 'utf8'), /\/Users\/|\/private\/tmp|[\w.]+@[\w-]+\.\w+/);
});
