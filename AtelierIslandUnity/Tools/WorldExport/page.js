// ブラウザの中で動く書き出し役。元のモジュールをそのまま動かし、できあがった形・材料・絵・規則の数字を集める。
import * as THREE from 'three';
import {createWorld, recommendRenderer} from '/src/world/index.js';
import {createCharacter, CAST_IDS, MOODS} from '/src/cast/index.js';
import {fibreTexture} from '/src/cast/material.js';
import {CH} from '/src/cast/motion.js';
import {HARBOUR, BRIDGES, FERRY_PIER, LAKE} from '/src/world/terrain.js';
import {solidsFor, UNLOCKS} from '/src/world/districts/layout.js';
import {LIFE_AREAS} from '/src/world/districts/life.js';
import {createDecor, DECOR_SIZE} from '/src/world/districts/decor.js';
import {flower} from '/src/world/districts/flora.js';
import {SKY_KEYS} from '/src/world/sky.js';
import * as RL from '/src/world/rooms/layout.js';
import * as PL from '/src/world/painting/plan.js';
import {FLOWER} from '/src/world/foliage.js';
import {U} from '/src/world/shading.js';
import {Packer, pull} from './pack.js';

const canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
recommendRenderer(renderer); renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, .1, 260);
const island = await (await fetch('/data/island.json')).json();
const world = createWorld({renderer, scene, camera, island, seed: 1}), X = world.__x;
for (const a of ['museum', 'abroad', 'painting']) if (!await world.prepareArea(a)) throw new Error(a + ' を用意できない');
const post = (name, body) => fetch('/' + name, {method: 'POST', body}).then(r => { if (!r.ok) throw new Error(name); });
const r5 = v => Math.round(v * 1e5) / 1e5, lin = c => [r5(c.r), r5(c.g), r5(c.b)];

// ---- 絵（共有） ----
const texId = new Map(), textures = [];
const imageOf = t => t.image instanceof HTMLCanvasElement ? t.image : null;
async function texture(t, name, {jpg = false} = {}) {
  if (!t) return -1; if (texId.has(t)) return texId.get(t); { const b = name; let n = 2; while (textures.some(q => q.name === name)) name = b + n++; }
  const id = textures.length, img = imageOf(t), w = t.image.width, h = t.image.height, e = {name, w, h, srgb: t.colorSpace === THREE.SRGBColorSpace, repeat: t.wrapS === THREE.RepeatWrapping, mips: t.generateMipmaps !== false && t.minFilter !== THREE.LinearFilter, aniso: t.anisotropy || 1, file: '', half: false, premul: !!t.premultiplyAlpha};
  texId.set(t, id); textures.push(e);
  if (img && !t.premultiplyAlpha) { e.file = name + (jpg ? '.jpg' : '.png'); await post('tex/' + e.file, await new Promise(r => img.toBlob(r, jpg ? 'image/jpeg' : 'image/png', .93))); }
  else { // 透ける絵と数の表は、値を変えないよう生のまま渡し、node 側で PNG にする
    let d; if (img) { const s = img.getContext('2d').getImageData(0, 0, w, h).data; d = new Uint8Array(s.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, a = s[i + 3] / 255; for (let k = 0; k < 3; k++) d[i + k] = Math.round(s[i + k] * a); d[i + 3] = s[i + 3]; } }
    else { const s = t.image.data; d = new Uint8Array(s.length); for (let y = 0; y < h; y++) d.set(s.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4); } // PNG は上の行が先
    e.file = name + '.png'; await post(`rgba/${w}/${h}/${e.file}`, d); }
  return id;
}
for (const [k, t] of Object.entries(X.T)) await texture(t, k);

