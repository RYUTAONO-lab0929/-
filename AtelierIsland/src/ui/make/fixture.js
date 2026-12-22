// 確認台と試験のための、仮の品物と仮の島。本物の data/items.json・story.json・core ができたら使わない。
const I = (id, name, kind, color, sell, text, decor) => ({id, name, kind, color, sell, text, ...(decor && {decor})});
export const items = {schemaVersion: 1, items: [
  I('flower-sunflower', 'ひまわり', 'flower', '#f0bd3a', 100, '太陽のほうを向く、大きな花。'), I('flower-iris', 'アイリス', 'flower', '#8a68b8', 100, '雨あがりが似あう花。'), I('flower-poppy', 'ひなげし', 'flower', '#d9503f', 100, '薄い紙のような花びら。'),
  I('pigment-yellow', '黄の顔料', 'pigment', '#f0c23c', 300, 'ひまわりから生まれた、あたたかい黄。'), I('pigment-violet', '紫の顔料', 'pigment', '#8763b5', 300, 'アイリスの、しっとりした紫。'), I('pigment-red', '赤の顔料', 'pigment', '#cf4436', 300, 'ひなげしの、まっすぐな赤。'), I('pigment-blue', '青の顔料', 'pigment', '#3f7fc4', 300, '矢車菊の、澄んだ青。'),
  I('pigment-pink', '桃の顔料', 'pigment', '#eb9fb0', 300, 'ばらの、やわらかな桃いろ。'), I('pigment-indigo', '藍の顔料', 'pigment', '#27407a', 300, '夜の海のような藍。'), I('pigment-green', '緑の顔料', 'pigment', '#4f9a62', 300, '木かげの色。'), I('pigment-white', '白の顔料', 'pigment', '#ffffff', 300, '貝がらを、こまかく砕いた白。'),
  I('shell-scallop', 'ほたて貝', 'shell', '#efcfb8', 80, '波にみがかれた、扇のかたち。'), I('stone-lapis', '瑠璃石', 'stone', '#3558a8', 200, '青い石。'), I('fruit-orange', 'オレンジ', 'fruit', '#ee943c', 60, '日なたの匂い。'),
  I('fish-aji', 'あじ', 'fish', '#8fb4c6', 120, '銀のおなかが、きらり。'), I('fish-tai', 'たい', 'fish', '#e58f80', 400, 'めでたい桃いろ。'),
  I('decor-bench', '木のベンチ', 'decor', '#b98250', 200, 'ふたりで座れる、小さなベンチ。', {w: 2, d: 1}), I('decor-lamp', '街灯', 'decor', '#f1d27a', 300, '夕方になると、ぽっと灯る。', {w: 1, d: 1}), I('decor-flag', '小さな旗', 'decor', '#e9806e', 150, '風の向きがわかる。', {w: 1, d: 1}),
  I('gift-frame', '小さな額', 'gift', '#c79a3f', 250, '大切な一枚のために。'), I('gift-tea', '花のお茶', 'gift', '#a5dcc6', 180, 'ひとくちで、ほっとする。')],
recipes: [{id: 'yellow', out: 'pigment-yellow', n: 2, needs: {'flower-sunflower': 2}}, {id: 'violet', out: 'pigment-violet', n: 2, needs: {'flower-iris': 2}}, {id: 'red', out: 'pigment-red', n: 2, needs: {'flower-poppy': 2}}, {id: 'white', out: 'pigment-white', n: 1, needs: {'shell-scallop': 3}}, {id: 'indigo', out: 'pigment-indigo', n: 1, needs: {'stone-lapis': 1, 'pigment-violet': 1}},
  {id: 'bench', out: 'decor-bench', n: 1, needs: {'stone-lapis': 1, 'flower-poppy': 1}}, {id: 'lamp', out: 'decor-lamp', n: 1, needs: {'stone-lapis': 2}, tool: 'chisel'}, {id: 'tea', out: 'gift-tea', n: 1, needs: {'flower-sunflower': 1, 'fruit-orange': 1}}],
fish: [{itemId: 'fish-aji', weight: 5}, {itemId: 'fish-tai', weight: 1}]};
export const story = {shops: [{id: 'mimosa', name: 'ミモザの花屋', keeper: 'mimosa', wares: [{id: 'w-poppy', itemId: 'flower-poppy', price: 150}, {id: 'w-tea', itemId: 'gift-tea', price: 260}, {id: 'w-lamp', itemId: 'decor-lamp', price: 900}, {id: 'w-bench', itemId: 'decor-bench', price: 4000}, {id: 'w-flag', itemId: 'decor-flag', price: 200, unlock: 'festival'}]}]};
export function createState(patch = {}) { return {seed: 7, wallet: 1500, items: {'pigment-yellow': 1, 'pigment-red': 1, 'pigment-blue': 2, 'pigment-green': 1, 'pigment-pink': 1, 'flower-sunflower': 6, 'flower-iris': 1, 'flower-poppy': 3, 'stone-lapis': 1, 'fruit-orange': 2, 'decor-bench': 2, 'decor-flag': 1}, tools: [], unlocks: [], creations: [], decor: [], settings: {}, ...patch}; }
const ERR = {NO_FUNDS: 'パレットが足りません', NO_ITEMS: '持ちものが足りません', BLOCKED: 'そこは通り道です。すこし離してください', NOT_FOUND: '見つかりません'};
/** core のかわりに、画面が使うアクションだけを真似る。fail に入れた種類は、次の一回だけ失敗する */
export function createFake(initial = createState()) {
  let s = structuredClone(initial), n = 0; const log = [], fail = new Set(), tx = new Set();
  const no = code => ({ok: false, events: [], error: {code, message: ERR[code] ?? code}}), add = (id, k) => { s.items[id] = (s.items[id] ?? 0) + k; if (s.items[id] <= 0) delete s.items[id]; };
  function act(a) {
    log.push(a); if (fail.delete(a.type)) return no('SAVE_FAILED'); s = structuredClone(s); if (a.txId) { if (tx.has(a.txId)) return {ok: true, events: []}; }
    const r = (() => { switch (a.type) {
      case 'settings.set': Object.assign(s.settings, a.patch); return;
      case 'creation.save': { const c = {id: a.id ?? 'creation-' + ++n, title: a.title, size: 16, palette: a.palette, cells: a.cells, day: '2026-01-01', location: 'bag', to: null}; s.creations = [...s.creations.filter(x => x.id !== c.id), c]; return; }
      case 'creation.sell': s.creations.find(c => c.id === a.id).location = 'sold'; s.wallet += 1000; return;
      case 'fish.land': if (a.hit) add('fish-aji', 1); return;
      case 'craft': { const c = items.recipes.find(c => c.id === a.recipeId), k = a.n ?? 1; if (Object.entries(c.needs).some(([id, q]) => (s.items[id] ?? 0) < q * k)) return 'NO_ITEMS'; for (const [id, q] of Object.entries(c.needs)) add(id, -q * k); add(c.out, c.n * k); return; }
      case 'item.sell': if ((s.items[a.itemId] ?? 0) < a.n) return 'NO_ITEMS'; add(a.itemId, -a.n); s.wallet += items.items.find(i => i.id === a.itemId).sell * a.n; return;
      case 'shop.buy': { const w = story.shops[0].wares.find(w => w.id === a.wareId); if (w.price > s.wallet) return 'NO_FUNDS'; s.wallet -= w.price; add(w.itemId, 1); return; }
      case 'decor.place': if (!s.items[a.kind]) return 'NO_ITEMS'; if (Math.abs(a.x - 56) < 1.5 || s.decor.some(d => Math.hypot(d.x - a.x, d.z - a.z) < 1)) return 'BLOCKED'; add(a.kind, -1); s.decor.push({id: 'd' + ++n, kind: a.kind, x: a.x, z: a.z, rot: a.rot}); return;
      case 'decor.remove': { const d = s.decor.find(d => d.id === a.id); if (!d) return 'NOT_FOUND'; s.decor = s.decor.filter(x => x !== d); add(d.kind, 1); return; }
      default: return 'NOT_FOUND'; } })();
    if (r) return no(r); if (a.txId) tx.add(a.txId); return {ok: true, events: []};
  }
  return {act, log, fail, get state() { return s; }};
}
