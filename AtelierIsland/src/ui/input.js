// 操作名とキーの対応。DOMに触らない。統合側もここを使えば、画面の表示と実際のキーがずれない。
export const ACTIONS = ['up', 'down', 'left', 'right', 'interact', 'back', 'notebook', 'compare', 'zoomIn', 'zoomOut', 'tabPrev', 'tabNext'];
export const ACTION_LABELS = {up: '上へ', down: '下へ', left: '左へ', right: '右へ', interact: '調べる・決める', back: 'もどる',
  notebook: '手帳', compare: '見くらべる', zoomIn: '近づく', zoomOut: '離れる', tabPrev: '前のページ', tabNext: '次のページ'};
export const DEFAULT_KEYS = {up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', interact: 'KeyE', back: 'Escape',
  notebook: 'Tab', compare: 'Space', zoomIn: 'Equal', zoomOut: 'Minus', tabPrev: 'KeyQ', tabNext: 'KeyR'};
// 変更できない予備のキー。割り当てを失敗しても、必ず戻れる。
export const FIXED_KEYS = {up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  interact: ['Enter', 'NumpadEnter'], back: ['Escape'], zoomIn: ['NumpadAdd'], zoomOut: ['NumpadSubtract']};
// Xboxコントローラーの表示。色ではなく文字で見分ける。
export const PAD_LABELS = {interact: 'A', back: 'B', compare: 'X', notebook: 'Y', tabPrev: 'LB', tabNext: 'RB', zoomOut: 'LT', zoomIn: 'RT', menu: 'メニュー', reticle: 'L', pan: 'R', dpad: '十字', swap: 'Y', scroll: 'R'};
const RESERVED = new Set(Object.values(FIXED_KEYS).flat());
const NEVER = /^(Meta|OS|Control|Alt|CapsLock|F\d+|Unidentified|Process|Lang\d|Convert|NonConvert|KanaMode)/;

export function resolveKeys(saved) {
  const out = {back: 'Escape'}; const used = new Set(['Escape']);
  for (const a of ACTIONS) {
    if (a === 'back') continue;
    const v = Array.isArray(saved?.[a]) ? saved[a][0] : saved?.[a];
    if (typeof v === 'string' && v && !NEVER.test(v) && !used.has(v) && (!RESERVED.has(v) || FIXED_KEYS[a]?.includes(v))) { out[a] = v; used.add(v); }
  }
  for (const a of ACTIONS) if (!out[a]) {
    const d = DEFAULT_KEYS[a]; out[a] = used.has(d) ? null : d; used.add(d);
  }
  return out;
}
export function actionFor(e, keys) {
  if (!e || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return null;
  for (const a of ACTIONS) if (keys[a] === e.code) return a;
  for (const a in FIXED_KEYS) if (FIXED_KEYS[a].includes(e.code)) return a;
  if (e.key === '+') return 'zoomIn'; // 日本語配列の Shift+; など
  if (e.key === '-') return 'zoomOut';
  return null;
}
// 同じキーがほかで使われていたら入れ替える。使えないキーなら ok:false。
export function rebind(keys, action, code) {
  if (action === 'back') return {ok: false, reason: 'もどるは、いつでも Esc です'};
  if (!ACTIONS.includes(action) || !code || NEVER.test(code)) return {ok: false, reason: 'このキーは使えません'};
  const own = FIXED_KEYS[action]?.includes(code);
  if (RESERVED.has(code) && !own) return {ok: false, reason: 'このキーは、いつでも使えるように空けてあります'};
  const next = {...keys}; const other = ACTIONS.find(a => a !== action && keys[a] === code);
  if (other) {   // 予備の固定キーは渡さない。渡すと両方が同じ操作になる
    const free = [keys[action], DEFAULT_KEYS[action], DEFAULT_KEYS[other], ...Object.values(DEFAULT_KEYS)].find(k => k && k !== code && !RESERVED.has(k) && !ACTIONS.some(a => a !== action && a !== other && keys[a] === k));
    next[other] = free ?? null;
  }
  next[action] = code;
  return {ok: true, keys: next, swapped: other ?? null};
}
const NAMES = {Space: 'スペース', Tab: 'Tab', Escape: 'Esc', Enter: 'Enter', NumpadEnter: 'Enter', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Equal: '+', Minus: '−', NumpadAdd: '+', NumpadSubtract: '−', ShiftLeft: '左Shift', ShiftRight: '右Shift', Backspace: 'BS', Delete: 'Del',
  BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backquote: '`', IntlRo: 'ろ', IntlYen: '¥'};
export function keyLabel(code) {
  if (!code) return 'なし';
  return NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'テンキー');
}

// 案内に出す文字。pad と keys で切り替える。
export const hintLabel = (action, device, keys) => device === 'pad' ? PAD_LABELS[action] ?? '' : ({swap: 'Tab', scroll: 'ホイール', reticle: '矢印', pan: 'ドラッグ', dpad: '矢印', menu: 'Esc'})[action] ?? keyLabel(keys[action] ?? FIXED_KEYS[action]?.[0]);
// 保存する形。統合側の setKeys にそのまま渡せる配列にする。
export const keysToSave = keys => Object.fromEntries(ACTIONS.map(a => [a, [...new Set([keys[a], ...(FIXED_KEYS[a] ?? [])].filter(Boolean))]]));

// 上下左右でのフォーカス移動。from と候補の矩形から、向きに合う一番近いものを選ぶ。
export function pickNext(from, rects, dir) {
  const c = r => ({x: r.x + r.w / 2, y: r.y + r.h / 2}); const a = c(from);
  let best = -1, score = Infinity;
  const horiz = dir === 'left' || dir === 'right', sign = dir === 'right' || dir === 'down' ? 1 : -1;
  rects.forEach((r, i) => {
    const b = c(r);
    const main = (horiz ? b.x - a.x : b.y - a.y) * sign; if (main <= 2) return;
    // 端どうしの隙間で測ると、大きさの違うボタンでも自然に移る
    const gap = Math.max(0, horiz ? (sign > 0 ? r.x - (from.x + from.w) : from.x - (r.x + r.w)) : (sign > 0 ? r.y - (from.y + from.h) : from.y - (r.y + r.h)));
    const overlap = horiz ? Math.min(from.y + from.h, r.y + r.h) - Math.max(from.y, r.y) : Math.min(from.x + from.w, r.x + r.w) - Math.max(from.x, r.x);
    const side = overlap > 0 ? 0 : -overlap + 30;
    const v = gap + main * .15 + side * 2.2 + (horiz ? Math.abs(b.y - a.y) : Math.abs(b.x - a.x)) * .12;
    if (v < score) { score = v; best = i; }
  });
  return best;
}
