// 小さな画室。16×16のマスに、手持ちの顔料で描く。手は絵から離さず、色も道具も肩ボタンで替えられるようにする。
import {h, cls, fill, icon, button} from '../dom.js';
import {SIZE, paletteFor, blank, cellsFrom, packCells, linePoints, plot, flood, createDrawing, createStepper, STENCILS, stencilCells, titleIdeas, cleanTitle, TITLE_MAX, failText, createSubmitter} from './logic.js';
import {ask, say, padHeld, fromStick, creationCanvas, framed, toolButton, rumble} from './common.js';

const TOOLS = [['pen', 'ペン'], ['erase', '消しゴム'], ['fill', 'ぬりつぶし'], ['line', 'まっすぐ線']];
const DIR = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};
const storage = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
const readDraft = key => { try { const d = JSON.parse(storage()?.getItem(key) ?? 'null'); return d && /^[0-9a-f]{256}$/i.test(d.cells) && Array.isArray(d.palette) && d.palette.length ? d : null; } catch { return null; } };

export function openPixelStudio(ctx, creationId) {
  const {shell, data, getState, act, sfx, badge, guide, still} = ctx, state = getState() ?? {};
  const old = creationId ? state.creations?.find(c => c.id === creationId) : null;
  if (creationId && !old) { ctx.toast('その絵は、手元にありません'); return Promise.resolve({saved: null}); }
  const KEY = `atelier.draft.${state.seed ?? 0}.${creationId ?? 'new'}`, draft = readDraft(KEY), colors = paletteFor(data.items?.items, state.items, old, draft), submit = createSubmitter(act);
  let art = createDrawing(cellsFrom(old, colors)), color = colors.findIndex((c, i) => i > 1 && c.usable), tool = 'pen', mirror = false, marks = false;
  if (color < 0) color = 1;
  let cur = {x: 7, y: 7}, hold = null, from = null, last = null, saved = null, raf = 0, keepTimer = 0, trig = {lt: false, rt: false}, lastBrush = 0, noteUntil = 0, noteTimer = 0, title = old?.title ?? null, finishing = false;
  const pops = new Map(), step = createStepper();

  return new Promise(resolve => {
    // ---- 途中の絵の控え。窓を急に閉じても残る ----
    const keep = () => { clearTimeout(keepTimer); keepTimer = 0; try { if (saved) return; if (art.dirty) storage()?.setItem(KEY, JSON.stringify({...packCells(art.cells, colors), title})); else storage()?.removeItem(KEY); } catch { /* 控えが書けなくても、保存は別にできる */ } };
    const drop = () => { clearTimeout(keepTimer); keepTimer = 0; try { storage()?.removeItem(KEY); } catch { /* 同上 */ } };
    const later = () => { keepTimer ||= setTimeout(keep, 500); };

    // ---- 絵 ----
    const cv = h('canvas', {'aria-hidden': 'true'}), g = cv.getContext('2d');
    const stage = h('div.mk-canvas', {tabindex: '0', role: 'application'}, cv), where = h('p.mk-where', {role: 'status'});
    const small = h('canvas.mk-pixels', {width: SIZE * 12, height: SIZE * 12, 'aria-hidden': 'true'}), sg = small.getContext('2d');
    const draw = () => { raf ||= requestAnimationFrame(paint); };
    function paint(now) {
      raf = 0; const w = stage.clientWidth, dpr = Math.min(3, devicePixelRatio || 1), px = Math.max(16, Math.round(w * dpr / SIZE)), full = px * SIZE; if (!w) return;
      if (cv.width !== full) cv.width = cv.height = full;
      g.fillStyle = colors[0].hex; g.fillRect(0, 0, full, full); let moving = false;
      for (let i = 0; i < 256; i++) { const c = art.cells[i], x = i % SIZE * px, y = (i / SIZE | 0) * px, at = pops.get(i); let s = 1;
        if (at !== undefined) { const t = (now - at) / 170; if (t >= 1) pops.delete(i); else { moving = true; s = t < 0 ? 0 : 1 + Math.sin(t * Math.PI) * .22 - (1 - t) * .4; } }
        if (!c || s <= 0) continue; g.fillStyle = colors[c].hex; const k = px * s, o = (px - k) / 2; g.fillRect(Math.floor(x + o), Math.floor(y + o), Math.ceil(k), Math.ceil(k)); }
      sg.imageSmoothingEnabled = false; if (!moving) { for (let i = 0; i < 256; i++) { sg.fillStyle = colors[art.cells[i]].hex; sg.fillRect(i % SIZE * 12, (i / SIZE | 0) * 12, 12, 12); } }
      // ます目。4マスごとと中央を濃くして、位置をつかみやすくする
      for (let i = 1; i < SIZE; i++) { g.fillStyle = i === 8 ? 'rgba(60,40,32,.5)' : i % 4 ? 'rgba(60,40,32,.13)' : 'rgba(60,40,32,.27)'; const t = Math.max(1, Math.round((i === 8 ? 2 : 1) * dpr)); g.fillRect(i * px - (t >> 1), 0, t, full); g.fillRect(0, i * px - (t >> 1), full, t); }
      if (marks) { g.font = `600 ${Math.round(px * .46)}px "Hiragino Maru Gothic ProN",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 256; i++) if (art.cells[i]) { const x = (i % SIZE + .5) * px, y = ((i / SIZE | 0) + .54) * px; g.lineWidth = px * .12; g.strokeStyle = 'rgba(255,253,246,.9)'; g.strokeText(colors[art.cells[i]].mark, x, y); g.fillStyle = '#2b2433'; g.fillText(colors[art.cells[i]].mark, x, y); } }
      if (mirror) { g.save(); g.setLineDash([px * .22, px * .16]); g.lineWidth = 3 * dpr; g.strokeStyle = '#a63f33'; g.beginPath(); g.moveTo(full / 2, 0); g.lineTo(full / 2, full); g.stroke(); g.restore(); }
      if (from) { g.globalAlpha = .62; g.fillStyle = colors[ink()].hex; for (const [x, y] of linePoints(from.x, from.y, cur.x, cur.y)) for (const X of mirror ? [x, SIZE - 1 - x] : [x]) g.fillRect(X * px, y * px, px, px); g.globalAlpha = 1; }
      if (mirror) cursor(SIZE - 1 - cur.x, cur.y, px, dpr, true); cursor(cur.x, cur.y, px, dpr, false);
      if (moving) draw();
    }
    // カーソルは白と紺の二重線。中の丸が、いま置かれる色
    function cursor(x, y, px, dpr, ghost) {
      const X = x * px, Y = y * px, box = (o, w, c) => { g.lineWidth = w * dpr; g.strokeStyle = c; g.strokeRect(X - o * dpr, Y - o * dpr, px + 2 * o * dpr, px + 2 * o * dpr); };
      g.save(); if (ghost) g.setLineDash([px * .2, px * .14]); box(3.5, 7, '#fff'); box(3.5, 3.5, '#e4570b'); g.restore(); if (ghost) return;
      g.beginPath(); g.arc(X + px / 2, Y + px / 2, px * .2, 0, 7); g.fillStyle = colors[ink()].hex; g.fill(); g.lineWidth = 2 * dpr; g.strokeStyle = '#fff'; g.stroke(); g.beginPath(); g.arc(X + px / 2, Y + px / 2, px * .2 + 1.8 * dpr, 0, 7); g.lineWidth = 1.6 * dpr; g.strokeStyle = '#2b2433'; g.stroke();
    }
    const ink = () => tool === 'erase' ? 0 : color;
    function pop(list, spread = 0) { if (!still()) { const t = performance.now(); list.forEach((i, n) => pops.set(i, t + Math.min(420, n * spread))); } }
    const brush = () => { const t = performance.now(); if (t - lastBrush > 110) { lastBrush = t; sfx('brush'); } };
    function dab(points) { const hit = plot(art.cells, points, ink(), mirror); if (hit.length) { pop(hit); brush(); } changed(); }
    function changed() { if (art.dirty) later(); else drop(); status(); draw(); }
    // 知らせは絵に重ねず、上の帯に出す
    const toast = text => { noteUntil = performance.now() + 2200 + text.length * 50; fill(where, h('b.mk-note', {text})); clearTimeout(noteTimer); noteTimer = setTimeout(() => { noteUntil = 0; status(); }, noteUntil - performance.now()); };
    function status() {
      const c = colors[art.cells[cur.y * SIZE + cur.x]], t = TOOLS.find(x => x[0] === tool)[1];
      if (performance.now() >= noteUntil) fill(where, h('b', {text: from ? '線の終わりをえらぶ' : t}), h('span', {text: `よこ ${cur.x + 1}・たて ${cur.y + 1}　このマスは「${c.name}」`}));
      stage.setAttribute('aria-label', `絵。よこ${cur.x + 1}、たて${cur.y + 1}、${c.name}。道具は${t}、色は${colors[color].name}`);
      undoB.setAttribute('aria-disabled', String(!art.canUndo)); redoB.setAttribute('aria-disabled', String(!art.canRedo));
    }

    // ---- 筆を下ろす・動かす・上げる ----
    function down(by) {
      if (hold) return;
      if (tool === 'fill') { const hit = art.edit(c => flood(c, cur.x, cur.y, color, mirror)); if (hit.length) { pop(hit, 4); sfx('brush'); } return changed(); }
      if (tool === 'line') { if (from) return finishLine(); from = {...cur}; hold = {by}; sfx('ui.tap'); return changed(); }
      hold = {by}; last = {...cur}; art.begin(); dab([[cur.x, cur.y]]);
    }
    function up() {
      if (!hold) return; hold = null;
      if (tool === 'line') { if (from && (from.x !== cur.x || from.y !== cur.y)) finishLine(); return; }
      art.end(); changed();
    }
    function finishLine() { const pts = linePoints(from.x, from.y, cur.x, cur.y), hit = art.edit(c => plot(c, pts, color, mirror)); from = null; hold = null; pop(hit, 12); sfx('brush'); changed(); }
    function go(x, y) {
      x = Math.min(SIZE - 1, Math.max(0, x)); y = Math.min(SIZE - 1, Math.max(0, y)); if (x === cur.x && y === cur.y) return; cur = {x, y};
      if (hold && last && art.stroking) { dab(linePoints(last.x, last.y, x, y)); last = {...cur}; } else { status(); draw(); }
    }
    const lift = () => { if (hold) up(); };
    function rewind(back) { lift(); from = null; const before = art.cells.slice(), ok = back ? art.undo() : art.redo(); if (!ok) return toast(back ? 'ここが、はじめです' : 'これより先はありません'); const hit = []; before.forEach((v, i) => { if (v !== art.cells[i]) hit.push(i); }); pop(hit, 2); sfx('paper'); changed(); }

    // ---- 色と道具 ----
    const chips = colors.map((c, i) => h('button.mk-ink', {'aria-pressed': 'false', disabled: !c.usable, 'aria-label': c.usable ? c.name : `${c.name}、いまは持っていません`, onclick: () => { setColor(i); toStage(); }},
      h('i.mk-swatch.mk-pat-' + c.pattern, {style: {'--c': c.hex}}, h('b', {text: c.mark})), h('span', {}, c.name, !c.usable && h('small', {text: '手持ちなし'}))));
    const toolBtns = TOOLS.map(([id, label]) => toolButton(label, id, () => { setTool(id); toStage(); }, {'aria-pressed': 'false'}));
    function setColor(i) { lift(); color = i; if (tool === 'erase') setTool('pen'); sfx('ui.tap'); chips.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); chips[i].scrollIntoView({block: 'nearest'}); status(); draw(); }
    function nextColor(way) { let i = color; do i = (i + way + colors.length) % colors.length; while (!colors[i].usable); setColor(i); }
    function setTool(id) { lift(); from = null; tool = id; sfx('ui.tap'); toolBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(TOOLS[k][0] === id))); status(); draw(); }
    const toStage = () => shell.focus(stage);
    const toggle = (label, ic, get, set) => { const b = toolButton(label, ic, () => { set(!get()); b.setAttribute('aria-pressed', String(get())); sfx('ui.tap'); draw(); }, {'aria-pressed': 'false'}); return b; };
    const mirrorB = toggle('左右おなじ', 'mirror', () => mirror, v => { lift(); mirror = v; }), markB = toggle('色の字', 'mark', () => marks, v => { marks = v; });
    const undoB = button('もどす', () => rewind(true), {kind: 'small', ic: 'undo', key: badge('zoomOut')}), redoB = button('やりなおす', () => rewind(false), {kind: 'small', key: badge('zoomIn')});
    const clearB = toolButton('まっしろに', 'clear', () => { if (art.empty) return toast('もう、まっしろです'); from = null; const hit = []; art.cells.forEach((c, i) => c && hit.push(i)); art.replace(blank()); pop(hit, 1); sfx('paper'); changed(); toast('まっしろにしました。「もどす」で元にもどせます'); });
    const stencilB = toolButton('下がき', 'stencil', pickStencil), doneB = button(old ? '直して、しまう' : 'しあげる', () => finish(), {kind: 'primary'});
    let stageAt = null;

    function pickStencil() {
      const cards = STENCILS.map(s => { const cells = stencilCells(s, colors); return h('button.mk-stencil', {onclick: () => { from = null; const hit = [...Array(256).keys()].filter(i => art.cells[i] !== cells[i]); art.replace(cells); pop(hit, 1.5); sfx('paper'); l.close(); toStage(); changed(); toast('下がきを置きました。すきな色に変えてみましょう'); }}, creationCanvas({...packCells(cells, colors)}, 7), h('span', {text: s.name})); });
      const l = shell.open(h('div.veil', {}, h('div.wrapped.mk-pick', {}, h('h2', {text: '下がきをえらぶ'}), h('p.quiet', {text: 'いまの絵と入れかわります。「もどす」で、いつでも元にもどせます。'}), h('div.mk-stencils', {}, cards), button('やめる', () => l.close(), {kind: 'small', key: badge('back')})), guide([[['dpad'], 'えらぶ'], [['interact'], '決める'], [['back'], 'やめる']])),
        {label: '下がきをえらぶ', initial: () => cards[0], back: () => l.close(), onAction: a => !(a in DIR) && a !== 'interact' && a !== 'back'});
      sfx('paper');
    }

    // ---- 題をつけて、しまう ----
    function finish() {
      lift(); from = null; if (art.empty) { toast('まだ、まっしろです。ひと筆だけでも描いてみましょう'); return toStage(); }
      keep(); let page = 0, picked = title; const pack = packCells(art.cells, colors), msg = h('div'), chipsEl = h('div.mk-titles', {role: 'group', 'aria-label': '題の案'}), plate = h('span.mk-plate');
      const input = h('input', {type: 'text', maxlength: String(TITLE_MAX), 'aria-label': '自分で題を書く', placeholder: '自分で書く（書かなくてもよい）', oninput: () => { picked = input.value; show(); }});
      const show = () => { plate.textContent = cleanTitle(picked); [...chipsEl.children].forEach(b => b.setAttribute('aria-pressed', String(b.textContent === picked))); };
      const list = () => { const ideas = titleIdeas(art.cells, colors, page); if (old?.title && !page && !ideas.includes(old.title)) ideas.splice(0, 1, old.title); if (!picked) picked = ideas[0];
        fill(chipsEl, ideas.map(t => h('button.chip', {'aria-pressed': 'false', text: t, onclick: () => { picked = t; input.value = ''; sfx('ui.tap'); show(); }}))); show(); };
      const more = () => { page++; sfx('ui.page'); list(); };
      const save = button('この題で、しまう', async () => {
        title = cleanTitle(picked); const before = new Set((getState()?.creations ?? []).map(c => c.id)), r = await submit({type: 'creation.save', ...(old && {id: old.id}), title, ...pack}); if (!r) return;
        if (!r.ok) { say(msg, `${r.error?.code === 'NO_ITEMS' ? 'いまは持っていない色のマスがあります。その顔料を手に入れるか、ほかの色でぬると、しまえます。' : failText(r.error)}　絵は、ここに残っています。`, true); msg.scrollIntoView({block: 'nearest'}); return; }
        saved = old?.id ?? r.events?.find(e => e.creationId)?.creationId ?? getState()?.creations?.find(c => !before.has(c.id))?.id ?? r.events?.find(e => /^creation/.test(e.type) && e.id)?.id ?? null;
        drop(); finishing = true; sfx('stamp'); rumble(ctx, .35, 120); sheet.close();
        await ask(ctx, {title: `『${title}』`, lines: ['絵ができました。かばんに、しまってあります。'], picture: framed(creationCanvas(pack, 14)), choices: [{id: 'ok', label: '画室を出る', kind: 'primary'}]}); layer.close();
      }, {kind: 'primary'});
      const el = h('div.veil', {}, h('div.wrapped.mk-finish', {}, h('div.mk-finish-art', {}, h('div.mk-framed', {}, h('div.mk-frame', {}, creationCanvas(pack, 18)), plate)),
        h('div.mk-finish-side', {}, h('h2', {text: '題をつける'}), chipsEl, button('ほかの題', more, {kind: 'small', ic: 'next', key: badge('compare')}), input, msg, save, button('もうすこし描く', () => sheet.close(), {key: badge('back')}))), guide([[['dpad'], 'えらぶ'], [['interact'], '決める'], [['compare'], 'ほかの題'], [['back'], '絵にもどる']]));
      const sheet = shell.open(el, {label: '題をつける', initial: () => chipsEl.children[0] ?? save, back: () => sheet.close(), onAction: (a, c) => { if (a === 'compare') { if (!c.repeat) { more(); shell.focus(chipsEl.children[0]); } return true; } return !(a in DIR) && a !== 'interact' && a !== 'back'; }, onClose: () => { title = picked ? cleanTitle(picked) : title; if (!finishing) queueMicrotask(toStage); }});
      list(); sfx('ui.page');
    }
    async function leave() {
      lift(); if (from) { from = null; return changed(); }
      if (!art.dirty) { drop(); sfx('ui.page'); return layer.close(); }
      keep(); const c = await ask(ctx, {title: '描きかけの絵があります', lines: ['このまま出ても、控えは残しておけます。'], back: 'stay', choices: [{id: 'stay', label: '絵にもどる', kind: 'primary'}, {id: 'finish', label: '題をつけて、しまう'}, {id: 'later', label: '控えを残して出る'}, {id: 'toss', label: 'この絵を捨てて出る'}]});
      if (c === 'finish') return finish(); if (c === 'later') { keep(); ctx.toast('控えを残しました。次に来たとき、続きが描けます'); return layer.close(); }
      if (c === 'toss') { finishing = true; art = createDrawing(art.cells); drop(); return layer.close(); } toStage();
    }

    // ---- 組み立て ----
    const pal = h('aside.mk-inks', {'aria-label': '顔料'}, h('div.mk-inks-head', {}, badge('tabPrev'), h('b', {text: '顔料'}), badge('tabNext')), h('div.mk-ink-list.scroll', {}, chips), colors.filter(c => c.id && c.usable).length < 3 && h('p.quiet', {text: '工房で顔料を作ると、色がふえます'}));
    const side = h('aside.side.mk-desk', {}, h('div.mk-wall', {}, framed(small, old?.title ?? null)), h('div.mk-desk-body.scroll', {}, h('div.mk-tools-head', {}, h('b', {text: '道具'}), badge('compare')), h('div.mk-grid', {}, toolBtns), h('div.mk-grid.mk-extras', {}, mirrorB, markB, stencilB, clearB), h('div.mk-grid', {}, undoB, redoB)), h('div.mk-desk-foot', {}, doneB));
    const el = h('div.screen.mk-studio', {}, h('div.velvet'), h('header.bar-top', {}, h('h1', {text: '小さな画室'}), where, h('span.grow'), button('出る', leave, {kind: 'ghost', key: badge('back')})),
      h('div.mk-bench', {}, pal, h('div.mk-canvas-wrap', {}, stage), side), guide([[['reticle'], 'うごく'], [['interact'], '描く（押したまま線）'], [['tabPrev', 'tabNext'], '色'], [['compare'], '道具'], [['zoomOut', 'zoomIn'], 'もどす・やりなおす'], [['swap'], '絵 ⇄ ボタン'], [['back'], '出る']]));
    const onUp = e => { if (hold?.by === 'key' && e.code === hold.code) up(); };
    const onBlur = () => lift(), onHide = () => { lift(); keep(); }, size = new ResizeObserver(draw);
    const onKeyZ = e => { if (!(e.ctrlKey || e.metaKey) || e.code !== 'KeyZ' || shell.top() !== layer) return; e.preventDefault(); e.stopPropagation(); rewind(!e.shiftKey); };
    addEventListener('keyup', onUp, true); addEventListener('keydown', onKeyZ, true); addEventListener('blur', onBlur); addEventListener('pagehide', onHide);

    let code = null;
    const layer = shell.open(el, {label: '小さな画室。マスをぬって絵を描きます', back: leave, initial: () => stage,
      onKey: e => { code = e.code; const n = /^Digit([1-9])$/.exec(e.code); if (n && !e.repeat) { const i = +n[1] - 1; if (colors[i]?.usable) setColor(i); return true; } return false; },
      onAction(a, c) {
        const on = c.active === stage || !c.active;
        if (a === 'tabPrev' || a === 'tabNext') { nextColor(a === 'tabNext' ? 1 : -1); return true; }
        if (a === 'zoomOut' || a === 'zoomIn') { rewind(a === 'zoomOut'); return true; }
        if (a === 'compare') { if (!c.repeat) setTool(TOOLS[(TOOLS.findIndex(t => t[0] === tool) + 1) % TOOLS.length][0]); return true; }
        if (a === 'notebook') { lift(); if (on) shell.focus(stageAt?.isConnected ? stageAt : toolBtns[0]); else { stageAt = c.active; toStage(); } return true; }
        if (a === 'menu') return true;
        if (!on) { if (a === 'back') { stageAt = c.active; toStage(); return true; } return false; }
        if (a in DIR) { if (!c.key && fromStick()) return true; go(cur.x + DIR[a][0], cur.y + DIR[a][1]); return true; }
        if (a === 'interact') { if (c.repeat) return true; if (c.key) { down('key'); if (hold) hold.code = code; } else { down('pad'); if (padHeld(0) === null) up(); } return true; }
        return false;
      },
      onAxis(a, dt, active) {
        if (hold?.by === 'pad' && padHeld(0) === false) up();
        for (const [k, back] of [['lt', true], ['rt', false]]) { const now = a[k] > (trig[k] ? .3 : .55); if (now && !trig[k]) rewind(back); trig[k] = now; }
        if (active && active !== stage) return false;
        const s = step(a.lx, a.ly, dt); if (s) go(cur.x + s.dx, cur.y + s.dy); return true;
      },
      onClose() { removeEventListener('keyup', onUp, true); removeEventListener('keydown', onKeyZ, true); removeEventListener('blur', onBlur); removeEventListener('pagehide', onHide); size.disconnect(); cancelAnimationFrame(raf); if (!finishing && !saved) keep(); clearTimeout(keepTimer); clearTimeout(noteTimer); resolve({saved}); }});

    // ---- マウス ----
    const at = e => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * SIZE), Math.floor((e.clientY - r.top) / r.height * SIZE)]; };
    let restore = null;
    stage.addEventListener('pointerdown', e => { if (e.button !== 0 && e.button !== 2) return; e.preventDefault(); toStage(); lift(); stage.setPointerCapture(e.pointerId); if (e.button === 2 && tool !== 'erase') { restore = tool; setTool('erase'); } const [x, y] = at(e); go(x, y); down('mouse'); });
    stage.addEventListener('pointermove', e => { if (e.pointerType === 'touch' && !hold) return; for (const p of hold ? e.getCoalescedEvents?.() ?? [e] : [e]) go(...at(p)); });
    const end = () => { if (hold?.by === 'mouse') up(); if (restore) { const t = restore; restore = null; setTool(t); } };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end); stage.addEventListener('contextmenu', e => e.preventDefault());

    chips[color].setAttribute('aria-pressed', 'true'); toolBtns[0].setAttribute('aria-pressed', 'true'); size.observe(stage); status(); draw();
    if (draft) ask(ctx, {title: '途中の絵が残っています', lines: ['続きから描きますか。'], back: 'go', picture: framed(creationCanvas(draft, 10)), choices: [{id: 'go', label: '続きから描く', kind: 'primary'}, {id: 'new', label: old ? '控えを捨てて、元の絵から' : '控えを捨てて、新しく描く'}]}).then(c => {
      if (c === 'new') drop(); else { art.replace(cellsFrom(draft, colors)); title = draft.title ?? title; changed(); } toStage(); });
  });
}
