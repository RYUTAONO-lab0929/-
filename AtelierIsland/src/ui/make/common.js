// 「作る」画面が共通で使う道具。書式の読み込み、コントローラーの押しっぱなし、確かめる窓、品物の図。
import {h, fill, icon, button, art} from '../dom.js';
import {SIZE} from './logic.js';

// 書式は一度だけ。届くまで待つが、届かなくても遊べるように長くは待たない
export const styled = typeof document === 'undefined' ? Promise.resolve() : new Promise(done => {
  const link = h('link', {rel: 'stylesheet', href: new URL('./make.css', import.meta.url).href, onload: () => done(), onerror: () => done()}); document.head.append(link); setTimeout(done, 2500);
});

const pads = () => { try { return [...(navigator.getGamepads?.() ?? [])].filter(g => g?.connected && g.mapping === 'standard'); } catch { return []; } };
/** Aが押されたままか。コントローラーが読めない環境では null */
export const padHeld = i => { const p = pads(); return p.length ? p.some(g => g.buttons[i]?.pressed) : null; };
/** いまの上下左右が、十字ではなくスティックから来たものか */
export const fromStick = () => pads().some(g => Math.hypot(g.axes[0] ?? 0, g.axes[1] ?? 0) > .35 && ![12, 13, 14, 15].some(i => g.buttons[i]?.pressed));
export function rumble(ctx, strong = .3, ms = 90) {
  if (ctx.rumble) return ctx.rumble(strong, ms); if (ctx.device?.() !== 'pad') return;
  pads()[0]?.vibrationActuator?.playEffect?.('dual-rumble', {duration: ms, strongMagnitude: strong, weakMagnitude: strong})?.catch?.(() => {});
}

/** えらんで答える小さな窓。Bは back の答え */
export const ask = (ctx, {title, lines = [], choices, back, picture}) => new Promise(resolve => {
  let answer = back; const at = performance.now() + 200;
  const btns = choices.map(c => button(c.label, () => { if (performance.now() < at) return; ctx.sfx('ui.tap'); answer = c.id; layer.close(); }, {kind: c.kind ?? ''}));
  const layer = ctx.shell.open(h('div.veil', {}, h('div.wrapped.mk-ask', {}, picture, h('h2', {text: title}), lines.map(t => h('p', {text: t})), h('div.mk-stack', {}, btns)), ctx.guide([[['dpad'], 'えらぶ'], [['interact'], '決める'], [['back'], 'もどる']])),
    {label: title, initial: () => btns[0], back: () => layer.close(), onAction: a => !['up', 'down', 'left', 'right', 'interact', 'back'].includes(a), onClose: () => resolve(answer)});
});
export const notice = (text, bad) => h('p.notice' + (bad ? '.bad' : ''), {role: bad ? 'alert' : 'status'}, icon(bad ? 'warn' : 'check'), h('span', {text}));
export const say = (el, text, bad) => fill(el, text && notice(text, bad));

/** 自作絵を、にじまない正方形の絵にする */
export function creationCanvas(creation, scale = 8) {
  const k = Math.max(1, Math.round(scale) || 1), c = h('canvas.mk-pixels', {width: SIZE * k, height: SIZE * k, role: 'img', 'aria-label': creation?.title ? `自作の絵『${creation.title}』` : '自作の絵'}), g = c.getContext('2d');
  for (let i = 0; i < SIZE * SIZE; i++) { g.fillStyle = creation?.palette?.[parseInt(creation?.cells?.[i] ?? '0', 16)] ?? creation?.palette?.[0] ?? '#fbf6ea'; g.fillRect(i % SIZE * k, (i / SIZE | 0) * k, k, k); }
  return c;
}
export const framed = (canvas, title) => h('div.mk-framed', {}, h('div.mk-frame', {}, canvas), title != null && h('span.mk-plate', {text: title}));

