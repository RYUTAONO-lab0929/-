// 二つの部屋で使う小さな部品：額縁、葉、幕、光の筋、片づけ。
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeMaterials, mat4, rbox, cyl, ball} from '../kit.js';
import {makeTextures} from '../textures.js';
import {makeEnv} from '../sky.js';
import {rng} from '../terrain.js';
import {lightAt} from './layout.js';
export const C = {cream:'#f3e6cc',ivory:'#efe2c8',gold:'#dcae50',goldLit:'#ecc168',wine:'#7c2f48',forest:'#3f5f4b',verde:'#7f9a8a',rose:'#d9b7a4',navy:'#2c3560',terra:'#c9785a',mint:'#aad3c2',sky:'#9fc4dc',lilac:'#a99ccd',coral:'#e58f7b',wood:'#a87950',dark:'#6d4935',light:'#cfa67a',stone:'#d6c9b2',iron:'#3f5450'};
export const bx = (w,h,d) => new THREE.BoxGeometry(w,h,d);
export const mul = (m,...a) => new THREE.Matrix4().multiplyMatrices(m,mat4(...a));
const V = new THREE.Vector3();

/** 部屋ごとの下ごしらえ。模様と映り込みは渡されれば共用し、渡されなければ自分で作って自分で捨てる */
export function makeBase({renderer, textures, env}) {
  const T=textures||makeTextures(), rt=env?null:makeEnv(renderer), envT=env?(env.isTexture?env:env.texture):rt.texture;
  const own=new Set(), shared=new Set([...Object.values(T),envT]);
  const u={uTime:{value:0},uWind:{value:.35},uRim:{value:new THREE.Color('#fff0dc').multiplyScalar(.45)}}, glow={uGlow:{value:1},...u};
  const mats=makeMaterials(T,envT,{outdoor:false}); for (const m of Object.values(mats)) m.userData.uniforms=u; mats.glow.userData.uniforms=glow; mats.glass.userData.uniforms={...u,uGlow:{value:0}};
  return {T, env:envT, mats, u, glow, keep:x=>(own.add(x),x),
    dispose(root) { const seen=new Set(); root.removeFromParent(); root.traverse(o=>{ o.geometry?.dispose(); if (o.isLight) o.dispose?.(); for (const m of [o.material].flat()) if (m) seen.add(m); }); for (const m of Object.values(mats)) seen.add(m);
      for (const m of seen) { for (const v of Object.values(m)) if (v?.isTexture&&!shared.has(v)) v.dispose(); for (const v of Object.values({...m.uniforms,...m.userData?.uniforms})) if (v?.value?.isTexture&&!shared.has(v.value)) v.value.dispose(); m.dispose(); }
      for (const x of own) x.dispose(); if (!textures) for (const t of Object.values(T)) t.dispose(); rt?.dispose(); }};
}
export function kelvin(t, out=new THREE.Color()) { t=Math.max(18,Math.min(90,t/100)); return out.setRGB(Math.min(1,t<=66?1:1.29*Math.pow(t-60,-.133)),Math.min(1,t<=66?.39*Math.log(t)-.632:1.13*Math.pow(t-60,-.0755)),Math.min(1,t>=66?1:.543*Math.log(Math.max(1.01,t-10))-1.196)).convertSRGBToLinear(); }

