// 「作る」画面の規則。DOMに触らない純粋な部分だけを置き、単体で確かめられるようにする。
export const SIZE = 16, CELLS = SIZE * SIZE, PAPER = '#fbf6ea', INK = '#2b2433';
const HEX = /^#[0-9a-f]{6}$/i, inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

// ---- 色 ----
const MARKS = {yellow: '黄', violet: '紫', red: '赤', blue: '青', pink: '桃', indigo: '藍', green: '緑', white: '白'};
const PATTERNS = ['plain', 'dots', 'stripe', 'cross', 'wave', 'check', 'rain', 'ring', 'brick', 'leaf'];
const markOf = item => MARKS[item.id.replace('pigment-', '')] ?? [...item.name][0] ?? '色';
/** 使える色の並び。紙と墨はいつでもある。元の絵や控えに残る、いま持っていない色は usable:false で残す */
export function paletteFor(items, held, ...pictures) {
  const list = [{hex: PAPER, name: '紙の白', mark: '紙', usable: true}, {hex: INK, name: '墨', mark: '墨', usable: true}];
  for (const it of items ?? []) if (it.kind === 'pigment' && held?.[it.id] > 0 && HEX.test(it.color)) list.push({id: it.id, hex: it.color.toLowerCase(), name: it.name, mark: markOf(it), usable: true});
  for (const old of pictures) { const used = new Set([...(old?.cells ?? '')].map(c => parseInt(c, 16))); (old?.palette ?? []).forEach((hex, i) => {
    if (!used.has(i) || !HEX.test(hex) || list.some(c => c.hex === hex.toLowerCase()) || list.length >= 16) return;
    const it = (items ?? []).find(x => x.kind === 'pigment' && x.color?.toLowerCase() === hex.toLowerCase());
    list.push({id: it?.id, hex: hex.toLowerCase(), name: it?.name ?? '絵に残る色', mark: it ? markOf(it) : '残', usable: false});
  }); }
  return list.map((c, i) => ({...c, pattern: PATTERNS[i % PATTERNS.length]}));
}
export const blank = () => new Array(CELLS).fill(0);
/** 保存済みの絵を、いまの色の並びへ移す */
export function cellsFrom(creation, colors) {
  if (!creation) return blank();
  const map = (creation.palette ?? []).map(h => Math.max(0, colors.findIndex(c => c.hex === String(h).toLowerCase())));
  return blank().map((_, i) => map[parseInt(creation.cells?.[i] ?? '0', 16)] ?? 0);
}
/** 保存する形。使った色だけを palette に詰める */
export function packCells(cells, colors) {
  const used = [...new Set([0, ...cells])].sort((a, b) => a - b);
  return {palette: used.map(i => colors[i].hex), cells: cells.map(c => used.indexOf(c).toString(16)).join('')};
}

// ---- 描く ----
export function linePoints(x0, y0, x1, y1) {
  const out = [], dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (;;) { out.push([x0, y0]); if (x0 === x1 && y0 === y1) return out; const t = 2 * e; if (t >= dy) { e += dy; x0 += sx; } if (t <= dx) { e += dx; y0 += sy; } }
}
/** 点を置く。変わったマスの番号を返す */
export function plot(cells, points, color, mirror = false) {
  const hit = [];
  for (const [x, y] of points) for (const px of mirror ? [x, SIZE - 1 - x] : [x]) {
    if (!inside(px, y)) continue; const i = y * SIZE + px; if (cells[i] !== color) { cells[i] = color; hit.push(i); }
  }
  return hit;
}
/** つながった同じ色をぬる。近い順に返すので、広がって見せられる */
export function flood(cells, x, y, color, mirror = false) {
  const hit = [];
  for (const sx of mirror ? [x, SIZE - 1 - x] : [x]) {
    if (!inside(sx, y)) continue; const from = cells[y * SIZE + sx]; if (from === color) continue;
    const queue = [[sx, y]]; cells[y * SIZE + sx] = color;
    for (let q = 0; q < queue.length; q++) { const [cx, cy] = queue[q]; hit.push(cy * SIZE + cx);
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) if (inside(nx, ny) && cells[ny * SIZE + nx] === from) { cells[ny * SIZE + nx] = color; queue.push([nx, ny]); } }
  }
  return hit;
}
/** 一筆を一回として、もどす・やりなおす */
export function createDrawing(start = blank(), limit = 300) {
  let undo = [], redo = [], before = null; const first = start.join();
  const d = {cells: start.slice(), get canUndo() { return undo.length > 0; }, get canRedo() { return redo.length > 0; }, get stroking() { return before !== null; }, get dirty() { return d.cells.join() !== first; }, get empty() { return d.cells.every(c => c === 0); },
    begin() { before ??= d.cells.slice(); },
    end() { if (!before) return false; const changed = before.join() !== d.cells.join(); if (changed) { undo.push(before); if (undo.length > limit) undo.shift(); redo = []; } before = null; return changed; },
    edit(fn) { d.end(); d.begin(); const r = fn(d.cells); d.end(); return r; },
    replace(next) { return d.edit(c => { next.forEach((v, i) => { c[i] = v; }); }); },
    undo() { d.end(); if (!undo.length) return false; redo.push(d.cells); d.cells = undo.pop(); return true; },
    redo() { d.end(); if (!redo.length) return false; undo.push(d.cells); d.cells = redo.pop(); return true; }};
  return d;
}
/** スティックを1マスずつの動きにする。深く倒すほど速い。8方向 */
export function createStepper({first = .23, slow = .19, fast = .065, dead = .42} = {}) {
  let on = false, wait = 0;
  return (x, y, dt) => {
    const m = Math.min(1, Math.hypot(x, y)); if (m < dead) { on = false; return null; }
    const a = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * Math.PI / 4, step = {dx: Math.round(Math.cos(a)), dy: Math.round(Math.sin(a))};
    if (!on) { on = true; wait = first; return step; }
    wait -= dt; if (wait > 0) return null; wait = slow + (fast - slow) * (m - dead) / (1 - dead); return step;
  };
}