// ---- 材料 ----
const NOFELT = 'none';
function felt(m) { const k = m.customProgramCacheKey?.() || ''; if (!k.startsWith('felt|')) return null; const [, wind, fade, fuzz, outdoor, puddle, key] = k.split('|'); return {wind: wind === 'null' || wind === undefined ? '' : wind, fade: fade === 'true', fuzz: +fuzz || 0, outdoor: outdoor === 'true', puddle: puddle === 'true', key: key || (k === 'felt|lake' ? 'lake' : '')}; }
const SHADERS = [['uStar', 'sky'], ['vK>.5', 'fountain'], ['uT,R*p', 'portal'], ['uC*n*(1.-vA', 'gshaft'], ['uC*e*n*f', 'shaft'], ['smoothstep(1.,.1,d)*vS', 'dust'], ['mix(uB,uA', 'gallerywindow'], ['uGain', 'stained'], ['uDay,uLit', 'canal'], ['uLow', 'printsky'], ['length(vP)', 'blob']];
class Area {
  constructor(name) { this.name = name; this.p = new Packer(); this.mats = []; this.matId = new Map(); this.nodes = []; this.inst = []; this.idata = []; this.seen = new Map(); }
  async mat(m, hint = '', cast = true) {
    const key = m.uuid + cast; if (this.matId.has(key)) return this.matId.get(key);
    const o = {name: hint || m.name || m.type, shader: 'felt', color: [1, 1, 1], opacity: 1, rough: 1, metal: 0, map: -1, bump: -1, bumpScale: 0, envI: 0, repeat: [1, 1], side: m.side === THREE.DoubleSide ? 2 : m.side === THREE.BackSide ? 1 : 0, wind: '', fade: false, fuzz: 0, outdoor: false, puddle: false, key: '', cast, vcol: !!m.vertexColors, emissive: [0, 0, 0], map2: -1};
    if (m.isShaderMaterial) {
      const f = m.fragmentShader; o.vcol = false;
      if (f.includes('washi(uPaper')) { o.shader = 'print'; o.key = m.defines.M_GROUND ? 'ground' : m.defines.M_SEA ? 'sea' : ''; o.vcol = true; o.map2 = await texture(m.uniforms.uPaper.value, 'paper'); if (m.uniforms.uMap.value) o.map = await texture(m.uniforms.uMap.value, this.name + '-' + (m.uniforms.uMap.value.image.width === 640 ? 'sign' : 'slip')); }
      else { const s = SHADERS.find(([t]) => f.includes(t)); if (!s) throw new Error('知らない材料: ' + f.slice(0, 200)); o.shader = s[1]; const u = m.uniforms; if (s[1] === 'portal') o.map = await texture(u.uT.value, 'portal'); if (s[1] === 'stained') o.map = await texture(u.map.value, 'stained-' + (u.map.value.image.height > 1100 || u.map.value.image.width < 1024 ? 'window' : 'lunette')); if (s[1] === 'canal') { o.map = await texture(u.uDay.value, 'canal-day'); o.map2 = await texture(u.uLit.value, 'canal-lit', {jpg: true}); } if (s[1] === 'printsky') o.map2 = await texture(u.uPaper.value, 'paper'); }
    } else if (m.isMeshBasicMaterial) { o.shader = m.colorWrite === false ? 'lid' : m.transparent ? 'fish' : 'fire'; o.color = lin(m.color); o.opacity = m.opacity; }
    else {
      const f = felt(m); if (f) Object.assign(o, f); else o.key = NOFELT;
      if (o.key === 'ground') o.shader = 'ground'; if (/^water|^lake/.test(o.key)) o.shader = 'water';
      Object.assign(o, {color: lin(m.color), opacity: m.opacity, rough: m.roughness, metal: m.metalness, envI: m.envMap ? m.envMapIntensity : 0, bumpScale: m.bumpMap ? m.bumpScale : 0});
      if (m.map) { o.map = await texture(m.map, `${this.name}-${hint || o.key}`, {jpg: m.map.image.width * m.map.image.height >= 1e6 && !/sign|title|label/.test(hint + o.key)}); o.repeat = [m.map.repeat.x, m.map.repeat.y]; } if (m.bumpMap) o.bump = await texture(m.bumpMap, `${this.name}-${hint}-bump`);
      if (m.userData.uniforms?.uW) o.map2 = await texture(m.userData.uniforms.uW.value, 'ground-weight'); if (m.userData.uniforms?.uGlass) o.map2 = await texture(m.userData.uniforms.uGlass.value, 'stained-window');
      if (m.emissiveMap) o.emissive = [m.emissiveIntensity, m.emissiveIntensity, m.emissiveIntensity]; if (m.transparent && o.shader === 'felt') o.key = 'gem';
    }
    const id = this.mats.length; this.mats.push(o); this.matId.set(key, id); return id;
  }
  geo(g, M, name, pick, f32) { // 特別な属性は extra に入れる
    const [src, index, copy] = pull(g, M, pick), A = g.attributes, extra = {}; if (A.aw) extra.aw = [copy(A.aw, 2), 2]; if (A.k) extra.aw = [Float32Array.from({length: A.k.count * 2}, (_, i) => i % 2 ? 0 : A.k.getX(i >> 1)), 2];
    if (A.a) { const n = A.position.count, o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = A.a.getX(i); if (A.a.itemSize > 1) o[i * 4 + 1] = A.a.getY(i); if (A.b) o[i * 4 + 2] = A.b.getX(i); } extra.fx = [o, 4]; } if (A.s) { const n = A.position.count; extra.fx = [Float32Array.from({length: n * 4}, (_, i) => i % 4 === 1 ? A.s.getX(i >> 2) : 0), 4]; }
    return this.p.mesh(name, {...src, extra}, index, {f32});
  }
  async node(m, {when = '', group = '', M = m.matrixWorld, pick = null, name = m.name || '', f32 = false, order = m.renderOrder} = {}) {
    const mat = await this.mat(m.material, name, m.castShadow); this.nodes.push({name, mesh: this.geo(m.geometry, M, `${this.name}/${group || 'static'}/${name}`, pick, f32), mat, when, group, recv: m.receiveShadow, order, points: !!m.isPoints});
  }
  async instances(m, list, opt = {}) { // list: [{M, c}]
    if (!list.length) return; const mat = await this.mat(m.material, opt.name || m.name, m.castShadow); let mesh = this.seen.get(m.geometry); if (mesh === undefined) this.seen.set(m.geometry, mesh = this.geo(m.geometry, null, `${this.name}/inst/${opt.name || m.name}`));
    const o = this.idata; const start = o.length / 15; for (const {M, c} of list) { const e = M.elements; o.push(e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14], c ? c.r : 1, c ? c.g : 1, c ? c.b : 1); }
    this.inst.push({name: opt.name || m.name || '', mesh, mat, start, count: list.length, when: opt.when || '', group: opt.group || '', near: opt.near ?? -1, far: opt.far ?? 1e9, max: opt.max ?? 1e9, recv: m.receiveShadow, ids: opt.ids || []});
  }
  async save(info) { const ioff = this.p.put(new Float32Array(this.idata)); const j = {version: 1, name: this.name, instOffset: ioff, materials: this.mats, meshes: this.p.meshes, nodes: this.nodes, instances: this.inst, ...info}; await post(`out/${this.name}.bin`, this.p.blob()); await post(`out/${this.name}.json`, JSON.stringify(j)); return {name: this.name, bytes: this.p.size, tris: this.p.tris, verts: this.p.verts, nodes: this.nodes.length, inst: this.idata.length / 15, warn: [...this.p.warn]}; }
}
const near = s => ({x: s.x, z: s.z, heading: s.heading || 0, area: s.area || ''});
const spotsOf = o => Object.entries(o).flatMap(([k, v]) => Array.isArray(v) ? v.map((s, i) => ({name: k + '/' + i, ...near(s)})) : [{name: k, ...near(v)}]);
const inter = p => ({id: p.id, kind: p.kind || '', x: p.x, z: p.z, r: p.r, label: p.label || '', hasHeading: p.heading !== undefined, heading: p.heading || 0, seat: p.seat || 0, area: p.area || '', unlock: p.unlock || '', until: p.until || '', shopId: p.shopId || '', itemId: p.itemId || '', table: p.table || '', months: p.months || [], hours: p.hours || [], raw: JSON.stringify(p)});
const solid = s => s.r !== undefined ? {id: s.id || '', circle: true, x: s.x, z: s.z, r: s.r, unlock: s.unlock || '', until: s.until || '', when: s.w || ''} : {id: s.id || '', x0: s.x0, z0: s.z0, x1: s.x1, z1: s.z1, unlock: s.unlock || '', until: s.until || '', when: s.w || ''};