// 道具と品物の図。色は変数 --c だけで渡す
const G = (d, w = 2) => `<g fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
const TOOLS = {
  pen: G('<path d="M4 20l1-5L16 4l4 4L9 19zM13.500 6.500l4 4"/>'), fill: G('<path d="M5 12l8-8 7 7-8 8a2 2 0 0 1-3 0l-4-4a2 2 0 0 1 0-3zM5.500 13h13"/><path d="M21 15c1.500 2.500 1.500 4 0 4s-1.500-1.500 0-4z"/>'),
  line: G('<path d="M6 18L18 6"/><circle cx="4.500" cy="19.500" r="2"/><circle cx="19.500" cy="4.500" r="2"/>'), erase: G('<path d="M9 20l-5-5a2 2 0 0 1 0-3l8-8 8 8-8 8zM8 8l8 8M9 20h11"/>'),
  mirror: G('<path d="M12 3v18" stroke-dasharray="2.500 3"/><path d="M9 7L3 17h6zM15 7l6 10h-6z"/>'), mark: G('<rect x="3.500" y="3.500" width="17" height="17" rx="2"/><path d="M8 9h8M12 9v7"/>'),
  stencil: G('<rect x="4" y="3" width="16" height="18" rx="1.500" stroke-dasharray="3 2.500"/><path d="M8 16l3-5 2 3 1.500-2 2 4z"/>'), clear: G('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'), turn: G('<path d="M19 12a7 7 0 1 1-2-5l2 2M19 4v5h-5"/>'),
};
export const toolIcon = n => art(TOOLS[n], '0 0 24 24', 'icon');
export const toolButton = (label, name, onclick, props = {}) => { const {key, ...p} = props; return h('button.btn.tool.mk-tool', {onclick, ...p}, toolIcon(name), h('span', {text: label}), key); };

const S = 'stroke="#3a2820" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"', C = 'fill="var(--c)"';
const ITEMS = {
  flower: `<path d="M24 26v18M24 38c-6 0-9-3-10-7 6 0 9 2 10 7zM24 42c6 0 9-3 10-7-6 0-9 2-10 7z" fill="#7fae7a" ${S}/><g ${C} ${S}><circle cx="24" cy="9" r="6"/><circle cx="33" cy="15" r="6"/><circle cx="30" cy="25" r="6"/><circle cx="18" cy="25" r="6"/><circle cx="15" cy="15" r="6"/></g><circle cx="24" cy="18" r="5" fill="#fff1b8" ${S}/>`,
  pigment: `<path d="M12 18h24v20a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5z" fill="#fffaf0" ${S}/><path d="M13 27c5-3 8 2 12 0s7-2 10 0v11a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4z" ${C}/><path d="M12 18h24v20a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5z" fill="none" ${S}/><path d="M10 10h28v8H10z" fill="#c79a5f" ${S}/><path d="M16 23v8" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/>`,
  shell: `<path d="M24 42l-6-5C8 33 5 24 8 15c4-7 28-7 32 0 3 9 0 18-10 22z" ${C} ${S}/><path d="M24 41V11M24 41L14 13M24 41l10-28M22 41L8 22M26 41l14-19" fill="none" stroke="#3a2820" stroke-width="1.300" opacity=".65"/>`,
  fish: `<path d="M4 14l10 8c5-7 13-10 20-7 5 2 9 6 10 9-1 3-5 7-10 9-7 3-15 0-20-7L4 34c2-7 2-13 0-20z" ${C} ${S}/><circle cx="36" cy="22" r="2.200" fill="#3a2820"/><path d="M29 18c-3 4-3 8 0 12M20 21c2 2 2 4 0 6" fill="none" ${S}/>`,
  stone: `<path d="M8 32l5-15 12-7 13 8 3 14-8 8H15z" ${C} ${S}/><path d="M13 17l11 7 14-6M24 24l-3 16" fill="none" stroke="#3a2820" stroke-width="1.500" opacity=".7"/>`,
  fruit: `<circle cx="24" cy="28" r="15" ${C} ${S}/><path d="M24 14c0-5 4-9 11-9 0 6-4 9-11 9z" fill="#7fae7a" ${S}/><path d="M15 25c1-4 3-5 6-6" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/>`,
  furniture: `<path d="M8 26h32v7H8zM11 33v9M37 33v9M10 26V12h28v14" ${C} ${S}/><path d="M10 19h28" fill="none" ${S}/>`,
  plant: `<path d="M24 30C10 28 8 18 9 9c10 1 15 8 15 21zM24 30c0-12 6-18 15-18 1 10-4 17-15 18z" ${C} ${S}/><path d="M14 30h20l-3 13H17z" fill="#c98f63" ${S}/>`,
  gift: `<path d="M8 20h32v22H8z" ${C} ${S}/><path d="M6 14h36v8H6zM24 14v28" fill="#fffaf0" ${S}/><path d="M24 14c-8 0-12-3-10-7s8 0 10 7zM24 14c8 0 12-3 10-7s-8 0-10 7z" fill="#e9806e" ${S}/>`,
  decor: `<path d="M12 44V8" fill="none" stroke="#3a2820" stroke-width="3" stroke-linecap="round"/><path d="M13 9c8-4 14 5 25 0v17c-11 5-17-4-25 0z" ${C} ${S}/><path d="M5 44h16" ${S}/>`,
};
const PIECE = {
  'decor-bench': `<path d="M6 22h36v6H6zM10 28v13M38 28v13M8 12h32v5H8zM12 17v5M36 17v5" ${C} ${S}/>`, 'decor-lamp': `<path d="M24 44V20M17 44h14" fill="none" stroke="#3a2820" stroke-width="3" stroke-linecap="round"/><path d="M17 9h14l3 12H14zM20 5h8v4h-8z" ${C} ${S}/>`,
  'decor-planter': `<g fill="#7fae7a" ${S}><circle cx="15" cy="19" r="7"/><circle cx="33" cy="19" r="7"/><circle cx="24" cy="14" r="8"/></g><path d="M7 25h34l-4 17H11z" ${C} ${S}/>`, 'decor-flowerbed': `<path d="M4 34h40v8H4z" fill="#a9754c" ${S}/><g ${C} ${S}><circle cx="12" cy="24" r="6"/><circle cx="24" cy="19" r="6"/><circle cx="36" cy="24" r="6"/></g><path d="M12 30v4M24 25v9M36 30v4" ${S}/>`,
  'decor-arch': `<path d="M7 44V22a17 17 0 0 1 34 0v22h-8V23a9 9 0 0 0-18 0v21z" ${C} ${S}/>`, 'decor-statue': `<path d="M12 37h24v7H12zM17 37c-2-8 0-13 3-16h8c3 3 5 8 3 16z" ${C} ${S}/><circle cx="24" cy="13" r="7" ${C} ${S}/>`,
  'decor-easel': `<path d="M24 4v8M14 44l8-34M34 44l-8-34M24 32v12" fill="none" stroke="#3a2820" stroke-width="3" stroke-linecap="round"/><path d="M10 12h28v19H10z" ${C} ${S}/><path d="M14 27l6-8 5 5 4-4 5 7z" fill="#fffaf0" ${S}/>`,
};
export function itemIcon(item) {
  if (item?.id && !BROKEN.has(item.id)) { const pic = h('img.mk-item', {src: `assets/items/${item.id}.png`, alt: '', draggable: false}); pic.onerror = () => { BROKEN.add(item.id); pic.replaceWith(drawn(item)); }; return pic; }
  return drawn(item);
}
const BROKEN = new Set();
/** 絵が読めない時だけ使う、線の絵 */
function drawn(item) { const el = art(PIECE[item.id] ?? ITEMS[item.kind] ?? ITEMS.gift, '0 0 48 48', 'mk-item'); el.style.setProperty('--c', /^#[0-9a-f]{3,8}$/i.test(item.color ?? '') ? item.color : '#d9b45e'); return el; }
