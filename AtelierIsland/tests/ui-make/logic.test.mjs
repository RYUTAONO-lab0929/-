import test from 'node:test'; import assert from 'node:assert/strict';
import * as L from '../../src/ui/make/logic.js'; import {items, story, createState, createFake} from '../../src/ui/make/fixture.js';
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('使える色は手持ちの顔料だけ。紙と墨はいつでもある', () => {
  assert.deepEqual(L.paletteFor(items.items, {}).map(c => c.name), ['紙の白', '墨']);
  const p = L.paletteFor(items.items, {'pigment-red': 1, 'pigment-blue': 0, 'flower-iris': 3}); assert.deepEqual(p.map(c => c.id), [undefined, undefined, 'pigment-red']);
  const all = L.paletteFor(items.items, Object.fromEntries(items.items.map(i => [i.id, 1]))); assert.equal(all.length, 10); assert.equal(new Set(all.map(c => c.mark)).size, 10); assert.equal(new Set(all.map(c => c.pattern)).size, 10);
});
test('昔の絵の、もう持っていない色は消えず、新しくは使えない', () => {
  const old = {palette: [L.PAPER, '#CF4436', '#123456'], cells: '1'.repeat(128) + '2'.repeat(128)}, p = L.paletteFor(items.items, {}, old);
  assert.deepEqual(p.slice(2).map(c => [c.mark, c.usable]), [['赤', false], ['残', false]]);
  const cells = L.cellsFrom(old, p), pack = L.packCells(cells, p); assert.equal(pack.cells[0], '1'); assert.deepEqual(pack.palette, [L.PAPER, '#cf4436', '#123456']);
  assert.deepEqual(L.cellsFrom(pack, p), cells);
});
test('控えに残った色も消えない', () => { const d = {palette: [L.PAPER, '#8763b5'], cells: '1'.repeat(256)}, p = L.paletteFor(items.items, {}, null, d); assert.deepEqual(L.packCells(L.cellsFrom(d, p), p).palette, [L.PAPER, '#8763b5']); });
test('保存の形は契約どおり', () => { const c = L.blank(); c[255] = 3; const p = L.packCells(c, L.paletteFor(items.items, createState().items)); assert.match(p.cells, /^[0-9a-f]{256}$/); assert.ok([...p.cells].every(x => parseInt(x, 16) < p.palette.length)); p.palette.forEach(h => assert.match(h, /^#[0-9a-f]{6}$/)); });
test('線は途切れず、左右おなじで鏡になる', () => {
  const pts = L.linePoints(1, 2, 12, 7); assert.deepEqual([pts[0], pts.at(-1)], [[1, 2], [12, 7]]); pts.slice(1).forEach((p, i) => assert.ok(Math.max(Math.abs(p[0] - pts[i][0]), Math.abs(p[1] - pts[i][1])) === 1));
  const c = L.blank(); L.plot(c, [[0, 0], [99, 0]], 2, true); assert.equal(c[0], 2); assert.equal(c[15], 2); assert.equal(c.filter(Boolean).length, 2);
});
test('ぬりつぶしは囲みから漏れず、同じ色なら何もしない', () => {
  const c = L.blank(); L.plot(c, L.linePoints(8, 0, 8, 15), 1); assert.equal(L.flood(c, 0, 0, 2).length, 128); assert.equal(c[9], 0); assert.equal(L.flood(c, 0, 0, 2).length, 0);
  assert.equal(L.flood(L.blank(), 0, 0, 1, true).length, 256);
});
test('一筆ずつ、もどす・やりなおす。消しても戻せる', () => {
  const d = L.createDrawing(); d.begin(); L.plot(d.cells, [[0, 0]], 1); L.plot(d.cells, [[1, 0]], 1); assert.ok(d.end()); assert.ok(d.dirty); d.replace(L.blank()); assert.ok(d.empty);
  assert.ok(d.undo()); assert.equal(d.cells.filter(Boolean).length, 2); assert.ok(d.undo()); assert.equal(d.dirty, false); assert.equal(d.undo(), false); assert.ok(d.redo()); assert.equal(d.cells[1], 1);
  d.begin(); assert.equal(d.end(), false); assert.ok(d.canRedo, '何も変えない一筆は、やりなおしを消さない');
});
test('スティックは最初の一歩がすぐ出て、斜めにも動き、離すと止まる', () => {
  const s = L.createStepper(); assert.deepEqual(s(.7, .7, .016), {dx: 1, dy: 1}); assert.equal(s(1, 0, .016), null); let n = 0; for (let i = 0; i < 60; i++) if (s(1, 0, 1 / 60)) n++; assert.ok(n >= 9 && n <= 16, `${n}`); assert.equal(s(.1, 0, .016), null); assert.deepEqual(s(0, -1, .016), {dx: 0, dy: -1});
});
test('下がきは16×16で、顔料がなくても描ける', () => {
  assert.ok(L.STENCILS.length >= 5); for (const s of L.STENCILS) { assert.equal(s.rows.length, 16, s.id); s.rows.forEach(r => assert.match(r, /^[.#abc]{16}$/, s.id));
    for (const held of [{}, createState().items]) { const p = L.paletteFor(items.items, held), c = L.stencilCells(s, p); assert.ok(c.every(v => p[v]?.usable)); assert.ok(new Set(c).size >= 2, s.id); } }
});
test('題の案は重ならず、題は必ずつく', () => {
  const p = L.paletteFor(items.items, createState().items), c = L.blank().fill(2); for (let k = 0; k < 5; k++) { const t = L.titleIdeas(c, p, k); assert.equal(new Set(t).size, 6); t.forEach(x => assert.ok([...x].length <= L.TITLE_MAX)); }
  assert.equal(L.cleanTitle('   '), '無題'); assert.equal([...L.cleanTitle('あ'.repeat(40))].length, L.TITLE_MAX);
});
test('釣りは必ず20秒以内に終わり、合図のあとに押せば釣れる', () => {
  for (let i = 1; i < 300; i++) for (const assist of [false, true]) {
    const f = L.createFishing(rng(i * 7919), assist); assert.equal(f.press(), 'cast'); let ms = 0, nib = 0, done = false; while (!done) { for (const e of f.update(50)) { if (e === 'nibble') nib++; if (e === 'miss') done = true; } ms += 50; assert.ok(ms < 20000); } assert.ok(nib >= 1 && nib <= 3); assert.equal(f.why, 'late');
    const g = L.createFishing(rng(i), assist); g.press(); while (!g.update(16).includes('bite')); g.update(assist ? 4500 : 900); assert.equal(g.press(), 'hit'); assert.ok(g.hit); assert.equal(g.press(), null);
  }
});
test('早く引くと逃げる。ゆっくり釣りなら逃げない', () => {
  const go = a => { const f = L.createFishing(rng(5), a); f.press(); assert.equal(f.press(), null, '投げた瞬間の二度押しは数えない'); f.update(700); f.update(600); return f.press(); }; assert.equal(go(false), 'miss'); assert.equal(go(true), 'early-ok');
});
test('材料の数と、足りない理由', () => {
  const s = createState(), row = id => L.recipeRow(items.recipes.find(r => r.id === id), s, {items}); assert.equal(row('yellow').max, 3); assert.equal(row('yellow').reason, null); assert.match(row('violet').reason, /アイリス.*あと1つ/); assert.equal(row('lamp').max, 0); assert.match(row('lamp').reason, /道具/);
});
test('お店の並びと、買えない理由', () => { const v = L.localShopView(createState(), {items, story}, 'mimosa'); assert.deepEqual(v.map(w => w.reason), [null, null, null, 'NO_FUNDS', 'NOT_UNLOCKED']); assert.ok(!/[A-Z_]{4}/.test(v.map(w => L.reasonText(w.reason)).join())); assert.equal(L.reasonText('あしたの入荷です'), 'あしたの入荷です'); });
test('飾りは島の外へ出ず、回すと幅と奥行きが入れかわる', () => {
  const b = L.itemOf({items}, 'decor-bench'); let p = L.decorStart({x: 0, z: 0, heading: Math.PI}, b); assert.ok(p.x >= 1 && p.z >= .5); p = L.moveDecor(p, b, 9999, 9999); assert.ok(p.x <= 111 && p.z <= 95.5); const t = L.turnDecor(p, b, 1); assert.deepEqual(L.decorSize(b, t.rot), {w: 1, d: 2}); assert.equal(L.facing(L.turnDecor(t, b, -1).rot), '手前向き');
});
test('二重に送らない。失敗しても、次はまた送れる', async () => {
  let n = 0, now = 0, free; const s = L.createSubmitter(() => { n++; return new Promise(r => { free = r; }); }, () => now, 200), a = s({}); assert.equal(await s({}), null); free({ok: false, error: {}}); assert.equal((await a).ok, false); assert.equal(await s({}), null); now = 201; const b = s({}); free({ok: true}); assert.equal((await b).ok, true); assert.equal(n, 2);
  const ids = [], q = L.createSubmitter(a => { ids.push(a.txId); return {ok: true}; }, () => 0, 0); await q({}); await q({}); await q({txId: 'mine'}); assert.ok(ids[0] && ids[0] !== ids[1]); assert.equal(ids[2], 'mine');
  const bad = L.createSubmitter(() => { throw new Error('x'); }, () => 0, 0); assert.equal((await bad({})).ok, false); assert.ok(L.failText({code: 'THROWN'}).length > 5); assert.ok(!/[A-Z_]{4}/.test(L.failText({message: 'NO_ITEMS', code: 'NO_ITEMS'})));
});
test('仮の島も、契約の形で返す', () => { const f = createFake(); assert.equal(f.act({type: 'craft', recipeId: 'yellow', n: 9}).error.code, 'NO_ITEMS'); assert.equal(f.state.items['flower-sunflower'], 6); });
