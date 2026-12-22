// 3000点の図録の検査。通信はせず、手元のファイルだけを見る。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const load = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const index = load('data/catalog/index.json');
const shards = index.shards.map((shard) => ({ ...shard, works: load(shard.path).works }));
const works = shards.flatMap((shard) => shard.works);
const removed = load('tools/art/catalog/removed.json');

const MUSEUM_HOSTS = {
  クリーブランド美術館: ['www.clevelandart.org', 'clevelandart.org', 'openaccess-cdn.clevelandart.org', 'openaccess-api.clevelandart.org'],
  シカゴ美術館: ['www.artic.edu', 'api.artic.edu'],
};

/** JPEG の中の区切りを順に読み、大きさと、余分な情報の有無を返す */
function readJpeg(bytes) {
  assert.equal(bytes.readUInt16BE(0), 0xffd8, 'JPEGの始まり');
  let at = 2;
  let extra = false;
  while (at < bytes.length) {
    const marker = bytes[at + 1];
    const length = bytes.readUInt16BE(at + 2);
    if ((marker >= 0xe1 && marker <= 0xef) || marker === 0xfe) extra = true;
    if (marker >= 0xc0 && marker <= 0xc2) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7), extra };
    }
    at += 2 + length;
  }
  throw new Error('大きさが見つからない');
}

test('目録の数と、分けたファイルの中身が合い、3000点以上ある', () => {
  assert.equal(index.schemaVersion, 1);
  assert.equal(works.length, index.count);
  assert.ok(index.count >= 3000, `今は${index.count}点`);
  let from = 0;
  for (const [n, shard] of shards.entries()) {
    assert.equal(shard.from, from);
    assert.equal(shard.works.length, shard.count);
    assert.ok(shard.count === 200 || n === shards.length - 1);
    from += shard.count;
  }
  const files = readdirSync(join(ROOT, 'data/catalog')).filter((name) => name !== 'index.json');
  assert.deepEqual(files.sort(), index.shards.map((shard) => shard.path.split('/').at(-1)).sort());
});

test('番号、館の番号、画像に重なりがない', () => {
  assert.equal(new Set(works.map((w) => w.id)).size, works.length);
  assert.equal(new Set(works.map((w) => `${w.museum}/${w.accession}`)).size, works.length);
  assert.equal(new Set(works.map((w) => w.image.sha256)).size, works.length);
});

test('鑑定に使う作品と重ならない', () => {
  const main = ['data/artworks.json', ...['a', 'b', 'c'].map((p) => `data/parts/${p}/artworks.json`)]
    .filter((path) => existsSync(join(ROOT, path)))
    .flatMap((path) => load(path).artworks);
  const used = new Set(main.map((w) => `${w.museum}/${w.accession}`));
  assert.ok(used.size > 0);
  assert.deepEqual(works.filter((w) => used.has(`${w.museum}/${w.accession}`)).map((w) => w.id), []);
});

test('権利の記録がすべてそろい、館のページにつながっている', () => {
  for (const w of works) {
    assert.ok(['CC0', 'PD'].includes(w.rights.status), w.id);
    assert.match(w.rights.url, /^https:\/\//, w.id);
    assert.match(w.rights.checkedOn, /^\d{4}-\d{2}-\d{2}$/, w.id);
    for (const link of [w.url, w.rights.source, w.image.sourceUrl]) {
      assert.ok(MUSEUM_HOSTS[w.museum].includes(new URL(link).hostname), `${w.id} ${link}`);
    }
  }
});

test('項目がそろい、日本語の欄が空でない', () => {
  for (const w of works) {
    for (const text of [w.id, w.accession, w.titles.ja, w.titles.original, w.artist.ja, w.artist.original, w.date.text, w.medium, w.type, w.culture, w.hue, w.note]) {
      assert.ok(typeof text === 'string' && text.trim() !== '', w.id);
    }
    assert.match(w.titles.ja, /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, w.id);
    assert.doesNotMatch(w.date.text + w.medium + w.culture + w.type + w.hue, /[A-Za-z]/, w.id);
    assert.ok(Number.isInteger(w.date.from) && Number.isInteger(w.date.to) && w.date.from <= w.date.to, w.id);
    assert.equal(w.dimensions.unit, 'cm');
    for (const side of [w.dimensions.h, w.dimensions.w]) assert.ok(side === '不明' || side > 0, w.id);
    assert.ok(w.palette.length >= 3 && w.palette.every((c) => /^#[0-9a-f]{6}$/.test(c)), w.id);
    assert.ok(w.tags.length >= 1 && new Set(w.tags).size === w.tags.length, w.id);
    assert.ok(w.note.endsWith('です。') && w.note.length <= 120 && w.note.split('。').length === 2, w.id);
  }
});

test('絵文字が入っていない', () => {
  assert.doesNotMatch(JSON.stringify(works), /\p{Extended_Pictographic}(?<![©®™])/u);
});

test('同じ作者は25点までで、目で見て外した作品が戻っていない', () => {
  const count = new Map();
  for (const w of works) if (w.artist.ja !== '不明') count.set(w.artist.ja, (count.get(w.artist.ja) ?? 0) + 1);
  assert.deepEqual([...count].filter(([, n]) => n > 25), []);
  const ids = new Set(works.map((w) => `${w.id.split('-')[0]}:${w.rights.source.split('/').at(-1)}`));
  assert.deepEqual(Object.keys(removed).filter((key) => ids.has(key)), []);
});

test('画像がすべてあり、中身、大きさ、重さが記録どおり', () => {
  let total = 0;
  for (const w of works) {
    const { path, sha256, width, height } = w.image;
    assert.equal(path, `assets/catalog/${sha256.slice(0, 2)}/${sha256.slice(0, 12)}.jpg`);
    const bytes = readFileSync(join(ROOT, path));
    total += bytes.length;
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, w.id);
    const real = readJpeg(bytes);
    assert.deepEqual([real.width, real.height], [width, height], w.id);
    assert.equal(real.extra, false, `${w.id} に余分な情報`);
    assert.ok(Math.max(width, height) <= 640, w.id);
  }
  assert.ok(total <= 350 * 1024 * 1024, `合計${total}`);
  assert.ok(total / works.length <= 110 * 1024, `平均${total / works.length}`);
});

test('使っていない画像が残っていない', () => {
  const used = new Set(works.map((w) => w.image.path));
  const base = join(ROOT, 'assets/catalog');
  const found = readdirSync(base, { recursive: true }).filter((p) => statSync(join(base, p)).isFile() && !p.endsWith('.DS_Store'));
  assert.deepEqual(found.filter((p) => !used.has(`assets/catalog/${p}`)), []);
});