export const FRAMES = {gold:['#dfb053','metal',true],walnut:['#6d4632','wood',false],white:['#efe5d2','wood',false],black:['#38302f','wood',false],oak:['#c1935f','wood',false],silver:['#cfd2cf','metal',true],red:['#8c3b3f','wood',false]};
const ALIAS = {dark:'walnut',brown:'walnut',ebony:'black',wood:'oak',natural:'oak',ornate:'gold',baroque:'gold'};
/** 額縁。種類ごとに断面と飾りが違う */
export function addFrame(k, w, h, m, bar, style='gold') {
  const name=FRAMES[style]?style:ALIAS[style]||'gold', [c,mt,ornate]=FRAMES[name], d=.12;
  const prof=ornate?[[0,0],[0,.45],[.1,.62],[.2,.55],[.3,.72],[.52,1],[.72,.92],[.84,.7],[.92,.74],[1,.5],[1,0]]:name==='white'||name==='black'?[[0,0],[0,.55],[.08,.6],[.12,.9],[.9,.9],[1,.8],[1,0]]:[[0,0],[0,.4],[.14,.5],[.2,.42],[.5,.62],[.8,.95],[.94,.9],[1,.7],[1,0]];
  const side=(p0,p1,b0,b1,mat,col)=>{ for (let s=0;s<4;s++) { const L=s%2?h:w, pos=[], idx=[]; for (const [u,v] of p1) { const q=b0+u*(b1-b0), e=L/2+q, y=(s%2?w:h)/2+q; pos.push(-e,y,v*d+p0,e,y,v*d+p0); } for (let i=0;i<p1.length-1;i++) idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); const f=g.toNonIndexed(); f.computeVertexNormals(); f.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(f.attributes.position.count*2),2)); k.add(f,mat,col,new THREE.Matrix4().multiplyMatrices(m,new THREE.Matrix4().makeRotationZ(-s*Math.PI/2)),{ao:0,vary:.04}); } };
  side(0,prof,0,bar,mt,c); if (!ornate&&name!=='white') side(.002,[[0,0],[0,.62],[1,.62],[1,0]],-.004,bar*.13,'metal',C.gold);
  if (!ornate) return; const gold=name==='gold'?C.goldLit:'#e0e2de', A=(g,x,y,z,r,sx,sy=sx,sz=sx)=>k.add(g,'metal',gold,mul(m,x,y,z,0,0,r,sx,sy,sz),{ao:.1});
  const bead=ball(.5,0), leaf=new THREE.SphereGeometry(.5,7,4), curl=new THREE.TorusGeometry(.5,.17,4,10,4.6);
  for (const [sx,sy] of [[1,1],[-1,1],[1,-1],[-1,-1]]) { const x=sx*(w/2+bar*.55), y=sy*(h/2+bar*.55), a=Math.atan2(sy,sx); A(ball(.5,1),x,y,d*.95,0,bar*.62); for (const e of [-.75,0,.75]) A(leaf,x+Math.cos(a+e)*bar*.5,y+Math.sin(a+e)*bar*.5,d*.75,a+e,bar*.95,bar*.42,bar*.4); for (const e of [-1,1]) { const ax=e>0; A(curl,x-(ax?sx*bar*1.15:0),y-(ax?0:sy*bar*1.15),d*.98,a+e*1.3,bar*.5); A(leaf,x-(ax?sx*bar*1.9:0),y-(ax?0:sy*bar*1.9),d*.9,ax?0:1.57,bar*1.1,bar*.34,bar*.36); } }
  for (let i=-2;i<=2;i++) A(leaf,Math.sin(i*.42)*bar*.75,h/2+bar*.62+Math.cos(i*.42)*bar*.42,d*.9,Math.PI/2-i*.42,bar*1.05,bar*.42,bar*.5); A(ball(.5,1),0,h/2+bar*.55,d*1.1,0,bar*.5);
  for (const [L,vert] of [[w,0],[h,1]]) { const n=Math.floor(L/(bar*.62)); for (let i=0;i<n;i++) for (const s of [-1,1]) { const u=-L/2+(i+.5)*L/n; A(bead,vert?s*(w/2+bar*.12):u,vert?u:s*(h/2+bar*.12),d*.6,0,bar*.22); } }
}