// ---- 屋外 ----
async function outdoor() {
  const a = new Area('outdoor'), O = X.out; scene.updateMatrixWorld(true); X.plants.group.userData.fields.forEach(f => f.m.count = 0);
  const skip = new Set([X.plants.group, X.town.group, X.boat, ...O.children.filter(c => c.isLight)]), wall = async (root, group = '') => { for (const m of all(root)) { if (m.isInstancedMesh) await a.instances(m, unroll(m), {name: m.name || group || 'pave', group}); else await a.node(m, {group}); } };
  const all = root => { const l = []; root.traverse(m => { if (m.isMesh || m.isPoints) l.push(m); }); return l; };
  const unroll = m => Array.from({length: m.count}, (_, i) => { const M = new THREE.Matrix4(), c = new THREE.Color(1, 1, 1); m.getMatrixAt(i, M); if (m.instanceColor) m.getColorAt(i, c); return {M: M.premultiply(m.matrixWorld), c}; });
  const names = new Map([[X.ground, 'ground'], [X.harbour.group, 'harbour']]);
  for (const c of O.children) { if (skip.has(c)) continue; if (c.isPoints || c.children.some(q => q.material?.uniforms?.uAmt)) continue; // 天気と灯りのにじみは Unity 側で作る
    if (c === X.water.group) { for (const m of c.children) if (m.isInstancedMesh) { await a.instances(m, unroll(m), {name: 'fish', group: 'fish'}); } else await a.node(m, {name: m.name || 'water', f32: true}); continue; }
    await wall(c, ''); void names; }
  // 船：自分の座標のまま
  X.boat.updateMatrixWorld(true); const inv = X.boat.matrixWorld.clone().invert(); for (const m of all(X.boat)) await a.node(m, {group: 'boat', M: inv.clone().multiply(m.matrixWorld)});
  // 街区
  for (const c of X.town.group.children) {
    const fold = c.children.length && c.children.every(m => m.userData.parts);
    if (fold) { for (const m of c.children) { const by = {}; for (const [w, ix] of m.userData.parts) (by[w || ''] ??= []).push(ix); for (const [w, l] of Object.entries(by)) { const n = l.reduce((s, x) => s + x.length, 0), ix = new Uint32Array(n); let o = 0; for (const q of l) { ix.set(q, o); o += q.length; } m.castShadow = m.userData.cast; if (n) await a.node(m, {when: w, pick: ix, name: m.name, M: m.matrixWorld}); } } }
    else if (c.name === 'pavement') { const bl = c.userData.blobs, ids = c.userData.ids, lit = new Map(bl.map(p => [p.m.uuid + p.i, p])); for (const m of c.children) { const base = unroll(m); await a.instances(m, base.filter((_, i) => !lit.has(m.uuid + i)), {name: 'pave'}); for (let k = 0; k < ids.length; k++) { const l = base.map((q, i) => ({...q, i, p: lit.get(m.uuid + i)})).filter(q => q.p?.k === k); if (!l.length) continue; const C = c => l.map(q => ({M: q.M, c: new THREE.Color(c(q)).multiplyScalar(q.p.v)})); await a.instances(m, C(q => q.p.c), {name: 'pave', when: `+${ids[k]}|+festival`}); await a.instances(m, C(q => ['#cbbfae', '#c1b5a4'][q.i % 2]), {name: 'pave', when: `-${ids[k]} -festival`}); } } }
    else if (c.name === 'flower-rows') { for (const m of c.children) await a.instances(m, unroll(m), {name: 'field-' + m.name, when: c.userData.w}); }
    else if (c.name === 'gather' || c.name === 'decor') { /* 下で別に出す */ }
    else if (c.isMesh) await a.node(c, {when: c.userData.w || '', name: c.name, f32: c.name === 'fountain'});
    else { c.updateMatrixWorld(true); const I = c.matrixWorld.clone().invert(); for (const m of all(c)) await a.node(m, {group: 'sails', M: I.clone().multiply(m.matrixWorld)}); a.sails = [c.position.x, c.position.y, c.position.z, c.rotation.x]; }
  }
  // 草木：条件ごとに分ける。near と far は注目点からの距離（カメラが離れると伸びる）
  X.plants.group.userData.fields.forEach((f, i) => f.name = 'plant' + i);
  for (const f of X.plants.group.userData.fields) { const by = {}; for (const p of f.list) (by[p.w || ''] ??= []).push({M: p.m, c: p.c}); for (const [w, l] of Object.entries(by)) await a.instances(f.m, l, {name: f.name, when: w, near: f.near, far: f.far, max: f.n, group: 'plants'}); }
  // 採取点
  const G = X.town.group.children.find(c => c.name === 'gather'), gm = G.children.find(m => m.isMesh), geos = G.userData.geos, by = {};
  for (const s of island.gather) { const isF = s.itemId.startsWith('flower-'); for (let q = 0; q < (isF ? 4 : 1); q++) { const an = q * 2.1 + s.x, R = isF && q ? .22 : 0, x = s.x + Math.cos(an) * R, z = s.z + Math.sin(an) * R, sc = isF ? 1.15 - q * .09 : 1.25; (by[s.itemId] ??= []).push({id: s.id, M: new THREE.Matrix4().compose(new THREE.Vector3(x, world.heightAt('outdoor', x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, isF ? (q - 1.5) * .35 : s.x * 2, 0, 'YXZ')), new THREE.Vector3(sc, sc, sc))}); } }
  for (const [k, l] of Object.entries(by)) { const g = geos[k]; if (!k.startsWith('flower-')) { const w = g.attributes.sway; for (let i = 0; i < w.count; i++) w.setX(i, 0); } await a.instances({geometry: g, material: gm.material, castShadow: false, receiveShadow: true}, l, {name: 'gather-' + k, group: 'gather', ids: l.map(q => q.id)}); }
  // 自由に置く飾りと、部屋の家具の見本
  const petal = X.town.group.children.find(c => c.name === 'flower-rows').children[0].material, geo = {}, D = createDecor(X.fadeMats, () => 0, petal, k => geo[k] ??= flower(k)), decor = [];
  for (const kind of Object.keys(DECOR_SIZE)) { const st = D.set([{id: kind, kind, x: 0, z: 0, rot: 0}]); D.group.updateMatrixWorld(true); for (const m of all(D.group)) m.isInstancedMesh ? await a.instances(m, unroll(m), {name: 'decor-' + kind, group: 'decor:' + kind}) : await a.node(m, {group: 'decor:' + kind}); decor.push({kind, w: DECOR_SIZE[kind].w, d: DECOR_SIZE[kind].d, solids: st.solids.map(solid), lamps: st.lamps.map(l => ({x: l.x, y: l.y, z: l.z, small: !!l.small, when: ''}))}); }
  const T = world.terrain, noPlants = solidsFor({solids: island.solids, districtSolids: island.districtSolids}, {has: () => false}, {}); void noPlants;
  const heights = a.p.put(Float32Array.from(T.heights)), tiles = a.p.put(Uint8Array.from(T.tiles)), walkable = a.p.put(Uint8Array.from(T.walkable));
  const rect = r => ({x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1});
  return a.save({size: {w: 112, d: 96}, unlocks: UNLOCKS, spots: spotsOf(island.spots), places: Object.entries(island.places).map(([k, v]) => ({name: k, ...near(v)})), interactables: island.interactables.map(inter), gather: island.gather.map(inter), fishing: island.fishing.map(inter),
    terrain: {nx: T.nx, nz: T.nz, width: T.width, height: T.height, heights, tiles, walkable, pier: rect(HARBOUR.pier), quay: rect(HARBOUR.quay), ferry: rect(FERRY_PIER), bridges: BRIDGES.map(b => ({x0: b.x0, x1: b.x1, z: b.z, w: b.w, rise: b.rise}))},
    solids: [...island.solids, ...island.districtSolids, ...X.trees.map(p => ({x: p.x, z: p.z, r: .26 * (p.s || 1), w: p.w}))].map(solid), roomSolids: island.roomSolids.map(solid),
    lamps: X.lamps.map(l => ({x: l.x, y: l.y, z: l.z, small: !!l.small, when: l.w || ''})), decor, sails: a.sails, boat: {pos: X.boat.position.toArray(), ry: X.boat.rotation.y},
    skyKeys: SKY_KEYS.flatMap(k => k.flatMap(v => v.isColor ? lin(v) : [v])), lifeAreas: Object.entries(LIFE_AREAS).flatMap(([id, l]) => l.map(([x, z, r]) => ({id, x, z, r})))});
}
// ---- 部屋 ----
async function room(id, group, api, extra = {}) {
  const a = new Area(id), f32 = id === 'painting'; group.visible = true; scene.updateMatrixWorld(true); const fxG = []; group.traverse(g => { if (g.children[0]?.userData.fx) fxG.push(g); });
  const list = []; group.traverse(m => { if (m.isMesh || m.isPoints) list.push(m); });
  for (const m of list) { const fx = fxG.indexOf(m.parent), P = m.parent.name; let g = '', M = m.matrixWorld, name = m.name || '';
    if (fx >= 0) g = 'shaft:' + (id === 'museum' ? [-1, 1] : [1, -1])[fx]; if (P === 'hook') g = 'hook';
    if (/^(ring|seal|blank):/.test(name) || name === 'shadow') { g = name; M = new THREE.Matrix4(); if (name.startsWith('ring')) (extra.rings ??= []).push({id: name.slice(5), x: m.position.x, y: m.position.y, z: m.position.z}); } if (/^gate/.test(name)) g = 'gate'; if (name === 'sky') { g = 'sky'; M = new THREE.Matrix4(); }
    if (!name) { const wm = m.material; name = wm.color && api?.wallNames?.get(wm) || (wm.emissiveMap ? 'title' : ''); } await a.node(m, {group: g, M, name, f32}); }
  for (const p of extra.prefabs || []) { p.make(); scene.updateMatrixWorld(true); const F = p.group(); F.traverse(() => {}); const l = []; F.traverse(m => { if (m.isMesh) l.push(m); }); for (const m of l) await a.node(m, {group: p.name}); } delete extra.prefabs;
  return a.save(extra.info(extra));
}
const roomInfo = (r, plan) => ({size: {w: r.size.w, d: r.size.d}, spots: spotsOf(r.spots), interactables: r.interactables.map(inter), solids: r.solids.map(solid), camera: {offset: r.camera.offset, look: r.camera.look, fov: r.camera.fov || 32, ease: plan.ease || [1, 1], follow: !!plan.ease}, exit: plan.exit || {x: 0, half: 0}});
const lum = o => JSON.parse(JSON.stringify(o));
async function rooms() {
  const out = [], KI = ['rug', 'plant', 'pedestal', 'lamp', 'shelf', 'table', 'stool'];
  X.room.setExhibit(null);
  { const g = X.room.group, white = X.room; void white; const names = new Map(); g.traverse(m => { if (m.material?.color && m.material.map === X.T.plaster && !m.material.vertexColors) names.set(m.material, 'wall'); if (m.geometry?.type === 'PlaneGeometry' && m.material.bumpMap) names.set(m.material, 'floor'); });
    X.room.setExhibit({floor: 'marble', placements: []}); let marble; g.traverse(m => { if (names.get(m.material) === 'floor') marble = m.material.map; }); X.room.setExhibit(null); marble.generateMipmaps = true;
    const mid = await texture(marble, 'gallery-marble', {jpg: true});
    out.push(await room('gallery', g, {wallNames: names}, {prefabs: KI.map(k => ({name: 'furniture:' + k, make: () => X.room.setFurniture([{kind: k, x: 0, z: 0, rot: 0, w: 1, d: 1}]), group: () => X.room.furn})), info: () => ({size: {w: 10, d: 8}, spots: spotsOf(Object.fromEntries(Object.entries(island.spots).filter(([, v]) => (Array.isArray(v) ? v[0] : v).area === 'gallery'))), interactables: island.interactables.filter(i => i.area === 'gallery').map(inter), solids: island.roomSolids.map(solid), exit: {x: 5, half: 1}, altFloor: mid, altRepeat: [2.5, 2]})})); X.room.setFurniture([]); }
  { const m = X.rooms.museum, names = new Map(), order = ['wall', 'upper', 'side']; m.setExhibit(null); m.group.traverse(o => { const q = o.material; if (q?.customProgramCacheKey?.().endsWith('|wall') && !names.has(q)) names.set(q, order[names.size]); if (q?.customProgramCacheKey?.().endsWith('museumfloor')) names.set(q, 'floor'); });
    let fm; m.group.traverse(o => { if (names.get(o.material) === 'floor') fm = o.material; }); m.setExhibit({floor: 'wood', placements: []}); const wood = await texture(fm.map, 'museum-wood', {jpg: true}), rep = [fm.map.repeat.x, fm.map.repeat.y]; m.setExhibit(null);
    out.push(await room('museum', m.group, {wallNames: names}, {info: () => ({...roomInfo(m, {ease: [.62, .5], exit: RL.MUSEUM.exit}), altFloor: wood, altRepeat: rep, stage: RL.STAGE, hang: {...RL.HANG, labelW: RL.HANG.label.w, labelH: RL.HANG.label.h, labelGap: RL.HANG.label.gap}, windows: RL.MUSEUM.windows, roomKeys: RL.ROOM_KEYS.flatMap(k => [k[0], ...hex(k[1]), k[2], ...hex(k[3]), k[4]])})})); }
  { const m = X.rooms.abroad, names = new Map(); m.group.traverse(o => { const q = o.material; if (q?.customProgramCacheKey?.().endsWith('|wall')) names.set(q, 'wall'); if (q?.customProgramCacheKey?.().endsWith('|floor')) names.set(q, 'floor'); }); m.group.traverse(o => { if (o.name === 'lid') o.name = 'lid'; });
    out.push(await room('abroad', m.group, {wallNames: names}, {info: () => ({...roomInfo(m, {ease: [.5, .45], exit: RL.ABROAD.exit}), roomKeys: RL.ROOM_KEYS.flatMap(k => [k[0], ...hex(k[1]), k[2], ...hex(k[3]), k[4]])})})); }
  { const m = X.rooms.painting; m.setFound([]);
    out.push(await room('painting', m.group, null, {info: e => ({...roomInfo(m, {}), viewCamera: {position: PL.VIEW.position, target: PL.VIEW.target, fov: PL.VIEW.fov}, rings: e.rings, skyLow: lin(m.background), gate: PL.GATE, pierRect: {x0: PL.PIER.x0, z0: PL.PIER.z0, x1: PL.PIER.x1, z1: PL.PIER.z1}, pierY: PL.PIER.y, land: PL.LAND.flat(), notice: {title: PL.NOTICE.title, lines: PL.NOTICE.lines}})})); }
  return out;
}
const hex = n => [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255);

