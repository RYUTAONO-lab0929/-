// 手帳。いま本当にあるものだけを載せる。中身の判断は book.js、掲示板などの画面は boards.js。
import {h, cls, fill, button, icon, emblem, sprig, createImages} from './dom.js';
import {catalogue, titleOf, artistOf} from './catalogue.js';
import {nextGoal, kindLabel, noteOf, errorText} from './rules.js';
import * as B from './book.js';
import {drawMap} from './map.js';
import {paint, hueScheme, hash} from './paint.js';
import {thumb} from './thumbs.js';
import {createViewer} from './viewer.js';
import {empty, confirmButton} from './master.js';
import {openRequests} from './boards.js';
import {openChapterCard} from './chapter.js';
const {dayText} = B;
const TABS = [['story', '物語'], ['map', '地図'], ['catalogue', '図録'], ['residents', '住民'], ['items', '持ちもの'], ['requests', '依頼'], ['mail', '手紙'], ['records', '記録']], ALIAS = {exhibitions: 'records', 展示: 'records', 音盤: 'records'};
const STATE = {draft: '下書き', preview: '内覧中', open: '開催中', closed: '閉幕', settled: '閉幕・精算ずみ'}, SIGN = {ryumi: 'Ryumi', perne: 'Perne', sepio: 'Sepio', mimosa: 'Mimosa', grano: 'Grano', nocta: 'Nocta', polka: 'Polka', fuki: 'Fuki', loupe: 'Loupe', marino: 'Marino', coco: 'Coco', oribe: 'Oribe'};
export const senderName = f => B.residentName(f);

