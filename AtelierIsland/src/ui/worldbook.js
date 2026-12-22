// 世界の図録。鑑定には使わない、ながめるための三千点あまり。二百点ずつの台帳を、ひらいた頁の分だけ読む。
import {h, icon} from './dom.js';
import {openMaster, empty} from './master.js';

export const PAGE = 24, KINDS = ['すべて', '絵画', '版画', '素描', '写真', '染織', '刺繍', 'レース', 'つづれ織り', '書'];
const root = new URL('../../', import.meta.url), loaded = new Map(); let index = null;
const json = async p => { const r = await fetch(new URL(p, root)); if (!r.ok) throw new Error(`${p} ${r.status}`); return r.json(); };
const shard = p => { if (!loaded.has(p)) loaded.set(p, json(p).then(j => j.works ?? j).catch(e => { loaded.delete(p); throw e; })); return loaded.get(p); };
/** 種類でしぼった一頁。必要な台帳だけを、前から順に読む */
export async function pageOf(kind, page, read = shard, idx = index) {
  const from = page * PAGE, out = [];
  if (kind === 'すべて') { for (const s of idx.shards) if (s.from < from + PAGE && s.from + s.count > from) out.push(...(await read(s.path)).slice(Math.max(0, from - s.from), from + PAGE - s.from)); return {works: out, more: from + PAGE < idx.count}; }
  let seen = 0; for (const s of idx.shards) for (const w of await read(s.path)) if (w.type === kind) { if (seen++ >= from) out.push(w); if (out.length > PAGE) return {works: out.slice(0, PAGE), more: true}; }
  return {works: out, more: false};
}
const web = u => /^https:\/\//.test(u ?? '') ? u : null, known = t => t && t !== '不明';
const pic = (w, alt, box) => h('img', {src: new URL(w.image.path, root).href, alt, loading: 'lazy', decoding: 'async', style: {display: 'block', objectFit: 'contain', ...box}});

export async function openWorldBook(ctx) {
  try { index ??= await json('data/catalog/index.json'); } catch (e) { console.warn('世界の図録', e); ctx.toast('世界の図録を、いまはひらけません'); return null; }
  let kind = 0, page = 0, now = await pageOf(KINDS[0], 0), busy = false;
  async function turn(api, k, p) {
    if (busy) return; busy = true;
    try { const next = await pageOf(KINDS[k], p); if (next.works.length) { kind = k; page = p; now = next; ctx.sfx('ui.page'); api.refresh(); } else ctx.toast('この種類は、ここまでです'); } catch (e) { console.warn(e); ctx.toast('つぎの頁を読めませんでした'); } finally { busy = false; }
  }
  return openMaster(ctx, {
    name: 'worldbook', title: '世界の図録', speaker: 'perne', line: `よその館がひらいてくれている、${ctx.money(index.count)}点の図録だよ。ゆっくり、ながめておいで。`, doing: '読む',
    items: () => now.works, none: () => empty('この種類の作品は、ありません', 'ほかの種類をえらんでみましょう。'),
    aside: () => [h('span', {text: `${KINDS[kind]}　${page + 1}頁め`})], hints: [[['tabPrev', 'tabNext'], '頁'], [['compare'], '種類']],
    keys: {tabNext: api => now.more ? turn(api, kind, page + 1) : ctx.toast('ここが、最後の頁です'), tabPrev: api => page && turn(api, kind, page - 1), compare: api => turn(api, (kind + 1) % KINDS.length, 0)},
    row: w => [h('span.row-pic', {style: {position: 'relative'}}, pic(w, '', {position: 'absolute', inset: '4px', width: 'calc(100% - 8px)', height: 'calc(100% - 8px)'})), h('span.row-text', {}, h('b.mincho', {text: w.titles.ja}), h('small', {text: `${known(w.artist.ja) ? w.artist.ja : '作者不明'}　${w.date.text}`}))],
    detail: w => [h('div.detail-pic', {style: {width: '100%'}}, pic(w, `${w.titles.ja}の写真`, {width: 'auto', height: 'auto', maxWidth: '100%', maxHeight: 'calc(46vh)'})), h('h2.work-title', {text: w.titles.ja}), h('p.work-by', {text: known(w.artist.ja) ? w.artist.ja : '作者不明'}),
      h('dl.facts', {}, [['もとの題', w.titles.original], ['年代', w.date.text], ['技法', w.medium], ['文化', w.culture], ['大きさ', w.dimensions?.h ? `縦 ${w.dimensions.h}　横 ${w.dimensions.w} cm` : '不明'], ['所蔵', `${w.museum}　${w.accession}`]].map(([t, d]) => h('div', {}, h('dt', {text: t}), h('dd', {text: d || '不明'})))),
      h('p.notice', {}, icon('compare'), h('span', {text: '題と作者名の日本語は、このゲームのための訳です。もとの題もあわせて読んでください。'})),
      web(w.url) && h('p', {}, h('a', {href: w.url, target: '_blank', rel: 'noopener noreferrer', text: `${w.museum}の頁`}), h('small', {text: `　${w.rights.status}　${w.rights.checkedOn} 確認`}))],
  });
}
