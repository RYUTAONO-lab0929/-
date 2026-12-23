// 形の道具箱。角を丸めた部品を材料ごとに1つの網へまとめ、描画回数を抑える。
import * as THREE from 'three';
import {mergeGeometries, mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {felt} from './shading.js';
import {rng, noise} from './terrain.js';
const C = new THREE.Color(), V = new THREE.Vector3(), M = new THREE.Matrix4();
export const col = c => new THREE.Color(c);
export const mat4 = (x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx) => new THREE.Matrix4().compose(new THREE.Vector3(x,y,z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')), new THREE.Vector3(sx,sy,sz));
export const rbox = (w,h,d,r=.03,s=1) => new RoundedBoxGeometry(w,h,d,s,Math.min(r,w/2.01,h/2.01,d/2.01));
export const cyl = (a,b,h,n=12,open=false) => new THREE.CylinderGeometry(a,b,h,n,1,open);
export const ball = (r,n=2) => new THREE.IcosahedronGeometry(r,n);
export const lathe = (pts,n=16) => new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),n);
export const tube = (pts,r=.02,n=24,k=6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),n,r,k);
export function extrude(shapePts, depth, bevel=.02, curve=6) { const s = shapePts instanceof THREE.Shape ? shapePts : new THREE.Shape(shapePts.map(p=>new THREE.Vector2(p[0],p[1])));
  const g = new THREE.ExtrudeGeometry(s,{depth:depth-bevel*2,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:2,curveSegments:curve}); g.translate(0,0,bevel-depth/2); return g; }
/** でこぼこを足して、手で丸めたような形にする */
export function lumpy(g, amp=.05, f=2, seed=1) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); g=mergeVertices(g,1e-4); const p = g.attributes.position; for (let i=0;i<p.count;i++) { V.fromBufferAttribute(p,i); const n = noise(V.x*f+V.y*1.7*f+9,V.z*f-V.y*1.3*f+4,seed); const l = V.length()||1; V.multiplyScalar(1+n*amp/l); p.setXYZ(i,V.x,V.y,V.z); } g.computeVertexNormals(); g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(p.count*2),2)); return g; }

/** 面の向きごとにメートル単位の模様座標を振る。長い辺が木目の向き。 */
function boxUV(g, scale) {
  g.computeBoundingBox(); const b = g.boundingBox.getSize(new THREE.Vector3()), long = b.x>=b.y&&b.x>=b.z ? 0 : b.y>=b.z ? 1 : 2;
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count*2), off = [b.x*3.17+b.y*1.31, b.z*2.23+b.y*5.7];
  for (let i=0;i<p.count;i++) { const a = [Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))], k = a[0]>a[1]&&a[0]>a[2]?0:a[1]>a[2]?1:2, q = [p.getX(i),p.getY(i),p.getZ(i)];
    let u = k===0?2:0, v = k===1?2:1; if (v===long) [u,v] = [v,u];
    uv[i*2] = q[u]*scale+off[0]; uv[i*2+1] = q[v]*scale+off[1]; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv,2));
}
const UVS = {paint:.5, felt:.8, cloth:1.6, plaster:.32, wood:.7, stone:.6, marble:.35, metal:1, leaf:1, glow:1, glass:1};
/**
 * 部品を貯めて、材料ごとにまとめて網にする。
 * add(geometry, 材料名, 色, 行列, {vary, ao, tint, sway, keepUV})
 */
export class Kit {
  constructor(seed=1) { this.b = {}; this.r = rng(seed); this.seed = seed; this.base = null; }
  add(g, m, color, matrix, {vary=.07, ao=.22, sway=0, keepUV=false, top=null} = {}) {
    if (g.index) g = g.toNonIndexed(); else g = g.clone();
    for (const k of Object.keys(g.attributes)) if (!['position','normal','uv'].includes(k)) g.deleteAttribute(k);
    if (!keepUV) boxUV(g, UVS[m]??1);
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, H = Math.max(.001,g.boundingBox.max.y-y0);
    const p = g.attributes.position, c = new Float32Array(p.count*3), sw = new Float32Array(p.count), base = col(color), hsl = {}, tcol = top?col(top):null; base.getHSL(hsl);
    base.setHSL(hsl.h+(this.r()-.5)*.018, Math.min(1,hsl.s*(1+(this.r()-.5)*.14)), hsl.l*(1+(this.r()-.5)*vary*2));
    const s = this.seed + (this.r()*1000|0);
    for (let i=0;i<p.count;i++) { const x=p.getX(i),y=p.getY(i),z=p.getZ(i), t=(y-y0)/H, n = 1+noise(x*2.3+y*1.9,z*2.3-y*1.1,s)*vary, a = (1-ao*(1-Math.min(1,t*1.6))**2)*n;
      C.copy(base); if (tcol) C.lerp(tcol,t*t); C.multiplyScalar(a); c[i*3]=C.r; c[i*3+1]=C.g; c[i*3+2]=C.b; sw[i] = typeof sway==='function' ? sway(x,y,z) : sway; }
    g.setAttribute('color', new THREE.BufferAttribute(c,3)); g.setAttribute('sway', new THREE.BufferAttribute(sw,1));
    if (matrix) g.applyMatrix4(matrix); if (this.base) g.applyMatrix4(this.base);
    (this.b[m] ??= []).push(g); return this;
  }
  build(mats, {cast=true, receive=true} = {}) {
    const group = new THREE.Group();
    for (const [k,list] of Object.entries(this.b)) { const g = mergeGeometries(list,false); list.forEach(x=>x.dispose()); const mesh = new THREE.Mesh(g, mats[k]); mesh.castShadow = cast && k!=='glow' && k!=='glass'; mesh.receiveShadow = receive; mesh.name = k; mesh.matrixAutoUpdate = false; group.add(mesh); }
    this.b = {}; return group;
  }
}

/** 材料一式。outdoorは雨と雪を受け、fadeは人との間に入ると透ける */
export function makeMaterials(T, env, {outdoor=true, fade=false} = {}) {
  const S = (o,f={}) => felt(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.95, metalness:0, ...o}), {outdoor, fade, ...f});
  const bump = (t,s) => ({map:t, bumpMap:t, bumpScale:s});
  return {
    felt:S(bump(T.felt,1.6),{fuzz:.7}), paint:S({roughness:.72},{fuzz:.16}), cloth:S({...bump(T.cloth,.9),side:THREE.DoubleSide},{fuzz:.55,wind:'cloth'}), plaster:S(bump(T.plaster,2.2),{fuzz:.2}),
    wood:S({...bump(T.wood,1.6),roughness:.78},{fuzz:.22}), stone:S(bump(T.stone,2),{fuzz:.22,puddle:outdoor}), marble:S({map:T.marble,roughness:.42},{fuzz:.12}),
    metal:S({metalness:.72,roughness:.4,envMap:env,envMapIntensity:outdoor?.55:.9,bumpMap:T.stone,bumpScale:.5},{fuzz:.25}),
    leaf:S({side:THREE.DoubleSide,roughness:.9},{fuzz:.4,wind:'leaf'}),
    glow:S({emissive:0xffffff,emissiveIntensity:1,roughness:.6},{fuzz:0,key:'glow',extra:{normal:'totalEmissiveRadiance=vColor.rgb*(.06+uGlow*1.7);'}}),
    glass:S({roughness:.12,metalness:.1,envMap:env,envMapIntensity:.8},{fuzz:.5,key:'glass',extra:{normal:'totalEmissiveRadiance=vec3(1.,.62,.26)*uGlow*(.75+.35*vnoise(vWPos.xy*2.3));'}}),
  };
}
