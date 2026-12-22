// 網を小さな数に直して一本のバイト列へ詰める。形式は README.md の「バイト列」。
import * as THREE from 'three';
const oct = (x, y, z) => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / l, b = y / l; if (z < 0) { const t = a; a = (1 - Math.abs(b)) * (t >= 0 ? 1 : -1); b = (1 - Math.abs(t)) * (b >= 0 ? 1 : -1); } return [a, b]; };
export const VCOL = 1.4, SWAY = 3;                       // 頂点色の上限と、揺れの上限
export const encCol = v => Math.round(Math.sqrt(Math.max(0, Math.min(1, v / VCOL))) * 255);
export class Packer {
  constructor() { this.parts = []; this.size = 0; this.meshes = []; this.warn = new Set(); this.tris = 0; this.verts = 0; }
  put(arr) { const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), off = this.size; this.parts.push(b.slice()); this.size += b.length; const pad = (4 - this.size % 4) % 4; if (pad) { this.parts.push(new Uint8Array(pad)); this.size += pad; } return off; }
  blob() { return new Blob(this.parts); }
  /** src: {pos,nor?,uv?,col?,sway?,extra?:{名前:[配列,次元]}} と index。f32 なら位置を縮めない */
  mesh(name, src, index, {f32 = false} = {}) {
    if (index) { // 使っていない頂点を先に捨てる
      const all = src.pos.length / 3, to = new Int32Array(all).fill(-1), used = []; for (let i = 0; i < index.length; i++) { const v = index[i]; if (to[v] < 0) { to[v] = used.length; used.push(v); } }
      if (used.length < all) { const cut = (a, d) => { const o = new Float32Array(used.length * d); used.forEach((v, i) => { for (let k = 0; k < d; k++) o[i * d + k] = a[v * d + k]; }); return o; }, ex = {}; for (const [k, [a, d, t]] of Object.entries(src.extra || {})) ex[k] = [cut(a, d), d, t]; src = {pos: cut(src.pos, 3), nor: src.nor && cut(src.nor, 3), uv: src.uv && cut(src.uv, 2), col: src.col && cut(src.col, 3), sway: src.sway && cut(src.sway, 1), extra: ex}; index = Uint32Array.from(index, v => to[v]); }
    }
    const n = src.pos.length / 3, S = [], words = [], quant = (a, dim) => { const min = Array(dim).fill(Infinity), max = Array(dim).fill(-Infinity); for (let i = 0; i < a.length; i++) { const k = i % dim; if (a[i] < min[k]) min[k] = a[i]; if (a[i] > max[k]) max[k] = a[i]; } const ext = max.map((m, i) => m - min[i]), q = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) { const k = i % dim; q[i] = ext[k] > 0 ? Math.round((a[i] - min[k]) / ext[k] * 65535) : 0; } return {q, min, ext}; };
    const add = (nm, type, dim, arr, min = [], ext = []) => S.push({nm, type, dim, arr, min, ext});
    for (const v of src.pos) if (!Number.isFinite(v)) { this.warn.add(`${name}: 位置に数でない値`); break; }
    { const r = quant(src.pos, 3); f32 ? add('pos', 'f32', 3, Float32Array.from(src.pos), r.min, r.ext) : add('pos', 'u16', 3, r.q, r.min, r.ext); }
    if (src.nor) { const o = new Int16Array(n * 2); for (let i = 0; i < n; i++) { const [a, b] = oct(src.nor[i * 3], src.nor[i * 3 + 1], src.nor[i * 3 + 2]); o[i * 2] = Math.round(a * 32767); o[i * 2 + 1] = Math.round(b * 32767); } add('nor', 'oct', 2, o); }
    if (src.uv) { const r = quant(src.uv, 2); if (r.ext.some(e => e > 0) || r.min.some(e => e)) add('uv', 'u16', 2, r.q, r.min, r.ext); }
    if (src.col || src.sway) { const c = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { const v = src.col ? src.col[i * 3 + k] : 1; if (v > VCOL || v < -.001) this.warn.add(`${name}: 頂点色が範囲の外 ${v.toFixed(2)}`); c[i * 4 + k] = encCol(v); } const w = src.sway ? src.sway[i] : 0; if (w > SWAY + .01 || w < -.01) this.warn.add(`${name}: 揺れが範囲の外 ${w.toFixed(2)}`); c[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(w / SWAY * 255))); } add('col', 'u8', 4, c); }
    for (const [k, [a, dim, type]] of Object.entries(src.extra || {})) add(k, type || 'f32', dim, type === 'u8' ? Uint8Array.from(a) : Float32Array.from(a));
    // 同じ頂点をまとめる
    const W = S.map(s => { const b = new Uint8Array(s.arr.buffer), st = s.arr.BYTES_PER_ELEMENT * s.dim; return [b, st]; }), cap = 1 << Math.ceil(Math.log2(n * 2 + 2)), table = new Int32Array(cap).fill(-1), map = new Uint32Array(n), keep = [];
    for (let i = 0; i < n; i++) { let h = 2166136261; for (const [b, st] of W) for (let k = i * st, e = k + st; k < e; k++) h = Math.imul(h ^ b[k], 16777619); h ^= h >>> 15; let p = h & (cap - 1); for (;;) { const j = table[p]; if (j < 0) { table[p] = keep.length; map[i] = keep.length; keep.push(i); break; } const o = keep[j]; let same = true; for (const [b, st] of W) { for (let k = 0; k < st; k++) if (b[i * st + k] !== b[o * st + k]) { same = false; break; } if (!same) break; } if (same) { map[i] = j; break; } p = (p + 1) & (cap - 1); } }
    const m = keep.length, idx = []; const cnt = index ? index.length : n; for (let i = 0; i + 2 < cnt; i += 3) { const a = map[index ? index[i] : i], b = map[index ? index[i + 1] : i + 1], c = map[index ? index[i + 2] : i + 2]; if (a !== b && b !== c && c !== a) idx.push(a, b, c); }
    const streams = S.map(s => { const o = new s.arr.constructor(m * s.dim); for (let i = 0; i < m; i++) for (let k = 0; k < s.dim; k++) o[i * s.dim + k] = s.arr[keep[i] * s.dim + k]; return {name: s.nm, type: s.type, dim: s.dim, off: this.put(o), min: s.min, ext: s.ext}; });
    const wide = m > 65535, ix = wide ? Uint32Array.from(idx) : Uint16Array.from(idx), id = this.meshes.length;
    this.meshes.push({name, verts: m, idx: idx.length, wide, ioff: this.put(ix), streams}); this.tris += idx.length / 3; this.verts += m; return id;
  }
}
/** three の網から、行列をかけた配列を取り出す */
export function pull(g, M, pick = null) {
  const A = g.attributes, n = A.position.count, V = new THREE.Vector3(), N = M && new THREE.Matrix3().getNormalMatrix(M), pos = new Float32Array(n * 3), out = {pos};
  for (let i = 0; i < n; i++) { V.fromBufferAttribute(A.position, i); if (M) V.applyMatrix4(M); V.toArray(pos, i * 3); }
  if (A.normal) { out.nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) { V.fromBufferAttribute(A.normal, i); if (N) V.applyMatrix3(N); V.normalize().toArray(out.nor, i * 3); } }
  const copy = (a, d) => { const o = new Float32Array(n * d); for (let i = 0; i < n; i++) for (let k = 0; k < d; k++) o[i * d + k] = a.getComponent(i, k); return o; };
  if (A.uv) out.uv = copy(A.uv, 2); if (A.color) out.col = copy(A.color, 3); if (A.ink) out.col = copy(A.ink, 3); if (A.sway) out.sway = copy(A.sway, 1);
  let index = pick || (g.index ? g.index.array : null); if (!pick && index && g.drawRange.count !== Infinity) index = index.slice(g.drawRange.start, g.drawRange.start + g.drawRange.count);
  if (M && M.determinant() < 0) { index = index ? Array.from(index) : Array.from({length: n}, (_, i) => i); for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]]; }
  return [out, index, copy];
}