// ---- 人物 ----
const FPS = 24, WALKS = [.85, 1.7, 2.6, 3.6];
async function castOne(id) {
  const c = createCharacter(id, {}), P = new Packer(), mesh = c.group.children[0], fur = c.group.children[1], g = mesh.geometry, u = {}; c.group.updateMatrixWorld(true);
  const m = {onBeforeCompile: mesh.material.onBeforeCompile}, sh = {uniforms: {}, vertexShader: '', fragmentShader: ''}; m.onBeforeCompile(sh); for (const k of ['uTint', 'uCheekCol', 'uMosA', 'uMosB']) u[k] = lin(sh.uniforms[k].value); u.uCheek = sh.uniforms.uCheek.value.toArray(); u.uFine = sh.uniforms.uFine.value;
  const decal = sh.uniforms.uDecal.value, skel = mesh.skeleton, bones = skel.bones;
  const pack = (G, name, count, index) => { const A = G.attributes, take = (a, d, n = count) => { const o = new Float32Array(n * d); for (let i = 0; i < n; i++) for (let k = 0; k < d; k++) o[i * d + k] = a.getComponent(i, k); return o; }, raw = (a, d) => { const o = new Uint8Array(count * d); for (let i = 0; i < count * d; i++) o[i] = a.array[i]; return o; }; const W = take(A.skinWeight, 4), w8 = new Uint8Array(count * 4); for (let i = 0; i < count; i++) { let s = 0, b = 0; for (let k = 0; k < 4; k++) { w8[i * 4 + k] = Math.round(W[i * 4 + k] * 255); s += w8[i * 4 + k]; if (W[i * 4 + k] > W[i * 4 + b]) b = k; } w8[i * 4 + b] += 255 - s; }
    return P.mesh(name, {pos: take(A.position, 3), nor: take(A.normal, 3), col: take(A.color, 3), uv: take(A.aUv, 2), extra: {mat: [raw(A.aMat, 4), 4, 'u8'], ex: [take(A.aEx, 4), 4], si: [raw(A.skinIndex, 4), 4, 'u8'], sw: [w8, 4, 'u8']}}, index); };
  const body = pack(g, id, g.attributes.position.count, g.index.array), sc = fur.geometry.attributes.position.count / 3; let shell = -1; if (sc) shell = pack(fur.geometry, id + ':fur', sc, fur.geometry.index.array.slice(0, fur.geometry.index.count / 3));
  // 動き。骨ごとの位置・向き・大きさを、輪になる短い列に写す
  const clips = [], N = bones.length, rest = bones.map(b => [...b.userData.rest.toArray()]);
  const quiet = k => { k.motionState.blinkAt = 1e9; k.motionState.blink = 0; };
  const snap = () => bones.map(b => [...b.position.toArray(), ...b.quaternion.toArray(), ...b.scale.toArray()]);
  const lerp = (a, b, t) => a.map((p, i) => { const q = b[i]; const s = p[3] * q[3] + p[4] * q[4] + p[5] * q[5] + p[6] * q[6] < 0 ? -1 : 1; const o = p.map((v, k) => v * (1 - t) + q[k] * t * (k > 2 && k < 7 ? s : 1)); const l = Math.hypot(o[3], o[4], o[5], o[6]); for (let k = 3; k < 7; k++) o[k] /= l; return o; });
  const save = (name, fr, blush, meta) => { // 変わらない骨の成分は一度だけ
    const F = fr.length, tracks = [], data = []; for (let b = 0; b < N; b++) for (const [kind, o, d] of [[0, 0, 3], [1, 3, 4], [2, 7, 3]]) { if (kind === 1) for (let f = 1; f < F; f++) { let s = 0; for (let k = 3; k < 7; k++) s += fr[f][b][k] * fr[f - 1][b][k]; if (s < 0) for (let k = 3; k < 7; k++) fr[f][b][k] *= -1; } let moves = false; for (let f = 1; f < F && !moves; f++) for (let k = o; k < o + d; k++) if (Math.abs(fr[f][b][k] - fr[0][b][k]) > 2e-5) { moves = true; break; }
      const v = fr[0][b].slice(o, o + d); if (!moves && (kind === 0 ? v.every((x, i) => Math.abs(x - rest[b][i]) < 1e-6) : kind === 1 ? Math.abs(Math.abs(v[3]) - 1) < 1e-7 : v.every(x => Math.abs(x - 1) < 1e-6))) continue;
      const n = moves ? F : 1; let lo = Infinity, hi = -Infinity; for (let f = 0; f < n; f++) for (let k = o; k < o + d; k++) { lo = Math.min(lo, fr[f][b][k]); hi = Math.max(hi, fr[f][b][k]); } const e = hi - lo || 1; tracks.push({bone: b, kind, frames: n, at: data.length, lo, ext: e}); for (let f = 0; f < n; f++) for (let k = o; k < o + d; k++) data.push(Math.round((fr[f][b][k] - lo) / e * 65535)); }
    clips.push({name, frames: F, fps: FPS, off: P.put(Uint16Array.from(data)), tracks, blush: r5(blush), ...meta}); };
  const loop = (k, sec, fade) => { const n = Math.round(sec * FPS), f = Math.round(fade * FPS), all = []; for (let i = 0; i < n + f; i++) { k.update(1 / FPS); all.push(snap2(k)); } const o = all.slice(0, n); for (let i = 0; i < f; i++) { const t = (i + .5) / f, s = t * t * (3 - 2 * t); o[i] = lerp(all[n + i], all[i], s); } return o; };
  const snap2 = k => k === c ? snap() : null;
  const settle = (motion, mood, v = 0) => { c.setMotion(motion); c.setMood(mood); c.setSpeed(v); for (let i = 0; i < 150; i++) { quiet(c); c.update(1 / 30); } quiet(c); };
  for (const mood of MOODS) { settle('idle', mood); save('idle' + (mood === 'neutral' ? '' : ':' + mood), loop(c, 7, 1.2), c.pose[CH.blush], {phase: false, speed: 0}); }
  for (const mood of MOODS) { settle('talk', mood); save('talk' + (mood === 'neutral' ? '' : ':' + mood), loop(c, 6, .8), c.pose[CH.blush], {phase: false, speed: 0}); }
  settle('sit', 'neutral'); save('sit', loop(c, 6, 1), 0, {phase: false, speed: 0}); settle('work', 'neutral'); save('work', loop(c, 7, 1), c.pose[CH.blush], {phase: false, speed: 0});
  for (const v of WALKS) { settle('walk', 'neutral', v); const f = c.motionState.freq, n = 32, fr = []; { const st = c.motionState; let guard = 0; while (st.phase > .02 && guard++ < 4000) c.update(1 / 480); } const step = 1 / f / n; for (let i = 0; i < n; i++) { fr.push(snap()); c.update(step); } const last = snap(); // 一歩の輪の合わせ目をならす
    const m = 5; for (let i = 0; i < m; i++) { const t = (i + 1) / m, k = n - m + i; fr[k] = lerp(fr[k], lerp(fr[k], fr[0].map((p, b) => p.map((x, j) => fr[k][b][j] + (x - last[b][j]))), 1), t * t * (3 - 2 * t)); } save('walk:' + v, fr, 0, {phase: true, speed: v, freq: r5(f)}); }
  // まばたき：閉じた目の形
  settle('idle', 'neutral'); const face = bones.map((b, i) => /^(eye|lid|arc)/.test(b.name) ? i : -1).filter(i => i >= 0), before = snap(); c.motionState.blink = .5 + 1e-3; c.update(1e-4); const shut = snap(); c.motionState.blink = 0;
  const seat = c.seatHeight, info = {version: 1, name: id, height: c.height, seatHeight: seat, headY: skel.bones.find(b => b.name === 'head').userData.rest.y, walkOffset: .5, meshes: P.meshes, body, shell, tex: await texture(decal, 'cast-' + id), uniforms: u, bones: bones.map((b, i) => ({name: b.name, parent: bones.indexOf(b.parent), pos: rest[i], blink: face.includes(i) ? [...shut[i]] : [], open: face.includes(i) ? [...before[i]] : []})), clips};
  await post(`out/cast-${id}.bin`, P.blob()); await post(`out/cast-${id}.json`, JSON.stringify(info)); c.dispose(); return {name: 'cast-' + id, bytes: P.size, tris: P.tris, verts: P.verts, bones: N, clips: clips.length, warn: [...P.warn]};
}
// ---- 映り込み：元の PMREM を、粗さごとの正距円筒図へ焼く ----
async function env() {
  const W = 256, H = 128, R = [0, 1, 2, 3, 4, 5], rt = new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType}), t = X.env, o = new Uint16Array(W * H * R.length * 4), buf = new Uint16Array(W * H * 4);
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {e: {value: t}, l: {value: 0}}, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform samplerCube e;uniform float l;void main(){float a=(v.x-.5)*6.2831853,b=(v.y-.5)*3.14159265;gl_FragColor=vec4(textureLod(e,vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b)),l).rgb,1.);}', depthTest: false, toneMapped: false})), S = new THREE.Scene(); S.add(q);
  const keep = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; const max = envMaxLod(t); for (let i = 0; i < R.length; i++) { q.material.uniforms.l.value = R[i]; renderer.setRenderTarget(rt); renderer.render(S, camera); renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf); o.set(buf, i * W * H * 4); } renderer.setRenderTarget(null); renderer.toneMapping = keep;
  if (max !== 5) throw new Error('映り込みの段が変わった');
  const src = await (await fetch('/vendor/three/three.module.js')).text(), dfg = src.match(/const DATA = new Uint16Array\( \[([\s\S]*?)\]/)[1].match(/0x[0-9a-f]+/gi).map(Number); if (dfg.length !== 512) throw new Error('反射の表の大きさが違う');
  const all = new Uint16Array(o.length + 1024); all.set(o); for (let i = 0; i < 256; i++) all.set([dfg[i * 2], dfg[i * 2 + 1], 0, 15360], o.length + i * 4);
  await post('out/env.bin', all); return {w: W, h: H * R.length, dfg: 16, dfgOffset: o.length * 2};
}
const envMaxLod = t => t.mipmaps.length - 1;   // three r188 の PMREM は、段つきの立方体の絵
window.__X = X; window.__world = world; window.__three = {THREE, renderer, scene, camera, createCharacter};
window.exportAll = async () => {
  const report = []; const e = await env(); report.push(await outdoor()); report.push(...await rooms()); await texture(fibreTexture(), 'fibre');
  for (const id of CAST_IDS) report.push(await castOne(id));
  await post('out/shared.json', JSON.stringify({version: 1, textures, env: e, cast: CAST_IDS, areas: ['outdoor', 'gallery', 'museum', 'abroad', 'painting'], vcol: 1.4, sway: 3, flowerColors: Object.entries(FLOWER).map(([k, v]) => ({name: k, hex: v}))}));
  return {report, env: e, textures: textures.map(t => `${t.file} ${t.w}x${t.h}`)};
};
/** 元の規則に、でたらめな点を通した答え。C# 側の写しと比べる（配る物には入れない） */
window.rules = () => { let q = 12345; const r = () => (q = Math.imul(q ^ q >>> 15, 2246822519) + 0x9e3779b9 | 0, (q >>> 0) / 4294967296), out = [], sets = [[], ['market'], ['bridge', 'flowerfield', 'workshop'], UNLOCKS], size = {outdoor: [112, 96], gallery: [10, 8], museum: [20, 12], abroad: [12, 9], painting: [48, 40]};
  for (let k = 0; k < sets.length; k++) { world.setUnlocks(sets[k]); world.setMuseumLevel(k); world.setFestival(k === 3); for (const [a, [w, d]] of Object.entries(size)) for (let i = 0; i < (a === 'outdoor' ? 3000 : 400); i++) { const x = r() * (w + 2) - 1, z = r() * (d + 2) - 1, R = i % 3 ? .3 : .45, c = world.collide(a, x, z, R); out.push({k, a, x, z, r: R, cx: c.x, cz: c.z, h: world.heightAt(a, x, z), s: world.surfaceAt(a, x, z)}); } }
  return {sets, out, ids: sets.map((s, k) => { world.setUnlocks(s); world.setMuseumLevel(k); world.setFestival(k === 3); return world.interactables('outdoor').map(i => i.id); })}; };