export function openNotebook(ctx, first) {
  const {shell, data, getState, sfx, badge, guide, money, act} = ctx, view = ctx.story;
  const at = k => TABS.findIndex(([id, l]) => id === k || l === k), start = typeof first === 'number' ? first : at(ALIAS[first] ?? first ?? (view()?.chapter || view()?.finished ? 'story' : 'map'));
  let tab = Math.min(TABS.length - 1, Math.max(0, start)), work = null, filter = 'all', chapter = null, token = 0;
  const page = h('div.page.scroll'), btns = TABS.map(([, l], i) => h('button.ribbon', {role: 'tab', onclick: () => { if (i !== tab || work) { sfx('ui.page'); work = null; go(i); } }}, h('span', {text: l})));

  // 物語 ---------------------------------------------------------------
  function storyPage() {
    const s = getState(), v = view(), pages = B.storyPages(s, data.story, v); if (!pages.length) return empty('物語は、これから', nextGoal(s));
    const now = pages.find(p => p.phase === 'now') ?? pages.findLast(p => p.phase === 'done'), sel = pages.find(p => p.n === chapter) ?? now, next = v?.next?.id;
    const step = t => h('li' + (t.done ? '.done' : t.id === next ? '.next' : ''), {}, h('i.tick', {}, t.done && icon('check')), h('div', {}, h('p', {}, h('b', {text: t.text}), B.progressText(t) && h('span.step-count', {text: B.progressText(t)}), h('span.sr', {text: t.done ? '（できました）' : ''})), !t.done && t.hint && (t.blocked ? h('p.hint-text', {}, icon('warn'), h('span', {text: t.hint})) : hint(t))));
    const hint = t => { const box = h('div.hint-box'), show = () => fill(box, h('p.hint-text', {}, icon('light'), h('span', {text: t.hint}))); opened.has(t.id) ? show() : box.append(button('ヒントを見る', () => { opened.add(t.id); sfx('paper'); show(); shell.focus(page.querySelector('.aj-chapter-row[aria-current=true]')); }, {kind: 'link', 'aria-label': `「${t.text}」のヒントを見る`})); return box; };
    const body = h('div.story-body', {}, h('p.chapter-no', {}, h('span', {text: sel.no}), sel.phase === 'done' && h('em', {}, icon('check'), h('span', {text: sel.day ? `${dayText(sel.day)} おわり` : 'おわり'}))), h('h2.story-title', {text: sel.title}), h('ol.steps', {}, sel.steps.map(step)),
      v?.finished && sel.n === pages.length && h('p.notice', {}, icon('check'), h('span', {text: '大芸術祭まで、おつかれさまでした。島の暮らしは、このまま続きます。'})), h('div.row', {}, button('扉の絵を見る', () => { openChapterCard(ctx, sel.n, 'intro'); }, {kind: 'small', ic: 'eye'})));
    return h('div.story', {}, h('div.chapters', {role: 'group', 'aria-label': '章の一覧'}, pages.map(p => { const kids = [h('small', {text: p.no}), h('b', {text: p.title}), h('span.chapter-mark', {}, p.phase === 'done' ? [icon('check'), h('span.sr', {text: 'おわり'})] : p.phase === 'now' ? h('em', {text: 'いま'}) : null)];
      return p.phase === 'later' ? h('div.chapter-row.later', {}, kids) : h('button.chapter-row', {'aria-current': String(p.n === sel.n), 'data-n': String(p.n), onclick: () => { chapter = p.n; sfx('ui.page'); go(0); shell.focus(page.querySelector(`[data-n="${p.n}"]`)); }}, kids); })), body);
  }
  const opened = new Set();

  // 地図 ---------------------------------------------------------------
  function mapPage() {
    const my = ++token, s = getState(), v = view(), pins = B.mapPins(s, data, v), canvas = h('canvas.map-art', {role: 'img', 'aria-label': '島の地図'}), wrap = h('div.map-wrap', {}, canvas), next = v?.next, goal = pins.find(p => p.id === 'goal');
    drawMap(canvas, s?.player).then(({width, height}) => {
      if (my !== token || !wrap.isConnected) return; const b = wrap.getBoundingClientRect(), fs = parseFloat(getComputedStyle(wrap).fontSize) * .92, side = B.placeLabels(pins, {width: b.width, height: b.height, sx: b.width / width, sy: b.height / height, font: fs});
      for (const p of pins) { const to = side[p.id], el = h(`div.map-pin.map-${p.kind}` + (to ? `.map-to-${to}` : '.map-mute'), {'data-pin': p.id}, h('i'), h('span', {text: p.label})); el.style.left = p.x / width * 100 + '%'; el.style.top = p.z / height * 100 + '%'; wrap.append(el); }
    }, e => { console.warn('地図', e); fill(wrap, h('p.quiet', {text: '地図をひらけませんでした。'})); });
    const point = (id, on) => { const el = wrap.querySelector(`[data-pin="${id}"]`); if (el) cls(el, 'hot', on); };
    const listed = pins.filter(p => p.kind === 'spot'), area = s?.player?.area ?? 'outdoor';
    return h('div.map-page', {}, wrap, h('div.map-side', {}, h('p.map-here', {}, h('i.dot-me'), h('span', {text: `いまいる所：${B.AREA_NAMES[area] ?? area}`})),
      next && h('div.map-goal', {tabindex: '0', onfocus: () => point('goal', true), onblur: () => point('goal', false)}, h('b', {}, h('i.dot-goal'), h('span', {text: 'いまの目的'})), h('p', {text: next.text}), !next.spot && h('small', {text: '場所はきまっていません。手のあいた時にどうぞ。'})),
      h('h3', {text: '行けるところ'}), h('div.map-list', {}, listed.map(p => h('button.map-row', {onfocus: () => point(p.id, true), onblur: () => point(p.id, false), onclick: () => point(p.id, true)}, h('i.dot-spot'), h('span', {text: p.label}))))));
  }

  // 図録 ---------------------------------------------------------------
  function gridPage() {
    const {list, counts, total} = B.catalogueList(getState(), data.artworks, filter);
    return [h('div.cat-bar', {}, h('p', {}, h('b', {text: `${counts.seen}`}), h('span', {text: ` / ${total}点に出会いました`})), h('div.chips', {role: 'group', 'aria-label': '図録のしぼりこみ'}, B.FILTERS.map(([f, l]) => h('button.chip', {'aria-pressed': String(f === filter), 'data-f': f, text: `${l} ${counts[f]}`, onclick: () => { filter = f; sfx('ui.tap'); go(2); shell.focus(page.querySelector(`[data-f="${f}"]`)); }})))),
      list.length ? h('div.cards', {}, list.map(({work: a, no, status: st}) => { const un = st.id === 'unseen'; return h('button.card' + (un ? '.card-unseen' : ''), {'data-id': a.id, onclick: () => { sfx('ui.page'); work = a; go(2); shell.focus(page.querySelector('.aj-work-side button')); }}, h('span.card-pic', {}, un ? h('i.wrap', {}, sprig()) : thumb(a), h('small.card-no', {text: String(no)})), h('b', {text: titleOf(a)}), h('span', {text: artistOf(a)}), h('em.st-' + st.id, {text: st.label})); })) : empty('ここに入る作品は、まだありません')];
  }
  function workPage() {
    const st = B.workStatus(getState(), work.id), s = getState(), un = st.id === 'unseen', mine = s.instances.find(i => i.artId === work.id && i.owner === 'player' && i.location === 'bag' && !i.loan && s.appraisals[i.id]?.truth === 'original');
    const part = (type, title, text, yes, sound, okText) => button(yes, () => { const l = shell.open(h('div.veil', {}, h('div.wrapped', {}, emblem(type === 'instance.donate' ? 'perne' : 'sepio'), h('h2', {text: title}), h('p', {text}), h('div.row', {}, button('やめておく', () => l.close()), button(yes, () => { const r = act({type, instanceId: mine.id}); l.close(); if (!r.ok) return ctx.toast(errorText(r.error)); sfx(sound); ctx.toast(okText); go(2); shell.focus(page.querySelector('.aj-work-side button')); }, {kind: 'primary'})))), {label: title, back: () => l.close()}); }, {kind: 'small'});
    const price = s.offers.find(o => o.instanceId === mine?.id)?.price ?? 500;
    return h('div.work-page', {}, h('div.work-side', {}, button('一覧へ', () => backToGrid(), {kind: 'small', ic: 'back'}), un ? h('div.wrap-big', {}, sprig()) : h('button.work-pic', {'aria-label': '大きく見る', onclick: () => { sfx('frame.open'); openLook(ctx, work); }}, thumb(work, `${titleOf(work)}、図録の写真`)), h('div.row', {}, !un && button('大きく見る', () => { sfx('frame.open'); openLook(ctx, work); }, {kind: 'small', ic: 'loupe'}),
      mine && part('instance.donate', 'この一枚を、館に贈りますか', '島のみんなの作品になります。贈ったあとは、手元にもどせず、売ることもできません。', '館に贈る', 'stamp', '館に贈りました'), mine && part('instance.sell', `${money(price)} P で、セピオにゆずりますか`, '手もとから離れます。図録の資料は、いつでも読めます。', 'ゆずる', 'coin', 'セピオにゆずりました')), h('em.work-state', {text: st.label})),
      h('div', {}, h('h2.work-title', {text: titleOf(work)}), h('p.work-by', {text: artistOf(work)}), un && h('p.notice', {}, icon('eye'), h('span', {text: 'セピオの船荷で出会えるのを、待っている作品です。写真は、出会ってからのお楽しみ。'})), catalogue(work)));
  }
  function backToGrid() { const id = work.id; work = null; go(2); shell.focus(page.querySelector(`[data-id="${CSS.escape(id)}"]`) ?? btns[2]); }

  // 住民 ---------------------------------------------------------------
  function residentsPage() {
    const rows = B.residentRows(getState(), data);
    return h('div.people', {}, rows.map(r => h('article.person' + (r.met ? '' : '.stranger'), {tabindex: '0', 'data-who': r.id}, h('header', {}, r.met || r.here ? emblem(r.id) : h('span.emblem.no-face', {text: '？'}), h('div', {}, h('h3', {text: r.name}), h('small', {text: r.role}))),
      r.met ? [h('p.friend', {'aria-label': `なかよし度 ${r.friendship}、${r.label}`}, h('b', {text: r.label}), h('span.pips', {}, [1, 2, 3, 4, 5].map(i => h('i' + (i <= r.level ? '.on' : '')))), h('small', {text: `なかよし度 ${r.friendship}`})), h('p.likes', {}, h('b', {text: 'よろこんだもの'}), h('span', {text: r.likes.length ? r.likes.join('、') : 'まだ分かりません。何か贈ってみましょう。'})), r.last && h('blockquote', {}, h('p', {text: r.last.reaction ?? r.last.comment}), r.last.hint && h('p', {text: r.last.hint}), h('cite', {text: `『${r.last.title}』で　${dayText(r.last.day)}`}))] : h('p.quiet', {text: r.note}))));
  }

  const itemPic = id => { const p = h('img.item-pic', {src: `assets/items/${id}.png`, alt: '', draggable: false}); p.onerror = () => p.replaceWith(h('i.swatch.swatch-tool')); return p; };
  // 持ちもの -----------------------------------------------------------
  function itemsPage() {
    const s = getState(), groups = B.itemGroups(s, data), own = [...(s?.creations ?? [])].reverse(), tools = s?.tools ?? []; if (!groups.length && !own.length && !tools.length) return empty('かばんは、まだ空です', '花や貝がらを見つけたら、拾ってみましょう。');
    const WHERE = {bag: '手もと', given: '贈りました', sold: 'ゆずりました', wall: '飾っています'};
    return h('div.bag', {}, own.length > 0 && h('section', {}, h('h3', {text: `自分でかいた絵（${own.length}）`}), h('div.creations', {}, own.map(c => h('div.creation', {tabindex: '0'}, creation(c), h('b', {text: c.title || '題名なし'}), h('small', {text: c.location === 'given' && c.to ? `${senderName(c.to)}に贈りました` : WHERE[c.location] ?? ''}))))),
      groups.map(g => h('section', {}, h('h3', {text: g.label}), h('div.items', {}, g.items.map(i => h('div.item', {tabindex: '0', 'aria-label': `${i.name}、${i.n}つ。${i.text ?? ''}`}, itemPic(i.id), h('b', {text: i.name}), h('em', {text: `× ${i.n}`}), i.text && h('small', {text: i.text})))))),
      tools.length > 0 && h('section', {}, h('h3', {text: '道具'}), h('div.items', {}, tools.map(t => h('div.item', {tabindex: '0'}, itemPic(t), h('b', {text: B.itemName(t, data)}))))));
  }

  // 記録 ---------------------------------------------------------------
  function recordsPage() {
    const s = getState(), m = B.moneyRecord(s), list = [...(s?.exhibitions ?? [])].reverse(), sum = (l, v) => h('div', {}, h('dt', {text: l}), h('dd', {}, h('b', {text: money(v)}), h('small', {text: ' P'})));
    return h('div.records', {}, h('section.money', {tabindex: '0', 'aria-label': 'お金の記録'}, h('h3', {text: 'お金の記録'}), h('dl.sums', {}, sum('手もと', m.wallet), sum('入ったお金', m.income), sum('使ったお金', m.spent)), m.lines.length ? h('ul.ledger', {}, m.lines.slice(0, 12).map(t => h('li', {}, h('small', {text: dayText(t.day)}), h('span', {text: t.label}), h('b', {text: `${t.amount > 0 ? '＋' : '−'}${money(Math.abs(t.amount))} P`})))) : h('p.quiet', {text: 'まだ、出入りはありません。'})),
      famePart(), h('h3', {text: '展示と、来た人のことば'}), list.length ? h('div.shows', {}, list.map(ex => { const works = ex.placements.map(p => data.artworks.find(x => x.id === s.instances.find(i => i.id === p.instanceId)?.artId)).filter(Boolean);
        return h('article.show', {tabindex: '0'}, h('div.show-pic' + (works.length > 1 ? '.show-many' : ''), {style: {background: ex.wallColor}}, works.map(a => thumb(a))), h('div', {}, h('div.show-tags', {}, h('span.state.state-' + ex.state, {text: STATE[ex.state] ?? ex.state}), h('span.kind' + (ex.kind === 'study' ? '.kind-study' : ''), {text: kindLabel(ex)}), ex.room === 'museum' && h('span.state', {text: '大展示室'})),
          h('h3', {text: ex.title}), h('p', {text: [works.map(titleOf).join('、'), ex.theme && `主題「${ex.theme}」`].filter(Boolean).join('　')}), noteOf(ex) && h('p', {text: noteOf(ex)}), ex.visits.map(v => h('blockquote', {}, h('p', {text: v.comment}), v.reaction && h('p', {text: [v.reaction, v.hint].filter(Boolean).join('　')}), h('cite', {text: [senderName(v.resident), dayText(v.day), B.feeling(v.liking)].filter(Boolean).join('　')}))),
          h('p.quiet', {text: ex.state === 'draft' ? '続きは、展示室の壁の前でできます。' : `来館 ${ex.visits.length}人・入場料 ${money(ex.earnings)} P${ex.state === 'open' ? '' : ''}`}), closing(ex))); })) : h('p.quiet', {text: '展示の記録は、まだありません。ペルネ館長に絵を見せると、展示室の壁に飾れるようになります。'}));
  }
  function famePart() {
    const f = B.fame(data.reputation?.()); if (!f) return null;
    return h('section.fame', {tabindex: '0', 'aria-label': `島の評判。${f.title}。5つのうち${f.petals}`}, h('h3', {text: '島の評判'}), h('p.friend', {}, h('b', {text: f.title}), h('span.pips', {}, [1, 2, 3, 4, 5].map(i => h('i' + (i <= f.petals ? '.on' : '')))), h('small', {text: `最近の来館 ${f.visits}人ぶん`})), h('p.quiet', {text: f.text}));
  }
  function closing(ex) {
    const can = B.closable(getState(), ex); if (!can) return null; if (can === 'wait') return h('p.quiet', {text: 'はじめてのお客さまが来るまで、会期を続けます。展示室で待ってみましょう。'});
    return confirmButton('会期を閉じる', 'もう一度押すと、閉じて精算します', () => { const r = act({type: 'exhibit.close', id: ex.id}); if (!r.ok) return ctx.toast(errorText(r.error)); sfx('coin'); ctx.toast('会期を閉じました。絵は、かばんと持ち主へ戻りました'); go(7); shell.focus(btns[7]); }, {kind: 'small'});
  }
  function requestsPage() {
    const list = B.requestCards(getState(), data); if (!list.length) return empty('きょうの貼り紙は、ありません', '日が変わると、住民からのお願いが貼られることがあります。');
    return h('div.letters', {}, list.map(r => h('button.letter', {onclick: () => { sfx('paper'); openRequests(ctx).then(() => { if (!l.closed) { go(5); shell.focus(btns[5]); } }); }}, emblem(r.resident), h('span', {}, h('b', {text: `${senderName(r.resident)}のお願い`}), h('small', {text: `${r.item} ${r.have} / ${r.need}　${r.done ? 'とどけました' : r.can ? 'わたせます' : '集めているところ'}`})))));
  }
  function mailPage() {
    const list = [...(getState()?.mail ?? [])].reverse(); if (!list.length) return empty('手紙は、まだありません', '届くと、港の郵便受けで受けとれます。');
    return h('div.letters', {}, list.map(m => h('button.letter', {onclick: () => { sfx('paper'); openMail(ctx, m.id).then(() => { if (!l.closed) { go(6); shell.focus(btns[6]); } }); }}, h('i' + (m.read ? '' : '.unread')), h('span', {}, h('b', {text: `${senderName(m.from)}からの絵葉書`}), h('small', {text: dayText(m.day) + (m.read ? '' : '　まだ読んでいません')})))));
  }
  const views = [storyPage, mapPage, () => work ? workPage() : gridPage(), residentsPage, itemsPage, requestsPage, mailPage, recordsPage];
  const goal = h('p.goal', {}, h('b'), h('span'));
  function go(i) { tab = i; token++; btns.forEach((b, k) => b.setAttribute('aria-selected', String(k === i))); fill(page, views[i]()); page.scrollTop = 0; cls(page, 'page-map', i === 1); const n = view()?.next; goal.firstChild.textContent = n ? 'いまの目的' : 'つぎの楽しみ'; goal.lastChild.textContent = n ? n.text : nextGoal(getState()); }
  const el = h('div.screen.notebook', {}, h('div.book', {}, h('nav.ribbons', {role: 'tablist', 'aria-label': '手帳の項目'}, badge('tabPrev'), btns, badge('tabNext')), h('div.leaf', {}, h('header', {}, goal, button('とじる', close, {kind: 'small', key: badge('back')})), page)),
    guide([[['tabPrev', 'tabNext'], '項目'], [['dpad'], 'えらぶ'], [['interact'], 'ひらく'], [['scroll'], '送る'], [['back'], 'とじる']]));
  function close() { sfx('ui.page'); l.close(); }
  let end; const ended = new Promise(r => { end = r; });
  const l = shell.open(el, {label: '手帳', back: () => { if (work) backToGrid(); else close(); }, initial: () => btns[tab], onClose: () => { token++; end(); },
    onAction: a => { if (a === 'tabPrev' || a === 'tabNext') { work = null; sfx('ui.page'); go((tab + (a === 'tabNext' ? 1 : TABS.length - 1)) % TABS.length); shell.focus(btns[tab]); return true; } if (a === 'notebook') { close(); return true; } return a === 'compare'; }});
  go(tab); shell.focus(btns[tab]); return ended;
}
// 自作の絵。make の描き方を借り、まだ届かない間は同じ形の小さな図を出す
function creation(c) {
  const box = h('span.creation-pic'), plain = h('canvas', {width: 16, height: 16}), g = plain.getContext('2d'); [...(c.cells ?? '')].forEach((v, i) => { g.fillStyle = c.palette?.[parseInt(v, 16)] ?? '#fff'; g.fillRect(i % 16, i / 16 | 0, 1, 1); }); box.append(plain);
  import('./make/index.js').then(m => m.creationCanvas && fill(box, m.creationCanvas(c, 6))).catch(() => {}); return box;
}
/** 図録の写真を、大きく開いて近づいて見る */
export function openLook(ctx, work) {
  const {shell, sfx, badge, device, guide} = ctx; return new Promise(resolve => {
    const images = createImages(), viewer = createViewer({hint: badge, device, sfx, canMark: false, labels: {offer: '図録の写真', reference: '図録の写真'}}), done = button('もどる', () => close(), {kind: 'ghost', ic: 'back'});
    viewer.bar.querySelector('[title="見くらべる"]')?.remove();
    const points = h('div.look-points', {role: 'group', 'aria-label': '見どころ'}, (work.highlights ?? []).slice(0, 3).map((p, i) => p.region && button(`${i + 1} ${p.title}`, () => { sfx('ui.tap'); viewer.lookAt(p.region); }, {kind: 'tool'})));
    const el = h('div.screen.look', {}, h('div.velvet'), h('header.bar-top', {}, done, h('span.work-inline', {text: `『${titleOf(work)}』`})), h('section.bench', {}, h('div.bench-view', {}, viewer.stage, points, viewer.bar), guide([[['swap'], '絵 ⇄ ボタン'], [['zoomOut', 'zoomIn'], '倍率'], [['back'], 'もどる']])));
    const close = () => { sfx('ui.page'); layer.close(); };
    const layer = shell.open(el, {label: `${titleOf(work)}を大きく見る`, back: close, initial: () => viewer.stage, onAction: (a, c) => { if (a === 'compare' || a === 'tabPrev' || a === 'tabNext') return true; if (a === 'notebook') { shell.focus(c.active === viewer.stage ? points.firstChild ?? done : viewer.stage); return true; } return viewer.onAction(a, c); }, onAxis: (a, dt, on) => viewer.onAxis(a, dt, on), onClose: () => { viewer.destroy(); images.dispose(); off(); resolve(); }});
    const off = ctx.onDevice(() => viewer.refreshHints()), load = () => { viewer.clear(); images.load(work.image.path).then(p => { if (!layer.closed) viewer.show({offer: p, reference: p, alt: titleOf(work)}); }, () => { if (!layer.closed) viewer.fail(load); }); }; load();
  });
}

