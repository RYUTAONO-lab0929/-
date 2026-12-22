// 小さな一枚展の企画。右に道具、左は本物の展示室。変えるたびに onPreview で壁に反映する。
import {h, cls, fill, icon, button} from './dom.js';
import {titleOf, artistOf} from './catalogue.js';
import {THEMES, WALLS, FLOORS, FRAMES, FEES, kindLabel, noteOf, withNote, planWarnings, errorText} from './rules.js';
const EDIT = ['theme', 'title', 'placements', 'labels', 'wallColor', 'floor', 'light', 'music', 'fee'];

export function openPlanner(ctx, id, {onPreview = () => {}} = {}) {
  const {shell, data, getState, act, sfx, badge, guide, money} = ctx, find = () => getState()?.exhibitions.find(e => e.id === id);
  if (find()?.state === 'preview') act({type: 'exhibit.back', id});
  const saved = find(); if (!saved || saved.state !== 'draft') { ctx.toast('この展示は、いま変えられません。'); return Promise.resolve('cancel'); }
  const inst = getState().instances.find(i => i.id === saved.placements[0]?.instanceId), work = data.artworks.find(a => a.id === inst?.artId);
  return new Promise(resolve => {
    const first = structuredClone(saved); // 展示室にある額へそろえる
    if (!FRAMES.some(f => f[0] === first.placements[0].frame)) first.placements[0].frame = 'gold';
    let ex = structuredClone(first), tab = 0, result = 'cancel', frame = 0, armed = false;
    const show = () => { frame ||= requestAnimationFrame(() => { frame = 0; onPreview(structuredClone(ex)); }); };
    // 変えたら少し待って下書きへ。急に窓を閉じても残る
    let timer = 0; const keep = () => { if (!timer) return; clearTimeout(timer); timer = 0; if (find()?.state === 'draft') save(); }, later = () => { clearTimeout(timer); timer = setTimeout(keep, 500); };
    const onHide = () => keep(); addEventListener('pagehide', onHide); document.addEventListener('visibilitychange', onHide);
    const set = p => { ex = {...ex, ...p}; armed = false; show(); status(); later(); };
    const place = p => set({placements: [{...ex.placements[0], ...p}]});

    const choice = (label, list, get, put, swatch) => { const row = h('div.opts', {role: 'group', 'aria-label': label}); const draw = () => [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', String(get() === list[i][0])));
      fill(row, list.map(([v, l]) => h('button.opt' + (swatch ? '.opt-swatch' : ''), {onclick: () => { put(v); sfx('ui.tap'); draw(); }}, swatch && h('i', {style: {background: v}}), h('span', {text: l})))); draw(); return h('div.field', {}, h('h3', {text: label}), row); };
    const slider = (label, [min, max, step], get, put, fmt, ends) => { const out = h('output', {text: fmt(get())}), input = h('input', {type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label}); input.value = String(get()); input.setAttribute('aria-valuetext', fmt(get()));
      input.addEventListener('input', () => { put(+input.value); out.textContent = fmt(+input.value); input.setAttribute('aria-valuetext', out.textContent); });
      return h('label.slide', {}, h('span.slide-top', {}, h('b', {text: label}), out), h('span.slide-row', {}, input), ends && h('span.slide-ends', {}, h('small', {text: ends[0]}), h('small', {text: ends[1]}))); };
    const titles = [...new Set([first.title, `${titleOf(work)}と、しずかな午後`, work?.hue && work.hue !== '不明' ? `${work.hue}に会いにいく` : '色に会いにいく', '小さな一枚展', '模写にまなぶ一枚展'])].filter(t => ex.kind === 'study' || !t.includes('模写'));
    const TABS = [
      ['題', () => { const input = h('input', {type: 'text', maxlength: '40', 'aria-label': '展示の題名'}); input.value = ex.title; input.addEventListener('input', () => set({title: input.value}));
        return [h('div.field', {}, h('h3', {text: '題名'}), input, button('ほかの題名', () => { input.value = titles[(titles.indexOf(input.value) + 1) % titles.length]; sfx('ui.page'); set({title: input.value}); }, {kind: 'small', ic: 'next'})),
          choice('主題', THEMES.map(t => [t, t]), () => ex.theme, v => set({theme: v}))]; }],
      ['壁と床', () => [choice('壁の色', WALLS, () => ex.wallColor, v => set({wallColor: v}), true), choice('床', FLOORS, () => ex.floor, v => set({floor: v}))]],
      ['額', () => [choice('額ぶち', FRAMES, () => ex.placements[0].frame, v => place({frame: v})), slider('掛ける高さ（絵の中心）', [1, 2.4, .05], () => ex.placements[0].y, y => place({y}), v => `${Math.round(v * 100)} cm`, ['低く', '高く'])]],
      ['光', () => [slider('光の角度', [12, 60, 2], () => ex.light.angle, v => set({light: {...ex.light, angle: v}}), v => `${v}°・${v < 22 ? '真上から' : v < 42 ? 'ななめ上から' : '手前から'}`, ['真上から', '手前から']),
        slider('光の色', [2700, 6500, 100], () => ex.light.temperature, v => set({light: {...ex.light, temperature: v}}), v => `${v} K・${v < 3600 ? '夕あかり' : v < 5000 ? 'やわらかい白' : '昼の光'}`, ['あたたかい', 'すずしい']),
        slider('光の強さ', [.3, 1.8, .1], () => ex.light.intensity, v => set({light: {...ex.light, intensity: v}}), v => `${Math.round(v * 100)}%`, ['ひかえめ', '明るく'])]],
      ['札と音', () => { const note = h('input', {type: 'text', maxlength: '80', 'aria-label': '札の文', placeholder: '札にそえる一文'}), card = h('div.wall-label'); note.value = noteOf(ex);
        const lines = [work?.hitokoto, ...(work?.highlights ?? []).map(p => p.title)].filter(Boolean).map(t => String(t).slice(0, 60)), cues = (data.cues ?? []).filter(c => !/^(hour\.|title$)/.test(c.id)).slice(0, 6).map(c => [c.id, c.title]);
        const paint = () => fill(card, h('b', {text: ex.kind === 'study' ? '模写研究' : '真作'}), h('strong', {text: titleOf(work)}), h('span', {text: `${artistOf(work)}　${work?.date?.text ?? ''}`}), noteOf(ex) && h('p', {text: noteOf(ex)}));
        note.addEventListener('input', () => { set({labels: withNote(ex, note.value)}); paint(); }); paint();
        return [h('div.field', {}, h('h3', {text: '壁の札'}), card, note, button('文をえらぶ', () => { note.value = lines[(lines.indexOf(note.value) + 1) % lines.length] ?? ''; sfx('ui.page'); set({labels: withNote(ex, note.value)}); paint(); }, {kind: 'small', ic: 'next'})),
          choice('音楽', [[null, '館におまかせ'], ...cues], () => ex.music, v => set({music: v})), choice('入場料', FEES.map(f => [f, f ? `${money(f)} P` : '無料']), () => ex.fee, v => set({fee: v}))]; }]];
    const body = h('div.side-body.scroll'), btns = TABS.map(([l], i) => h('button.tab', {role: 'tab', onclick: () => { sfx('ui.page'); go(i); }}, h('span', {text: l})));
    const warn = h('div.warns', {role: 'status'}), err = h('p.notice.bad', {role: 'alert', hidden: true}, icon('warn'), h('span'));
    const fail = t => { err.hidden = false; err.lastChild.textContent = t; };
    const revert = button('はじめに戻す', () => { ex = structuredClone(first); sfx('paper'); show(); later(); go(tab); shell.focus(revert); }, {ic: 'undo'});
    const open = button('この展示をひらく', opening, {kind: 'primary'});
    function status() { const w = planWarnings(ex, work); err.hidden = true; fill(warn, w.length ? w.slice(0, 2).map(x => h('p.notice' + (x.level === 'block' ? '.bad' : ''), {}, icon('warn'), h('span', {text: x.text}))) : h('p.notice', {}, icon('check'), h('span', {text: '見やすく飾れています'})));
      open.setAttribute('aria-disabled', String(w.some(x => x.level === 'block'))); open.firstChild.textContent = armed ? 'もう一度押すと、開幕' : 'この展示をひらく'; }
    function go(i) { tab = i; btns.forEach((b, k) => b.setAttribute('aria-selected', String(k === i))); fill(body, TABS[i][1]()); body.scrollTop = 0; status(); }
    const patch = () => Object.fromEntries(EDIT.map(k => [k, ex[k]]));
    const save = () => act({type: 'exhibit.update', id, patch: patch()});
    function opening() {
      const block = planWarnings(ex, work).find(x => x.level === 'block'); if (block) return fail(block.text);
      if (getState().exhibitions.some(e => e.state === 'open')) return fail('いま別の展示がひらいています。ペルネ館長に、会期を閉じてもらいましょう。');
      if (!armed) { armed = true; status(); return; }
      clearTimeout(timer); timer = 0;
      let r = save(); if (r.ok) r = act({type: 'exhibit.preview', id}); if (!r.ok) return fail(errorText(r.error));
      r = act({type: 'exhibit.open', id}); if (!r.ok) { act({type: 'exhibit.back', id}); return fail(errorText(r.error)); }
      sfx('frame.latch'); result = 'open'; layer.close();
    }
    function leave() { clearTimeout(timer); timer = 0; const dirty = JSON.stringify(patch()) !== JSON.stringify(Object.fromEntries(EDIT.map(k => [k, first[k]]))); if (dirty) { const r = save(); ctx.toast(r.ok ? '下書きをしまいました。壁の前で、続きができます' : errorText(r.error)); } sfx('ui.page'); layer.close(); }
    const el = h('div.planner', {}, h('aside.dock', {}, h('header.dock-head', {}, h('div', {}, h('h1', {text: '小さな一枚展'}), h('p', {text: titleOf(work)})), h('span.kind' + (ex.kind === 'study' ? '.kind-study' : ''), {text: kindLabel(ex)})),
      h('div.tabs', {role: 'tablist', 'aria-label': '飾りかた'}, badge('tabPrev'), btns, badge('tabNext')), body, h('footer.dock-foot', {}, warn, err, h('div.row', {}, revert, open))),
      guide([[['tabPrev', 'tabNext'], '道具'], [['dpad'], 'えらぶ・ずらす'], [['interact'], '決める'], [['back'], '下書きにして出る']]));
    const layer = shell.open(el, {label: '一枚展の企画', back: leave, initial: () => btns[tab],
      onAction: a => { if (a === 'tabPrev' || a === 'tabNext') { go((tab + (a === 'tabNext' ? 1 : TABS.length - 1)) % TABS.length); sfx('ui.page'); shell.focus(shell.focusables(body).find(e => e.getAttribute('aria-pressed') === 'true' || e.type === 'range') ?? shell.focusables(body)[0]); return true; } return a === 'compare' || a === 'notebook'; },
      onClose: () => { keep(); removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onHide); cancelAnimationFrame(frame); resolve(result); }});
    cls(el, 'study', ex.kind === 'study'); go(0); shell.focus(btns[0]); show();
  });
}
