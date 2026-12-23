// 小さな見本。大きな写真は、見えた分だけ、二枚ずつ開いて縮め、すぐ手放す。30点でも重くしない。
import {h, assetUrl} from './dom.js';
const SIZE = 360, KEEP = 48, AT_ONCE = 2, cache = new Map(), waiting = []; let running = 0;
export const thumbStats = {loaded: 0, peak: 0, get cached() { return cache.size; }, get waiting() { return waiting.length; }};

function pump() {
  while (running < AT_ONCE && waiting.length) {
    const job = waiting.pop(); if (!job.el.isConnected) { job.el._asked = false; continue; }
    running++; thumbStats.peak = Math.max(thumbStats.peak, running);
    open(job.path).then(b => draw(job.el, b), () => { job.el.dataset.failed = '1'; }).finally(() => { running--; pump(); });
  }
}
async function open(path) {
  if (cache.has(path)) return cache.get(path);
  const r = await fetch(assetUrl(path)); if (!r.ok) throw new Error('画像を読めません'); const blob = await r.blob(), full = await createImageBitmap(blob), k = Math.min(1, SIZE / Math.max(full.width, full.height));
  const c = Object.assign(document.createElement('canvas'), {width: Math.max(1, Math.round(full.width * k)), height: Math.max(1, Math.round(full.height * k))}), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(full, 0, 0, c.width, c.height); full.close();
  thumbStats.loaded++; cache.set(path, c); while (cache.size > KEEP) cache.delete(cache.keys().next().value); return c;
}
function draw(el, b) { cache.delete(el.dataset.path); cache.set(el.dataset.path, b); el.width = b.width; el.height = b.height; el.getContext('2d').drawImage(b, 0, 0); el.dataset.ready = '1'; }
const eye = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(list => { for (const {target: el, isIntersecting} of list) { if (!isIntersecting || el._asked) continue; el._asked = true; eye.unobserve(el); waiting.push({el, path: el.dataset.path}); } pump(); }, {rootMargin: '80px'});

export function thumb(work, alt = '') {
  const {width: w = 4, height: H = 3} = work?.image ?? {}, k = SIZE / Math.max(w, H), el = h('canvas.thumb', {width: Math.round(w * k), height: Math.round(H * k), 'data-path': work?.image?.thumb ?? work?.image?.path ?? '', ...(alt ? {role: 'img', 'aria-label': alt} : {'aria-hidden': 'true'})});
  const hit = cache.get(el.dataset.path); if (hit) draw(el, hit); else if (el.dataset.path) eye.observe(el); return el;
}
