// 街区の道具箱。状態（どの解放のあとに出るか）ごとに部品を貯めて、材料ごとに1つの網へまとめる。
import * as THREE from 'three';
import {Kit, mat4, rbox, cyl, ball, lathe, tube, extrude, lumpy} from '../kit.js';
import {P, flowerPot as pot, lamp as lampPost} from '../harbour.js';
import {archShape, archRing, roofSlope, windowAt, ivy} from '../buildings.js';
import {felt} from '../shading.js';
import {plate, atlasTexture} from './signs.js';
export {Kit, mat4, rbox, cyl, ball, lathe, tube, extrude, lumpy, P, archShape, archRing, roofSlope, windowAt, ivy};
export const mul = (a,b) => new THREE.Matrix4().multiplyMatrices(a,b);
export const at = (x,y,z,ry=0) => { const b=mat4(x,y,z,0,ry); return (...a)=>mul(b,mat4(...a)); };
export {met} from './layout.js';

export class Site {
  constructor(id, seed=1) { this.id=id; this.seed=seed; this.kits={}; this.flowers=[]; this.bushes=[]; this.lamps=[]; this.signs={}; }
  k(w='') { return this.kits[w] ??= new Kit(this.seed+Object.keys(this.kits).length*7); }
  /** 花の受け皿。push すると条件が付く */
  fl(w='') { const s=this; return {push(...a){ for (const f of a) s.flowers.push({...f,w}); }}; }
  sign(id, w, m, when='') { const k=this.signs[when] ??= new Kit(3); k.add(plate(id,w),'sign','#ffffff',m,{keepUV:true,vary:0,ao:0}); return this; }
  pot(x,y,z,colors,s=1,w='',body) { pot(this.k(w),this.fl(w),x,y,z,colors,s,undefined,body); }
  lamp(x,y,z,arm=0,w='') { this.lamps.push({...lampPost(this.k(w),x,y,z,arm),w}); }
  bush(x,z,s,w='') { this.bushes.push({x,z,s,r:x*3.1+z,w}); }
  build(mats) { const g=new THREE.Group(); g.name=this.id; signMat ??= felt(new THREE.MeshStandardMaterial({map:atlasTexture(),roughness:.85,vertexColors:true}),{fuzz:.15,fade:true,key:'sign'});
    for (const [w,k] of Object.entries(this.kits)) { const q=k.build(mats); for (const m of [...q.children]) { m.userData.w=w; g.add(m); } }
    for (const [w,k] of Object.entries(this.signs)) { const q=k.build({sign:signMat},{cast:false}); for (const m of [...q.children]) { m.userData.w=w; g.add(m); } }
    this.kits={}; this.signs={}; return g; }
}
let signMat=null; export const forgetSignMaterial = () => { signMat=null; };

