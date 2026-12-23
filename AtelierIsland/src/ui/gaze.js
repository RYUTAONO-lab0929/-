// 絵をじっくり見る画面。飾った絵を画面いっぱいに開き、近づいたり、見どころをめぐったりする。
import {h, button, fill, cls, createImages} from './dom.js';
import {createViewer} from './viewer.js';
import {titleOf, artistOf, dateText} from './catalogue.js';
import {confirmButton} from './master.js';

/** works: [{art, asset, study}]。onMove(i) はとなりの絵へ移った時、close があれば「会期を閉じる」も出す。戻り値は 'close' か null */
export function openGaze(ctx, {works, index = 0, onMove = () => {}, canClose = false}) {
  const {shell, sfx, badge, device, guide} = ctx;
  return new Promise(resolve => {
    let at = index, spot = 0, answer = null, card = true, ask = 0, fade = 0; const images = createImages(), viewer = createViewer({hint: badge, device, sfx, canMark: false, free: true, labels: {offer: '', reference: ''}});
    const now = () => works[at], spots = () => (now().art.highlights ?? []).filter(p => p.region).slice(0, 3);
    const label = h('div.gaze-card', {role: 'status'});
    function write() {
      const {art, study} = now(), p = spots()[spot - 1], n = spots().length;
      fill(label, p ? [h('small', {text: `見どころ ${spot} / ${n}`}), h('h2', {text: p.title}), h('p', {text: p.text}), study && h('p.gaze-note', {text: 'これは模写研究の一枚です。説明は、もとの絵のものです。'})]
        : [h('small', {text: study ? '模写研究' : '真作'}), h('h2', {text: `『${titleOf(art)}』`}), h('p.gaze-who', {text: `${artistOf(art)}　${dateText(art.date)}`}), h('p', {text: art.hitokoto})]);
    }
    function go(n) {
      const list = spots(); spot = (n + list.length + 1) % (list.length + 1); const p = list[spot - 1]; sfx(spot ? 'paper' : 'ui.tap'); write(); clearTimeout(fade); viewer.setRegions(p ? [{...p.region, soft: true}] : []);
      if (p) { viewer.lookAt(p.region); fade = setTimeout(() => viewer.setRegions([]), 2200); } else viewer.fit();
    }
    function load() {
      const w = now(), mine = ++ask; spot = 0; write(); viewer.clear(); clearTimeout(fade); images.load(w.asset).then(p => { if (mine !== ask || layer.closed) return; viewer.show({offer: p, reference: p, alt: titleOf(w.art)}); viewer.stage.classList.remove('aj-arrive'); void viewer.stage.offsetWidth; viewer.stage.classList.add('aj-arrive'); }, () => { if (mine === ask && !layer.closed) viewer.fail(load); });
    }
    const next = () => { at = (at + 1) % works.length; sfx('ui.page'); onMove(at); load(); };
    const show = on => { card = on; cls(el, 'gaze-bare', !on); info.lastChild.textContent = on ? '説明をかくす' : '説明を出す'; };
    const info = button('説明をかくす', () => { sfx('ui.tap'); show(!card); }, {kind: 'tool'}), leave = c => { answer = c; sfx('ui.page'); layer.close(); };
    const bar = h('div.gaze-bar', {role: 'toolbar', 'aria-label': '絵を見る道具'}, button('全体', () => go(0), {kind: 'tool', ic: 'fit'}), spots().length > 0 && button('つぎの見どころ', () => go(spot + 1), {kind: 'tool', ic: 'loupe'}), info, works.length > 1 && button('となりの絵', next, {kind: 'tool', ic: 'next'}), canClose && confirmButton('会期を閉じる', 'もう一度押すと、閉じます', () => leave('close')), button('もどる', () => leave(null), {kind: 'tool', ic: 'back'}));
    const el = h('div.screen.gaze', {}, viewer.stage, label, h('div.gaze-foot', {}, bar, guide([[['pan'], '動かす'], [['zoomOut', 'zoomIn'], '離れる・近づく'], [['tabPrev', 'tabNext'], '見どころ'], [['compare'], '説明'], [['swap'], 'ボタンへ'], [['back'], 'もどる']])));
    const layer = shell.open(el, {label: `${titleOf(now().art)}をじっくり見る`, back: () => leave(null), initial: () => viewer.stage, onAxis: (a, dt, on) => viewer.onAxis(a, dt, on), onClose: () => { ask++; clearTimeout(fade); viewer.destroy(); images.dispose(); resolve(answer); },
      onAction: (a, c) => {
        if (a === 'tabPrev' || a === 'tabNext') { go(spot + (a === 'tabNext' ? 1 : -1)); return true; } if (a === 'compare') { show(!card); return true; }
        if (a === 'notebook') { shell.focus(c.active === viewer.stage ? bar.querySelector('button') : viewer.stage); return true; }
        if (c.active === viewer.stage && a === 'interact') { if (!c.repeat) go(spot + 1); return true; } return viewer.onAction(a, c);
      }});
    load();
  });
}
