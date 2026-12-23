// 島の掲示板（依頼）、復旧と建設、海外での借用、資料庫の来歴。数と可否は book.js、決まりは core。
import {h, icon, emblem, button} from './dom.js';
import {openMaster, empty, confirmButton, needList} from './master.js';
import {requestCards, projectCards, borrowView, archiveFacts, archiveWorks, residentName, dayText, LOAN_MAX} from './book.js';
import {titleOf, artistOf, dateText, sizeText} from './catalogue.js';
import {errorText} from './rules.js';
import {thumb} from './thumbs.js';

const purse = ctx => h('div.purse', {}, icon('palette'), h('b', {text: ctx.money(ctx.getState()?.wallet ?? 0)}), h('small', {text: 'P'}));
const tag = (text, on) => h('em.tag' + (on ? '.tag-on' : ''), {}, on && icon('check'), h('span', {text}));
const workRow = (w, status) => [h('span.row-pic', {}, thumb(w)), h('span.row-text', {}, h('b.mincho', {text: titleOf(w)}), h('small', {text: artistOf(w)}), status && tag(status))];
function run(ctx, action, sound, ok) { const r = ctx.act(action); if (!r.ok) { ctx.toast(errorText(r.error)); return false; } ctx.sfx(sound); if (ok) ctx.toast(ok); return true; }

export const openRequests = ctx => openMaster(ctx, {
  name: 'requests', title: '島の掲示板', speaker: 'perne', line: 'きょうのお願いごとだよ。できるものだけで、だいじょうぶ。', doing: 'くわしく', aside: () => purse(ctx), items: () => requestCards(ctx.getState(), ctx.data),
  none: () => empty('きょうの貼り紙は、ありません', '日が変わると、住民からのお願いが貼られることがあります。'),
  row: r => [emblem(r.resident), h('span.row-text', {}, h('b', {text: `${residentName(r.resident, ctx.data)}のお願い`}), h('small', {text: `${r.item} を ${r.need}つ`}), tag(r.done ? 'とどけました' : r.can ? 'わたせます' : `いま ${r.have} / ${r.need}`, r.done || r.can))],
  detail: (r, v) => [h('div.paper-note', {}, h('div.note-from', {}, emblem(r.resident), h('b', {text: residentName(r.resident, ctx.data)})), h('p', {text: r.text})), h('h3', {text: 'ほしいもの'}), needList([{name: r.item, have: r.have, need: r.need, ok: r.done || r.have >= r.need}]),
    r.reward.length > 0 && [h('h3', {text: 'お礼'}), h('ul.gifts', {}, r.reward.map(t => h('li', {text: t})))],
    r.done ? h('p.notice', {}, icon('check'), h('span', {text: r.thanks || 'とどけました。ありがとう。'})) : r.can ? confirmButton('わたす', 'もう一度押すと、わたします', () => { if (run(ctx, {type: 'request.done', id: r.id}, 'coin', r.thanks)) v.refresh(); }) : h('p.notice.bad', {}, icon('warn'), h('span', {text: `${r.item}が、あと${r.need - r.have}つ要ります。`}))]});

export function openProjects(ctx, area) {
  const cards = () => projectCards(ctx.getState(), ctx.data), first = cards().find(p => p.id === area)?.id ?? cards().find(p => p.state === 'ready')?.id ?? cards().find(p => p.state !== 'done')?.id;
  return openMaster(ctx, {
    name: 'projects', title: '島の復旧と建設', speaker: 'perne', line: '島は、すこしずつ元気になるよ。じっくりねぇ。', doing: 'くわしく', first, aside: () => purse(ctx), items: cards,
    none: () => empty('いまは、相談できる計画がありません', '物語が進むと、ここに計画が並びます。'),
    row: p => [h('span.row-text', {}, h('b', {text: p.name}), h('small', {text: p.state === 'done' ? `${dayText(p.day)} にできあがり`.trim() : p.state === 'locked' ? '物語が進むと、はじめられます' : `${ctx.money(p.cost)} P`}), tag(p.label, p.state === 'done' || p.state === 'ready'))],
    detail: (p, v) => [h('h2.work-title', {text: p.name}), h('p.lead', {text: p.text}), h('h3', {text: 'できあがると'}), h('p.result-line', {}, icon('check'), h('span', {text: `${p.unlock}がひらきます`})), h('h3', {text: '必要なもの'}),
      h('ul.needs', {}, h('li' + (p.money || p.state === 'done' ? '.ok' : ''), {}, icon(p.money || p.state === 'done' ? 'check' : 'close'), h('span', {text: 'パレット'}), h('b', {text: `${ctx.money(p.cost)} P`}), h('small', {text: p.state === 'done' ? '支払いずみ' : `手もと ${ctx.money(p.wallet)} P`}))),
      p.state !== 'done' && p.needs.length > 0 && needList(p.needs),
      p.state === 'done' ? h('p.notice', {}, icon('check'), h('span', {text: 'できあがりました。見に行ってみましょう。'})) : p.state === 'locked' ? h('p.notice', {}, icon('warn'), h('span', {text: 'まだ、はじめられません。いまの目的を進めてみましょう。'}))
        : p.state === 'ready' ? confirmButton('この計画をはじめる', `もう一度押すと、${ctx.money(p.cost)} P 使います`, () => { if (run(ctx, {type: 'project.fund', projectId: p.id}, 'stamp', `${p.name}が、できあがりました`)) v.refresh(); }) : h('p.notice.bad', {}, icon('warn'), h('span', {text: `足りないもの：${p.missing.join('、')}`}))]});
}