/** 大きな弓なりの葉。鉢の木に使う */
export function frond(k, x, y, z, a, len, up, color, r) { const pos=[],idx=[],n=7; for (let i=0;i<=n;i++) { const t=i/n, out=len*t, h=up*Math.sin(t*2.3)*1.1-t*t*len*.35, w=len*.13*Math.sin(Math.PI*Math.min(1,t*1.02+.03))+.004, ca=Math.cos(a),sa=Math.sin(a); for (const s of [-1,0,1]) pos.push(x+ca*out-sa*w*s,y+h-(s?w*.35:0),z+sa*out+ca*w*s); if (i<n) { const o=i*3; idx.push(o,o+3,o+1,o+1,o+3,o+4,o+1,o+4,o+2,o+2,o+4,o+5); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2)); g.setIndex(idx); g.computeVertexNormals(); k.add(g,'leaf',color,null,{ao:.05,vary:.1}); }
/** 縦ひだの幕。m は幕の面の座標（+z が部屋の内側）。tie で途中をしぼる */
export function drape(k, m, w, h, color, {folds=9, tie=0, side=1, mat='cloth', depth=.07}={}) { const n=folds*6, rows=12, pos=[], idx=[]; for (let j=0;j<=rows;j++) for (let i=0;i<=n;i++) { const u=i/n, v=j/rows, pin=1-tie*Math.exp(-(((v-.62)/.17)**2)), e=side>0?u*pin:1-(1-u)*pin; pos.push((e-.5)*w,h*(1-v),Math.sin(u*folds*6.283)*depth*(.55+.45*v)*pin+(Math.sin(u*17)*.02)); if (i<n&&j<rows) { const o=j*(n+1)+i; idx.push(o,o+n+1,o+1,o+1,o+n+1,o+n+2); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2)); g.setIndex(idx); g.computeVertexNormals(); k.add(g,mat,color,m,{ao:.18,vary:.03}); }
export function archShape(w, y0, spring) { const s=new THREE.Shape(), r=w/2; s.moveTo(-r,y0); s.lineTo(r,y0); s.lineTo(r,spring); s.absarc(0,spring,r,0,Math.PI,false); s.lineTo(-r,y0); return s; }
export const slab = (shape, depth, seg=14) => { const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:seg}); return g; };
export function scaleUV(g, s) { const uv=g.attributes.uv; for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*s,uv.getY(i)*s); return g; }
/** 本の並び */
export function books(k, m, w, r, h0=.24) { const cs=[C.wine,C.forest,'#7f9dbd',C.gold,C.cream,C.coral,C.lilac,C.dark]; for (let x=-w/2+.03;x<w/2-.05;) { if (r()<.1) { x+=.1; continue; } const t=.04+r()*.05,h=h0+r()*.12; k.add(bx(t,h,.2),'felt',cs[r()*cs.length|0],mul(m,x+t/2,h/2,0,0,0,r()<.12?.12:0),{ao:.1}); x+=t+.005; } }

/**
 * 窓からの光の筋とほこり。向きは uDir だけで変わるので、時刻を動かしても形を作り直さない。
 * wins: [{x,z,axis:'x'|'z',w,y0,y1}] axis は窓が広がる向き。
 */
