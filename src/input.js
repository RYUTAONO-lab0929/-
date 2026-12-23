// キーボードとXboxコントローラー（Gamepad API の standard 配置）を、共通の操作名へ変える。
export const DEFAULT_KEYS = {up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  interact: ['KeyE'], back: ['Escape'], notebook: ['Tab'], compare: ['Space'], zoomIn: ['Equal'], zoomOut: ['Minus']};
export const PAD = {0: 'interact', 1: 'back', 2: 'compare', 3: 'notebook', 4: 'tabPrev', 5: 'tabNext', 9: 'menu', 12: 'up', 13: 'down', 14: 'left', 15: 'right'};
const DIRS = ['up', 'down', 'left', 'right'];

/** 円形の遊びを取り、残りを0..1に伸ばす */
export function deadzone(x, y, dead = 0.18) {
  const l = Math.hypot(x, y); if (l <= dead) return {x: 0, y: 0};
  const k = Math.min(1, (l - dead) / (0.95 - dead)) / l; return {x: x * k, y: y * k};
}
/** 押した瞬間に1回、0.4秒後から0.11秒ごとに反復 */
export function repeater(first = 0.4, every = 0.11) {
  const t = new Map();
  return (name, down, dt) => {
    if (!down) { t.delete(name); return false; }
    if (!t.has(name)) { t.set(name, first); return true; }
    const left = t.get(name) - dt; if (left <= 0) { t.set(name, every); return true; } t.set(name, left); return false;
  };
}
/** 1台分の生の状態を読む。純粋関数 */
export function readPad(g) {
  const b = i => g.buttons[i]?.pressed || (g.buttons[i]?.value ?? 0) > 0.5, v = i => g.buttons[i]?.value ?? 0;
  const l = deadzone(g.axes[0] ?? 0, g.axes[1] ?? 0), r = deadzone(g.axes[2] ?? 0, g.axes[3] ?? 0), down = {};
  for (const [i, n] of Object.entries(PAD)) down[n] = b(+i);
  const stick = {up: l.y < -.5, down: l.y > .5, left: l.x < -.5, right: l.x > .5};
  return {down, stick, axes: {lx: l.x, ly: l.y, rx: r.x, ry: r.y, lt: v(6), rt: v(7)}, any: Object.values(down).some(Boolean) || Math.hypot(l.x, l.y, r.x, r.y) > 0 || v(6) > .1 || v(7) > .1};
}

export function createInput({onAction, passKeys, onDevice = () => {}, onPad = () => {}}) {
  let keys = DEFAULT_KEYS, device = 'keys', active = null, axes = null, last = performance.now();
  const held = new Set(); let was = {}, rep = repeater();
  const resetPad = () => { was = {}; rep = repeater(); };
  const use = d => { if (d !== device) { device = d; onDevice(d); } };
  const find = code => Object.keys(keys).find(k => keys[k].includes(code));
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '');
  addEventListener('keydown', () => use('keys'), true);   // UIがキーを止めても案内表示は切り替える
  addEventListener('keydown', e => {
    const name = find(e.code); if (!name || e.isComposing) return;
    held.add(e.code); if (passKeys() || typing(e)) return;   // 画面が開いている間のキーはUIが自分で受ける
    e.preventDefault(); if (!e.repeat) onAction(name, e);
  });
  addEventListener('keyup', e => held.delete(e.code)); addEventListener('blur', () => held.clear());
  addEventListener('pointerdown', () => use('keys'));
  addEventListener('gamepaddisconnected', e => { if (e.gamepad.index === active) { active = axes = null; resetPad(); use('keys'); onPad(false); } });
  addEventListener('gamepadconnected', () => onPad(true));
  // ゲームの毎フレーム処理から呼ぶ
  function poll(now = performance.now()) {
    const dt = Math.min(.1, (now - last) / 1000); last = now; axes = null;
    if (!document.hasFocus()) return;
    const pads = [...(navigator.getGamepads?.() ?? [])].filter(g => g?.connected && g.mapping === 'standard');
    const reads = pads.map(g => ({g, r: readPad(g)})), pick = reads.find(p => p.r.any && p.g.index !== active && !reads.find(q => q.g.index === active)?.r.any) ?? reads.find(p => p.g.index === active) ?? reads[0];
    if (!pick) return; if (active !== pick.g.index) { active = pick.g.index; resetPad(); } const {r} = pick; axes = r.axes; if (r.any) use('pad');
    for (const n of Object.values(PAD)) {
      if (DIRS.includes(n)) { if (rep(n, r.down[n] || r.stick[n], dt) && passKeys()) onAction(n, null); }
      else { if (r.down[n] && !was[n]) onAction(n, null); was[n] = r.down[n]; }
    }
  }
  const on = n => keys[n].some(c => held.has(c)) ? 1 : 0;
  return {poll, axes: () => axes, device: () => device,
    axis: () => ({x: on('right') - on('left') + (axes?.lx ?? 0), y: on('down') - on('up') + (axes?.ly ?? 0)}),
    rumble(strong = .3, ms = 90) { const g = navigator.getGamepads?.()[active]; if (device === 'pad') g?.vibrationActuator?.playEffect?.('dual-rumble', {duration: ms, strongMagnitude: strong, weakMagnitude: strong})?.catch?.(() => {}); },
    setKeys(k) { keys = {...DEFAULT_KEYS}; for (const [n, v] of Object.entries(k ?? {})) if (n in keys && v) keys[n] = [v].flat(); held.clear(); }};
}
