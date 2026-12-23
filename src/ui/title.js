// タイトル。題字は書体に頼らず、筆の一画ずつを独自に描く。
import {h, art, button, fill} from './dom.js';
import {paint} from './paint.js';
import {NAME_IDEAS, ISLAND_IDEAS, nextIdea} from './rules.js';

const K = [ // 絵具の立体文字「アトリエ」。[色, 影, 光, 画...]
  ['#e9806e', '#a8433c', '#ffc9b8', 'M150 112H288C284 150 262 170 238 186', 'M214 146C216 200 200 238 158 262'],
  ['#5fb7a0', '#23705f', '#c8f0e0', 'M352 98V264', 'M356 158C388 170 412 184 432 202'],
  ['#efb345', '#a56a17', '#ffe9b0', 'M492 112V196', 'M578 104V178C578 226 558 252 516 268'],
  ['#5ba7cf', '#22638d', '#cdeafa', 'M646 124H776', 'M711 126V246', 'M632 250H790'],
];
const petals = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-9" rx="6.500" ry="9" transform="rotate(${a})" fill="${c}" stroke="#7a3b32" stroke-opacity=".35"/>`).join('')}<circle r="5" fill="#f3bd4b"/></g>`;
const blade = (x, y, r, s = 1) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 0C-5-10-3-20 4-27 6-17 6-8 0 0z" fill="#6da35d" stroke="#2c5a3c" stroke-width="1.200"/>`;
const vine = d => `<path d="${d}" stroke="#21513a" stroke-width="22"/><path d="${d}" stroke="#4f8d55" stroke-width="15"/><path d="${d}" stroke="#a9cf84" stroke-width="3.500" stroke-dasharray="9 8"/>`;
const paw = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})" fill="#8a5a3c" fill-opacity=".62"><ellipse rx="8" ry="6.500"/><circle cx="-8" cy="-9" r="3"/><circle cx="-2.700" cy="-12" r="3"/><circle cx="3.200" cy="-12" r="3"/><circle cx="8.500" cy="-8.500" r="3"/></g>`;
const letters = K.map(([c, d, l, ...p], i) => `<g class="aj-letter" style="--i:${i}"><g transform="translate(4 13)" stroke="${d}" stroke-width="47">${p.map(x => `<path d="${x}"/>`).join('')}</g><g stroke="#fff8ea" stroke-width="47">${p.map(x => `<path d="${x}"/>`).join('')}</g><g stroke="${c}" stroke-width="35">${p.map(x => `<path d="${x}"/>`).join('')}</g><g transform="translate(-8 -9)" stroke="${l}" stroke-width="5.500" stroke-dasharray="${26 + i * 5} 400" stroke-dashoffset="-6">${p.map(x => `<path d="${x}"/>`).join('')}</g></g>`).join('');
export const logo = () => art(`<filter id="aj-wet" x="-5%" y="-5%" width="110%" height="112%"><feTurbulence type="fractalNoise" baseFrequency=".018 .026" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>
  <g transform="rotate(-5 470 190)"><path d="M112 176C104 70 268 22 476 30 700 38 852 96 846 196 842 268 768 262 742 290 716 318 760 344 706 360 610 388 420 376 300 352 180 328 118 270 112 176z" fill="#7c4a2b"/><path d="M112 164C104 58 268 10 476 18 700 26 852 84 846 184 842 256 768 250 742 278 716 306 760 332 706 348 610 376 420 364 300 340 180 316 118 258 112 164z" fill="#c08a57"/>
  <g fill="none" stroke="#a06c3f" stroke-width="3" stroke-opacity=".6"><path d="M140 130C300 70 620 60 810 140M128 190C300 150 640 140 830 190M160 250C330 300 560 300 730 270M220 300C360 340 560 346 690 326"/></g><ellipse cx="664" cy="318" rx="30" ry="17" fill="#6b3f26"/><ellipse cx="664" cy="321" rx="26" ry="13" fill="#f7e8cd"/></g>
  <g stroke-linecap="round"><path d="M812 330L896 92" stroke="#6a3c24" stroke-width="17"/><path d="M813 326L894 96" stroke="#b67945" stroke-width="10"/><path d="M886 118L897 87" stroke="#d9b45e" stroke-width="21" stroke-linecap="butt"/></g><path d="M884 84C880 50 900 32 926 14 928 44 926 70 908 92z" fill="#e9806e" stroke="#a8433c" stroke-width="3"/><path d="M896 74C898 56 908 44 918 34" stroke="#ffc9b8" stroke-width="4" fill="none"/>
  <g filter="url(#aj-wet)"><g><ellipse cx="236" cy="296" rx="42" ry="20" fill="#e9806e"/><ellipse cx="330" cy="314" rx="34" ry="17" fill="#efb345"/><ellipse cx="418" cy="326" rx="38" ry="17" fill="#5fb7a0"/><ellipse cx="806" cy="206" rx="22" ry="34" fill="#9a7bcf"/></g><g fill="none" stroke-linecap="round" stroke-linejoin="round">${letters}</g></g>
  <g transform="translate(20 6)"><path d="M196 8h210l16 27-16 27H196l-16-27z" fill="#5e1f35"/><path d="M200 14h202l13 21-13 21H200l-13-21z" fill="none" stroke="#e5c274" stroke-width="2" stroke-dasharray="7 5"/><text x="301" y="48" text-anchor="middle" font-size="36" letter-spacing="7" fill="#fff2dc" stroke="#fff2dc" stroke-width="1.200" font-family="'Hiragino Maru Gothic ProN','YuGothic','Noto Sans JP',sans-serif">みんなの</text></g>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(-38 -34) scale(1.12)">${vine('M478 300V366C478 398 520 400 540 374')}${vine('M508 312L516 328')}${vine('M536 302L544 318')}${vine('M600 322H688M606 350H684M646 302V382C646 402 606 402 608 384 610 366 660 374 688 396')}</g>
  ${petals(513, 322, .8, '#f7b7a8')}${petals(541, 312, .8, '#fdf3e4')}${petals(696, 336, .95, '#b9a2de')}${petals(484, 414, .7, '#fdf3e4')}${petals(700, 420, .8, '#f7b7a8')}
  ${blade(478, 356, -62)}${blade(500, 402, 24, .9)}${blade(656, 322, 35, .9)}${blade(688, 418, 70, .8)}
  ${paw(180, 372, 62)}${paw(222, 392, 84)}${paw(268, 382, 74)}${paw(312, 402, 90)}${paw(358, 390, 80)}${paw(404, 408, 92)}`, '90 0 860 440', 'logo');

