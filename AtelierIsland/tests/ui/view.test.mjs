import test from 'node:test'; import assert from 'node:assert/strict';
import * as V from '../../src/ui/view.js';
const img = {w: 2000, h: 1600}, box = {w: 1000, h: 700}, opt = {pad: 20};
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≒ ${b}`);

test('全体表示は枠に収まり中央に来る', () => {
  const v = V.fitView(img, box, 20);
  near(v.s, 660 / 1600); assert.ok(V.isFit(v, img, box, 20));
  const a = V.toScreen(v, img, box, {x: 0, y: 0}), b = V.toScreen(v, img, box, {x: 1, y: 1});
  near(a.x + b.x, 1000); near(a.y, 20); near(b.y, 680);
});
test('画面と絵の座標は往復で一致', () => {
  const v = {cx: .3, cy: .7, s: 1.7};
  for (const p of [{x: 0, y: 0}, {x: .123, y: .456}, {x: 1, y: 1}]) {
    const q = V.toImage(v, img, box, V.toScreen(v, img, box, p)); near(q.x, p.x); near(q.y, p.y);
  }
});
test('カーソル下の点は拡大しても動かない', () => {
  const v = {cx: .5, cy: .5, s: 1}, at = {x: 720, y: 210};
  const before = V.toImage(v, img, box, at), z = V.zoomAt(v, img, box, 2.5, at, opt), after = V.toImage(z, img, box, at);
  near(z.s, 2.5); near(before.x, after.x); near(before.y, after.y);
});
test('倍率は全体表示から上限まで。等倍は1', () => {
  const v = V.fitView(img, box, 20);
  assert.equal(V.zoomAt(v, img, box, 1e6, {x: 500, y: 350}, opt).s, V.MAX_SCALE);
  near(V.zoomAt(v, img, box, 1e-6, {x: 1, y: 1}, opt).s, v.s);
  near(V.zoomAt(v, img, box, 1 / v.s, {x: 500, y: 350}, opt).s, 1);
});
test('上限より小さな絵でも壊れない', () => {
  const tiny = {w: 20, h: 20}, v = V.clampView({cx: .5, cy: .5, s: 1}, tiny, box, opt);
  near(v.s, 33); assert.equal(v.cx, .5);
});
test('絵の外へ迷子にならない', () => {
  const v = V.panBy({cx: .5, cy: .5, s: 2}, img, box, 1e5, -1e5, opt);
  near(V.toScreen(v, img, box, {x: 0, y: 0}).x, 20); near(V.toScreen(v, img, box, {x: 1, y: 1}).y, 680);
});
test('二本指は中点の下の絵を保って拡大', () => {
  const v = {cx: .5, cy: .5, s: 1};
  const a = [{x: 400, y: 300}, {x: 600, y: 300}], b = [{x: 350, y: 340}, {x: 750, y: 340}];
  const p = V.toImage(v, img, box, {x: 500, y: 300}), z = V.pinch(v, img, box, a, b, opt), q = V.toImage(z, img, box, {x: 550, y: 340});
  near(z.s, 2); near(p.x, q.x); near(p.y, q.y);
});
test('比較へ切替: 全体は全体のまま、拡大中は見ている所と倍率を保つ', () => {
  const half = {w: 495, h: 700};
  assert.ok(V.isFit(V.refit(V.fitView(img, box, 20), img, box, half, opt), img, half, 20));
  assert.deepEqual(V.refit({cx: .4, cy: .6, s: 2}, img, box, half, opt), {cx: .4, cy: .6, s: 2});
});
test('同じviewの2枚は、同じ場所を指す', () => {
  const v = {cx: .42, cy: .58, s: 3}, half = {w: 495, h: 700}, at = {x: 100, y: 90};
  assert.deepEqual(V.toImage(v, img, half, at), V.toImage({...v}, img, {...half}, at));
});
test('ホイールは上で拡大、下で縮小、暴走しない', () => {
  assert.ok(V.wheelFactor({deltaY: -100}) > 1); assert.ok(V.wheelFactor({deltaY: 100}) < 1);
  assert.ok(V.wheelFactor({deltaY: -1e9}) < 2); assert.ok(V.wheelFactor({deltaY: -5, ctrlKey: true}) > V.wheelFactor({deltaY: -5}));
  near(V.wheelFactor({deltaY: 0}), 1);
});
test('しるし: 絵の中だけ、最大3つ、倍率が変わっても同じ場所', () => {
  let m = V.addMark([], {x: 1.2, y: .5}); assert.equal(m.length, 0);
  for (let i = 0; i < 5; i++) m = V.addMark(m, {x: .1 * (i + 1), y: .5});
  assert.equal(m.length, 3); assert.deepEqual(m[1], {x: .2, y: .5});
  for (const s of [.5, 1, 6]) { const v = {cx: .2, cy: .5, s}; assert.equal(V.hitMark(m, v, img, box, V.toScreen(v, img, box, m[1])), 1); }
  assert.deepEqual(V.removeMark(m, 0).map(p => p.x), [.2, .3]);
  assert.equal(V.hitMark(m, {cx: .2, cy: .5, s: 6}, img, box, {x: 900, y: 600}), -1);
});
test('虫めがねの中心に、指した点が来る', () => {
  const p = {x: .3, y: .8}, t = V.loupeTransform({cx: 0, cy: 0, s: .5}, img, 200, p, 2);
  near(t.s, 1); near(t.x + p.x * img.w * t.s, 100); near(t.y + p.y * img.h * t.s, 100);
});
test('領域の判定', () => {
  const r = {x: .4, y: .4, w: .1, h: .1};
  assert.ok(V.inRegion({x: .45, y: .5}, r)); assert.ok(!V.inRegion({x: .52, y: .45}, r)); assert.ok(V.inRegion({x: .52, y: .45}, r, .03));
});
test('照準: 中では絵を動かさず、端では絵を送り、端の端まで指せる', () => {
  const v = {cx: .5, cy: .5, s: 2}, o = {pad: 20, margin: 50};
  const a = V.moveReticle(v, img, box, {x: 500, y: 350}, 60, -40, o); assert.deepEqual(a.view, v); assert.deepEqual(a.ret, {x: 560, y: 310});
  const b = V.moveReticle(v, img, box, {x: 940, y: 350}, 100, 0, o); near(b.ret.x, 950); assert.ok(b.view.cx > v.cx);
  let s = {view: v, ret: {x: 500, y: 350}}; for (let i = 0; i < 400; i++) s = V.moveReticle(s.view, img, box, s.ret, 40, 40, o);
  const p = V.toImage(s.view, img, box, s.ret); assert.ok(p.x >= 1 && p.y >= 1); assert.ok(s.ret.x <= box.w && s.ret.y <= box.h);
});
test('照準: 全体表示でも四すみの内側へ届く', () => {
  const v = V.fitView(img, box, 20); let s = {view: v, ret: {x: 500, y: 350}};
  for (let i = 0; i < 100; i++) s = V.moveReticle(s.view, img, box, s.ret, 0, -30, {pad: 20, margin: 50});
  assert.ok(V.toImage(s.view, img, box, s.ret).y <= 0); assert.ok(V.isFit(s.view, img, box, 20));
});
test('トリガー: 照準の下を保って拡大し、コマ数が変わっても同じ', () => {
  const v = {cx: .5, cy: .5, s: 1}, at = {x: 300, y: 500}, p = V.toImage(v, img, box, at);
  let z = v; for (let i = 0; i < 30; i++) z = V.zoomAt(z, img, box, V.triggerFactor(0, 1, 1 / 60), at, opt);
  let y = v; for (let i = 0; i < 15; i++) y = V.zoomAt(y, img, box, V.triggerFactor(0, 1, 1 / 30), at, opt);
  near(z.s, y.s, 1e-9); near(V.toImage(z, img, box, at).x, p.x); near(V.toImage(z, img, box, at).y, p.y);
  near(V.triggerFactor(1, 1, .016), 1); assert.ok(V.triggerFactor(1, 0, .016) < 1); near(V.triggerFactor(undefined, undefined, .016), 1);
});
test('スティック: 浅いと細かく、斜めで速くならず、止まったコマで飛ばない', () => {
  assert.deepEqual(V.stickStep(0, 0, .016), {x: 0, y: 0});
  assert.ok(V.stickStep(.5, 0, .016).x < V.stickStep(1, 0, .016).x / 2 + 1e-9);
  assert.ok(Math.hypot(...Object.values(V.stickStep(.707, .707, .016))) <= V.stickStep(1, 0, .016).x + 1e-6);
  near(V.stickStep(1, 0, 5).x, 62);
});
