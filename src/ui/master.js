// 左の一覧と、右の読みもの。掲示板、復旧、借用、資料庫が同じ動きになるように、ここにまとめる。
import {h, fill, button, corners, sprig, icon, emblem} from './dom.js';

export const empty = (title, sub) => h('div.empty', {}, sprig(), h('h2', {text: title}), sub && h('p', {text: sub}));
/** 二度押しで決める。うっかり押しても、お金や品は動かない */
export function confirmButton(label, ask, fn, props = {}) {
  let armed = false; const b = button(label, () => { if (b.getAttribute('aria-disabled') === 'true') return props.onBlocked?.(); if (!armed) { armed = true; b.dataset.armed = '1'; b.querySelector('span').textContent = ask; return; } fn(); }, {kind: 'primary', ...props, onBlocked: null});
  b.addEventListener('blur', () => { armed = false; delete b.dataset.armed; b.querySelector('span').textContent = label; }); return b;
}
/** 花や石などの、必要な数と手持ち。足りるかどうかは印と文字で示す */
export const needList = needs => h('ul.needs', {}, needs.map(n => h('li' + (n.ok ? '.ok' : ''), {}, icon(n.ok ? 'check' : 'close'), h('span', {text: n.name}), h('b', {text: `${n.have} / ${n.need}`}), h('small', {text: n.ok ? 'そろいました' : `あと ${n.need - n.have}`}))));

export function openMaster(ctx, {name, title, speaker, line, aside, items, row, detail, none, first, tone = 'green', doing = 'ひらく', onClose, keys = {}, hints = []}) {
  const {shell, sfx, badge, guide} = ctx; let sel = null, list = [];
  return new Promise(resolve => {
    const rows = h('div.master-list.scroll', {role: 'group', 'aria-label': `${title}の一覧`}), pane = h('article.master-detail.scroll', {tabindex: '0', 'aria-label': 'くわしく'}), side = h('div.master-aside'), body = h('div.master');
    const btnOf = id => [...rows.children].find(b => b.dataset.id === id);
    function show(id) { sel = id; [...rows.children].forEach(b => b.setAttribute('aria-current', String(b.dataset.id === id))); const it = list.find(x => x.id === id); fill(pane, it ? detail(it, api) : []); pane.scrollTop = 0; }
    function enter() { shell.focus(shell.focusables(pane)[0] ?? pane); }
    function refresh(focus = true) {
      list = items(); fill(side, aside?.() ?? []);
      if (!list.length) { sel = null; fill(body, none()); if (focus) shell.focus(done); return; }
      fill(rows, list.map(it => h('button.master-row', {'data-id': it.id, onfocus: () => { if (sel !== it.id) show(it.id); }, onclick: () => { if (sel !== it.id) show(it.id); sfx('ui.tap'); enter(); }}, row(it)))); if (rows.parentElement !== body) fill(body, rows, pane);
      show(list.some(x => x.id === sel) ? sel : list.some(x => x.id === first) ? first : list[0].id); if (focus) shell.focus(btnOf(sel));
    }
    const close = () => { sfx('ui.page'); layer.close(); }, done = button('とじる', close, {kind: 'ghost', key: badge('back')});
    const el = h(`div.screen.board.board-${tone}`, {'data-screen': name}, h('div.velvet', {}, corners()), h('header.bar-top', {}, h('h1', {text: title}), h('span.grow'), side, done),
      h('section.board-in', {}, line && h('div.board-say', {}, emblem(speaker), h('p', {text: line})), body), guide([[['dpad'], 'えらぶ'], [['interact'], doing], [['scroll'], '文を送る'], ...hints, [['back'], 'もどる']]));
    let result = null; const api = {refresh, close, finish(v) { result = v; layer.close(); }, back: () => shell.focus(btnOf(sel))};
    const layer = shell.open(el, {label: title, initial: () => btnOf(sel) ?? done, back: () => { if (pane.contains(document.activeElement) && list.length) api.back(); else close(); }, onClose: () => { onClose?.(); resolve(result); },
      onAction: a => keys[a] ? (keys[a](api), true) : ['notebook', 'compare', 'tabPrev', 'tabNext', 'menu'].includes(a),
      onAxis: (a, dt) => { if (Math.abs(a.ry) < .05) return false; pane.scrollTop += a.ry * 900 * Math.min(dt, .1); return true; }});
    refresh();
  });
}
