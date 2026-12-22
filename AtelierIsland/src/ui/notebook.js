// 手帳。いま本当にあるものだけを載せる。
import {h, fill, button, sprig, assetUrl} from './dom.js';
import {catalogue, titleOf, artistOf} from './catalogue.js';
import {nextGoal, ownership, kindLabel, noteOf} from './rules.js';
import {drawMap} from './map.js';
import {paint, hueScheme, hash} from './paint.js';
const TABS = ['地図', '図録', '依頼', '展示', '手紙', '音盤'];
const IDS = {map: 0, catalogue: 1, requests: 2, exhibitions: 3, mail: 4, records: 5};
const STATE = {draft: '下書き', preview: '内覧中', open: '開催中', closed: '閉幕', settled: '閉幕・精算ずみ'};
const day = d => { const m = /^(\d+)-(\d+)-(\d+)$/.exec(d ?? ''); return m ? `${+m[2]}月${+m[3]}日` : ''; };
export const senderName = f => ({ryumi: 'リュミ', perne: 'ペルネ', sepio: 'セピオ'})[f] ?? f ?? '島のだれか';

export function openNotebook(ctx, first = 0) {
  const {shell, data, getState, sfx, badge, guide, money} = ctx; let tab = typeof first === 'number' ? first : IDS[first] ?? Math.max(0, TABS.indexOf(first)), work = null;
  const page = h('div.page.scroll'), btns = TABS.map((l, i) => h('button.ribbon', {role: 'tab', onclick: () => { if (i !== tab || work) { sfx('ui.page'); work = null; go(i); } }}, h('span', {text: l})));
  const empty = (t, sub) => h('div.empty', {}, sprig(), h('h2', {text: t}), sub && h('p', {text: sub}));
  const none = 'まだありません';
  const views = [
    () => {
      const s = getState(), canvas = h('canvas.map-art', {role: 'img', 'aria-label': '島の地図'}), wrap = h('div.map-wrap', {}, canvas), spots = data.island?.spots ?? {};
      drawMap(canvas, s?.player).then(({width, height}) => {
        const pin = (x, z, label, kind, side = 'r') => { const el = h(`div.map-pin.map-${kind}.map-to-${side}`, {}, h('i'), h('span', {text: label})); el.style.left = x / width * 100 + '%'; el.style.top = z / height * 100 + '%'; wrap.append(el); };
        if (spots.galleryDoor) pin(spots.galleryDoor.x, 71, '展示室', 'spot'); if (spots.sepio) pin(spots.sepio.x, spots.sepio.z, 'セピオの額', 'spot'); if (spots.home) pin(spots.home.x, 72, 'アトリエ', 'spot', 'l');
        const p = s?.player, at = p?.area === 'gallery' ? spots.galleryDoor : p; if (at) pin(at.x, at.z, 'あなた', 'me', 'l');
      }, () => fill(wrap, h('p.quiet', {text: '地図をひらけませんでした。'})));
      return h('div.map-page', {}, wrap, h('p.quiet', {text: 'いま遊べるのは、港と展示室のまわりです。'}));
    },
    () => work ? h('div.work-page', {}, h('div.work-side', {}, button('一覧へ', () => { const id = work.id; work = null; go(1); shell.focus(page.querySelector(`[data-id="${id}"]`)); }, {kind: 'small', ic: 'back'}), h('img', {src: assetUrl(work.image.path), alt: `${titleOf(work)}、図録の写真`})), h('div', {}, h('h2.work-title', {text: titleOf(work)}), h('p.work-by', {text: artistOf(work)}), catalogue(work)))
      : h('div.cards', {}, data.artworks.map(a => { const own = ownership(getState(), a.id); return h('button.card', {'data-id': a.id, onclick: () => { sfx('ui.page'); work = a; go(1); shell.focus(page.querySelector('button')); }}, h('span.card-pic', {}, h('img', {src: assetUrl(a.image.path), alt: ''})), h('b', {text: titleOf(a)}), h('span', {text: artistOf(a)}), own && h('em', {text: own})); })),
    () => empty(none, '住民からの依頼は、これから作るところです。いまは、上の「つぎの楽しみ」をたよりにどうぞ。'),
    () => { const list = [...(getState()?.exhibitions ?? [])].reverse(); if (!list.length) return empty('展示の記録は、まだありません', 'ペルネ館長に絵を見せると、展示室の壁に飾れるようになります。');
      return h('div.shows', {}, list.map(ex => { const inst = getState().instances.find(i => i.id === ex.placements[0]?.instanceId), a = data.artworks.find(x => x.id === inst?.artId);
        return h('article.show', {tabindex: '0'}, h('div.show-pic', {style: {background: ex.wallColor}}, a && h('img', {src: assetUrl(a.image.path), alt: ''})), h('div', {}, h('div.show-tags', {}, h('span.state.state-' + ex.state, {text: STATE[ex.state] ?? ex.state}), h('span.kind' + (ex.kind === 'study' ? '.kind-study' : ''), {text: kindLabel(ex)})),
          h('h3', {text: ex.title}), h('p', {text: [titleOf(a), ex.theme && `主題「${ex.theme}」`].filter(Boolean).join('　')}), noteOf(ex) && h('p', {text: noteOf(ex)}), ex.visits.map(v => h('blockquote', {}, h('p', {text: v.comment}), h('cite', {text: `${senderName(v.resident)}　${day(v.day)}`}))),
          h('p.quiet', {text: ex.state === 'draft' ? '続きは、展示室の壁の前でできます。' : `来館 ${ex.visits.length}人・入場料 ${money(ex.earnings)} P${ex.state === 'open' ? '。会期を閉じるときは、ペルネ館長へ。' : ''}`}))); })); },
    () => { const list = [...(getState()?.mail ?? [])].reverse(); if (!list.length) return empty('手紙は、まだありません', '届くと、港の郵便受けで受けとれます。');
      return h('div.letters', {}, list.map(m => h('button.letter', {onclick: () => { sfx('paper'); openMail(ctx, m.id).then(() => { if (!l.closed) go(4); }); }}, h('i' + (m.read ? '' : '.unread')), h('span', {}, h('b', {text: `${senderName(m.from)}からの絵葉書`}), h('small', {text: day(m.day) + (m.read ? '' : '　まだ読んでいません')}))))); },
    () => empty('音盤は、まだありません', '集めて聴ける棚は、これから作るところです。'),
  ];
  const goal = h('p.goal', {}, h('b', {text: 'つぎの楽しみ'}), h('span'));
  function go(i) { tab = i; btns.forEach((b, k) => b.setAttribute('aria-selected', String(k === i))); fill(page, views[i]()); page.scrollTop = 0; goal.lastChild.textContent = nextGoal(getState()); }
  const el = h('div.screen.notebook', {}, h('div.book', {}, h('nav.ribbons', {role: 'tablist', 'aria-label': '手帳の項目'}, badge('tabPrev'), btns, badge('tabNext')), h('div.leaf', {}, h('header', {}, goal, button('とじる', close, {kind: 'small', key: badge('back')})), page)),
    guide([[['tabPrev', 'tabNext'], '項目'], [['dpad'], 'えらぶ'], [['interact'], 'ひらく'], [['back'], 'とじる']]));
  function close() { sfx('ui.page'); l.close(); }
  let end; const ended = new Promise(r => { end = r; });
  const l = shell.open(el, {label: '手帳', back: () => { if (work) { work = null; go(1); shell.focus(btns[1]); } else close(); }, initial: () => btns[tab], onClose: () => end(),
    onAction: a => { if (a === 'tabPrev' || a === 'tabNext') { work = null; sfx('ui.page'); go((tab + (a === 'tabNext' ? 1 : TABS.length - 1)) % TABS.length); shell.focus(btns[tab]); return true; } if (a === 'notebook') { close(); return true; } return a === 'compare'; }});
  go(tab); return ended;
}

