// 拡大・移動・座標変換。DOMに触らない純粋関数だけを置く。
// view = {cx, cy, s}: 画面中央に来る絵の位置(0..1)と、絵の1pxを画面の何pxで描くか。
// img = {w, h} 絵のpx、box = {w, h} 表示枠のpx。比較の2枚は同じ view を共有する。
export const MAX_SCALE = 8;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function fitScale(img, box, pad = 0) {
  const w = Math.max(1, box.w - pad * 2), h = Math.max(1, box.h - pad * 2);
  return Math.min(w / img.w, h / img.h);
}
export const fitView = (img, box, pad = 0) => ({cx: .5, cy: .5, s: fitScale(img, box, pad)});
export const isFit = (view, img, box, pad = 0) => view.s <= fitScale(img, box, pad) * 1.001;

// 絵が枠より小さい向きは中央に固定。大きい向きは端がpad以上は離れないようにする。
export function clampView(view, img, box, {pad = 0, max = MAX_SCALE} = {}) {
  const min = fitScale(img, box, pad);
  const s = clamp(view.s, min, Math.max(min, max));
  const axis = (c, size, room) => {
    const shown = size * s;
    if (shown <= room) return .5;
    const half = (room / 2 - pad) / shown;
    return clamp(c, Math.min(half, .5), Math.max(1 - half, .5));
  };
  return {cx: axis(view.cx, img.w, box.w), cy: axis(view.cy, img.h, box.h), s};
}
export const toScreen = (view, img, box, p) => ({
  x: box.w / 2 + (p.x - view.cx) * img.w * view.s,
  y: box.h / 2 + (p.y - view.cy) * img.h * view.s});
export const toImage = (view, img, box, p) => ({
  x: view.cx + (p.x - box.w / 2) / (img.w * view.s),
  y: view.cy + (p.y - box.h / 2) / (img.h * view.s)});
export const inImage = p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;

// カーソルの下の一点を動かさずに倍率を変える。
export function zoomAt(view, img, box, factor, at, opt = {}) {
  const {pad = 0, max = MAX_SCALE} = opt;
  const min = fitScale(img, box, pad);
  const s = clamp(view.s * factor, min, Math.max(min, max));
  const p = toImage(view, img, box, at);
  return clampView({
    cx: p.x - (at.x - box.w / 2) / (img.w * s),
    cy: p.y - (at.y - box.h / 2) / (img.h * s), s}, img, box, opt);
}
export const panBy = (view, img, box, dx, dy, opt) => clampView({
  cx: view.cx - dx / (img.w * view.s), cy: view.cy - dy / (img.h * view.s), s: view.s}, img, box, opt);

// 二本指: 前後の中点と距離から、移動と拡大を同時に行う。
export function pinch(view, img, box, before, after, opt) {
  const mid = ([a, b]) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
  const dist = ([a, b]) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  const m0 = mid(before), m1 = mid(after);
  const moved = panBy(view, img, box, m1.x - m0.x, m1.y - m0.y, opt);
  return zoomAt(moved, img, box, dist(after) / dist(before), m1, opt);
}
export function wheelFactor({deltaY, deltaMode = 0, ctrlKey = false}) {
  const px = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 400 : 1);
  return Math.exp(-clamp(px, -240, 240) * (ctrlKey ? .01 : .0022));
}
// 枠の大きさが変わった時: 全体表示なら全体表示のまま、拡大中なら見ている所を保つ。
export function refit(view, img, oldBox, box, opt = {}) {
  return !oldBox || isFit(view, img, oldBox, opt.pad) ? fitView(img, box, opt.pad) : clampView(view, img, box, opt);
}

// 虫めがね: レンズ(直径d)の中心に p が来るよう、絵の左上の位置と倍率を返す。
export const loupeTransform = (view, img, d, p, power = 2.5) => {
  const s = Math.min(MAX_SCALE * 1.5, view.s * power);
  return {s, x: d / 2 - p.x * img.w * s, y: d / 2 - p.y * img.h * s};
};

export const MAX_MARKS = 3;
const round = v => Math.round(clamp(v, 0, 1) * 1e4) / 1e4;
export function addMark(points, p, max = MAX_MARKS) {
  if (!inImage(p) || points.length >= max) return points;
  return [...points, {x: round(p.x), y: round(p.y)}];
}
export const removeMark = (points, i) => points.filter((_, k) => k !== i);
export function hitMark(points, view, img, box, at, r = 18) {
  let best = -1, d = r;
  points.forEach((p, i) => { const q = toScreen(view, img, box, p), e = Math.hypot(q.x - at.x, q.y - at.y); if (e <= d) { d = e; best = i; } });
  return best;
}
export const inRegion = (p, r, tol = 0) => p.x >= r.x - tol && p.x <= r.x + r.w + tol && p.y >= r.y - tol && p.y <= r.y + r.h + tol;

// 照準(レティクル): ret は枠の中のpx。端まで来たら、絵のほうを送る。
export function moveReticle(view, img, box, ret, dx, dy, {margin = 48, ...opt} = {}) {
  const mx = Math.min(margin, box.w / 2), my = Math.min(margin, box.h / 2);
  const want = {x: ret.x + dx, y: ret.y + dy}, near = {x: clamp(want.x, mx, box.w - mx), y: clamp(want.y, my, box.h - my)};
  const v = panBy(view, img, box, near.x - want.x, near.y - want.y, opt);
  // 絵がそれ以上動かない時だけ、枠の端まで照準を出せる
  const before = toScreen(view, img, box, {x: 0, y: 0}), after = toScreen(v, img, box, {x: 0, y: 0});
  const restX = want.x - near.x + (after.x - before.x), restY = want.y - near.y + (after.y - before.y);
  return {view: v, ret: {x: clamp(near.x + (Math.abs(restX) > .01 ? restX : 0), 0, box.w), y: clamp(near.y + (Math.abs(restY) > .01 ? restY : 0), 0, box.h)}};
}
// トリガーの深さを倍率に。1秒で最大約4倍。dtで割っても結果は同じ。
export const triggerFactor = (lt, rt, dt, speed = 1.4) => Math.exp((clamp(rt || 0, 0, 1) - clamp(lt || 0, 0, 1)) * speed * Math.min(dt, .1));
// スティックは浅く倒すと細かく、深く倒すと速く。
export function stickStep(x, y, dt, speed = 620) {
  const l = Math.min(1, Math.hypot(x || 0, y || 0)); if (l < .02) return {x: 0, y: 0};
  const k = l * speed * Math.min(dt, .1); return {x: x * k, y: y * k};
}