export function openBorrow(ctx, {exhibitionId} = {}) {
  const view = () => borrowView(ctx.getState(), ctx.data); let took = [];
  return openMaster(ctx, {
    name: 'borrow', title: '海外の工房で借りる', speaker: 'perne', line: `大展示室の展示に、一度に${LOAN_MAX}点まで借りられます。会期が終わると、自動で持ち主へ返します。`, doing: 'くわしく', tone: 'wine',
    aside: () => h('p.aside-count', {}, h('span', {text: '借用中 '}), h('b', {text: `${view().loans.length} / ${LOAN_MAX}`})), items: () => { const {loans, works} = view(); return [...loans.map(work => ({id: work.id, work, on: true})), ...works.map(work => ({id: work.id, work}))]; },
    none: () => empty('いま借りられる作品は、ありません', '手もとや館にある作品は、借りなくても展示できます。'), row: ({work, on}) => workRow(work, on ? '借用中' : null),
    detail: ({work, on}, v) => { const {left} = view(); return [h('div.detail-pic', {}, thumb(work, `${titleOf(work)}、図録の写真`)), h('h2.work-title', {text: titleOf(work)}), h('p.work-by', {text: `${artistOf(work)}　${dateText(work.date)}`}),
      on ? h('p.notice', {}, icon('check'), h('span', {text: '借りています。大展示室の展示でえらべます。'})) : left > 0 ? confirmButton('この作品を借りる', 'もう一度押すと、借ります', () => { if (run(ctx, {type: 'loan.borrow', artId: work.id, ...(exhibitionId ? {exhibitionId} : {})}, 'stamp', `『${titleOf(work)}』を借りました`)) { took.push(work.id); v.refresh(); } }) : h('p.notice.bad', {}, icon('warn'), h('span', {text: `一度に借りられるのは、${LOAN_MAX}点までです。`})),
      h('p.cat-word', {text: work.hitokoto ?? '不明'}), h('dl.facts', {}, [['所蔵館', work.museum], ['館番号', work.accession], ['寸法', sizeText(work.dimensions)]].map(([k, t]) => h('div', {}, h('dt', {text: k}), h('dd', {text: t || '不明'})))), h('p.fine', {text: '物語の中での借用です。実在の所蔵館との貸し借りではありません。'})]; }}).then(() => took);
}

export function openArchive(ctx, artId) {
  const web = u => /^https?:\/\//.test(u ?? '') ? u : null;
  return openMaster(ctx, {
    name: 'archive', title: '資料庫', speaker: 'perne', line: '絵がたどってきた道を読む部屋だよ。分からないことは、分からないまま残してあるからねぇ。', doing: '読む', first: artId, items: () => archiveWorks(ctx.getState(), ctx.data.artworks).map(w => ({id: w.work.id, ...w})),
    none: () => empty('読める資料は、まだありません', '手もとに置いた作品や、館に寄贈した作品の来歴が、ここに並びます。'), row: ({work, status}) => workRow(work, status.label),
    detail: ({work, status}) => { const f = archiveFacts(work); return [h('div.archive-head', {}, h('div.detail-pic', {}, thumb(work, `${titleOf(work)}、図録の写真`)), h('div', {}, h('h2.work-title', {text: titleOf(work)}), h('p.work-by', {text: artistOf(work)}), h('p.known', {text: `分かっていること ${f.known}・不明 ${f.total - f.known}`}))),
      /模写/.test(status.label) && h('p.notice', {}, icon('compare'), h('span', {text: '手もとの額は模写です。ここにあるのは、もとの作品の資料です。'})),
      h('dl.facts.facts-long', {}, f.rows.map(r => h('div' + (r.known ? '' : '.unknown'), {}, h('dt', {text: r.label}), h('dd', {text: r.text})))),
      h('h3', {text: '出典'}), h('ul.sources', {}, (work.sources ?? []).map(s => h('li', {}, web(s.url) ? h('a', {href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.label}) : h('span', {text: s.label}), s.checkedOn && h('small', {text: `　${s.checkedOn} 確認`}))), !work.sources?.length && h('li', {text: '不明'}))]; }});
}