// ---- 下がき（この作品のために描いたもの）。half は左半分だけで、右は鏡 ----
const half = rows => rows.map(r => r + [...r].reverse().join(''));
export const STENCILS = [
  {id: 'flower', name: '一輪の花', want: [['yellow', 'pink', 'red'], ['red', 'violet', 'pink'], ['green', 'blue']], rows: half(['........', '.....aaa', '....aaaa', '..aaaaaa', '.aaaaabb', '.aaaabbb', '.aaaabbb', '..aaaabb', '...aaaaa', '....aa.c', '.......c', '..cc...c', '..cccc.c', '...ccccc', '.......c', '........'])},
  {id: 'boat', name: '帆かけ舟', want: [['red', 'yellow', 'pink'], ['yellow', 'pink'], ['blue', 'indigo', 'green']], rows: ['................', '........#.......', '........#a......', '........#aa.....', '......b.#aaa....', '.....bb.#aaaa...', '....bbb.#aaaaa..', '...bbbb.#aaaaaa.', '........#.......', '.##############.', '..############..', '...##########...', 'cc..cc..cc..cc..', '..cc..cc..cc..cc', 'cccccccccccccccc', 'cccccccccccccccc']},
  {id: 'house', name: '丘の家', want: [['red', 'violet', 'blue'], ['yellow', 'blue'], ['green', 'yellow']], rows: half(['........', '.......a', '......aa', '.....aaa', '....aaaa', '...aaaaa', '..aaaaaa', '.aaaaaaa', '...#....', '...#.bb.', '...#.bb.', '...#....', '...#...#', '...#...#', 'ccc#####', 'cccccccc'])},
  {id: 'fish', name: '銀のさかな', want: [['blue', 'violet', 'green'], ['indigo', 'yellow', 'red'], ['green', 'blue']], rows: ['................', '............c...', '................', '.............c..', '......aaaa......', 'b...aaaaaaaa....', 'bb.aabaabaaaa...', 'bbbaaabaaba#aa..', 'bbbaabaabaaaaaa.', 'bb.aaabaabaaaa..', 'b...aaaaaaaa....', '......aaaa......', '.......bb.......', '................', 'c...............', '.cc....cc...cc..']},
  {id: 'rabbit', name: 'うさぎ', want: [['white', 'pink', 'yellow'], ['pink', 'red'], ['green']], rows: half(['........', '...##...', '..#aa#..', '..#ab#..', '..#ab#..', '..#ab#..', '..#aa#..', '..#aaa##', '.#aaaaaa', '.#aaaaaa', '.#aa#aaa', '.#aaaaab', '.#abaaa#', '..#aaaaa', '...#####', '........'])},
  {id: 'hill', name: '山と夕日', want: [['indigo', 'violet', 'blue', 'green'], ['red', 'yellow', 'pink'], ['blue', 'green', 'yellow']], rows: ['................', '...........bb...', '..........bbbb..', '..........bbbb..', '......a....bb...', '.....aaa........', '....a.a.a.......', '...aaaaaaa......', '..aaaaaaaaa.a...', '.aaaaaaaaaaaaa..', 'aaaaaaaaaaaaaaaa', 'cccccccccccccccc', '..cccc....cccc..', 'cccccccccccccccc', '....cccc....cccc', 'cccccccccccccccc']},
];
/** 下がきの色を、手持ちの色に置きかえる。足りなければ墨と紙で描ける */
export function stencilCells(s, colors) {
  const free = colors.map((c, i) => ({...c, i})).filter(c => c.id && c.usable), taken = new Set();
  const pick = s.want.map((ids, k) => { const f = ids.map(id => free.find(c => c.id === 'pigment-' + id && !taken.has(c.i))).find(Boolean) ?? free.find(c => !taken.has(c.i)); if (f) taken.add(f.i); return f?.i ?? (k === 1 ? 0 : 1); });
  return [...s.rows.join('')].map(ch => ch === '.' ? 0 : ch === '#' ? 1 : pick['abc'.indexOf(ch)]);
}

