// 道しるべを読む画面。矢印、行き先、何があるか、歩く時間を、木の板にならべる。
import {h, button} from './dom.js';
/** sign: {title, note, rows:[{name, text, angle, way, seconds, closed}]} */
export function openSignpost(ctx, sign) {
  const {shell, sfx, guide} = ctx;
  return new Promise(resolve => {
    const close = () => { sfx('ui.tap'); l.close(); };
    const el = h('div.veil.signpost', {}, h('div.sign-board', {}, h('header', {}, h('small', {text: sign.kind ?? '道しるべ'}), h('h1', {text: sign.title}), sign.note && h('p', {text: sign.note})),
      sign.rows?.length > 0 && h('ul', {}, sign.rows.map(r => h('li' + (r.closed ? '.sign-shut' : ''), {}, h('i.sign-arrow', {'aria-hidden': 'true', style: {rotate: `${r.angle}deg`}}, '➜'), h('div', {}, h('b', {text: r.name}), h('p', {text: r.closed ? `${r.text}（${r.closed}）` : r.text})), h('span', {}, h('b', {text: r.way}), h('small', {text: `歩いて 約${r.seconds}秒`}))))), button('わかった', close, {kind: 'primary'})), guide([[['interact', 'back'], 'とじる']]));
    const l = shell.open(el, {label: `${sign.title}の道しるべ`, back: close, initial: () => el.querySelector('button'), onAction: a => ['notebook', 'compare', 'tabPrev', 'tabNext', 'menu'].includes(a), onClose: resolve});
  });
}
