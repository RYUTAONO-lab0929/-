// 画面の重なり、フォーカス、キー入力を一か所で受け持つ。聞き手(listener)は全体で一つだけ。
import {actionFor, pickNext} from './input.js';
const FOCUS = 'button:not([disabled]),input:not([disabled]),a[href],summary,[tabindex="0"]';
const isText = el => el?.matches?.('input[type=text],textarea') ?? false;
const DIRS = new Set(['up', 'down', 'left', 'right']);

export function createShell({host, flag = host, getKeys, onDevice = () => {}, onChange = () => {}}) {
  const layers = []; let capture = null;
  const top = () => layers.at(-1);
  const focusables = el => [...el.querySelectorAll(FOCUS)].filter(e => e.tabIndex >= 0 && e.getClientRects().length && !e.closest('[inert]') && getComputedStyle(e).visibility !== 'hidden');
  const active = () => { const a = document.activeElement; return top()?.el.contains(a) && a !== top().el ? a : null; };
  const focus = el => { el?.focus({preventScroll: true}); el?.scrollIntoView?.({block: 'nearest', inline: 'nearest'}); };

  function move(dir) {
    const l = top(), a = active(), list = focusables(l.el).filter(e => e !== a);
    if (!list.length) return true;
    if (!a) { focus(l.initial?.() ?? list[0]); return true; }
    const r = e => { const b = e.getBoundingClientRect(); return {x: b.x, y: b.y, w: b.width, h: b.height}; };
    const i = pickNext(r(a), list.map(r), dir); if (i >= 0) focus(list[i]); return true;
  }
  function slide(el, dir) {
    const before = el.value; dir === 'right' ? el.stepUp() : el.stepDown();
    if (el.value !== before) { el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }
    return true;
  }
  function handle(action, ctx = {}) {
    const l = top(); if (!l) return false;
    flag.dataset.input = 'keys';
    if (capture) { if (action === 'back' || action === 'menu') { const f = capture; capture = null; f(null); } return true; }
    if (l.onAction?.(action, {...ctx, active: active()}) === true) return true;
    const a = active();
    if (action === 'back') { if (!ctx.repeat) l.back?.(); return true; }
    if (DIRS.has(action)) return a?.type === 'range' && (action === 'left' || action === 'right') ? slide(a, action) : move(action);
    if (action === 'interact') {
      if (ctx.repeat) return true;
      if (a) isText(a) ? move('down') : a.click(); else focus(l.initial?.() ?? focusables(l.el)[0]);
      return true;
    }
    return action !== 'compare' && !ctx.key;
  }
  // 右スティックで、いま読んでいる所を送る
  function axis(a, dt) {
    const l = top(); if (!l) return; if (Math.hypot(a.rx, a.ry, a.lx, a.ly) > .1) flag.dataset.input = 'keys';
    if (l.onAxis?.(a, dt, active()) === true || Math.abs(a.ry) < .05) return;
    const can = e => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY);
    let e = active(); while (e && e !== l.el && !can(e)) e = e.parentElement;
    if (!e || !can(e)) e = [...l.el.querySelectorAll('.aj-scroll')].find(x => x.getClientRects().length && can(x));
    if (e) e.scrollTop += a.ry * 900 * Math.min(dt, .1);
  }
  function cycle(back) {
    const list = focusables(top().el); if (!list.length) return;
    const i = list.indexOf(document.activeElement);
    focus(list[i < 0 ? (back ? list.length - 1 : 0) : (i + (back ? -1 : 1) + list.length) % list.length]);
  }
  function onKey(e) {
    if (!layers.length) return;
    if (e.isComposing || e.keyCode === 229) return e.stopPropagation();
    if (capture) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) { const f = capture; capture = null; f(e); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    flag.dataset.input = 'keys'; onDevice('keys');
    if (e.code === 'Tab') { e.preventDefault(); cycle(e.shiftKey); return e.stopPropagation(); }
    const typing = isText(document.activeElement);
    if (!typing || ['Escape', 'Enter', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      const a = typing ? {Escape: 'back', Enter: 'interact', ArrowUp: 'up', ArrowDown: 'down'}[e.code] : actionFor(e, getKeys());
      if (top().onKey?.(e, {typing}) === true || (a && handle(a, {repeat: e.repeat, key: true}))) e.preventDefault();
    }
    e.stopPropagation();
  }
  const onPointer = () => { flag.dataset.input = 'pointer'; };
  // 画面の外へフォーカスが逃げたら戻す
  const onFocus = e => { const l = top(); if (l && !l.el.contains(e.target)) focus(focusables(l.el)[0] ?? l.el); };
  addEventListener('keydown', onKey, true); addEventListener('pointerdown', onPointer, true); document.addEventListener('focusin', onFocus);

  return {
    open(el, {onAction, onAxis, onKey: k, back, initial, label, onClose} = {}) {
      const restore = document.activeElement; const under = top();
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); if (label) el.setAttribute('aria-label', label); el.tabIndex = -1;
      if (under) under.el.inert = true;
      const layer = {el, onAction, onAxis, onKey: k, back, initial, closed: false, close() {
        if (layer.closed) return; layer.closed = true; capture = null;
        const i = layers.indexOf(layer), wasTop = i === layers.length - 1; layers.splice(i, 1); onClose?.(); el.remove(); onChange();
        if (wasTop && top()) { top().el.inert = false; focus(restore?.isConnected && top().el.contains(restore) ? restore : top().initial?.() ?? focusables(top().el)[0]); }
        else if (!layers.length) document.activeElement?.blur?.();
      }};
      host.append(el); layers.push(layer); onChange(); focus(initial?.() ?? focusables(el)[0] ?? el); return layer;
    },
    capture(fn) { capture = fn; }, handle, axis, focus, focusables, isOpen: () => layers.length > 0, top, active,
    dispose() { [...layers].reverse().forEach(l => l.close()); removeEventListener('keydown', onKey, true); removeEventListener('pointerdown', onPointer, true); document.removeEventListener('focusin', onFocus); },
  };
}