// ---- 題名 ----
const BY = {yellow: ['ひだまりの昼', '黄いろいおしゃべり'], violet: ['夕やみのにおい', 'すみれ色の手紙'], red: ['赤い実のひみつ', '燃えるような朝'], blue: ['海をひとさじ', '青いひるね'], pink: ['頬をそめた空', '花びらの休日'], indigo: ['夜のいりぐち', '深い海の音'], green: ['葉っぱの会議', '森のとちゅう'], white: ['雪のまえぶれ', '白い息']};
const ANY = ['ちいさな窓', '波のあと', 'なまえのない朝', 'ただいま', '風のてがみ', '島のかけら', 'ひとりの散歩', 'たいせつな四角'];
export const CREATION_PRICE = 1000;   // core の creation.sell と同じ値段
export const TITLE_MAX = 20;
/** 使った色の多い順に題の案を並べる。page を進めると別の案になる */
export function titleIdeas(cells, colors, page = 0, n = 6) {
  const amount = new Map(); cells.forEach(c => amount.set(c, (amount.get(c) ?? 0) + 1));
  const hues = [...amount].sort((a, b) => b[1] - a[1]).map(([i]) => colors[i]?.id?.replace('pigment-', '')).filter(k => BY[k]);
  const all = [...new Set([...hues.map(k => BY[k][0]), ...ANY.slice(0, 4), ...hues.map(k => BY[k][1]), ...ANY.slice(4)])];
  return Array.from({length: Math.min(n, all.length)}, (_, i) => all[(page * n + i) % all.length]).filter((t, i, a) => a.indexOf(t) === i);
}
export const cleanTitle = t => [...String(t ?? '').replace(/\s+/g, ' ').trim()].slice(0, TITLE_MAX).join('') || '無題';

// ---- 釣り。1回は長くても20秒より短い ----
export function fishingPlan(rand = Math.random, assist = false) {
  const nibbles = []; let t = 900 + rand() * 1700;
  for (let n = 1 + Math.floor(rand() * 2.999); n > 0; n--) { nibbles.push(Math.round(t)); t += 700 + rand() * 500; }
  return {cast: 700, nibbles, bite: Math.round(t), window: assist ? 5000 : 1200};
}
/** update(ms) は、その間に起きたことを返す。press() はA */
export function createFishing(rand = Math.random, assist = false) {
  const plan = fishingPlan(rand, assist); let t = 0, sent = 0;
  const f = {phase: 'ready', hit: false, why: null, plan, assist, get t() { return t; },
    press() {
      if (f.phase === 'ready') { f.phase = 'cast'; t = 0; return 'cast'; }
      if (f.phase === 'cast' || f.phase === 'done') return null;
      if (f.phase === 'wait') { if (assist || t < 350) return 'early-ok'; f.phase = 'done'; f.why = 'early'; return 'miss'; }
      f.phase = 'done'; f.hit = true; return 'hit';
    },
    update(ms) {
      const out = []; if (f.phase === 'ready' || f.phase === 'done') return out; t += ms;
      if (f.phase === 'cast' && t >= plan.cast) { t -= plan.cast; f.phase = 'wait'; out.push('splash'); }
      if (f.phase === 'wait') { while (sent < plan.nibbles.length && t >= plan.nibbles[sent]) { sent++; out.push('nibble'); } if (t >= plan.bite) { t -= plan.bite; f.phase = 'bite'; out.push('bite'); } }
      if (f.phase === 'bite' && t >= plan.window) { f.phase = 'done'; f.why = 'late'; out.push('miss'); }
      return out;
    }};
  return f;
}