/** 棟が東西に走る家。壁・土台・屋根・妻壁。zf は正面(南)の壁 */
export function house(k, {x,y,zf,w,d,h,wall='#f4e6d0',base='#c4b59f',roof=P.terra,rise=2,over=.38,tile={},beam=null,ridge=null}) {
  const r=k.r; k.add(rbox(w-.1,h,d-.1,.12,2),'plaster',wall,mat4(x,y+h/2,zf-d/2),{ao:.26,vary:.05}); k.add(rbox(w+.12,.44,d+.12,.07,1),'stone',base,mat4(x,y+.16,zf-d/2));
  for (const s of [-1,1]) { roofSlope(k,k,mat4(x,y+h,s>0?zf+over:zf-d-over,0,s>0?0:Math.PI),w+.7,d/2+over,rise,roof,r,{th:.42,tw:.42,...tile}); k.add(extrude([[-d/2,0],[d/2,0],[0,rise*.94]],.26,.02),'plaster',wall,mat4(x+s*(w/2-.17),y+h-.04,zf-d/2,0,1.571)); }
  k.add(cyl(.12,.12,w+.8,8),'plaster',ridge||new THREE.Color(roof).multiplyScalar(.84),mat4(x,y+h+rise+.1,zf-d/2,0,0,1.571));
  if (beam) { for (const s of [-1,1]) k.add(rbox(.2,h,.18,.04),'wood',beam,mat4(x+s*(w/2-.1),y+h/2,zf)); k.add(rbox(w,.18,.18,.04),'wood',beam,mat4(x,y+h-.06,zf)); }
}
/** 入口の扉。丸窓つき */
export function door(k, m, w=1, h=2, {color=P.forest, frame=P.dark, glass=true, mat='wood'}={}) {
  k.add(extrude(archRing(w,h,.13),.18,.03,9),mat,frame,mul(m,mat4(0,0,.03))); k.add(extrude(archShape(w-.02,h-.02),.08,.02,9),'wood',color,m); if (glass) { k.add(rbox(w*.5,h*.3,.04,.03),'glass','#b7cfc9',mul(m,mat4(0,h*.62,.04))); k.add(rbox(.03,h*.3,.06,.01),'wood',frame,mul(m,mat4(0,h*.62,.05))); k.add(rbox(w*.5,.03,.06,.01),'wood',frame,mul(m,mat4(0,h*.62,.05))); } k.add(rbox(w*.62,h*.24,.05,.02),'wood',new THREE.Color(color).multiplyScalar(1.2),mul(m,mat4(0,h*.24,.03))); k.add(ball(.05,1),'metal',P.gold,mul(m,mat4(w*.34,h*.44,.08)));
}
/** しま模様の日よけ。波形のすそ */
export function awning(k, m, W, D, a, b, n=9, drop=.5) {
  const w=W/n; for (let i=0;i<n;i++) { const x=-W/2+w*(i+.5), c=i%2?b:a, pos=[], idx=[], Q=5; for (let q=0;q<=Q;q++) { const v=q/Q; for (const e of [-1,1]) pos.push(x+e*w/2,-v*drop+Math.sin(v*Math.PI)*.07,v*D); if (q) idx.push((q-1)*2,q*2,(q-1)*2+1,(q-1)*2+1,q*2,q*2+1); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2)); g.setIndex(idx); g.computeVertexNormals(); k.add(g,'cloth',c,m,{ao:0,vary:.05,sway:.08});
    const s=new THREE.Shape(); s.moveTo(-w/2,0); s.lineTo(-w/2,-.1); s.absarc(0,-.1,w/2,Math.PI,Math.PI*2,false); s.lineTo(w/2,0); k.add(extrude(s,.025,.006,6),'cloth',c,mul(m,mat4(x,-drop,D)),{ao:0,sway:.2}); }
  k.add(cyl(.03,.03,W+.06,6),'wood',P.dark,mul(m,mat4(0,-drop+.02,D-.03,0,0,1.571))); for (const s of [-1,1]) k.add(cyl(.02,.02,Math.hypot(D,.55),5),'metal',P.iron,mul(m,mat4(s*(W/2-.08),-drop-.2,D/2,Math.atan2(D,.35))));
}
export function plank(k, m, w, c='#a08a6c') { k.add(rbox(w,.17,.05,.015),'wood',c,m,{vary:.14}); }
/** 窓や扉に打ちつけた板 */
export function boards(k, m, w, h, seed=1) { const n=Math.max(2,Math.round(h/.36)); for (let i=0;i<n;i++) plank(k,mul(m,mat4((i%2?.05:-.05),h*(i+.5)/n,.12+(i%2)*.02,0,0,((i*7+seed)%5-2)*.05)),w,['#a8957a','#94826a','#b3a187'][(i+seed)%3]); }
export function crate(k,x,y,z,s,a,c=P.light) { const b=at(x,y,z,a); k.add(rbox(s,s*.86,s,.03),'wood',c,b(0,s*.43,0)); for (const d of [-1,1]) { for (const e of [.05,.8]) k.add(rbox(s*1.04,.07,.05,.015),'wood',P.wood,b(0,s*e+.02,d*s*.5)); for (const e of [-1,1]) k.add(rbox(.06,s*.88,.06,.015),'wood',P.wood,b(d*s*.49,s*.43,e*s*.49)); } }
export function barrel(k,x,y,z,s=1,c=P.wood) { k.add(lathe([[0,0],[.26,0],[.33,.18],[.35,.36],[.33,.54],[.27,.72],[.24,.72],[.23,.68],[0,.68]],12),'wood',c,mat4(x,y,z,0,0,0,s)); for (const q of [.14,.36,.58]) k.add(new THREE.TorusGeometry(q===.36?.352:.325,.018,4,14),'metal','#8c7a55',mat4(x,y+q*s,z,1.571,0,0,s)); }
export function bench(k,x,y,z,ry=0,{seat='#c69d73',iron=P.forest,cushions=null}={}) { const b=at(x,y,z,ry); for (let i=0;i<3;i++) k.add(rbox(1.6,.055,.125,.02),'wood',seat,b(0,.42,-.12+i*.14)); for (let i=0;i<2;i++) k.add(rbox(1.6,.13,.045,.02),'wood',P.wood,b(0,.66+i*.17,-.235-i*.03,-.16)); for (const s of [-.68,.68]) { k.add(tube([[s,0,.2],[s,.3,.13],[s,.39,.1],[s,.39,-.18],[s,.6,-.25],[s,.96,-.31]],.03,14,5),'metal',iron,b()); k.add(tube([[s,0,-.3],[s,.2,-.2],[s,.38,-.17]],.03,6,5),'metal',iron,b()); k.add(tube([[s,.42,.16],[s,.62,.2],[s,.64,.05],[s,.62,-.24]],.026,10,5),'metal',iron,b()); k.add(ball(.04,1),'metal',P.gold,b(s,.98,-.31)); } cushions?.forEach((c,i)=>k.add(rbox(.34,.3,.12,.055,2),'cloth',c,b(i?.5:-.5,.6,-.13,-.2,i?-.12:.1))); }
/** 道しるべ。[[看板id, 向き(1東 -1西)]...] */
export function guide(site,x,y,z,list,w='') { const k=site.k(w), n=list.length, H=1.05+n*.42; k.add(cyl(.05,.065,H,7),'wood',P.dark,mat4(x,y+H/2,z)); k.add(ball(.08,1),'metal',P.gold,mat4(x,y+H+.05,z)); k.add(lumpy(ball(.2,1),.05,5,1),'stone','#b9ab96',mat4(x,y+.02,z,0,0,0,1,.5,1));
  list.forEach(([id,d],i)=>{ const q=H-.24-i*.42, s=(d>0?[[-.36,-.12],[.34,-.12],[.48,0],[.34,.12],[-.36,.12]]:[[.36,.12],[-.34,.12],[-.48,0],[-.34,-.12],[.36,-.12]]).map(p=>p.map(v=>v*1.55)); k.add(extrude(s,.05,.012),'wood','#f0deba',mat4(x+d*.26,y+q,z+.07,0,d*-.06)); site.sign(id,.95,mat4(x+d*.22,y+q,z+.103,0,d*-.06),w); }); }
