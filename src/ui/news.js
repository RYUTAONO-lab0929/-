// 「アトリエじま だより」の画面。その日の最初に一度だけ開く。決めるボタンひとつで閉じる。
import {h, button, emblem} from './dom.js';
/** v: {title, date, hello, rows:[{id, head, text}], bye} */
export function openNews(ctx, v) {
  const {shell, sfx, guide} = ctx;
  return new Promise(resolve => {
    const close = () => { sfx('ui.tap'); l.close(); };
    const el = h('div.veil.news', {}, h('div.news-sheet', {}, h('header', {}, emblem('perne'), h('div', {}, h('h1', {text: v.title}), h('p', {text: v.hello})), h('time', {text: v.date})),
      h('dl', {}, v.rows.map(r => h('div', {}, h('dt', {text: r.head}), h('dd', {text: r.text})))), h('p.news-bye', {text: v.bye}), button('いってきます', close, {kind: 'primary'})), guide([[['interact', 'back'], 'とじる']]));
    const l = shell.open(el, {label: v.title, back: close, initial: () => el.querySelector('button'), onAction: a => ['notebook', 'compare', 'tabPrev', 'tabNext', 'menu'].includes(a), onClose: resolve});
  });
}