// ---- 持ちもの、作る、買う、売る ----
export const itemOf = (data, id) => data.items?.items?.find(i => i.id === id) ?? {id, name: id, kind: 'gift', color: '#b79763', sell: 0, text: ''};
export function recipeRow(recipe, state, data) {
  const needs = Object.entries(recipe.needs ?? {}).map(([id, n]) => ({id, name: itemOf(data, id).name, need: n, have: state.items?.[id] ?? 0}));
  const tool = recipe.tool && !(state.tools ?? []).includes(recipe.tool) ? recipe.tool : null;
  const max = tool ? 0 : Math.min(99, ...needs.map(x => Math.floor(x.have / x.need))), lack = needs.find(x => x.have < x.need);
  return {id: recipe.id, itemId: recipe.out, name: itemOf(data, recipe.out).name, n: recipe.n ?? 1, needs, tool, max, reason: tool ? '道具がまだありません' : lack ? `${lack.name}が、あと${lack.need - lack.have}つ要ります` : null};
}
const REASONS = {NO_FUNDS: 'お金が足りません', NOT_UNLOCKED: '島の暮らしが進むと、ならびます', SOLD: '売り切れです', NO_ITEMS: '材料が足りません'};
export const reasonText = r => REASONS[r] ?? (r && !/^[A-Z_]+$/.test(r) ? r : r ? 'いまは買えません' : null);
/** core の shopView が渡されない時の控え */
export function localShopView(state, data, shopId) {
  const shop = data.story?.shops?.find(s => s.id === shopId);
  return (shop?.wares ?? []).map(w => { const locked = w.unlock && !(state.unlocks ?? []).includes(w.unlock), poor = w.price > state.wallet; return {wareId: w.id, itemId: w.itemId, name: itemOf(data, w.itemId).name, price: w.price, available: !locked && !poor, reason: locked ? 'NOT_UNLOCKED' : poor ? 'NO_FUNDS' : null}; });
}
export const sellRows = (state, data) => Object.entries(state.items ?? {}).filter(([, n]) => n > 0).map(([id, have]) => ({itemId: id, have, ...pickItem(itemOf(data, id))})).filter(r => r.price > 0);
const pickItem = i => ({name: i.name, price: i.sell ?? 0});
const ERR = {NO_FUNDS: 'お金が足りません。', NO_ITEMS: '材料が足りません。', NOT_UNLOCKED: 'まだできません。島の暮らしが進むのを待ちましょう。', BLOCKED: 'そこには置けません。道や建物から、すこし離してみてください。', SAVE_FAILED: '保存できませんでした。もう一度ためしてください。', NOT_FOUND: '見つかりませんでした。', INVALID: 'うまくいきませんでした。'};
/** 画面に出す文。日本語の message を優先し、記号だけなら言いかえる */
export const failText = e => ERR[e?.code] && /^この操作は/.test(e?.message ?? '') ? ERR[e.code] : /[ぁ-んァ-ヶ一-龠]/.test(e?.message ?? '') ? e.message : ERR[e?.code] ?? 'うまくいきませんでした。もう一度ためしてください。';

// ---- 飾りの置き場所 ----
const snap = v => Math.round(v * 2) / 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const decorSize = (item, rot = 0) => { const {w = 1, d = 1} = item?.decor ?? {}; return Math.abs(Math.sin(rot)) > .7 ? {w: d, d: w} : {w, d}; };
export function decorStart(position, item) { const h = position?.heading ?? 0; return moveDecor({kind: item.id, x: (position?.x ?? 56) + Math.sin(h) * 2, z: (position?.z ?? 78) + Math.cos(h) * 2, rot: 0}, item, 0, 0); }
export function moveDecor(p, item, dx, dz) { const s = decorSize(item, p.rot); return {...p, x: clamp(snap(p.x + dx * .5), Math.ceil(s.w) / 2, 112 - Math.ceil(s.w) / 2), z: clamp(snap(p.z + dz * .5), Math.ceil(s.d) / 2, 96 - Math.ceil(s.d) / 2)}; }
export function turnDecor(p, item, way) { const q = (Math.round(p.rot / (Math.PI / 2)) + way + 4) % 4; return moveDecor({...p, rot: q * Math.PI / 2}, item, 0, 0); }
export const FACING = ['手前向き', '右向き', '奥向き', '左向き'];
export const facing = rot => FACING[(Math.round(rot / (Math.PI / 2)) % 4 + 4) % 4];
export const nearDecor = (state, position) => [...(state.decor ?? [])].map(d => ({...d, dist: Math.hypot(d.x - (position?.x ?? d.x), d.z - (position?.z ?? d.z))})).sort((a, b) => a.dist - b.dist);
export const newTx = () => globalThis.crypto?.randomUUID?.() ?? `make-${Date.now()}-${Math.random()}`;
/** 二重に送らない。所有が動く操作には番号(txId)をつける。返事が来るまでと、直後のわずかな間は受けつけない */
export function createSubmitter(act, now = () => performance.now(), rest = 220) {
  let busy = false, until = -Infinity;
  return async action => { if (busy || now() < until) return null; busy = true;
    try { return await act({txId: newTx(), ...action}) ?? {ok: false, events: [], error: {}}; } catch (e) { return {ok: false, events: [], error: {code: 'THROWN', cause: String(e)}}; } finally { busy = false; until = now() + rest; } };
}
