// ペルネの判定。判定が済んだあとにだけ、差の場所と根拠を読み、しるしに重ねて見せる。
import {h, button, icon, corners, emblem, createImages} from './dom.js';
import {createViewer} from './viewer.js';
import {catalogue, titleOf, artistOf} from './catalogue.js';
import {verdictWords, verdictLabel, normalVerdict, errorText} from './rules.js';
import {keyOf} from './appraisal.js';
import {inRegion} from './view.js';

export function showVerdict(ctx, instanceId) {
  const {shell, data, getState, act, sfx, badge, device, guide, money} = ctx;
  let st = getState(), inst = st?.instances.find(i => i.id === instanceId); if (!inst) return Promise.resolve({choice: null});
  if (!st.appraisals[instanceId]) { const r = act({type: 'appraise', instanceId}); if (!r.ok) { ctx.toast(errorText(r.error)); return Promise.resolve({choice: null}); } sfx('stamp'); st = getState(); }
  const result = st.appraisals[instanceId], offer = st.offers.find(o => o.instanceId === instanceId), guess = st.guesses[offer?.id] ?? null, price = offer?.price ?? 500;
  const work = data.artworks.find(a => a.id === inst.artId), v = data.variants.find(x => x.id === inst.variantId), study = result.truth === 'altered';
  const regions = study ? v?.regions ?? [] : [], points = guess?.points ?? [], words = verdictWords(result), mine = normalVerdict(guess?.verdict);

  return new Promise(resolve => {
    const images = createImages(); let choice = {choice: 'keep'}, timer = 0;
    const viewer = createViewer({hint: badge, device, sfx, canMark: false, labels: {offer: 'この額の絵', reference: '図録の写真'}});
    const done = c => { choice = {choice: c, instanceId}; layer.close(); };
    const doing = (action, sound, c) => { const r = act(action); if (!r.ok) return ctx.toast(errorText(r.error)); sfx(sound); done(c); };
    const give = () => {
      const l = shell.open(h('div.veil', {}, h('div.wrapped', {}, emblem('perne'), h('h2', {text: 'この一枚を、館に贈りますか'}), h('p', {text: '島のみんなの作品になります。贈ったあとは、手元にもどせず、売ることもできません。'}),
        h('div.row', {}, button('やめておく', () => l.close()), button('館に贈る', () => { l.close(); doing({type: 'instance.donate', instanceId}, 'stamp', 'donate'); }, {kind: 'primary'})))), {label: '寄贈の確認', back: () => l.close()});
    };
    const marks = points.length ? h('ul.mark-list', {}, points.map((p, i) => {
      const hit = regions.some(r => inRegion(p, r, .02)); return h('li', {}, h('span.pin-s', {text: String(i + 1)}), h('span', {text: !study ? 'ここは、図録と同じでした' : hit ? 'この場所で合っています' : 'ここは、図録と同じでした'}));
    })) : null;
    const ev = v?.evidence ?? {};
    const link = ev.sourceUrl && /^https?:/.test(ev.sourceUrl) ? h('a', {href: ev.sourceUrl, target: '_blank', rel: 'noopener noreferrer', text: ev.source || '出典'}) : ev.source && h('span', {text: ev.source});
    const side = h('div.side-body.scroll', {},
      h('div.perne-say', {}, emblem('perne'), h('div', {}, h('b', {text: 'ペルネ'}), h('p', {text: words.line}))),
      h('div.result', {}, h('div.seal' + (study ? '.seal-study' : ''), {}, icon(study ? 'compare' : 'check')), h('div', {}, h('h2', {text: words.head}), h('p', {text: words.own}))),
      study && !result.correct && data.tastes?.trust && h('div.fallen', {}, h('b', {text: '偽物をつかまされました'}), h('ul', {}, h('li', {text: `島の評判　−${data.tastes.trust.hit}`}), h('li', {text: `会ったことのある島民の、なかよし度　−${data.tastes.trust.friend}`}), h('li', {text: '展示に来るお客さまが、しばらくへります'})), h('small', {text: 'つぎの鑑定で見立てを当てるか、日がたつと、もどります。'})),
      h('p.mine', {}, h('span', {text: 'あなたの見立て'}), h('b', {text: mine ? verdictLabel(mine) : '記録なし'}), guess?.reason && h('q', {text: guess.reason})), marks,
      study && h('div.why', {}, h('h3', {text: 'ちがう場所'}), h('p', {text: ev.visual ?? '不明'}), regions[0] && button('近くで見る', () => viewer.lookAt(regions[0]), {kind: 'link'})),
      h('div.why', {}, h('h3', {text: study ? 'なぜ、そう言えるか' : '図録と合うところ'}), !study && ev.visual && h('p', {text: ev.visual}), h('p', {text: ev.explanation ?? '不明'}), ev.altClue && h('p', {}, h('b', {text: 'もうひとつの手がかり　'}), h('span', {text: ev.altClue})), link && h('p.source', {}, h('span', {text: '出典　'}), link)),
      h('details.cat-more', {}, h('summary', {text: '図録をひらく'}), h('h2.work-title', {text: titleOf(work)}), h('p.work-by', {text: artistOf(work)}), catalogue(work, {onLook: r => viewer.lookAt(r)})),
      h('p.fine', {text: 'この物語の中の絵についての判定です。所蔵館の作品の真贋を示すものではありません。'}));
    const main = button(study ? '模写研究として飾る' : '一枚展で飾る', () => { sfx('ui.tap'); done(study ? 'study' : 'exhibit'); }, {kind: 'primary'});
    const acts = h('div.verdict-acts', {}, main, h('div.row', {}, study ? button(`${money(price)} Pで返す`, () => { if (offer) ctx.drafts.delete(keyOf({offerId: offer.id, artId: offer.artId})); doing({type: 'instance.return', instanceId}, 'coin', 'return'); }) : button('館に贈る', give), button('手元に置く', () => { sfx('ui.tap'); done('keep'); })));
    const el = h('div.screen.verdict', {}, h('div.velvet', {}, corners()), h('header.bar-top', {}, h('h1', {text: 'ペルネの鑑定机'}), h('span.work-inline', {text: `『${titleOf(work)}』`})),
      h('section.bench', {}, h('div.bench-view', {}, viewer.stage, viewer.bar), h('aside.side', {}, side, acts), guide([[['swap'], '絵 ⇄ ボタン'], [['compare'], '一枚で見る／見くらべる'], [['scroll'], '文を送る'], [['back'], '手元に置く']], true)));
    const layer = shell.open(el, {label: 'ペルネの鑑定', back: () => { sfx('ui.page'); done('keep'); }, initial: () => main,
      onAction: (a, c) => { if (a === 'notebook') { shell.focus(c.active === viewer.stage ? main : viewer.stage); return true; } return viewer.onAction(a, c); },
      onAxis: (a, dt, act) => viewer.onAxis(a, dt, act), onClose: () => { clearTimeout(timer); viewer.destroy(); images.dispose(); off(); resolve(choice); }});
    const off = ctx.onDevice(() => viewer.refreshHints());
    viewer.clear();
    const load = () => Promise.all([images.load(v.asset), images.load(work.image.path)]).then(([offerPic, reference]) => {
      if (layer.closed) return; viewer.show({offer: offerPic, reference, alt: titleOf(work)}); viewer.setMode('both'); viewer.setPoints(points);
      timer = setTimeout(() => { viewer.setRegions(regions.map((r, i) => ({...r, label: i ? '' : 'ちがう場所'}))); if (regions.length) sfx('brush'); }, ctx.still() ? 0 : 900);
    }).catch(() => { if (!layer.closed) viewer.fail(() => { viewer.clear(); load(); }); });
    load();
  });
}