export function openMail(ctx, id) {
  const {shell, data, getState, act, guide} = ctx, m = getState()?.mail.find(x => x.id === id); if (!m) { ctx.toast('その手紙は、見つかりませんでした。'); return Promise.resolve(); }
  const a = data.artworks.find(x => x.id === m.artId), pic = h('canvas', {role: 'img', 'aria-label': `${senderName(m.from)}が描いた、${m.hue ?? ''}色の島の絵`}), p = getState().player; pic.width = 1200; pic.height = 800;
  return new Promise(resolve => {
    const el = h('div.veil.mail', {}, h('div.postcard', {}, h('div.post-pic', {}, pic, h('span', {text: SIGN[m.from] ?? ''})), h('div.post-text', {}, h('div.post-top', {}, h('div.stamp', {}, sprig()), h('div.postmark', {}, h('span', {text: dayText(m.day)}), h('small', {text: 'アトリエじま'}))),
      h('p.post-body', {text: m.text}), h('p.post-to', {text: `${p?.name || '島のあなた'} さま`}), h('p.post-from', {text: senderName(m.from)}), a && h('p.fine', {text: `『${titleOf(a)}』を見た日の色で描いた、${senderName(m.from)}の絵`})),
      ), h('div.row', {}, button('しまう', close, {kind: 'primary'})), guide([[['interact', 'back'], 'しまう']]));
    const l = shell.open(el, {label: `${senderName(m.from)}からの絵葉書`, back: close, onAction: x => ['notebook', 'compare', 'tabPrev', 'tabNext'].includes(x), onClose: () => { job.stop(); if (!m.read && !getState().mail.find(x => x.id === id)?.read) act({type: 'mail.read', id}); resolve(); }});
    const job = paint(pic, {seed: hash(m.id + m.artId), colors: hueScheme(m.hue, a?.palette), motif: true, density: .8, animate: !ctx.still()}); function close() { l.close(); }
  });
}
