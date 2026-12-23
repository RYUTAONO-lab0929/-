// 筆の跡だけで描く小さな画家。題字の港と、リュミの絵葉書に使う独自の絵。名画の複製ではない。
const rand = seed => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const hash = s => { let n = 2166136261; for (const c of String(s)) n = Math.imul(n ^ c.charCodeAt(0), 16777619); return n >>> 0; };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h});
export const HARBOUR = {skyTop: '#8ec6dc', sky: '#f7dcb8', sun: '#fff3cf', cloud: '#fff6e8', far: '#9fb9c4', sea: '#6fb7b4', seaDeep: '#3f8a96', glint: '#fff0cd', land: '#7da05a', landDark: '#4a7350', sand: '#efd3a4', wall: '#fff2dc', roof: '#d9705c', wood: '#a8744c', a: '#e9806e', b: '#f0b94f', c: '#fdf3e4', leaf: '#4f8558'};
const HUES = {赤: 8, 橙: 28, 黄: 46, 緑: 128, 青緑: 172, 青: 212, 紫: 272, 桃: 340, 茶: 26};
export function hueScheme(hue, palette = []) {
  const key = Object.keys(HUES).sort((a, b) => b.length - a.length).find(k => String(hue ?? '').includes(k)), H = HUES[key] ?? 200, s = key === '茶' ? .62 : 1, c = (h, S, l) => `hsl(${(h + 360) % 360} ${S * s}% ${l}%)`;
  const warm = H < 75;
  const flowers = palette.filter(p => /^#[0-9a-f]{6}$/i.test(p)).slice(0, 3);
  return {...HARBOUR, skyTop: c(H, 48, 66), sky: c(H + 18, 58, 87), sun: '#fff4d6', cloud: c(H, 40, 95), far: c(H - 12, 26, 66), sea: warm ? 'hsl(188 34% 62%)' : c(H, 46, 55), seaDeep: warm ? 'hsl(196 38% 43%)' : c(H + 8, 50, 38), glint: c(H + 30, 70, 90), land: c(H + (H < 90 ? 60 : -60), 28, 52), landDark: c(H + (H < 90 ? 70 : -70), 30, 34), leaf: c(H + (H < 90 ? 70 : -70), 32, 38), a: flowers[0] ?? c(H + 150, 58, 62), b: flowers[1] ?? c(H + 190, 66, 66), c: flowers[2] ?? '#fdf3e4'};
}
// 下絵。平らな色で形だけ置く。
function sketch(g, w, h, C, r, motif) {
  const f = (c, fn) => { g.fillStyle = c; g.beginPath(); fn(); g.fill(); }, box = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); };
  const sky = g.createLinearGradient(0, 0, 0, h * .56); sky.addColorStop(0, C.skyTop); sky.addColorStop(1, C.sky); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const hz = .55, sx = motif ? .3 : .77; f(C.sun, () => g.arc(w * sx, h * .4, h * .06, 0, 7));
  for (let i = 0; i < 9; i++) { const x = r(), y = .1 + r() * .28; for (let k = 0; k < 4; k++) f(C.cloud, () => g.ellipse(w * (x + k * .028), h * (y + (r() - .5) * .025), w * .035, h * .022, 0, 0, 7)); }
  const sea = g.createLinearGradient(0, h * hz, 0, h); sea.addColorStop(0, C.sea); sea.addColorStop(1, C.seaDeep); g.fillStyle = sea; g.fillRect(0, h * hz, w, h);
  f(C.far, () => { g.moveTo(0, h * hz); g.quadraticCurveTo(w * .12, h * .44, w * .3, h * hz); g.moveTo(w * .8, h * hz); g.quadraticCurveTo(w * .92, h * .47, w, h * .5); g.lineTo(w, h * hz); });
  for (let i = 0; i < 26; i++) { const t = r(), y = hz + .02 + t * .3; box(C.glint, sx - .012 - t * .05 + (r() - .5) * .04, y, .03 + r() * .05, .007); }
  // 島
  const L = motif ? .5 : 0, W = motif ? .55 : .5;
  f(C.sand, () => g.ellipse(w * (L + W * .35), h * .66, w * W * .62, h * .075, 0, 0, 7));
  f(C.landDark, () => { g.moveTo(w * (L - .02), h * .65); g.bezierCurveTo(w * (L + W * .12), h * .36, w * (L + W * .5), h * .34, w * (L + W * .8), h * .64); });
  f(C.land, () => { g.moveTo(w * (L - .02), h * .66); g.bezierCurveTo(w * (L + W * .1), h * .46, w * (L + W * .55), h * .42, w * (L + W * .92), h * .66); });
  const mx = L + W * .4, my = .42; box(C.wall, mx, my, W * .2, .11); f(C.roof, () => { g.moveTo(w * (mx - W * .02), h * my); g.lineTo(w * (mx + W * .1), h * (my - .065)); g.lineTo(w * (mx + W * .22), h * my); });
  for (let i = 0; i < 4; i++) box(C.far, mx + W * (.03 + i * .047), my + .025, W * .016, .085);
  for (const [x, y] of [[.16, .54], [.3, .555], [.68, .56]]) { box(C.wall, L + W * x, y, W * .08, .055); f(C.roof, () => { g.moveTo(w * (L + W * (x - .015)), h * y); g.lineTo(w * (L + W * (x + .04)), h * (y - .035)); g.lineTo(w * (L + W * (x + .095)), h * y); }); }
  for (let i = 0; i < 12; i++) { const x = L + W * (.04 + r() * .76); f(C.leaf, () => g.arc(w * x, h * (.57 + r() * .04), h * .022, 0, 7)); }
  // 桟橋と舟
  if (!motif) { box(C.wood, .3, .7, .25, .022); for (let i = 0; i < 6; i++) box(C.wood, .305 + i * .046, .7, .006, .075); }
  const bx = motif ? .24 : .63, by = motif ? .66 : .7; f(C.roof, () => { g.moveTo(w * bx, h * by); g.lineTo(w * (bx + .09), h * by); g.lineTo(w * (bx + .074), h * (by + .035)); g.lineTo(w * (bx + .016), h * (by + .035)); }); f(C.c, () => { g.moveTo(w * (bx + .045), h * (by - .13)); g.lineTo(w * (bx + .085), h * (by - .012)); g.lineTo(w * (bx + .045), h * (by - .012)); });
  // 手前の花
  f(C.leaf, () => { g.moveTo(0, h); g.lineTo(0, h * .83); g.quadraticCurveTo(w * .22, h * .86, w * .42, h * .97); g.quadraticCurveTo(w * .6, h * .98, w * .78, h * .92); g.quadraticCurveTo(w * .9, h * .84, w, h * .8); g.lineTo(w, h); });
}
const top = (x, w) => { const t = x / w; return t < .42 ? .84 + t * .32 : t < .78 ? .97 - (t - .42) * .12 : .93 - (t - .78) * .58; };

