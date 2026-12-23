// 絵を見る窓。1枚、または図録と並べた2枚を、同じ倍率・同じ位置・同じ光で映す。計算は view.js。
import {h, cls, button, fill} from './dom.js';
import * as V from './view.js';
const PAD = 34, LENS = 220;

export function createViewer({hint: badge, device, labels = {offer: 'この額の絵', reference: '図録の写真'}, onMarks, onMode, canMark = true, free = false, sfx = () => {}}) {
  let view = {cx: .5, cy: .5, s: 1}, img = null, box = null, mode = 'offer', points = [], regions = [], tool = null, lens = false, lensAt = null, steer = false, anim = 0, ret = null, axes = {lx: 0, ly: 0}, nudge = null, nudgeTimer = 0;
  const limits = {pad: PAD};
  const pane = key => {
    const pic = h('img.pic', {alt: '', draggable: 'false'}), over = h('div.over'), aim = h('div.cross', {hidden: true, 'aria-hidden': 'true'}), glass = h('img.pic', {alt: '', draggable: 'false'}), lensEl = h('div.lens', {hidden: true, 'aria-hidden': 'true'}, glass, h('i.lens-dot'));
    const el = h('div.pane', {}, h('div.mount', {}, pic, h('div.glow')), over, lensEl, aim, h('div.pane-tag', {text: labels[key]}));
    return {key, el, pic, over, glass, lensEl, aim};
  };
  const P = {offer: pane('offer'), reference: pane('reference')};
  const panes = [P.offer, P.reference], shown = () => panes.filter(p => mode === 'both' || p.key === mode);
  const note = h('div.stage-note', {role: 'status'});
  const stage = h('div.stage', {tabindex: '0', role: 'group', 'aria-roledescription': '絵を見る窓'}, h('div.panes', {}, P.offer.el, P.reference.el), note);
  const zoomText = h('output.zoom-text', {'aria-live': 'off'});

  const T = {};
  const tool_ = (id, label, ic, fn, key) => T[id] = button(label, () => { sfx('ui.tap'); fn(); }, {kind: 'tool', ic, key, title: label});
  const bar = h('div.toolbar', {role: 'toolbar', 'aria-label': '見る道具'},
    h('div.tool-group', {}, tool_('out', '離れる', 'minus', () => zoom(1 / 1.35)), zoomText, tool_('in', '近づく', 'plus', () => zoom(1.35)), tool_('fit', '全体', 'fit', fit), tool_('one', '等倍', null, oneToOne)),
    h('div.tool-group', {}, tool_('compare', '見くらべる', 'compare', () => setMode(mode === 'both' ? 'offer' : 'both'), badge('compare')), tool_('lens', '虫めがね', 'loupe', () => setLens(!lens)),
      canMark && tool_('mark', 'しるし', 'mark', () => setTool(tool === 'mark' ? null : 'mark')), tool_('light', '中立光', 'light', () => setLight(!neutral))));
  T.in.classList.add('aj-icon-only'); T.out.classList.add('aj-icon-only');
  let neutral = true;

  // 描画 ---------------------------------------------------------------
  let queued = 0;
  const draw = () => { queued ||= requestAnimationFrame(paint); };
  function paint() {
    queued = 0; if (!img || !box) return;
    const tl = V.toScreen(view, img, box, {x: 0, y: 0});
    for (const p of panes) {
      const m = p.el.firstChild; m.style.width = img.w * view.s + 'px'; m.style.height = img.h * view.s + 'px'; m.style.transform = `translate(${tl.x}px,${tl.y}px)`;
      [...p.over.children].forEach(el => {
        const d = el._at; if (!d) return; const q = V.toScreen(view, img, box, d);
        el.style.transform = `translate(${q.x}px,${q.y}px)`;
        if (d.w) { el.style.width = d.w * img.w * view.s + 'px'; el.style.height = d.h * img.h * view.s + 'px'; }
      });
      p.aim.hidden = !steer; if (steer) p.aim.style.transform = `translate(${ret.x}px,${ret.y}px)`;
      const on = lens && lensAt; p.lensEl.hidden = !on;
      if (on) {
        const q = V.toImage(view, img, box, lensAt), t = V.loupeTransform(view, img, LENS, q);
        p.lensEl.style.transform = `translate(${lensAt.x - LENS / 2}px,${lensAt.y - LENS / 2}px)`;
        p.glass.style.width = img.w * t.s + 'px'; p.glass.style.height = img.h * t.s + 'px'; p.glass.style.transform = `translate(${t.x}px,${t.y}px)`;
      }
    }
    zoomText.textContent = Math.round(view.s * 100) + '%';
    cls(stage, 'zoomed', !V.isFit(view, img, box, PAD));
    T.in.disabled = view.s >= V.MAX_SCALE * .999; T.out.disabled = V.isFit(view, img, box, PAD);
  }
  function overlay() {
    for (const p of panes) fill(p.over,
      regions.map(r => { const el = h('div.region' + (r.soft ? '.region-soft' : ''), {}, r.label && h('span', {text: r.label})); el._at = r; return el; }),
      points.map((q, i) => { const el = h('div.pin', {}, h('b', {text: String(i + 1)})); el._at = q; return el; }));
    draw();
  }
  const reduced = () => stage.closest('.aj-ui')?.classList.contains('aj-still');
  function glide(to) {
    cancelAnimationFrame(anim); to = V.clampView(to, img, box, limits); if (reduced()) { view = to; return draw(); }
    const from = view, t0 = performance.now(), k = Math.log(to.s / from.s);
    const tick = now => {
      const t = Math.min(1, (now - t0) / 260), e = 1 - (1 - t) ** 3;
      view = {s: from.s * Math.exp(k * e), cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e}; draw(); if (t < 1) anim = requestAnimationFrame(tick);
    };
    anim = requestAnimationFrame(tick);
  }
  const mid = () => ({x: box.w / 2, y: box.h / 2});
  function zoom(f, at = mid()) { if (img && box) glide(V.zoomAt(view, img, box, f, at, limits)); }
  function fit() { if (img && box) glide(V.fitView(img, box, PAD)); }
  function oneToOne() { if (img && box) glide(V.zoomAt(view, img, box, 1 / view.s, mid(), limits)); }
  function lookAt(r) {
    if (!img || !box) return; const room = 2.2;
    const s = Math.min(box.w / (r.w * img.w * room), box.h / (r.h * img.h * room), 3);
    glide({cx: r.x + r.w / 2, cy: r.y + r.h / 2, s});
  }
  function measure() {
    const el = shown()[0].el, next = {w: el.clientWidth, h: el.clientHeight}; if (!next.w || !next.h) return;
    if (img) { cancelAnimationFrame(anim); view = V.refit(view, img, box, next, limits); }
    box = next; if (ret) ret = {x: V.clamp(ret.x, 0, box.w), y: V.clamp(ret.y, 0, box.h)}; draw();
  }

  // 状態 ---------------------------------------------------------------
  const press = (b, on) => b && b.setAttribute('aria-pressed', String(!!on));
  function setMode(m) { mode = m; panes.forEach(p => { p.el.hidden = !shown().includes(p); }); cls(stage, 'both', m === 'both'); press(T.compare, m === 'both'); measure(); onMode?.(m); }
  function setLens(on) { lens = on; lensAt = on && box ? mid() : null; press(T.lens, on); cls(stage, 'lensing', on); draw(); }
  function setTool(t) { tool = t; press(T.mark, t === 'mark'); cls(stage, 'marking', t === 'mark'); say(t === 'mark' ? `気になる所を押すと、しるしが付きます（${V.MAX_MARKS}つまで）` : ''); }
  function setLight(on) { neutral = on; press(T.light, on); cls(stage, 'lamp', !on); }
  function setSteer(on) {
    if (on && !box) return; steer = on; if (on) { ret ??= mid(); if (lens) lensAt = ret; }
    say(on ? guide() : tool === 'mark' ? '気になる所を押すと、しるしが付きます' : ''); draw();
  }
  const guide = () => device() === 'pad'
    ? [badge('reticle'), h('span', {text: '照準'}), badge('pan'), h('span', {text: '絵を送る'}), badge('zoomOut'), badge('zoomIn'), h('span', {text: '倍率'}), canMark && [badge('interact'), h('span', {text: 'しるし'})]]
    : [badge('reticle'), h('span', {text: '照準'}), badge('zoomOut'), badge('zoomIn'), h('span', {text: '倍率'}), canMark && [badge('interact'), h('span', {text: 'しるし'})], badge('back'), h('span', {text: '手をはなす'})];
  // 照準を動かす。端では絵のほうが動く
  function aim(dx, dy) { cancelAnimationFrame(anim); ({view, ret} = V.moveReticle(view, img, box, ret, dx, dy, limits)); if (lens) lensAt = ret; draw(); }
  function flushNudge() { clearTimeout(nudgeTimer); if (nudge && steer && img && Math.hypot(axes.lx, axes.ly) < .3) aim(-D[nudge][0] * 36, -D[nudge][1] * 36); nudge = null; }
  let noteTimer = 0;
  const say = (t, ms) => { clearTimeout(noteTimer); fill(note, [t]); if (ms) noteTimer = setTimeout(() => setSteer(steer), ms); };
  function setPoints(p, silent) { points = p; overlay(); if (!silent) onMarks?.(points); }
  function markAt(at) {
    const i = V.hitMark(points, view, img, box, at);
    if (i >= 0) { sfx('ui.tap'); return setPoints(V.removeMark(points, i)); }
    const p = V.toImage(view, img, box, at); if (!V.inImage(p)) return;
    if (points.length >= V.MAX_MARKS) return say(`しるしは${V.MAX_MARKS}つまで。付けたしるしを押すと、外せます`, 2600);
    sfx('brush'); setPoints(V.addMark(points, p));
  }

  // 指・マウス -----------------------------------------------------------
  const touch = new Map(); let travel = 0;
  const local = e => { const p = shown().find(p => p.el.contains(e.target)) ?? shown()[0], b = p.el.getBoundingClientRect(), k = p.el.clientWidth / b.width || 1; return {x: (e.clientX - b.x) * k, y: (e.clientY - b.y) * k}; };
  stage.addEventListener('pointerdown', e => {
    if (!img || e.button > 0) return; stage.setPointerCapture(e.pointerId); touch.set(e.pointerId, {...local(e), base: local(e), raw: {x: e.clientX, y: e.clientY}}); if (touch.size === 1) travel = 0; else travel = 99;
    cancelAnimationFrame(anim); setSteer(false);
  });
  stage.addEventListener('pointermove', e => {
    if (!img || !box) return; const t = touch.get(e.pointerId);
    if (!t) { if (lens) { lensAt = local(e); draw(); } return; }
    const now = {x: t.base.x + e.clientX - t.raw.x, y: t.base.y + e.clientY - t.raw.y}; const before = [...touch.values()].map(p => ({x: p.x, y: p.y}));
    travel += Math.hypot(now.x - t.x, now.y - t.y); const dx = now.x - t.x, dy = now.y - t.y; t.x = now.x; t.y = now.y;
    if (touch.size === 2) view = V.pinch(view, img, box, before, [...touch.values()].map(p => ({x: p.x, y: p.y})), limits);
    else if (travel > 4) { view = V.panBy(view, img, box, dx, dy, limits); stage.classList.add('aj-dragging'); }
    if (lens) lensAt = now; draw();
  });
  const up = e => {
    const t = touch.get(e.pointerId); if (!t) return; touch.delete(e.pointerId); stage.classList.remove('aj-dragging');
    if (e.type === 'pointerup' && travel <= 4 && !touch.size && tool === 'mark') markAt({x: t.x, y: t.y});
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('pointerleave', () => { if (lens && !steer && !touch.size) { lensAt = null; draw(); } });
  stage.addEventListener('dblclick', e => { if (tool || !img) return; V.isFit(view, img, box, PAD) ? zoom(Math.max(2, 1 / view.s), local(e)) : fit(); });
  stage.addEventListener('wheel', e => { if (!img || !box) return; e.preventDefault(); cancelAnimationFrame(anim); view = V.zoomAt(view, img, box, V.wheelFactor(e), local(e), limits); draw(); }, {passive: false});
  stage.addEventListener('focus', () => { if (!free && stage.closest('.aj-ui')?.dataset.input === 'keys' && !steer) { device() === 'pad' ? setSteer(true) : say([badge('interact'), h('span', {text: 'で、絵にさわる'})], 4000); } });
  stage.addEventListener('blur', () => setSteer(false));
  const ro = new ResizeObserver(measure); ro.observe(stage);

  const D = {left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1]};
  setMode('offer'); setLight(true); setLens(false); setTool(null);

  return {
    stage, bar, setMode, setTool, setPoints: p => setPoints(p, true), fit, lookAt, zoom,
    get mode() { return mode; }, get view() { return {...view}; },
    setRegions(r) { regions = r; overlay(); },
    clear(text = '絵をひらいています') { img = null; for (const p of panes) { p.pic.removeAttribute('src'); p.glass.removeAttribute('src'); } cls(stage, 'empty', true); say(text); points = []; regions = []; overlay(); },
    show({offer, reference, alt}) {
      img = {w: offer.w, h: offer.h}; for (const [k, v] of [['offer', offer], ['reference', reference]]) { P[k].pic.src = v.url; P[k].glass.src = v.url; P[k].pic.alt = `${alt}、${labels[k]}`; }
      cls(stage, 'empty', false); say(''); setTool(tool); box = null; measure(); view = V.fitView(img, box ?? {w: 1, h: 1}, PAD); ret = null; overlay();
      if (!free && (steer || (document.activeElement === stage && device() === 'pad'))) setSteer(true);
    },
    fail(retry) { cls(stage, 'empty', true); fill(note, h('span', {text: '絵をひらけませんでした。'}), button('もう一度', retry, {kind: 'small'})); },
    onAction(a, {active}) {
      const at = steer ? ret : undefined;
      if (a === 'zoomIn' || a === 'zoomOut') { zoom(a === 'zoomIn' ? 1.35 : 1 / 1.35, at); return true; }
      if (a === 'compare') { sfx('ui.tap'); setMode(mode === 'both' ? 'offer' : 'both'); if (steer) say(guide()); return true; }
      if (active !== stage || !img || !box) return false;
      if (free) { if (!D[a]) return false; if (Math.hypot(axes.lx, axes.ly) < .3) { cancelAnimationFrame(anim); view = V.panBy(view, img, box, D[a][0] * 70, D[a][1] * 70, limits); draw(); } return true; }   // 照準なしで、絵そのものを動かす
      if (!steer) { if (a === 'interact' || (device() === 'pad' && D[a])) { setSteer(true); return true; } return false; }
      if (a === 'back') { if (device() === 'pad') return false; setSteer(false); return true; }
      if (a === 'interact') { if (canMark) markAt(ret); return true; }
      if (D[a]) { flushNudge(); nudge = a; if (device() === 'pad') nudgeTimer = setTimeout(flushNudge, 60); else { axes = {lx: 0, ly: 0}; flushNudge(); } return true; }
      return false;
    },
    onAxis(a, dt, active) {
      axes = a; if (!img || !box) return false; const z = V.triggerFactor(a.lt, a.rt, dt);
      if (Math.abs(z - 1) > 1e-4) { cancelAnimationFrame(anim); view = V.zoomAt(view, img, box, z, steer ? ret : mid(), limits); draw(); }
      if (active !== stage) return false;
      if (free) { const m = V.stickStep(a.lx + a.rx, a.ly + a.ry, dt, 900); if (m.x || m.y) { cancelAnimationFrame(anim); view = V.panBy(view, img, box, -m.x, -m.y, limits); draw(); } return true; }
      const l = V.stickStep(a.lx, a.ly, dt, 560), r = V.stickStep(a.rx, a.ry, dt, 900); if (!steer && (l.x || l.y || r.x || r.y)) setSteer(true);
      if (r.x || r.y) { cancelAnimationFrame(anim); view = V.panBy(view, img, box, -r.x, -r.y, limits); draw(); }
      if (l.x || l.y) aim(l.x, l.y); flushNudge(); return true;
    },
    get steering() { return steer; }, refreshHints() { if (steer) say(guide()); },
    destroy() { ro.disconnect(); cancelAnimationFrame(queued); cancelAnimationFrame(anim); clearTimeout(noteTimer); clearTimeout(nudgeTimer); },
  };
}
