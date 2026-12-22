// 街区をまとめて作り、解放・飾り・採取・評判・芸術祭の状態を見た目に反映する。
import * as THREE from 'three';
import {BRIDGES, bridgeHeight, heightAt, groundHeight, LAKE} from '../terrain.js';
import {Kit} from '../kit.js';
import {felt, U} from '../shading.js';
import {met, DISTRICT_TREES} from './layout.js';
import {forgetSigns} from './signs.js';
import {forgetSignMaterial} from './parts.js';
import {plaza, museum, market} from './town.js';
import {workshop, grano, musichall, nocta, ferry, bridge} from './works.js';
import {field, fieldPlants, millSails, garden, sculpture, lookout, portalPicture, west} from './nature.js';
import {createPavement} from './paving.js';
import {createGather} from './gather.js';
import {createDecor} from './decor.js';
import {createLife} from './life.js';
import {flower} from './flora.js';
export {UNLOCKS} from './layout.js';

function fountainWater() {
  const mat=new THREE.ShaderMaterial({uniforms:{uTime:U.uTime,uSky:U.uSky,uL:{value:new THREE.Color(1,1,1)}},transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'varying vec2 vUv;varying float vK;attribute float k;void main(){vUv=uv;vK=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;varying float vK;uniform float uTime;uniform vec3 uSky,uL;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec3 c=mix(vec3(.42,.72,.74),uSky,.4);float a=.72;if(vK>.5){float s=n(vec2(vUv.x*26.,vUv.y*3.+uTime*3.4));a=smoothstep(.3,.75,s)*.75;c=mix(c,vec3(1.),.55);}else{float d=length(vUv-.5)*2.;float w=sin(d*22.-uTime*4.);c+=smoothstep(.75,1.,w)*.22*(1.-d*.5);}gl_FragColor=vec4(c*uL,a);\n#include <colorspace_fragment>\n}'});
  const p=[],u=[],k=[],ix=[],x0=52.4,y0=2.5,z0=53.2; const disc=(R,y)=>{ const o=p.length/3; p.push(x0,y,z0); u.push(.5,.5); k.push(0); for(let i=0;i<=28;i++){const a=i/28*6.283;p.push(x0+Math.cos(a)*R,y,z0+Math.sin(a)*R);u.push(.5+Math.cos(a)/2,.5+Math.sin(a)/2);k.push(0);if(i)ix.push(o,o+i+1,o+i);} };
  const fall=(pts)=>{ const o=p.length/3,N=28,M=pts.length; for(let i=0;i<=N;i++){const a=i/N*6.283;pts.forEach(([R,y],j)=>{p.push(x0+Math.cos(a)*R,y,z0+Math.sin(a)*R);u.push(i/N,j/(M-1));k.push(1);if(i&&j){const q=o+(i-1)*M+j-1;ix.push(q,q+1,q+M,q+1,q+M+1,q+M);}});} };
  disc(1.13,y0+.4); disc(.6,y0+1.07); fall([[.66,y0+1.08],[.8,y0+1.0],[.88,y0+.7],[.92,y0+.41]]); fall([[.03,y0+2.75],[.13,y0+2.86],[.28,y0+2.7],[.4,y0+2.1],[.46,y0+1.08]]);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2)); g.setAttribute('k',new THREE.Float32BufferAttribute(k,1)); g.setIndex(ix); const m=new THREE.Mesh(g,mat); m.renderOrder=4; m.name='fountain'; m.userData.w='+market'; m.matrixAutoUpdate=false; return m;
}

/** 同じ材料の部品を1つの網に束ねる。どの部品を描くかは、頂点の並び（index）だけを差し替えて決める */
function fold(g) {
  const by=new Map(); for (const m of [...g.children]) { if (!by.has(m.material)) by.set(m.material,[]); by.get(m.material).push(m); } g.clear();
  for (const [mat,list] of by) { const out=new THREE.BufferGeometry(), names=Object.keys(list[0].geometry.attributes), count=list.reduce((a,m)=>a+m.geometry.attributes.position.count,0), parts=[]; let base=0;
    for (const n of names) { const w=list[0].geometry.attributes[n].itemSize, arr=new Float32Array(count*w); let o=0; for (const m of list) { const a=m.geometry.attributes[n]; for (let i=0;i<a.count;i++) for (let c=0;c<w;c++) arr[o++]=a.getComponent(i,c); } out.setAttribute(n,new THREE.BufferAttribute(arr,w)); }
    for (const m of list) { const q=m.geometry, n=q.attributes.position.count, ix=new Uint32Array(q.index?q.index.count:n); for (let i=0;i<ix.length;i++) ix[i]=base+(q.index?q.index.getX(i):i); base+=n; parts.push([m.userData.w,ix]); q.dispose(); }
    const index=new THREE.BufferAttribute(new Uint32Array(parts.reduce((a,p)=>a+p[1].length,0)),1); out.setIndex(index); out.computeBoundingSphere();
    const m=new THREE.Mesh(out,mat), like=list[0]; m.name=like.name; m.castShadow=like.castShadow&&!/glass|glow|sign/.test(like.name); m.userData.cast=m.castShadow; m.receiveShadow=like.receiveShadow; m.renderOrder=like.renderOrder; m.matrixAutoUpdate=false; g.add(m);
    m.userData.show=on=>{ let o=0; for (const [w,ix] of parts) if (met(w,on)) { index.array.set(ix,o); o+=ix.length; } index.needsUpdate=true; out.setDrawRange(0,o); m.visible=o>0; }; }
  return g;
}