export function openMail(ctx, id) {
  const {shell, data, getState, act, guide} = ctx, m = getState()?.mail.find(x => x.id === id); if (!m) { ctx.toast('その手紙は、見つかりませんでした。'); return Promise.resolve(); }
  const a = data.artworks.find(x => x.id === m.artId), pic = h('canvas', {role: 'img', 'aria-label': `${senderName(m.from)}が描いた、${m.hue ?? ''}色の島の絵`}), p = getState().player; pic.width = 1200; pic.height = 800;
  return new Promise(resolve => {
    const el = h('div.veil.mail', {}, h('div.postcard', {}, h('div.post-pic', {}, pic, h('span', {text: 'Ryumi'})), h('div.post-text', {}, h('div.post-top', {}, h('div.stamp', {}, sprig()), h('div.postmark', {}, h('span', {text: day(m.day)}), h('small', {text: 'アトリエじま'}))),
      h('p.post-body', {text: m.text}), h('p.post-to', {text: `${p?.name || '島のあなた'} さま`}), h('p.post-from', {text: senderName(m.from)}), a && h('p.fine', {text: `『${titleOf(a)}』を見た日の色で描いた、リュミの絵`})),
      ), h('div.row', {}, button('しまう', close, {kind: 'primary'})), guide([[['interact', 'back'], 'しまう']]));
    const l = shell.open(el, {label: `${senderName(m.from)}からの絵葉書`, back: close, onAction: x => ['notebook', 'compare', 'tabPrev', 'tabNext'].includes(x), onClose: () => { job.stop(); if (!m.read && !getState().mail.find(x => x.id === id)?.read) act({type: 'mail.read', id}); resolve(); }});
    const job = paint(pic, {seed: hash(m.id + m.artId), colors: hueScheme(m.hue, a?.palette), motif: true, density: .8, animate: !ctx.still()}); function close() { l.close(); }
  });
}
