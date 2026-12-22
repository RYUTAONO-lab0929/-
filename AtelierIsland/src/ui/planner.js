// 展示の企画。小さな一枚展と、大美術館の2〜5点の企画展。右に道具、左は本物の展示室。変えるたびに onPreview で壁に反映する。
import {h, cls, fill, icon, button} from './dom.js';
import {titleOf, artistOf} from './catalogue.js';
import {THEMES, WALLS, FLOORS, FRAMES, FEES, kindLabel, noteOf, withNote, planWarnings, errorText} from './rules.js';
import {ROOM, ROLE_TEXT, SPACING, roleOf, labelNote, labelWith, seatWorks, museumWarnings, exhibitable} from './book.js';
import {openExhibitPicker} from './boards.js';
import {thumb} from './thumbs.js';
const EDIT = ['theme', 'title', 'placements', 'labels', 'wallColor', 'floor', 'light', 'music', 'fee'];

export function openPlanner(ctx, id, {onPreview = () => {}} = {}) {
  const {shell, data, getState, act, sfx, badge, guide, money} = ctx, find = () => getState()?.exhibitions.find(e => e.id === id);
  if (find()?.state === 'preview') act({type: 'exhibit.back', id});
  const saved = find(); if (!saved || saved.state !== 'draft') { ctx.toast('この展示は、いま変えられません。'); return Promise.resolve('cancel'); }
  const many = saved.room === 'museum', workOf = iid => data.artworks.find(a => a.id === getState().instances.find(i => i.id === iid)?.artId), work = workOf(saved.placements[0]?.instanceId);
  return new Promise(resolve => {
    // 企画展の札は labels[i] が i 番目の作品のもの。編集中だけ、作品ごとの note に分けて持つ
    const altered = iid => getState().appraisals[iid]?.truth === 'altered', inward = e => many ? {...e, placements: e.placements.map((p, i) => ({...p, note: labelNote(e.labels?.[i])}))} : e;
    const out = e => many ? {...e, labels: e.placements.map(p => labelWith(altered(p.instanceId), p.note)), placements: e.placements.map(({note, ...p}) => p)} : e;
    const first = inward(structuredClone(saved)); // 展示室にある額へそろえる
    first.placements.forEach(p => { if (!FRAMES.some(f => f[0] === p.frame)) p.frame = 'gold'; });
    // 作りたての企画展は、同じ所に重なっていることがあるので、最初に並べる
    if (many && new Set(first.placements.map(p => p.x)).size < first.placements.length) first.placements = seatWorks(first, first.placements.map(p => p.instanceId), workOf);
    let ex = structuredClone(first), sel = 0, spacing = null, tab = 0, result = 'cancel', frame = 0, armed = false;
    const show = () => { frame ||= requestAnimationFrame(() => { frame = 0; onPreview(structuredClone(out(ex))); }); };
    // 変えたら少し待って下書きへ。急に窓を閉じても残る
    let timer = 0; const keep = () => { if (!timer) return; clearTimeout(timer); timer = 0; if (find()?.state === 'draft') save(); }, later = () => { clearTimeout(timer); timer = setTimeout(keep, 500); };
    const onHide = () => keep(); addEventListener('pagehide', onHide); document.addEventListener('visibilitychange', onHide);
    const set = p => { ex = {...ex, ...p}; armed = false; show(); status(); later(); };
    const place = p => set({placements: ex.placements.map((q, i) => i === sel ? {...q, ...p} : q)}), at = () => ex.placements[sel];
    const works = () => ex.placements.map(p => workOf(p.instanceId)), noteNow = () => many ? at()?.note ?? '' : noteOf(ex), warnings = () => many ? museumWarnings(ex, works()) : planWarnings(ex, work);
    const seat = (ids, gap = spacing ?? 'even') => { sel = Math.min(sel, Math.max(0, ids.length - 1)); set({placements: seatWorks(ex, ids, workOf, gap)}); };

    // 作品の顔ぶれが変わる時は、いまの設定のまま新しい下書きへ移す（core は、ひとつの下書きの作品を入れ替えない）
    function recast(ids) {
      const now = ex.placements.map(p => p.instanceId); if (ids.length !== now.length || ids.some(x => !now.includes(x))) {
        const r = act({type: 'exhibit.create', instanceIds: ids, room: 'museum'}); if (!r.ok) { ctx.toast(errorText(r.error)); return false; }
        const old = id; id = r.events?.find(e => e.type === 'exhibit.created')?.id ?? getState().exhibitions.at(-1).id; act({type: 'exhibit.discard', id: old}); const {kind} = find(); ex = {...ex, id, kind}; first.placements = seatWorks(first, ids, workOf); cls(el, 'study', kind === 'study'); kindEl.textContent = kindLabel(ex); cls(kindEl, 'kind-study', kind === 'study');
      }
      seat(ids); return true;
    }
    const choice = (label, list, get, put, swatch) => { const row = h('div.opts', {role: 'group', 'aria-label': label}); const draw = () => [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', String(get() === list[i][0])));
      fill(row, list.map(([v, l]) => h('button.opt' + (swatch ? '.opt-swatch' : ''), {onclick: () => { put(v); sfx('ui.tap'); draw(); }}, swatch && h('i', {style: {background: v}}), h('span', {text: l})))); draw(); return h('div.field', {}, h('h3', {text: label}), row); };
    const slider = (label, [min, max, step], get, put, fmt, ends) => { const out = h('output', {text: fmt(get())}), input = h('input', {type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label}); input.value = String(get()); input.setAttribute('aria-valuetext', fmt(get()));
      input.addEventListener('input', () => { put(+input.value); out.textContent = fmt(+input.value); input.setAttribute('aria-valuetext', out.textContent); });
      return h('label.slide', {}, h('span.slide-top', {}, h('b', {text: label}), out), h('span.slide-row', {}, input), ends && h('span.slide-ends', {}, h('small', {text: ends[0]}), h('small', {text: ends[1]}))); };
    const titles = many ? [...new Set([first.title, '色をめぐる旅', '光と水のあいだ', 'まなざしの部屋', '島のみんなの企画展', '遠い窓、近い窓'])] : [...new Set([first.title, `${titleOf(work)}と、しずかな午後`, work?.hue && work.hue !== '不明' ? `${work.hue}に会いにいく` : '色に会いにいく', '小さな一枚展', '模写にまなぶ一枚展'])].filter(t => ex.kind === 'study' || !t.includes('模写'));
    // 企画展では、額と札を一点ずつ変える。どの作品かを、番号と役で選ぶ
    const who = redraw => { const row = h('div.opts.who', {role: 'group', 'aria-label': 'どの作品'}); const draw = () => [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === sel)));
      fill(row, ex.placements.map((p, i) => h('button.opt', {'aria-label': `${i + 1}点目、${titleOf(workOf(p.instanceId))}`, onclick: () => { sel = i; sfx('ui.tap'); redraw(); shell.focus(body.querySelectorAll('.aj-who button')[i]); }}, h('span', {text: `${i + 1} ${roleOf(i, ex.placements.length)}`})))); draw(); return [row, h('p.who-title', {text: titleOf(workOf(at()?.instanceId))})]; };
    const worksTab = () => { const ids = ex.placements.map(p => p.instanceId), n = ids.length, redo = (i, k) => { go(0); shell.focus(body.querySelector(`[data-row="${i}"] [data-do="${k}"]`) ?? shell.focusables(body)[0]); };
      const swap = (i, d) => { const j = i + d; if (j < 0 || j >= n) return; const list = [...ids]; [list[i], list[j]] = [list[j], list[i]]; seat(list); sfx('paper'); redo(j, d < 0 ? 'up' : 'down'); };
      return [h('ol.seats', {}, ids.map((iid, i) => { const w = workOf(iid), role = roleOf(i, n); return h('li.seat', {'data-row': String(i)}, h('span.row-pic', {}, thumb(w)), h('div', {}, h('p', {}, h('b.role', {text: `${i + 1} ${role}`}), h('span.mincho', {text: titleOf(w)})), h('small', {text: ROLE_TEXT[role]}),
          h('div.row', {}, button('前へ', () => swap(i, -1), {kind: 'small', 'data-do': 'up', disabled: i === 0, 'aria-label': `${titleOf(w)}を前へ`}), button('後へ', () => swap(i, 1), {kind: 'small', 'data-do': 'down', disabled: i === n - 1, 'aria-label': `${titleOf(w)}を後へ`}), button('外す', () => { if (!recast(ids.filter(x => x !== iid))) return; sfx('paper'); redo(Math.max(0, i - 1), 'cut'); }, {kind: 'small', 'data-do': 'cut', disabled: n <= ROOM.museum.min, 'aria-label': `${titleOf(w)}を外す`})))); })),
        button('作品をえらびなおす', () => { sfx('ui.page'); openExhibitPicker(ctx, {room: 'museum', min: ROOM.museum.min, max: ROOM.museum.max, selected: ids, list: () => { const free = exhibitable(getState(), 'museum'), mine = getState().instances.filter(x => ids.includes(x.id)); return [...mine, ...free.filter(f => !mine.some(m => m.id === f.id || m.artId === f.artId))]; }}).then(p => { if (p && !layer.closed && recast(p)) { go(0); shell.focus(shell.focusables(body).at(-1)); } }); }, {kind: 'small', ic: 'plus'}),
        choice('壁の間隔', SPACING, () => spacing, v => { spacing = v; seat(ex.placements.map(p => p.instanceId), v); })]; };
    const TABS = [
      ...(many ? [['作品', worksTab]] : []),
      ['題', () => { const input = h('input', {type: 'text', maxlength: '40', 'aria-label': '展示の題名'}); input.value = ex.title; input.addEventListener('input', () => set({title: input.value}));
        return [h('div.field', {}, h('h3', {text: '題名'}), input, button('ほかの題名', () => { input.value = titles[(titles.indexOf(input.value) + 1) % titles.length]; sfx('ui.page'); set({title: input.value}); }, {kind: 'small', ic: 'next'})),
          choice('主題', THEMES.map(t => [t, t]), () => ex.theme, v => set({theme: v}))]; }],
      ['壁と床', () => [choice('壁の色', WALLS, () => ex.wallColor, v => set({wallColor: v}), true), choice('床', FLOORS, () => ex.floor, v => set({floor: v}))]],
      ['額', function frameTab() { return [many && who(() => fill(body, frameTab())), choice('額ぶち', FRAMES, () => at().frame, v => place({frame: v})), many && slider('壁の左右の位置', [1, 19, .1], () => at().x, x => place({x: Math.round(x * 10) / 10}), v => `左から ${v.toFixed(1)} m`, ['左', '右']), slider('掛ける高さ（絵の中心）', [1, 2.4, .05], () => at().y, y => place({y}), v => `${Math.round(v * 100)} cm`, ['低く', '高く'])]; }],
      ['光', () => [slider('光の角度', [12, 60, 2], () => ex.light.angle, v => set({light: {...ex.light, angle: v}}), v => `${v}°・${v < 22 ? '真上から' : v < 42 ? 'ななめ上から' : '手前から'}`, ['真上から', '手前から']),
        slider('光の色', [2700, 6500, 100], () => ex.light.temperature, v => set({light: {...ex.light, temperature: v}}), v => `${v} K・${v < 3600 ? '夕あかり' : v < 5000 ? 'やわらかい白' : '昼の光'}`, ['あたたかい', 'すずしい']),
        slider('光の強さ', [.3, 1.8, .1], () => ex.light.intensity, v => set({light: {...ex.light, intensity: v}}), v => `${Math.round(v * 100)}%`, ['ひかえめ', '明るく'])]],
      ['札と音', function labelTab() { const work = workOf(at()?.instanceId), putNote = v => many ? place({note: v.trim()}) : set({labels: withNote(ex, v)}), kind = () => many ? (getState().appraisals[at()?.instanceId]?.truth === 'altered' ? '模写研究' : getState().instances.find(i => i.id === at()?.instanceId)?.owner === 'loan' ? '借用作品' : '真作') : ex.kind === 'study' ? '模写研究' : '真作'; const note = h('input', {type: 'text', maxlength: '80', 'aria-label': '札の文', placeholder: '札にそえる一文'}), card = h('div.wall-label'); note.value = noteNow();
        const lines = [work?.hitokoto, ...(work?.highlights ?? []).map(p => p.title)].filter(Boolean).map(t => String(t).slice(0, 60)), cues = (data.cues ?? []).filter(c => !/^(hour\.|title$)/.test(c.id)).slice(0, 6).map(c => [c.id, c.title]);
        const paint = () => fill(card, h('b', {text: kind()}), h('strong', {text: titleOf(work)}), h('span', {text: `${artistOf(work)}　${work?.date?.text ?? ''}`}), noteNow() && h('p', {text: noteNow()}));
        note.addEventListener('input', () => { putNote(note.value); paint(); }); paint();
        return [many && who(() => fill(body, labelTab())), h('div.field', {}, h('h3', {text: '壁の札'}), card, note, button('文をえらぶ', () => { note.value = lines[(lines.indexOf(note.value) + 1) % lines.length] ?? ''; sfx('ui.page'); putNote(note.value); paint(); }, {kind: 'small', ic: 'next'})),
          choice('音楽', [[null, '館におまかせ'], ...cues], () => ex.music, v => set({music: v})), choice('入場料', FEES.map(f => [f, f ? `${money(f)} P` : '無料']), () => ex.fee, v => set({fee: v}))]; }]];
    const kindEl = h('span.kind' + (ex.kind === 'study' ? '.kind-study' : ''), {text: kindLabel(ex)}), sub = h('p'), body = h('div.side-body.scroll'), btns = TABS.map(([l], i) => h('button.tab', {role: 'tab', onclick: () => { sfx('ui.page'); go(i); }}, h('span', {text: l})));
    const warn = h('div.warns', {role: 'status'}), err = h('p.notice.bad', {role: 'alert', hidden: true}, icon('warn'), h('span'));
    const fail = t => { err.hidden = false; err.lastChild.textContent = t; };
    const revert = button('はじめに戻す', () => { ex = structuredClone(first); sel = 0; spacing = null; sfx('paper'); show(); later(); go(tab); shell.focus(revert); }, {ic: 'undo'});
    const open = button('この展示をひらく', opening, {kind: 'primary'});
    function status() { const w = warnings(); err.hidden = true; fill(warn, w.length ? w.slice(0, many ? 3 : 2).map(x => h('p.notice' + (x.level === 'block' ? '.bad' : ''), {}, icon('warn'), h('span', {text: x.text}))) : h('p.notice', {}, icon('check'), h('span', {text: '見やすく飾れています'})));
      open.setAttribute('aria-disabled', String(w.some(x => x.level === 'block'))); open.firstChild.textContent = armed ? 'もう一度押すと、開幕' : 'この展示をひらく'; }
    function go(i) { tab = i; btns.forEach((b, k) => b.setAttribute('aria-selected', String(k === i))); fill(body, TABS[i][1]()); sub.textContent = many ? `${ex.placements.length}点・${titleOf(works()[0])}から` : titleOf(work); body.scrollTop = 0; status(); }
    const patch = (e = ex) => { const o = out(e); return Object.fromEntries(EDIT.map(k => [k, o[k]])); };
    const save = () => act({type: 'exhibit.update', id, patch: patch()});
    function opening() {
      const block = warnings().find(x => x.level === 'block'); if (block) return fail(block.text);
      if (getState().exhibitions.some(e => e.state === 'open' && (e.room ?? 'gallery') === (saved.room ?? 'gallery'))) return fail('いま別の展示がひらいています。ペルネ館長に話すか、手帳の「記録」で会期を閉じましょう。');
      if (!armed) { armed = true; status(); return; }
      clearTimeout(timer); timer = 0;
      let r = save(); if (r.ok) r = act({type: 'exhibit.preview', id}); if (!r.ok) return fail(errorText(r.error));
      r = act({type: 'exhibit.open', id}); if (!r.ok) { act({type: 'exhibit.back', id}); return fail(errorText(r.error)); }
      sfx('frame.latch'); result = 'open'; layer.close();
    }
    function leave() { clearTimeout(timer); timer = 0; const dirty = JSON.stringify(patch()) !== JSON.stringify(patch(first)); if (dirty) { const r = save(); ctx.toast(r.ok ? '下書きをしまいました。壁の前で、続きができます' : errorText(r.error)); } sfx('ui.page'); layer.close(); }
    const el = h('div.planner' + (many ? '.planner-many' : ''), {}, h('aside.dock', {}, h('header.dock-head', {}, h('div', {}, h('h1', {text: many ? '大展示室の企画展' : '小さな一枚展'}), sub), kindEl),
      h('div.tabs', {role: 'tablist', 'aria-label': '飾りかた'}, badge('tabPrev'), btns, badge('tabNext')), body, h('footer.dock-foot', {}, warn, err, h('div.row', {}, revert, open))),
      guide([[['tabPrev', 'tabNext'], '道具'], [['dpad'], 'えらぶ・ずらす'], [['interact'], '決める'], [['back'], '下書きにして出る']]));
    const layer = shell.open(el, {label: many ? '企画展の準備' : '一枚展の企画', back: leave, initial: () => btns[tab],
      onAction: a => { if (a === 'tabPrev' || a === 'tabNext') { go((tab + (a === 'tabNext' ? 1 : TABS.length - 1)) % TABS.length); sfx('ui.page'); shell.focus(shell.focusables(body).find(e => e.getAttribute('aria-pressed') === 'true' || e.type === 'range') ?? shell.focusables(body)[0]); return true; } return a === 'compare' || a === 'notebook'; },
      onClose: () => { keep(); removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onHide); cancelAnimationFrame(frame); resolve(result); }});
    cls(el, 'study', ex.kind === 'study'); go(0); shell.focus(btns[0]); show();
  });
}