/** 解放の状態は一つの集合で持つ。評判は lv1..lv3、開催中の芸術祭は fest */
export function createDistricts({terrain, island, mats, baseMats, lamps}) {
  const group=new THREE.Group(); group.name='districts'; const T=terrain, height=(x,z)=>heightAt(T,x,z), on=new Set();
  const sites=[plaza(),museum(),market(),workshop(),grano(),musichall(),nocta(),ferry(),bridge(T,{BRIDGES,bridgeHeight}),field(T),garden(T),sculpture(T),lookout(T),west(T)], gated=[], folded=[], areas=[], extra={trees:DISTRICT_TREES.map((p,i)=>({...p,r:i*1.7})),bushes:[],flowers:[]};
  for (const s of sites) { const g=fold(s.build(mats)); const box=new THREE.Box3(); for (const m of g.children) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); } areas.push([g,box]); group.add(g); folded.push(...g.children); extra.bushes.push(...s.bushes); extra.flowers.push(...s.flowers); lamps.push(...s.lamps); }
  const pave=createPavement(T,baseMats); group.add(pave.group);
  const fountain=fountainWater(); group.add(fountain); gated.push(fountain);
  const pic=portalPicture(sites.find(s=>s.id==='portal')); group.add(pic); gated.push(pic);
  const mk=new Kit(5); millSails()(mk); const sails=mk.build(mats), mill=sites.find(s=>s.mill).mill; sails.position.set(mill.x,mill.y,mill.z); sails.rotation.x=-.02; for (const m of sails.children) m.matrixAutoUpdate=true; group.add(sails);
  // 五色の花畑
  const geos={}, geo=k=>geos[k]??=flower(k), petal=felt(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.9}),{wind:'grass',fuzz:.4,key:'small',extra:{normal:'normal=normalize(vNormal);'}}), rows=new THREE.Group(); rows.userData.w='+flowerfield'; rows.name='flower-rows';
  { const M=new THREE.Matrix4(), q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), c=new THREE.Color(); for (const [k,list] of Object.entries(fieldPlants(T))) { const m=new THREE.InstancedMesh(geo(k),petal,list.length); list.forEach((p,i)=>{ m.setMatrixAt(i,M.compose(new THREE.Vector3(p.x,p.y,p.z),q.setFromAxisAngle(up,p.r),new THREE.Vector3(p.s,p.s,p.s))); m.setColorAt(i,c.setScalar(.9+(i*37%11)*.018)); }); m.castShadow=true; m.receiveShadow=true; m.computeBoundingSphere(); m.name=k; rows.add(m); } }
  group.add(rows); gated.push(rows);
  const gather=createGather(island,height,petal); group.add(gather.group);
  const decor=createDecor(mats,height,petal,geo); group.add(decor.group);
  const life=createLife(); let decorState={lamps:[],solids:[]}, dirty=true, spin=0;
  const apply=()=>{ dirty=false; for (const m of gated) m.visible=met(m.userData.w,on); for (const m of folded) m.userData.show(on); pave.set(on); gather.refresh(on); life.set(on); };
  return {group, extra, on, life, apply,
    avoid:[...(island.districtSolids||[]).filter(s=>s.x0!==undefined&&!s.until), {x0:67.2,z0:16.6,x1:81,z1:27.2}],
    get decorState() { return decorState; },
    setDecor(list) { decorState=decor.set(list); }, setGathered(ids) { gather.setGathered(ids); gather.refresh(on); },
    /** 見下ろしのカメラでは、画面と影が届かない街区を丸ごと休ませる。遠くを見渡す時は全部描く */
    cull(focus, down) { for (const [g,b] of areas) { const hit=(x,n,s)=>!down||(b.max.x>focus.x-x&&b.min.x<focus.x+x&&b.max.z>focus.z-n&&b.min.z<focus.z+s); g.visible=hit(18,17,10); const c=hit(14,14,8); for (const m of g.children) m.castShadow=c&&m.userData.cast; } },
    update(dt, time, m, h) { spin+=dt*.42*m*(on.has('flowerfield')?1:.12)*(1+U.uRain.value*.5); sails.rotation.z=-spin; gather.size(h); life.update(dt); fountain.material.uniforms.uL.value.setScalar(.42+.58*(1-U.uGlow.value*.75)); },
    dispose() { pic.userData.tex.dispose(); life.dispose(); forgetSigns(); forgetSignMaterial(); }};
}