export function makeShafts(wins, seed=5) {
  const U={uDir:{value:new THREE.Vector3(0,-1,0)},uC:{value:new THREE.Color()},uT:{value:0}}, pos=[],a=[],b=[],idx=[];
  const quad=(p0,p1,k)=>{ const o=pos.length/3; for (const [p,v] of [[p0,0],[p1,1]]) for (const s of [0,1]) { pos.push(...p); a.push(s,v); b.push(k); } idx.push(o,o+1,o+2,o+2,o+1,o+3); };
  for (const q of wins) for (let i=0;i<5;i++) { const t=(i+.5)/5-.5; if (q.axis==='z') quad([q.x,q.y0,q.z+t*q.w],[q.x,q.y1,q.z+t*q.w],i*1.7+q.z); else { const y=q.y0+(t+.5)*(q.y1-q.y0); quad([q.x-q.w/2,y,q.z],[q.x+q.w/2,y,q.z],i*1.7+q.x); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('a',new THREE.Float32BufferAttribute(a,2)); g.setAttribute('b',new THREE.Float32BufferAttribute(b,1)); g.setIndex(idx);
  const o={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:U}, group=new THREE.Group();
  const sheet=new THREE.Mesh(g,new THREE.ShaderMaterial({...o,side:THREE.DoubleSide,vertexShader:'attribute vec2 a;attribute float b;uniform vec3 uDir;varying vec2 vA;varying float vB;void main(){vA=a;vB=b;vec3 p=position+uDir*(a.x*position.y/max(.2,-uDir.y));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:'varying vec2 vA;varying float vB;uniform vec3 uC;uniform float uT;void main(){float e=smoothstep(0.,.18,vA.y)*smoothstep(1.,.82,vA.y);float n=.72+.28*sin(vA.y*19.+vB*4.+sin(uT*.21+vB)*1.3);float f=(1.-smoothstep(.0,1.,vA.x))*.9+.1;gl_FragColor=vec4(uC*e*n*f*.19,1.);}'})); sheet.renderOrder=5;
  const r=rng(seed), n=wins.length*55, dp=[], ds=[]; for (let i=0;i<n;i++) { const q=wins[i%wins.length], t=(r()-.5)*q.w; dp.push(q.x+(q.axis==='x'?t:0),q.y0+r()*(q.y1-q.y0),q.z+(q.axis==='z'?t:0)); ds.push(r(),r()); }
  const dg=new THREE.BufferGeometry(); dg.setAttribute('position',new THREE.Float32BufferAttribute(dp,3)); dg.setAttribute('a',new THREE.Float32BufferAttribute(ds,2));
  const dust=new THREE.Points(dg,new THREE.ShaderMaterial({...o,vertexShader:'attribute vec2 a;uniform vec3 uDir;uniform float uT;varying float vS;void main(){float s=a.y;vec3 p=position+uDir*(a.x*position.y/max(.2,-uDir.y))+vec3(sin(uT*.23+s*40.)*.16,sin(uT*.17+s*90.)*.18,cos(uT*.2+s*60.)*.16);vS=.3+.7*pow(.5+.5*sin(uT*.8+s*70.),2.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=(26.+a.x*22.)/gl_Position.w*2.;}',
    fragmentShader:'varying float vS;uniform vec3 uC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uC*smoothstep(1.,.1,d)*vS*.6,1.);}'})); dust.renderOrder=6;
  for (const m of [sheet,dust]) { m.frustumCulled=false; m.userData.fx=true; group.add(m); } return {group,U,dust};
}
/** 太陽役の平行光。部屋全体に影を落とす */
export function makeSun(size, span) { const sun=new THREE.DirectionalLight('#fff',2); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); Object.assign(sun.shadow.camera,{left:-span,right:span,top:span*.75,bottom:-span*.75,near:1,far:44}); sun.shadow.bias=-.0005; sun.shadow.normalBias=.025; sun.shadow.radius=2.6; sun.target.position.set(size.w/2,0,size.d/2);
  return {sun, aim(dir) { sun.position.copy(sun.target.position).addScaledVector(dir,-20); }}; }

/** 二つの部屋に共通の時刻の扱い。同じ時刻なら何もしない。apply(L) に光の値を渡す */
export function clockOf(apply) { let last=-1; const L={sun:[0,0,0],sky:[0,0,0]}; return ({hour=12,minute=0}={})=>{ const h=hour+minute/60; if (h===last) return; last=h; lightAt(h,L); apply(L,h); }; }
/** 人を追うカメラの置き方。大きな部屋では動きを少し抑え、壁の外側が見えすぎないようにする */
export const followCamera = (cam, size, ease) => (focus, out={position:new THREE.Vector3(),look:new THREE.Vector3()}) => { const x=size.w/2+(focus.x-size.w/2)*ease[0], z=size.d/2+(focus.z-size.d/2)*ease[1], y=(focus.y||0)*.5; out.position.set(x+cam.offset[0],y+cam.offset[1],z+cam.offset[2]); out.look.set(x+cam.look[0],y+cam.look[1],z+cam.look[2]); return out; };
export {mergeGeometries, V};
