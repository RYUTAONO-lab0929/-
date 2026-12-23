// 作業台とお店が共通で使う、一覧と詳しい札の画面。上下でえらび、左右で数、Aで決める。
import {h, fill, icon, button} from '../dom.js';
import {createSubmitter, failText} from './logic.js';
import {say, itemIcon, rumble} from './common.js';

/** tabs: [{label, rows(), empty, verb, detail(row,n)}]。row: {id,item,name,sub,tag,max,reason,confirm?,run(n)->action, done(n,r)->文} */
export function openList(ctx, {title, label = title, tone = '', note, tabs, start = 0}) {
  const {shell, act, sfx, badge, guide, money, getState} = ctx, submit = createSubmitter(act);
  return new Promise(resolve => {
    let tab = start, rows = [], at = tabs.map(() => 0), n = 1, busy = false, guard = 0;
    const listEl = h('div.mk-rows.scroll', {role: 'group'}), detail = h('div.mk-detail'), msg = h('div.mk-msg'), purse = h('span.purse', {}, icon('palette'), h('b'), h('small', {text: 'P'}));
    const tabBtns = tabs.map((t, i) => h('button.tab', {role: 'tab', tabindex: '-1', onclick: () => go(i)}, h('span', {text: t.label})));
    const count = h('output'), less = button('−', () => change(-1), {kind: 'mk-step', tabindex: '-1', 'aria-label': '数をへらす'}), more = button('＋', () => change(1), {kind: 'mk-step', tabindex: '-1', 'aria-label': '数をふやす'});
    const run = button('', () => commit(), {kind: 'primary', tabindex: '-1', key: badge('interact')}), counter = h('div.mk-count', {}, h('span', {text: '数'}), less, count, more);
    const row = () => rows[at[tab]], btn = () => listEl.querySelectorAll('button')[at[tab]];
    const refocus = () => shell.focus(btn() ?? closeB);

    function draw(focus = true) {
      const t = tabs[tab]; rows = t.rows(); at[tab] = Math.max(0, Math.min(at[tab], rows.length - 1)); purse.children[1].textContent = money(getState()?.wallet ?? 0);
      tabBtns.forEach((b, i) => b.setAttribute('aria-selected', String(i === tab))); listEl.setAttribute('aria-label', t.label); const top = listEl.scrollTop;
      fill(listEl, rows.length ? rows.map((r, i) => h('button.mk-row' + (r.reason ? '.mk-off' : ''), {onfocus: () => pick(i), onclick: () => shell.focus(btn())}, h('i.mk-pic', {}, r.picture?.(3) ?? itemIcon(r.item)), h('span.mk-name', {}, h('b', {text: r.name}), r.reason ? h('small.mk-why', {}, icon('warn'), h('span', {text: r.reason})) : r.sub && h('small', {text: r.sub})), h('span.mk-tag', {text: r.tag ?? ''}))) : h('p.mk-none', {text: t.empty}));
      listEl.scrollTop = top; card(); if (focus) refocus();
    }
    function pick(i) { if (i === at[tab]) return; at[tab] = i; n = 1; fill(msg); card(); }
    function card() {
      const r = row(); [...listEl.children].forEach((b, i) => b.setAttribute?.('aria-current', String(i === at[tab])));
      detail.hidden = !r; if (!r) return; n = Math.max(1, Math.min(n, r.max || 1)); const many = (r.max ?? 1) > 1;
      counter.hidden = !many; count.textContent = `${n}`; less.disabled = n <= 1; more.disabled = n >= r.max; run.firstChild.textContent = tabs[tab].verb(r, n); run.setAttribute('aria-disabled', String(!!r.reason));
      fill(detail, h('div.mk-hero', {}, r.picture?.(9) ?? itemIcon(r.item), h('div', {}, h('h2', {text: r.name}), h('p', {text: r.text ?? r.item?.text ?? ''}))), tabs[tab].detail(r, n), h('div.mk-act', {}, counter, run), msg);
    }
    function change(d) { const r = row(); if (!r || (r.max ?? 1) < 2) return; const to = Math.max(1, Math.min(r.max, n + d)); if (to !== n) { n = to; sfx('ui.tap'); card(); } refocus(); }
    async function commit() {
      const r = row(); if (!r || busy || performance.now() < guard) return; if (r.reason) { say(msg, r.reason, true); return refocus(); }
      busy = true;
      try { const m = n; if (r.confirm && !await r.confirm()) return; const res = await submit(r.run(m)); if (!res) return;
        if (!res.ok) { say(msg, failText(res.error), true); draw(); return; }
        const text = r.done(m, res); rumble(ctx, .22, 70); n = 1; const id = r.id; draw(false); const k = rows.findIndex(x => x.id === id); if (k >= 0) at[tab] = k; else guard = performance.now() + 700;   // 最後の一つが消えて次の品に移った直後、続けて押しても別の品を手放さない
        card(); say(msg, text); refocus();
      } finally { busy = false; }
    }
    function go(i) { if (i === tab) return refocus(); tab = i; n = 1; fill(msg); sfx('ui.page'); listEl.scrollTop = 0; draw(); }
    const close = () => { sfx('ui.page'); layer.close(); }, closeB = button('出る', () => close(), {kind: 'ghost', key: badge('back')});
    const many = tabs.length > 1, el = h('div.screen.mk-list' + (tone ? '.' + tone : ''), {}, h('div.velvet'), h('header.bar-top', {}, h('h1', {text: title}), note && h('p.mk-where', {text: note}), h('span.grow'), purse, closeB),
      h('div.mk-two', {}, h('section.side', {}, many && h('div.tabs', {role: 'tablist'}, badge('tabPrev'), tabBtns, badge('tabNext')), listEl), h('section.side.mk-card', {}, detail)),
      guide([[['dpad'], '上下でえらぶ・左右で数'], many && [['tabPrev', 'tabNext'], '項目'], [['interact'], '決める'], [['back'], '出る']].filter(Boolean)));
    const layer = shell.open(el, {label, back: close, initial: () => btn() ?? closeB, onClose: resolve,
      onAction(a, c) {
        if (a === 'tabPrev' || a === 'tabNext') { if (many && !c.repeat) go((tab + (a === 'tabNext' ? 1 : tabs.length - 1)) % tabs.length); return true; }
        const i = [...listEl.querySelectorAll('button')].indexOf(c.active);
        if ((a === 'left' || a === 'right') && i >= 0) { change(a === 'right' ? 1 : -1); return true; }
        if ((a === 'up' || a === 'down') && i >= 0) { const k = i + (a === 'down' ? 1 : -1); if (k >= 0 && k < rows.length) shell.focus(listEl.querySelectorAll('button')[k]); return true; }
        if (a === 'interact' && i >= 0) { if (!c.repeat) commit(); return true; }
        return ['compare', 'notebook', 'menu', 'zoomIn', 'zoomOut'].includes(a);
      }});
    draw();
  });
}
