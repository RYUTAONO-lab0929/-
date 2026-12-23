import test from 'node:test'; import assert from 'node:assert/strict'; import {readdirSync, readFileSync} from 'node:fs'; import path from 'node:path';
import {checkShipment, inspectJpeg, readFromDisk, ROOT} from '../../tools/art/gate.mjs';
const read = p => JSON.parse(readFileSync(path.join(ROOT, 'data', p), 'utf8')), strings = o => typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : [];
const SETS = [...'defgh'], tastes = read('tastes.json'), base = read('artworks.json').artworks[2], bv = read('variants.json').variants[0], shape = o => Object.keys(o).sort();
for (const s of SETS) {
  const data = {artworks: read(`parts/${s}/artworks.json`), variants: read(`parts/${s}/variants.json`)}, works = data.artworks.artworks, vars = data.variants.variants, of = a => vars.filter(v => v.artId === a.id);
  test(`組${s}: 六作品がそろい、権利と画像が出荷できる`, () => {
    assert.equal(works.length, 6); assert.deepEqual(checkShipment(data, readFromDisk), {ok: true, errors: []});
    for (const a of works) {
      assert.deepEqual(shape(a), shape(base), a.id); for (const k of ['titles', 'artist', 'date', 'dimensions', 'detail', 'rights', 'image']) assert.deepEqual(shape(a[k]), shape(base[k]), `${a.id}.${k}`);
      assert.equal(Math.max(a.image.width, a.image.height), 1800); assert.equal(a.highlights.length, 3); assert.ok(a.tags.length >= 5 && a.palette.length === 6);
      assert.ok(tastes.works[a.id]?.length && tastes.works[a.id].every(m => tastes.motifs[m]), a.id);
    }
  });
  test(`組${s}: 模写は五点。難度は1から5まで一つずつで、場所が重ならない`, () => {
    for (const a of works) {
      const alt = of(a).filter(v => v.truth === 'altered'), r = alt.flatMap(v => v.regions.map(q => ({...q, v: v.id}))); assert.deepEqual(alt.map(v => v.difficulty).sort(), [1, 2, 3, 4, 5], a.id); assert.equal(of(a).length, 6);
      for (const p of r) for (const q of r) if (p.v < q.v) assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `${p.v} と ${q.v}`);
    }
  });
  test(`組${s}: 画像の作りと言葉から、答えが分からない`, () => {
    for (const a of works) {
      const m = of(a), seen = m.map(v => { const j = inspectJpeg(readFromDisk(v.asset)); assert.deepEqual(j.metadata, []); return JSON.stringify([j.width, j.height, j.sampling, j.progressive, j.tables]); }); assert.equal(new Set(seen).size, 1, a.id);
      const kb = m.map(v => readFromDisk(v.asset).length); assert.ok(Math.max(...kb) / Math.min(...kb) < 1.05, a.id); assert.equal(new Set(m.map(v => v.hints[0])).size, 1);
    }
    for (const v of vars) {
      assert.deepEqual(Object.keys(v), Object.keys(bv)); assert.deepEqual(Object.keys(v.evidence), Object.keys(bv.evidence)); assert.equal(v.hints.length, 3);
      assert.match(v.hints[1], /見てみましょう。$/); assert.match(v.hints[2], /館の画像と比べてみましょう。$/); for (const h of v.hints) assert.doesNotMatch(h, /模写|改変|真作|本物|偽|原画|正解|違い|ない|original|altered/, v.id);
      for (const k of ['visual', 'altClue', 'explanation']) assert.match(v.evidence[k], /。$/, v.id);
    }
    for (const t of strings(data)) { assert.doesNotMatch(t, /\p{Extended_Pictographic}/u); assert.doesNotMatch(t, /\/Users\/|\/home\/|\S+@\S+\.\S+|偽物|贋作|にせもの/); assert.notEqual(t.trim(), ''); }
  });
}
test('道具に、個人の情報や端末の場所がない', () => { const d = path.join(ROOT, 'tools/art/more'); for (const f of readdirSync(d).filter(f => /\.(py|md)$/.test(f))) assert.doesNotMatch(readFileSync(path.join(d, f), 'utf8'), /\/Users\/|\/private\/|\/var\/folders|[\w.]+@[\w-]+\.\w+/, f); });
