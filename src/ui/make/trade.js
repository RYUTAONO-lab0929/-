// 工房（調合・制作）と、お店（買う・売る）。
import {h, icon} from '../dom.js';
import {newTx, CREATION_PRICE, itemOf, recipeRow, localShopView, sellRows, reasonText} from './logic.js';
import {ask, creationCanvas, framed, itemIcon} from './common.js';
import {openList} from './list.js';

const KIND = [['顔料', ['pigment']], ['飾り・家具', ['decor', 'furniture', 'plant']], ['おくりもの', null]];
export function openWorkshop(ctx) {
  const {data, getState, toast} = ctx, recipes = data.items?.recipes ?? [];
  if (!recipes.length) { toast('いまは、作れるものがありません'); return Promise.resolve(); }
  const known = KIND.flatMap(k => k[1] ?? []), belongs = (r, kinds) => { const k = itemOf(data, r.out).kind; return kinds ? kinds.includes(k) : !known.includes(k); };
  const tabs = KIND.map(([label, kinds]) => ({label, list: recipes.filter(r => belongs(r, kinds))})).filter(t => t.list.length).map(({label, list}) => ({
    label, empty: '作れるものがありません', verb: (r, n) => `${n * r.n}つ作る`,
    rows: () => list.map(rec => { const s = getState(), r = recipeRow(rec, s, data), have = s.items?.[rec.out] ?? 0, item = itemOf(data, rec.out);
      return {...r, item, sub: r.needs.map(x => `${x.name} ${x.need}`).join('・'), tag: `持ち ${have}`, reason: r.reason, run: n => ({type: 'craft', recipeId: rec.id, n}), done: n => { ctx.sfx('brush'); return `${r.name}が${n * r.n}つ、できました。いま ${getState().items?.[rec.out] ?? 0}つ持っています。`; }}; }),
    detail: (r, n) => h('div.mk-needs', {}, h('h3', {text: '材料'}), h('ul', {}, r.needs.map(x => { const need = x.need * n, ok = x.have >= need; return h('li' + (ok ? '' : '.mk-lack'), {}, h('i.mk-pic', {}, itemIcon(itemOf(data, x.id))), h('b', {text: x.name}), h('span', {text: `持ち ${x.have} ／ 要る ${need}`}), icon(ok ? 'check' : 'warn'), ok ? h('span.sr', {text: 'そろった'}) : h('em', {text: `あと${need - x.have}`})); })), r.n > 1 && h('p.quiet', {text: `1回で、${r.n}つできます`}), r.tool && h('p.quiet', {text: '道具は、島の人の手伝いをするともらえます。'})),
  }));
  return openList(ctx, {title: '工房', label: '工房。材料から作ります', tone: 'mk-green', note: '花や貝が、色や家具に変わるところ', tabs});
}

export function openShop(ctx, shopId) {
  const {data, getState, money, toast} = ctx, shop = data.story?.shops?.find(s => s.id === shopId);
  if (!shop) { toast('お店は、いま閉まっています'); return Promise.resolve(); }
  const view = () => (ctx.shopView ?? data.shopView)?.(shopId) ?? localShopView(getState(), data, shopId);
  const P = n => `${money(n)} P`, have = id => getState().items?.[id] ?? 0, line = (a, b, strong) => h('div' + (strong ? '.mk-total' : ''), {}, h('dt', {text: a}), h('dd', {text: b}));
  // 同じ買い物を送りなおしても一度だけになるよう、成功するまで同じ番号を使う
  const tx = new Map(), txFor = k => { if (!tx.has(k)) tx.set(k, newTx()); return tx.get(k); };
  const buy = {label: '買う', empty: 'きょうは、ならんでいるものがありません', verb: () => '買う',
    rows: () => view().map(w => { const item = itemOf(data, w.itemId), k = 'b' + w.wareId; return {id: w.wareId, item, name: w.name ?? item.name, price: w.price, sub: `持ち ${have(w.itemId)}`, tag: P(w.price), max: 1, reason: w.available ? null : reasonText(w.reason) ?? 'いまは買えません',
      run: () => ({type: 'shop.buy', wareId: w.wareId, txId: txFor(k)}), done: () => { tx.delete(k); ctx.sfx('coin'); return `${w.name ?? item.name}を買いました。いま ${have(w.itemId)}つ持っています。`; }}; }),
    detail: r => h('dl.mk-bill', {}, line('ねだん', P(r.price)), line('さいふ', P(getState().wallet)), getState().wallet >= r.price ? line('買ったあと', P(getState().wallet - r.price), true) : line('あと', `${P(r.price - getState().wallet)} 足りません`, true))};
  const sell = {label: '売る', empty: '売れるものを、まだ持っていません', verb: (r, n) => `${P(r.price * n)}で売る`,
    rows: () => [...sellRows(getState(), data).map(r => { const item = itemOf(data, r.itemId), k = n => `s${r.itemId}:${n}`; return {id: r.itemId, item, name: r.name, price: r.price, sub: `ひとつ ${P(r.price)}`, tag: `持ち ${r.have}`, max: Math.min(99, r.have),
        run: n => ({type: 'item.sell', itemId: r.itemId, n, txId: txFor(k(n))}), done: n => { tx.delete(k(n)); ctx.sfx('coin'); return `${r.name}を${n}つ売りました。`; }}; }),
      ...(getState().creations ?? []).filter(c => c.location === 'bag').map(c => { const before = getState().wallet; return {id: c.id, creation: c, item: {id: c.id, kind: 'gift'}, picture: k => creationCanvas(c, k), name: `『${c.title}』`, text: 'あなたが描いた、一枚だけの絵です。買い手がつくのは、一日に一枚です。', sub: '自分で描いた絵', price: CREATION_PRICE, tag: P(CREATION_PRICE), max: 1,
        confirm: async () => await ask(ctx, {title: `『${c.title}』を手放しますか`, lines: [`${P(CREATION_PRICE)}になります。`, '売ると、もう手元にはもどりません。'], picture: framed(creationCanvas(c, 9)), back: 'no', choices: [{id: 'no', label: '手元におく', kind: 'primary'}, {id: 'yes', label: '売る'}]}) === 'yes',
        run: () => ({type: 'creation.sell', id: c.id, txId: txFor('c' + c.id)}), done: () => { tx.delete('c' + c.id); ctx.sfx('coin'); const got = getState().wallet - before; return `『${c.title}』は旅立ちました。${got > 0 ? `${P(got)}を受けとりました。` : ''}`; }}; })],
    detail: (r, n) => h('dl.mk-bill', {}, line('ひとつ', P(r.price)), line('さいふ', P(getState().wallet)), line('売ったあと', P(getState().wallet + r.price * n), true))};
  return openList(ctx, {title: shop.name, label: `${shop.name}。買う・売る`, tabs: [buy, sell]});
}