/** 立て札（おしらせ板） */
export function notice(site,x,y,z,id,w='',ry=0) { const k=site.k(w), b=at(x,y,z,ry); for (const s of [-.5,.5]) k.add(cyl(.04,.05,1.3,6),'wood',P.dark,b(s,.65,0)); k.add(rbox(1.2,.72,.06,.03),'wood',P.wood,b(0,.98,.02)); k.add(rbox(1.36,.08,.22,.02),'wood',P.dark,b(0,1.4,.03,.2)); site.sign(id,.92,b(0,1.14,.056),w); for (const [q,c] of [[-.3,'#fff4dc'],[.02,'#dfead9'],[.32,'#fbe0cd']]) k.add(rbox(.26,.3,.012,.004),'paint',c,b(q,.81,.058,0,0,q*.15)); }
export function fence(k,pts,y,{c=P.cream,step=1}={}) { for (let i=0;i<pts.length-1;i++) { const [a,b]=[pts[i],pts[i+1]], L=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.max(1,Math.round(L/step)), ang=Math.atan2(-(b[1]-a[1]),b[0]-a[0]), Y=typeof y==='function'?y:()=>y; for (let q=0;q<=n;q++) { const x=a[0]+(b[0]-a[0])*q/n, z=a[1]+(b[1]-a[1])*q/n, g=Y(x,z); if (q<n||i===pts.length-2) { k.add(rbox(.1,.72,.1,.03),'wood',c,mat4(x,g+.32,z)); k.add(ball(.065,1),'wood',c,mat4(x,g+.71,z)); } if (q<n) { const x2=x+(b[0]-a[0])/n, z2=z+(b[1]-a[1])/n, g2=Y(x2,z2); for (const e of [.24,.5]) k.add(rbox(L/n,.07,.05,.02),'wood',c,mat4((x+x2)/2,(g+g2)/2+e,(z+z2)/2,0,ang,Math.atan2(g2-g,L/n))); } } } }
/** 2点の間にたるむ、旗のひも */
export function bunting(k,a,b,sag,n,cols,s=1) { const m=[(a[0]+b[0])/2,(a[1]+b[1])/2-sag*2,(a[2]+b[2])/2], q=new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a),new THREE.Vector3(...m),new THREE.Vector3(...b)); k.add(new THREE.TubeGeometry(q,16,.012,3),'cloth',P.rope); const f=new THREE.BufferGeometry(); f.setAttribute('position',new THREE.Float32BufferAttribute([-.16*s,0,0,0,-.34*s,0,.16*s,0,0],3)); f.computeVertexNormals(); f.setAttribute('uv',new THREE.Float32BufferAttribute(6,2)); for (let i=0;i<n;i++) { const p=q.getPoint((i+.5)/n), t=q.getTangent((i+.5)/n); k.add(f,'cloth',cols[i%cols.length],mat4(p.x,p.y,p.z,0,-Math.atan2(t.z,t.x),Math.asin(t.y)),{ao:0,sway:(x,y)=>-y*2.4}); } }
/** 電球のひも。夜に光る */
export function bulbs(k,a,b,sag,n,cols=['#ffd08a']) { const m=[(a[0]+b[0])/2,(a[1]+b[1])/2-sag*2,(a[2]+b[2])/2], q=new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a),new THREE.Vector3(...m),new THREE.Vector3(...b)); k.add(new THREE.TubeGeometry(q,14,.01,3),'cloth','#6b5a49'); for (let i=0;i<n;i++) { const p=q.getPoint((i+.5)/n); k.add(ball(.075,1),'glow',cols[i%cols.length],mat4(p.x,p.y-.08,p.z),{ao:0}); } }
/** 紙のちょうちん */
export function lantern(k,x,y,z,c='#ffb48a',s=1) { k.add(lathe([[0,-.2],[.1,-.2],[.19,-.1],[.21,0],[.19,.1],[.1,.2],[0,.2]],10),'glow',c,mat4(x,y,z,0,0,0,s),{ao:0}); for (const q of [-.21,.21]) k.add(cyl(.1,.1,.03,8),'wood',P.dark,mat4(x,y+q*s,z,0,0,0,s)); }
export function pole(k,x,y,z,h=3.6,c=P.cream) { k.add(cyl(.05,.07,h,7),'wood',c,mat4(x,y+h/2,z)); k.add(ball(.1,1),'metal',P.gold,mat4(x,y+h+.05,z)); for (let i=0;i<3;i++) k.add(new THREE.TorusGeometry(.066,.02,4,8),'cloth',P.wineLight,mat4(x,y+.8+i*.8,z,1.571)); }