/** いまの光と空の値を、画面が使った数のまま取り出す。確かめのページと C# の写しの両方と比べる */
window.state = () => { const a = world.area, G = a === 'outdoor' ? X.out : a === 'gallery' ? X.room.group : X.rooms[a].group, L = {sun: null, points: [], spots: [], hemi: null}, A = v => [v.x, v.y, v.z], Cc = (c, k = 1) => [c.r * k, c.g * k, c.b * k], rows = l => { l.shadow.updateMatrices ? l.shadow.updateMatrices(l) : 0; const c = l.shadow.camera, m = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements; return [0, 1, 2, 3].map(r => [m[r], m[r + 4], m[r + 8], m[r + 12]]); }, sh = l => l.castShadow ? {rows: rows(l), size: l.shadow.mapSize.x, bias: -l.shadow.bias, radius: l.shadow.radius, normal: l.shadow.normalBias} : null;
  G.updateMatrixWorld(true); G.traverse(l => { if (!l.isLight || !l.visible) return; const p = new THREE.Vector3().setFromMatrixPosition(l.matrixWorld), t = l.target && new THREE.Vector3().setFromMatrixPosition(l.target.matrixWorld); if (l.isDirectionalLight) L.sun = {dir: A(p.clone().sub(t).normalize()), col: Cc(l.color, l.intensity), shadow: sh(l)}; else if (l.isHemisphereLight) L.hemi = {sky: Cc(l.color, l.intensity), ground: Cc(l.groundColor, l.intensity)}; else if (l.isSpotLight) L.spots.push({pos: A(p), dist: l.distance, dir: A(p.clone().sub(t).normalize()), col: Cc(l.color, l.intensity), cone: Math.cos(l.angle), pen: Math.cos(l.angle * (1 - l.penumbra)), decay: l.decay, shadow: sh(l)}); else L.points.push({pos: A(p), dist: l.distance, col: Cc(l.color, l.intensity), decay: l.decay}); });
  const V = v => v && typeof v === 'object' ? v.isColor ? Cc(v) : v.isVector3 ? A(v) : v.isTexture ? undefined : v : v, un = u => u ? Object.fromEntries(Object.entries(u).map(([k, v]) => [k, V(v.value)]).filter(e => e[1] !== undefined)) : null, mats = {}; G.traverse(m => { if (m.material?.isShaderMaterial && (m.visible || m.name)) { const f = m.material.fragmentShader, s = SHADERS.find(([t]) => f.includes(t)); if (s && m.visible && m.parent.visible) mats[s[1]] = un(m.material.uniforms); } });
  let felt = null; G.traverse(m => { const u = m.material?.userData?.uniforms; if (u?.uRim) felt = {...felt, ...un(u)}; }); const wall = {}; G.traverse(m => { const k = m.material?.customProgramCacheKey?.() || ''; if (/wall|floor/.test(k)) (wall[k] ??= []).push(Cc(m.material.color)); });
  const o = new THREE.Color(), fogC = scene.fog ? scene.fog.color.getRGB({r: 0, g: 0, b: 0}, THREE.SRGBColorSpace) : null; return {area: a, hour: 0, ...L, felt: {...un(U), ...(felt || {})}, uSky: V(U.uSky.value), mats, wall, sky: a === 'outdoor' ? un(X.sky.dome.material.uniforms) : null, fog: scene.fog ? [fogC.r, fogC.g, fogC.b, scene.fog.near, scene.fog.far] : null, bg: scene.background?.isColor ? Cc(scene.background) : null, cam: {pos: A(camera.position), quat: camera.quaternion.toArray(), fov: camera.fov}, life: a === 'outdoor' ? Array.from(U.uLife.value.image.data.filter((_, i) => i % 4 === 0)) : null, focus: A(U.uFocus.value)}; };
