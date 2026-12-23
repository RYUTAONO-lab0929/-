// 設定。変えたらすぐ効き、act で保存する。
import {h, fill, button} from './dom.js';
import {ACTIONS, ACTION_LABELS, resolveKeys, rebind, keyLabel, keysToSave, PAD_LABELS} from './input.js';
import {errorText} from './rules.js';
export const DEFAULTS = {textScale: 1, captions: true, reducedMotion: false, uiHiddenInViewing: false, footsteps: true, effects: true, volumes: {music: .7, ambience: .7, sfx: .8}};
const PAD = [['interact', '調べる・決める・しるし'], ['back', 'もどる'], ['compare', '見くらべる'], ['notebook', '手帳／絵とボタンの行き来'], ['tabPrev', '前の項目'], ['tabNext', '次の項目'], ['zoomOut', '離れる'], ['zoomIn', '近づく'], ['reticle', '歩く・照準'], ['pan', '絵を送る'], ['menu', '設定']];

export function openSettings(ctx) {
  const {shell, act, sfx, badge, guide, settings} = ctx; let tab = 0;
  const set = patch => { const r = act({type: 'settings.set', patch}); if (!r.ok) ctx.toast(errorText(r.error)); ctx.sync(); return r.ok; };
  const toggle = (key, label, sub) => { const b = h('button.switch', {role: 'switch', 'aria-checked': String(!!settings()[key]), onclick: () => { set({[key]: !settings()[key]}); b.setAttribute('aria-checked', String(!!settings()[key])); b.lastChild.lastChild.textContent = settings()[key] ? 'オン' : 'オフ'; sfx('ui.tap'); }}, h('span', {}, h('b', {text: label}), h('small', {text: sub})), h('span.switch-state', {}, h('i'), h('em', {text: settings()[key] ? 'オン' : 'オフ'}))); return b; };
  const slide = (label, min, max, step, get, put, fmt) => { const out = h('output', {text: fmt(get())}), input = h('input', {type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label}); input.value = String(get()); input.addEventListener('input', () => { out.textContent = fmt(+input.value); }); input.addEventListener('change', () => put(+input.value)); return h('label.slide', {}, h('span.slide-top', {}, h('b', {text: label}), out), h('span.slide-row', {}, input)); };
  const pct = v => `${Math.round(v * 100)}%`;
  function keysView() {
    const note = h('p.quiet', {role: 'status', text: 'えらんでから、新しいキーを押します。矢印と Enter は、いつでも使えます。'}), box = h('div.keys');
    const draw = focus => { const keys = resolveKeys(settings().keys);
      fill(box, ACTIONS.map(a => h('div.key-row', {}, h('span', {text: ACTION_LABELS[a]}), h('button.key-btn', {'data-a': a, disabled: a === 'back', 'aria-label': `${ACTION_LABELS[a]}、いまは ${keyLabel(keys[a])}`, onclick: e => {
        const b = e.currentTarget; b.classList.add('aj-waiting'); b.textContent = 'キーを押す'; note.textContent = `「${ACTION_LABELS[a]}」の新しいキーを押してください。Escでやめます。`;
        shell.capture(ev => { if (!ev || ev.code === 'Escape') { note.textContent = '変えずにもどしました。'; return draw(a); } const r = rebind(keys, a, ev.code); if (!r.ok) { note.textContent = r.reason; return draw(a); } set({keys: keysToSave(r.keys)}); sfx('ui.tap'); note.textContent = r.swapped ? `「${ACTION_LABELS[r.swapped]}」と入れ替えました。` : '変えました。'; draw(a); });
      }}, h('span', {text: keyLabel(keys[a])})))));
      if (focus) shell.focus(box.querySelector(`[data-a="${focus}"]`)); };
    draw();
    return [h('h2.side-head', {text: 'Xboxコントローラー'}), h('dl.pad-list', {}, PAD.map(([a, l]) => h('div', {}, h('dt', {}, h(`kbd.key.pad-key`, {text: PAD_LABELS[a]})), h('dd', {text: l})))), h('h2.side-head', {text: 'キーボード'}), note, box, button('はじめのキーに戻す', () => { set({keys: null}); note.textContent = 'はじめのキーに戻しました。'; draw(); }, {kind: 'small', ic: 'undo'})];
  }
  const views = [['見やすさ', () => [slide('文字の大きさ', 1, 1.5, .1, () => settings().textScale, v => set({textScale: v}), pct), toggle('captions', '字幕', '足音や波など、音の様子を文字で出します'), toggle('reducedMotion', '動きをひかえめに', 'カメラと画面の動きを小さくします'), toggle('uiHiddenInViewing', '鑑賞中は表示を消す', '絵を見ているあいだ、道具と時計をかくします')]],
    ['音', () => [...[['music', '音楽'], ['ambience', '波や雨'], ['sfx', '効果音']].map(([k, l]) => slide(l, 0, 1, .05, () => settings().volumes[k], v => { set({volumes: {...settings().volumes, [k]: v}}); sfx('bell'); }, pct)), toggle('footsteps', '足音を鳴らす', '歩く時の、ぽこぽこという音です'), toggle('effects', '効果音を鳴らす', 'ボタン、お金、道具などの音です')]], ['操作', keysView]];
  const body = h('div.page.scroll'), btns = views.map(([l], i) => h('button.tab', {role: 'tab', onclick: () => { sfx('ui.page'); go(i); }}, h('span', {text: l})));
  function go(i) { tab = i; shell.capture(null); btns.forEach((b, k) => b.setAttribute('aria-selected', String(k === i))); fill(body, views[i][1]()); body.scrollTop = 0; }
  const close = () => { sfx('ui.page'); l.close(); };
  const el = h('div.veil.settings', {}, h('div.sheet', {}, h('header', {}, h('h1', {text: '設定'}), button('とじる', () => close(), {kind: 'small', key: badge('back')})), h('div.tabs', {role: 'tablist', 'aria-label': '設定の項目'}, badge('tabPrev'), btns, badge('tabNext')), body), guide([[['tabPrev', 'tabNext'], '項目'], [['dpad'], 'えらぶ・ずらす'], [['interact'], '決める'], [['back'], 'とじる']]));
  let end; const ended = new Promise(r => { end = r; });
  const l = shell.open(el, {label: '設定', back: close, initial: () => btns[tab], onClose: () => { shell.capture(null); end(); },
    onAction: a => { if (a === 'tabPrev' || a === 'tabNext') { sfx('ui.page'); go((tab + (a === 'tabNext' ? 1 : views.length - 1)) % views.length); shell.focus(btns[tab]); return true; } if (a === 'menu') { close(); return true; } return a === 'compare' || a === 'notebook'; }});
  go(0); return ended;
}