/** 絵を描く。戻り値の stop() で途中でもやめられる。animate なら筆を重ねる様子が見える */
export function paint(el, {seed = 1, colors = HARBOUR, motif = false, animate = false, density = 1} = {}) {
  const w = el.width, h = el.height, g = el.getContext('2d'), r = rand(seed), sw = 360, sh = Math.round(360 * h / w), s = canvas(sw, sh), sg = s.getContext('2d', {willReadFrequently: true});
  sketch(sg, sw, sh, colors, rand(seed + 7), motif); const px = sg.getImageData(0, 0, sw, sh).data;
  g.fillStyle = '#f3e2c6'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
  const at = (x, y) => { const i = (Math.min(sh - 1, Math.max(0, y / h * sh | 0)) * sw + Math.min(sw - 1, Math.max(0, x / w * sw | 0))) * 4; return [px[i], px[i + 1], px[i + 2]]; };
  const jobs = []; const pass = (n, len, wide, y0 = 0, y1 = 1) => { for (let i = 0; i < n * density; i++) jobs.push([r() * w, (y0 + r() * (y1 - y0)) * h, len * h * (.6 + r() * .8), wide * h * (.7 + r() * .6), r(), r()]); };
  pass(900, .11, .03); pass(2600, .05, .013); pass(2800, .022, .007, .3, .8); pass(1200, .018, .006, .78, 1);
  function stroke([x, y, len, wide, k, m]) {
    const v = y / h, [R, G, B] = at(x, y), j = (k - .5) * 26, land = v > .36 && v < .7 && !(B > R), flower = v > top(x, w);
    const ang = flower ? -1.2 + (m - .5) * 1.1 : v < .53 ? Math.sin(x / w * 7 + v * 9) * .35 + (m - .5) * .3 : land ? -.7 + (m - .5) * 1.6 : (m - .5) * .16, l = land ? len * .55 : len;
    const dx = Math.cos(ang) * l / 2, dy = Math.sin(ang) * l / 2, bend = (m - .5) * l * .25;
    for (let b = -1; b <= 1; b++) { const t = j + b * 9; g.strokeStyle = `rgba(${R + t | 0},${G + t | 0},${B + t * .8 | 0},.82)`; g.lineWidth = wide * .5; const ox = -Math.sin(ang) * wide * .32 * b, oy = Math.cos(ang) * wide * .32 * b; g.beginPath(); g.moveTo(x - dx + ox, y - dy + oy); g.quadraticCurveTo(x + bend + ox, y - bend + oy, x + dx + ox, y + dy + oy); g.stroke(); }
  }
  const blooms = []; for (let i = 0; i < 230 * density; i++) { const x = r() * w, y = (top(x, w) + .01 + r() * r() * .16) * h; blooms.push([x, y, (.006 + r() * .009) * h * (.6 + y / h), [colors.a, colors.b, colors.c][r() * 3 | 0], r() * 6]); }
  const bloom = ([x, y, q, c, a]) => { for (let i = 0; i < 5; i++) { g.fillStyle = c; g.beginPath(); g.ellipse(x + Math.cos(a + i * 1.256) * q, y + Math.sin(a + i * 1.256) * q, q * .8, q * .5, a + i * 1.256, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,240,190,.95)'; g.beginPath(); g.arc(x, y, q * .42, 0, 7); g.fill(); };
  let n = 0, id = 0; const all = jobs.length + blooms.length, run = to => { for (; n < Math.min(to, all); n++) n < jobs.length ? stroke(jobs[n]) : bloom(blooms[n - jobs.length]); };
  if (!animate) run(all); else { run(900 * density); const step = () => { run(n + 110); if (n < all) id = requestAnimationFrame(step); }; id = requestAnimationFrame(step); }
  return {stop: () => cancelAnimationFrame(id)};
}