/** 元の画面を一枚描く。o: {area,hour,weather,unlocks,lv,fest,focus,pos,look,fov,cast:[{id,x,z,heading,motion}],exhibit} */
const people = {};
window.shot = async o => { world.setUnlocks(o.unlocks || UNLOCKS); world.setMuseumLevel(o.lv ?? 3); world.setFestival(!!o.fest); world.setArea(o.area); world.setWeather(o.weather || 'clear'); world.setTime({hour: Math.floor(o.hour), minute: o.hour % 1 * 60}); if (world.setDecor) world.setDecor(o.decor || []); if (world.setFurniture) world.setFurniture(o.furniture || []); if (o.area === 'gallery' || o.area === 'museum') world.setExhibit(o.exhibit?.ex || null, id => o.exhibit.art[id], o.area); camera.fov = o.fov || 32; camera.position.set(...o.pos); camera.lookAt(...o.look); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  for (const k in people) people[k].group.visible = false; for (const p of o.cast || []) { const c = people[p.id] ??= createCharacter(p.id); scene.add(c.group); c.group.visible = true; c.group.position.set(p.x, world.heightAt(o.area, p.x, p.z) + (p.dy || 0), p.z); c.group.rotation.y = p.heading; c.setMotion(p.motion || 'idle'); c.setSpeed(p.speed || 0); c.motionState.blinkAt = 1e9; for (let i = 0; i < 60; i++) c.update(1 / 30); }
  const f = {x: o.focus[0], y: o.focus[1], z: o.focus[2]}; for (let i = 0; i < 90; i++) world.update(.1, {focus: f, camera}); if (o.exhibit) await new Promise(r => setTimeout(r, 500)); renderer.setSize(innerWidth, innerHeight, false); for (let i = 0; i < 3; i++) { world.update(1e-6, {focus: f, camera}); renderer.render(scene, camera); } return window.state(); };
window.ready = true;