export function titleScreen(ctx, {hasSave = false} = {}) {
  const {shell, sfx, guide} = ctx;
  return new Promise(resolve => {
    let out = null; const back = h('canvas.title-art', {'aria-hidden': 'true'}); const scale = Math.min(1.25, devicePixelRatio || 1); back.width = Math.round(Math.max(960, innerWidth) * scale); back.height = Math.round(back.width * Math.max(.5, Math.min(.75, innerHeight / innerWidth)));
    const field = (label, list, value) => { const input = h('input', {type: 'text', maxlength: '12', 'aria-label': label, autocomplete: 'off', spellcheck: 'false'}); input.value = value; return [input, h('div.name-field', {}, h('span', {text: label}), input, button('ほかの名前', () => { input.value = nextIdea(list, input.value); sfx('ui.tap'); }, {kind: 'small', 'aria-label': `${label}を、ほかの案にする`}))]; };
    const [name, nameRow] = field('あなたの名前', NAME_IDEAS, NAME_IDEAS[0]), [island, islandRow] = field('島の名前', ISLAND_IDEAS, ISLAND_IDEAS[0]);
    const go = mode => { sfx('brush'); out = {mode, name: name.value.trim() || NAME_IDEAS[0], islandName: island.value.trim() || ISLAND_IDEAS[0]}; layer.close(); };
    const panel = h('div.title-panel');
    // ブラウザは、何か押すまで音を鳴らせない。先に一度押してもらい、題名の曲を聞きながら選べるようにする
    const enter = () => { if (!panel.querySelector('.aj-title-gate')) return; sfx('ui.page'); hasSave ? home() : fresh(); };
    function gate() { fill(panel, h('div.title-menu.title-gate', {}, button('はじめる', enter, {kind: 'primary'})), h('p.quiet', {text: '押すと、音楽が流れます。'})); shell.focus?.(panel.querySelector('button')); }
    function home() { fill(panel, h('div.title-menu', {}, button('つづきから', () => go('continue'), {kind: 'primary'}), button('はじめから', () => { sfx('ui.page'); fresh(); }))); shell.focus?.(panel.querySelector('button')); }
    function fresh() {
      const start = button('島へわたる', () => go('new'), {kind: 'primary'});
      fill(panel, h('form.title-form', {onsubmit: e => e.preventDefault()}, nameRow, islandRow, h('div.row', {}, hasSave && button('もどる', home), start)), hasSave && h('p.quiet', {text: 'いまの記録は、新しい島の記録に替わります。'})); shell.focus(start);
    }
    const el = h('div.screen.title', {}, back, h('div.title-paper'), h('div.title-in', {}, h('h1', {'aria-label': 'みんなの アトリエじま'}, logo()), h('p.opening', {}, h('span', {text: 'きょうは、どんないろにしよう。'}), h('span', {text: '昨日わたしが描いた小さな絵を、'}), h('span', {text: '今日だれかが大切に飾っている。'})), panel), guide([[['dpad'], 'えらぶ'], [['interact'], '決める']]));
    const layer = shell.open(el, {label: 'みんなの アトリエじま', back: () => { if (hasSave && panel.querySelector('form')) home(); }, initial: () => panel.querySelector('.aj-primary'), onClose: () => { art_.stop(); resolve(out); }});
    const art_ = paint(back, {seed: 21, animate: !ctx.still()}); gate(); el.addEventListener('click', enter);
  });
}
