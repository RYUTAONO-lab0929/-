// 屋外の飾り。右の札でえらび、島の上で場所と向きを決める。見え方は onPreview で外へ渡す。
import {h, cls, fill, icon, button} from '../dom.js';
import {itemOf, decorStart, moveDecor, turnDecor, decorSize, facing, nearDecor, createStepper, createSubmitter, failText} from './logic.js';
import {itemIcon, toolIcon, say, fromStick, rumble} from './common.js';

const DIR = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};
export function openDecor(ctx, {onPreview = () => {}, position} = {}) {
  const {shell, data, getState, act, sfx, badge, guide, toast} = ctx, submit = createSubmitter(act), step = createStepper({first: .22, slow: .2, fast: .06});
  const canPlace = i => i.kind === 'decor' || !!i.decor;
  return new Promise(resolve => {
    let tab = 0, at = [0, 0], rows = [], ghost = null, item = null, placed = 0, busy = false;
    const show = p => { try { onPreview(p); } catch (e) { console.warn('飾りの下見', e); } };
    const preview = () => { const s = decorSize(item, ghost.rot); show({...ghost, w: s.w, d: s.d}); };
    const list = h('div.mk-rows.scroll', {role: 'group'}), msg = h('div.mk-msg'), foot = h('p.quiet');
    const tabs = ['置く', 'しまう'].map((l, i) => h('button.tab', {role: 'tab', tabindex: '-1', onclick: () => go(i)}, h('span', {text: l})));
    const dock = h('aside.dock.mk-decor-dock', {}, h('header.dock-head', {}, h('div', {}, h('h1', {text: '島の飾りつけ'}), h('p', {text: 'すきな場所に、すきなものを'})), button('出る', () => leave(), {kind: 'ghost', key: badge('back')})), h('div.tabs', {role: 'tablist'}, badge('tabPrev'), tabs, badge('tabNext')), list, h('footer.dock-foot', {}, msg, foot));
    const btn = () => list.querySelectorAll('button')[at[tab]];
    function draw() {
      const s = getState(); rows = tab ? nearDecor(s, position).map(d => ({id: d.id, item: itemOf(data, d.kind), d, tag: `${Math.round(d.dist)}歩`, sub: `${facing(d.rot ?? 0)}`})) : Object.entries(s.items ?? {}).filter(([id, n]) => n > 0 && canPlace(itemOf(data, id))).map(([id, n]) => ({id, item: itemOf(data, id), tag: `あと ${n}`, sub: itemOf(data, id).text}));
      at[tab] = Math.max(0, Math.min(at[tab], rows.length - 1)); tabs.forEach((b, i) => b.setAttribute('aria-selected', String(i === tab)));
      fill(list, rows.length ? rows.map((r, i) => h('button.mk-row', {onfocus: () => focusRow(i), onclick: () => choose(r)}, h('i.mk-pic', {}, itemIcon(r.item)), h('span.mk-name', {}, h('b', {text: r.item.name}), r.sub && h('small', {text: r.sub})), h('span.mk-tag', {text: r.tag}))) : h('p.mk-none', {text: tab ? 'まだ、なにも飾っていません' : '飾りを、まだ持っていません。工房で作るか、お店で買えます'}));
      foot.textContent = tab ? 'えらぶと、かばんにもどります' : 'えらんでから、置く場所を決めます'; if (!tab || !rows.length) show(null);
    }
    const toRow = () => shell.focus(btn() ?? shell.focusables(dock)[0]);
    function focusRow(i) { at[tab] = i; [...list.children].forEach((b, k) => b.setAttribute('aria-current', String(k === i))); if (tab && rows[i]) { const {id, kind, x, z, rot = 0} = rows[i].d; show({id, kind, x, z, rot, removing: true}); } }
    function go(i) { if (i === tab) return; tab = i; fill(msg); sfx('ui.page'); draw(); toRow(); }
    async function choose(r) {
      if (busy) return; if (!tab) return start(r.item);
      busy = true; try { const res = await submit({type: 'decor.remove', id: r.id}); if (!res) return; if (!res.ok) { say(msg, failText(res.error), true); return toRow(); } sfx('paper'); draw(); say(msg, `${r.item.name}を、かばんにしまいました`); toRow(); } finally { busy = false; }
    }

    // ---- 場所を決める ----
    const name = h('b'), where = h('span'), left = h('span.mk-left'), pic = h('i.mk-pic'), hint = h('div.mk-msg'), nudge = (ic, label, dir) => h('button.mk-nudge.mk-nudge-' + dir, {tabindex: '-1', 'aria-label': label, onclick: () => { move(...DIR[dir]); shell.focus(putB); }}, icon('next'));
    const putB = button('ここに置く', () => put(), {kind: 'primary', key: badge('interact')}), turnB = h('button.btn', {tabindex: '-1', onclick: () => { turn(1); shell.focus(putB); }}, toolIcon('turn'), h('span', {text: '回す'})), stopB = button('やめる', () => stop(), {tabindex: '-1', key: badge('back')});
    const bar = h('div.mk-place', {hidden: true}, h('div.mk-pad', {}, nudge('next', '奥へ', 'up'), nudge('next', '左へ', 'left'), nudge('next', '右へ', 'right'), nudge('next', '手前へ', 'down')), h('div.mk-place-info', {}, h('div.mk-place-name', {}, pic, h('span', {}, name, where), left), hint), h('div.mk-place-acts', {}, putB, turnB, stopB));
    const g1 = guide([[['dpad'], 'えらぶ'], [['interact'], '決める'], [['tabPrev', 'tabNext'], '置く・しまう'], [['back'], '出る']]), g2 = guide([[['reticle'], '場所'], [['tabPrev', 'tabNext'], '回す'], [['interact'], '置く'], [['back'], 'やめる']]); g2.hidden = true;
    function info() { name.textContent = item.name; where.textContent = `東へ${ghost.x}・南へ${ghost.z}　${facing(ghost.rot)}`; left.textContent = `あと ${getState().items?.[item.id] ?? 0}`; preview(); }
    function start(i) { item = i; ghost = decorStart(position, item); fill(pic, itemIcon(item)); fill(hint); dock.hidden = g1.hidden = true; bar.hidden = g2.hidden = false; sfx('ui.tap'); info(); shell.focus(putB); }
    function stop() { ghost = item = null; bar.hidden = g2.hidden = true; dock.hidden = g1.hidden = false; show(null); sfx('ui.page'); draw(); toRow(); }
    function move(dx, dz) { const n = moveDecor(ghost, item, dx, dz); if (n.x === ghost.x && n.z === ghost.z) return; ghost = n; fill(hint); info(); }
    function turn(way) { ghost = turnDecor(ghost, item, way); fill(hint); sfx('ui.tap'); info(); }
    async function put() {
      if (busy || !ghost) return; busy = true;
      try { const {kind, x, z, rot} = ghost, r = await submit({type: 'decor.place', kind, x, z, rot}); if (!r || !ghost) return;
        if (!r.ok) { say(hint, failText(r.error), true); rumble(ctx, .15, 80); return; }
        placed++; sfx('frame.latch'); rumble(ctx, .3, 90); if (!(getState().items?.[kind] > 0)) { const n = item.name; stop(); say(msg, `${n}を置きました`); return; }
        const s = decorSize(item, rot); ghost = moveDecor(ghost, item, Math.ceil(s.w) * 2, 0); say(hint, '置きました。つづけて、となりにも置けます'); info();
      } finally { busy = false; }
    }
    const leave = () => { sfx('ui.page'); layer.close(); };
    const el = h('div.mk-decor', {}, dock, bar, g1, g2);
    const layer = shell.open(el, {label: '島の飾りつけ', initial: () => ghost ? putB : btn(), back: () => ghost ? stop() : leave(), onClose: () => { show(null); resolve({placed}); },
      onAction(a, c) {
        if (ghost) { if (a in DIR) { if (c.key || !fromStick()) move(...DIR[a]); return true; } if (a === 'tabPrev' || a === 'tabNext') { if (!c.repeat) turn(a === 'tabNext' ? 1 : -1); return true; } if (a === 'interact') { if (!c.repeat) put(); return true; } return a !== 'back'; }
        if (a === 'tabPrev' || a === 'tabNext') { if (!c.repeat) go(1 - tab); return true; }
        const i = [...list.querySelectorAll('button')].indexOf(c.active); if ((a === 'up' || a === 'down') && i >= 0) { const k = i + (a === 'down' ? 1 : -1); if (k >= 0 && k < rows.length) shell.focus(list.querySelectorAll('button')[k]); return true; }
        if ((a === 'left' || a === 'right') && i >= 0) return true;   // 一覧から「出る」へ滑らないように
        return !(a in DIR) && a !== 'interact' && a !== 'back';
      }, onAxis(a, dt) { if (!ghost) { step(0, 0, dt); return false; } const s = step(a.lx, a.ly, dt); if (s) move(s.dx, s.dy); return true; }});
    draw(); if (rows.length) toRow(); else if (getState().decor?.length) { go(1); }
    cls(el, 'mk-on', true);
  });
}