/** 展示に使う作品を、並べる順にえらぶ。戻り値は個体IDの並び。やめたら null */
export function openExhibitPicker(ctx, {room = 'museum', max, min, selected = [], list}) {
  const {shell, data, getState, sfx, badge, guide} = ctx; let picked = [...selected];
  return new Promise(resolve => {
    const workOf = i => data.artworks.find(a => a.id === i.artId), all = list(); picked = picked.filter(id => all.some(i => i.id === id)).slice(0, max); let result = null;
    const grid = h('div.pick-grid.scroll', {role: 'group', 'aria-label': '展示できる作品'}), count = h('p.pick-count', {role: 'status'}), go = button('この作品で進む', () => { if (picked.length < min) { sfx('ui.tap'); return ctx.toast(`${min}点以上えらんでください`); } sfx('stamp'); result = [...picked]; layer.close(); }, {kind: 'primary'});
    const draw = () => { count.textContent = `${picked.length} / ${max}点${picked.length < min ? `（${min}点以上）` : ''}`; go.setAttribute('aria-disabled', String(picked.length < min)); [...grid.children].forEach(b => { const n = picked.indexOf(b.dataset.id); b.setAttribute('aria-pressed', String(n >= 0)); b.querySelector('.aj-pick-no').textContent = n >= 0 ? String(n + 1) : ''; }); };
    const toggle = id => { if (picked.includes(id)) picked = picked.filter(x => x !== id); else if (max === 1) picked = [id]; else if (picked.length >= max) return ctx.toast(`えらべるのは${max}点までです`); else picked.push(id); sfx('ui.tap'); draw(); };
    const kind = i => i.owner === 'loan' ? '借用中' : getState().appraisals[i.id]?.truth === 'altered' ? '模写研究' : '真作';
    grid.append(...all.map(i => { const a = workOf(i); return h('button.pick', {'data-id': i.id, onclick: () => toggle(i.id)}, h('i.pick-no'), h('span.card-pic', {}, thumb(a)), h('b.mincho', {text: titleOf(a)}), h('small', {text: artistOf(a)}), tag(kind(i))); }));
    const close = () => { sfx('ui.page'); layer.close(); }, quit = button('やめる', close, {kind: 'ghost', key: badge('back')}), none = all.length < min;
    const el = h('div.screen.board.board-green', {'data-screen': 'picker'}, h('header.bar-top', {}, h('h1', {text: '展示の作品をえらぶ'}), h('span.grow'), quit), h('section.board-in', {}, none ? h('div.master', {}, empty(`展示には、鑑定ずみの作品が${min}点以上要ります`, 'セピオの額をペルネ館長に見せると、ここでえらべます。')) : [h('div.board-say', {}, emblem('perne'), h('p', {text: room === 'museum' ? 'えらんだ順に並ぶよ。最初が導入、まん中が対比、最後が余韻だねぇ。' : 'どの一枚を飾ろうかねぇ。'})), grid, h('div.pick-foot', {}, count, go)]), guide([[['dpad'], 'えらぶ'], [['interact'], '入れる・外す'], [['compare'], '進む'], [['back'], 'やめる']]));
    const layer = shell.open(el, {label: '展示の作品をえらぶ', back: close, initial: () => none ? quit : grid.firstChild, onClose: () => resolve(result), onAction: (a, c) => { if (a === 'compare') { if (!none && !c.repeat) go.click(); return true; } return ['notebook', 'tabPrev', 'tabNext', 'menu'].includes(a); }}); if (!none) draw();
  });
}
