// セピオのトランク。いまの船荷の額を選び、見くらべ、推理して買う。真偽はこの画面では受け取らず、出しもしない。
import {h, cls, fill, icon, button, corners, emblem, createImages} from './dom.js';
import {createViewer} from './viewer.js';
import {catalogue, titleOf, artistOf} from './catalogue.js';
import {reasonsFor, joinReason, splitReason, normalVerdict, verdictLabel, buyState, errorText} from './rules.js';
const NUM = ['一', '二', '三', '四', '五', '六'], numOf = i => NUM[i] ?? String(i + 1);
// 船荷が入れ替わっても、前の船荷の推理が混ざらないようにする
export const keyOf = o => `${o.offerId}:${o.artId}`;

export function openAppraisal(ctx, firstId) {
  const {shell, data, getState, act, sfx, badge, device, guide, drafts, money} = ctx;
  return new Promise(resolve => {
    const images = createImages(), cache = new Map(), wallet = h('div.purse'); let result = {action: 'passed'}, current = null, tab = 'cat', token = 0, busy = false, bare = false, lastSide = null;
    const offers = () => data.publicOffers(), artOf = o => data.artworks.find(a => a.id === o.artId), wealth = () => getState()?.wallet ?? 0;
    const pics = o => { const k = o.offerId + o.asset; if (!cache.has(k)) { const p = Promise.all([images.load(o.asset), images.load(o.referenceAsset)]); p.catch(() => cache.delete(k)); cache.set(k, p); } return cache.get(k); };
    const draftOf = o => {
      const saved = getState()?.guesses?.[o.offerId], verdict = normalVerdict(saved?.verdict ?? o.guess?.verdict); let d = drafts.get(keyOf(o));
      if (!d) drafts.set(keyOf(o), d = {verdict, points: (saved?.points ?? o.guess?.points ?? []).map(p => ({...p})), ...splitReason(saved?.reason, verdict)});
      return d;
    };
    const setWallet = () => fill(wallet, icon('palette'), h('b', {text: money(wealth())}), h('small', {text: 'P'}));

    // 一枚えらぶ ---------------------------------------------------------
    const row = h('div.trunk-row'), trunk = h('section.trunk', {'aria-label': '額をえらぶ'},
      h('div.trunk-say', {}, emblem('sepio'), h('div', {}, h('b', {text: 'セピオ'}), h('p', {text: 'お目が高い。どの額から、ごらんになりますか。'}))), row,
      h('p.trunk-foot', {text: '図録どおりの一枚と、描きかえのある模写がまじっています。少なくとも一枚は、図録どおりです。'}), guide([[['dpad'], 'えらぶ'], [['interact'], 'じっと見る'], [['back'], '見送る']]));
    function showTrunk() {
      const from = current; token++; current = null; setWallet(); trunk.hidden = false; bench.hidden = true; back.hidden = true; fill(tabsEl);
      const list = offers(); cls(row, 'many', list.length > 3); if (!list.length) { fill(row, h('div.trunk-none', {}, h('b', {text: 'きょうの額は、ぜんぶ旅立ちました'}), h('p', {text: '次の船荷が届いたら、また見に来てくださいな。'}))); shell.focus(pass); return; }
      fill(row, list.map((o, i) => {
        const a = artOf(o), sold = o.status === 'sold', img = h('img', {alt: ''}), has = draftOf(o).verdict || draftOf(o).points.length;
        pics(o).then(([p]) => { img.src = p.url; }, () => {});
        return h('button.offer', {onclick: () => { sfx('frame.open'); inspect(o.offerId); }, 'data-id': o.offerId, 'aria-label': `${numOf(i)}の額、${titleOf(a)}、${sold ? '売れました' : o.price + 'パレット'}`},
          h('span.frame', {}, h('span.frame-in', {}, img), sold && h('span.sold', {text: '売れました'})),
          h('span.offer-card', {}, h('i', {text: numOf(i)}), h('b', {text: titleOf(a)}), h('span', {text: artistOf(a)}), h('span.offer-price', {text: sold ? '旅立ちました' : `${money(o.price)} P${has ? '・推理のとちゅう' : ''}`})));
      }));
      shell.focus([...row.children].find(b => b.dataset.id === from?.offerId) ?? row.firstChild);
    }

    // じっと見る -----------------------------------------------------------
    const viewer = createViewer({hint: badge, device, sfx, onMarks: p => { if (current) { draftOf(current).points = p; if (tab === 'guess') renderPane(); count(); } }});
    const paneEl = h('div.side-body.scroll'), TABS = [['cat', '図録'], ['hint', 'ヒント'], ['guess', '推理']], tabBtn = {};
    const count = () => { const n = current ? draftOf(current).points.length : 0; tabBtn.guess.lastChild.textContent = n ? `推理（${n}）` : '推理'; };
    const side = h('aside.side', {}, h('div.tabs', {role: 'tablist', 'aria-label': '資料と推理'}, badge('tabPrev'), TABS.map(([id, l]) => tabBtn[id] = h('button.tab', {role: 'tab', onclick: () => { sfx('ui.page'); setTab(id); }}, h('span', {text: l}))), badge('tabNext')), paneEl);
    const hide = button('絵だけ', () => setBare(true), {kind: 'tool', ic: 'eye'}), unhide = button('道具を出す', () => setBare(false), {kind: 'ghost', ic: 'eye', key: badge('back')});
    viewer.bar.lastChild.append(hide); unhide.classList.add('aj-unhide');
    const bench = h('section.bench', {hidden: true}, h('div.bench-view', {}, viewer.stage, viewer.bar, unhide), side, guide([[['swap'], '絵 ⇄ ボタン'], [['tabPrev', 'tabNext'], '図録・ヒント・推理'], [['compare'], '見くらべる'], [['back'], 'もどる']]));
    function setBare(on) { bare = on; cls(el, 'bare', on); shell.focus(on ? viewer.stage : hide); }
    function setTab(id) { tab = id; TABS.forEach(([t]) => tabBtn[t].setAttribute('aria-selected', String(t === id))); renderPane(); paneEl.scrollTop = 0; }
    function toSide() { shell.focus(lastSide?.isConnected && lastSide.getClientRects().length ? lastSide : shell.focusables(paneEl)[0] ?? tabBtn[tab]); }

    const tabsEl = h('div.offer-tabs');
    const back = button('額をえらぶ', () => { sfx('ui.tap'); showTrunk(); }, {kind: 'ghost', ic: 'back'}), pass = button('今日は見送る', leave, {kind: 'ghost'});
    const el = h('div.screen.appraisal', {}, h('div.velvet', {}, corners()), h('header.bar-top', {}, back, tabsEl, h('span.grow'), wallet, pass), trunk, bench);

    function inspect(id) {
      const o = offers().find(x => x.offerId === id); if (!o) return showTrunk();
      current = o; lastSide = null; trunk.hidden = true; bench.hidden = false; back.hidden = false; viewer.clear(); setWallet();
      fill(tabsEl, offers().map((x, i) => h('button.offer-tab', {'aria-pressed': String(x.offerId === id), 'aria-label': `${numOf(i)}の額、${titleOf(artOf(x))}`, onclick: () => { if (x.offerId !== current.offerId) { sfx('ui.page'); inspect(x.offerId); } }}, h('i', {text: numOf(i)}), x.offerId === id && h('span', {text: titleOf(artOf(x))}))));
      setTab(o.status === 'sold' ? 'cat' : tab); count(); shell.focus(viewer.stage); load(o);
    }
    async function load(o) {
      const my = ++token;
      try { const [offer, reference] = await pics(o); if (my !== token) return; viewer.show({offer, reference, alt: titleOf(artOf(o))}); viewer.setPoints(draftOf(o).points); }
      catch { if (my === token) viewer.fail(() => { viewer.clear(); load(o); }); }
    }

    function renderPane() {
      if (!current) return; const o = current, had = paneEl.contains(document.activeElement), k = had && document.activeElement.dataset.k;
      if (tab === 'cat') fill(paneEl, h('h2.work-title', {text: titleOf(artOf(o))}), h('p.work-by', {text: artistOf(artOf(o))}), catalogue(artOf(o), {onLook: r => { sfx('ui.tap'); viewer.lookAt(r); }}));
      if (tab === 'hint') renderHints(o); if (tab === 'guess') renderGuess(o);
      if (had) shell.focus((k && paneEl.querySelector(`[data-k="${k}"]`)) || shell.focusables(paneEl)[0] || tabBtn[tab]);
    }
    function renderHints(o) {
      const open = data.hints(o.offerId), names = ['時代', '見る場所', '気になる一点'];
      fill(paneEl, h('h2.side-head', {text: 'ペルネの付せん'}), h('p.quiet', {text: '見ても、損はありません。一枚ずつ、めくれます。'}),
        h('ol.hints', {}, names.map((n, i) => h('li' + (i < open.length ? '.open' : ''), {}, h('b', {text: n}),
          i < open.length ? h('p', {text: open[i]}) : i === open.length && o.status !== 'sold' ? button('めくる', () => { const r = act({type: 'hint.reveal', offerId: o.offerId}); sfx('paper'); if (!r.ok) ctx.toast(errorText(r.error)); renderPane(); }, {kind: 'small', 'data-k': 'hint'}) : h('p.quiet', {text: 'まだ閉じています'})))));
    }
    function renderGuess(o) {
      const d = draftOf(o), st = buyState(o, wealth());
      if (st.code === 'SOLD') return fill(paneEl, h('h2.side-head', {text: '推理'}), h('p.notice', {}, icon('check'), h('span', {text: st.text})));
      const pick = v => { if (d.verdict !== v) { d.verdict = v; d.picked = []; } sfx('ui.tap'); renderPane(); };
      const memo = h('input', {type: 'text', maxlength: '60', 'aria-label': '気づいたこと', placeholder: '気づいたこと', 'data-k': 'memo', oninput: e => { d.memo = e.target.value; }}); memo.value = d.memo;
      const err = h('p.notice.bad', {role: 'alert', hidden: st.can}, icon('warn'), h('span', {text: st.text}));
      const say = t => { err.hidden = false; err.lastChild.textContent = t; err.scrollIntoView({block: 'nearest'}); };
      fill(paneEl, h('h2.side-head', {text: 'あなたの推理'}),
        h('div.verdicts', {role: 'group', 'aria-label': '見立て'}, [['original', '図録どおり'], ['altered', '描きかえあり']].map(([v, sub]) => h('button.verdict-pick', {'aria-pressed': String(d.verdict === v), 'data-k': v, onclick: () => pick(v)}, h('b', {text: verdictLabel(v)}), h('small', {text: sub})))),
        d.verdict && h('div.field', {}, h('h3', {text: 'どこを見て、そう思いましたか'}), h('div.chips', {}, reasonsFor(d.verdict).map((r, i) => h('button.chip', {'aria-pressed': String(d.picked.includes(r)), 'data-k': 'r' + i, text: r, onclick: () => { d.picked = d.picked.includes(r) ? d.picked.filter(x => x !== r) : [...d.picked, r]; sfx('ui.tap'); renderPane(); }}))), memo),
        h('div.field', {}, h('h3', {text: 'しるし'}), d.points.length ? h('ul.mark-list', {}, d.points.map((p, i) => h('li', {}, h('span.pin-s', {text: String(i + 1)}),
          button('見る', () => viewer.lookAt({x: p.x - .06, y: p.y - .06, w: .12, h: .12}), {kind: 'link', 'data-k': 'ml' + i, 'aria-label': `しるし${i + 1}を見る`}), button('外す', () => { d.points = d.points.filter((_, k) => k !== i); viewer.setPoints(d.points); count(); renderPane(); }, {kind: 'link', 'data-k': 'mx' + i, 'aria-label': `しるし${i + 1}を外す`}))))
          : h('p.quiet', {text: d.verdict === 'original' ? '付けなくてもかまいません。' : '気になる所を、絵に残せます。付けなくても買えます。'})),
        err, h('button.btn.primary.buy', {'data-k': 'buy', 'aria-disabled': String(!d.verdict || !st.can), onclick: () => buy(o, say)}, h('span', {text: 'この推理で買う'}), h('b', {text: `${money(o.price)} P`})),
        h('p.quiet.center', {text: '推理を書きとめてから、お包みします。'}));
    }
    function buy(o, say) {
      const d = draftOf(o); if (busy) return; if (!d.verdict) return say('先に、ほんものか模写かをえらんでください。');
      const st = buyState(o, wealth()); busy = true;
      try {
        const g = act({type: 'guess.record', offerId: o.offerId, verdict: d.verdict, points: d.points, reason: joinReason(d.picked, d.memo)}); if (!g.ok) return say(errorText(g.error));
        if (!st.can) return say(st.text);
        const r = act({type: 'offer.buy', offerId: o.offerId}); if (!r.ok) return say(errorText(r.error));
        drafts.delete(keyOf(o)); result = {action: 'bought', offerId: o.offerId, instanceId: getState()?.offers.find(x => x.id === o.offerId)?.instanceId ?? null}; bought(o);
      } finally { busy = false; }
    }
    function bought(o) {
      setWallet(); const more = offers().some(x => x.status === 'forSale');
      const l = shell.open(h('div.veil', {}, h('div.wrapped', {}, emblem('sepio'), h('h2', {text: 'お目が高い。お包みしました。'}), h('p', {text: `『${titleOf(artOf(o))}』と、あなたの推理をいっしょに包んであります。ペルネ館長に見せてごらんなさい。`}),
        h('div.row', {}, button('港にもどる', () => { l.close(); leave(); }, {kind: 'primary'}), more && button('ほかの額も見る', () => { l.close(); showTrunk(); })))), {label: '買いました', back: () => { l.close(); showTrunk(); }});
    }
    function leave() { sfx('ui.page'); layer.close(); }

    const layer = shell.open(el, {label: 'セピオの額', back: () => bare ? setBare(false) : !bench.hidden ? showTrunk() : leave(), initial: () => bench.hidden ? shell.focusables(row)[0] ?? pass : viewer.stage,
      onAction: (a, c) => {
        if (bench.hidden) return false; if (c.active && c.active !== viewer.stage) lastSide = c.active;
        if (a === 'notebook' && !bare) { if (c.active === viewer.stage) toSide(); else shell.focus(viewer.stage); sfx('ui.tap'); return true; }
        if ((a === 'tabPrev' || a === 'tabNext') && !bare) { const i = TABS.findIndex(t => t[0] === tab), inSide = side.contains(c.active); sfx('ui.page'); setTab(TABS[(i + (a === 'tabNext' ? 1 : 2)) % 3][0]); lastSide = null; if (inSide) toSide(); return true; }
        return viewer.onAction(a, c);
      },
      onAxis: (a, dt, active) => !bench.hidden && viewer.onAxis(a, dt, active), onClose: () => { token++; viewer.destroy(); images.dispose(); offDevice(); resolve(result); }});
    const offDevice = ctx.onDevice(() => viewer.refreshHints());
    firstId ? inspect(firstId) : showTrunk();
    if (getState()?.settings?.uiHiddenInViewing && firstId) setBare(true);
  });
}
