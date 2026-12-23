// 図録: ひとこと → 見どころ3点 → 専門資料。鑑定、判定、手帳で同じものを使う。
import {h, button} from './dom.js';
const known = v => v != null && v !== '' && v !== '不明' && !(Array.isArray(v) && !v.some(known));
const text = v => !known(v) ? '不明' : Array.isArray(v) ? v.map(text).join('\n') : typeof v === 'object' ? (v.ja ?? v.text ?? Object.values(v).filter(known).join('、')) : String(v);
export const titleOf = a => a?.titles?.ja ?? '題名不明';
export const artistOf = a => text(a?.artist?.ja);
export function sizeText(d) {
  if (!d || !Number.isFinite(d.h) || !Number.isFinite(d.w)) return '不明';
  return `縦${d.h} × 横${d.w}${Number.isFinite(d.d) ? ` × 奥行${d.d}` : ''} ${d.unit ?? 'cm'}`;
}
export const dateText = d => !d ? '不明' : text(d.text) + (d.certainty && !/^(確実|certain|不明)$/.test(d.certainty) ? `（${d.certainty}）` : '');
const DETAIL = [['composition', '構図'], ['color', '色彩'], ['iconography', '描かれたもの'], ['history', '時代の背景'], ['provenance', '来歴'], ['exhibitions', '展覧会歴'], ['conservation', '修復と保存'], ['comparisons', '見くらべたい作品'], ['bibliography', '文献']];
const web = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
const link = (label, url) => web(url) ? h('a', {href: web(url), target: '_blank', rel: 'noopener noreferrer', text: label}) : h('span', {text: label});

export function catalogue(a, {onLook} = {}) {
  if (!a) return h('p.quiet', {text: 'この作品の資料は、まだありません。'});
  const ar = a.artist ?? {}, row = (k, v) => [h('dt', {text: k}), h('dd', {text: text(v)})];
  const life = [ar.born, ar.died].some(known) ? `${text(ar.born)} – ${text(ar.died)}` : '不明';
  return h('div.cat', {},
    h('p.cat-word', {text: text(a.hitokoto)}),
    h('h3.cat-head', {text: '見どころ'}),
    h('ol.cat-points', {}, (a.highlights ?? []).slice(0, 3).map((p, i) => h('li', {}, h('b.cat-num', {text: String(i + 1)}), h('div', {}, h('h4', {text: text(p.title)}), h('p', {text: text(p.text)}),
      onLook && p.region && button('この場所を見る', () => onLook(p.region, p.title), {kind: 'link', 'aria-label': `見どころ${i + 1}の場所を見る`}))))),
    h('details.cat-more', {}, h('summary', {text: '専門資料'}),
      h('dl', {}, row('原題', a.titles?.original), row('作者', known(ar.original) ? `${text(ar.ja)}（${ar.original}）` : ar.ja), known(ar.aliases) && row('異名', ar.aliases), row('生没年', life), row('国・地域', ar.country),
        row('制作年', dateText(a.date)), row('制作地', a.place), row('流派', a.movement), row('素材・技法', [a.medium, a.technique].filter(known).join('、')), row('支持体', a.support), row('寸法', sizeText(a.dimensions)), row('署名', a.signature),
        row('所蔵館', a.museum), row('館番号', a.accession)),
      DETAIL.map(([k, l]) => [h('h4', {text: l}), h('p', {text: text(a.detail?.[k])})])),
    h('div.cat-rights', {}, h('h4', {text: '出典と権利'}),
      h('p', {}, h('span', {text: text(a.rights?.credit) + ' ／ '}), link(text(a.rights?.status), a.rights?.url)),
      (a.sources ?? []).map(s => h('p', {}, link(text(s.label), s.url), s.checkedOn && h('span', {text: `（${s.checkedOn} 確認）`}))),
      known(a.updatedOn) && h('p', {text: `資料の更新日 ${a.updatedOn}`})));
}
