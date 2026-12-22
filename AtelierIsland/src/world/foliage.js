// 木・茂み・草・花。小さな葉を何百枚も重ねた形を1つ作り、まとめて並べる。
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng, noise, groundHeight, roadDist, tileAt, inRect, TILE, HARBOUR, BUILT, WIDTH, HEIGHT} from './terrain.js';
import {Kit, cyl, tube, mat4, lumpy, ball, col} from './kit.js';
import {felt} from './shading.js';
import {met} from './districts/layout.js';

const PAL = {
  round:['#4f7449','#83a45e','#b7c579'], olive:['#5d7a5c','#94ab82','#c6cea2'], pine:['#38594c','#5d8266','#93ab7d'],
  blossom:['#c9797a','#eba79b','#fbd9c8'], fruit:['#54774a','#8aa85f','#bccb80'], bush:['#527650','#86a565','#b9c67f'], hydrangea:['#5b7a58','#7f9f6c','#a7b77f'],
};
function leafCloud(lobes, n, size, pal, r, {mid=[0,0,0], flat=0}={}) {
  const pos=[],nor=[],c=[],sw=[], A=pal.map(col), q=new THREE.Color(), v=new THREE.Vector3(), t1=new THREE.Vector3(), t2=new THREE.Vector3(), nn=new THREE.Vector3(); let y0=1e9,y1=-1e9; for(const l of lobes){y0=Math.min(y0,l[1]-l[3]);y1=Math.max(y1,l[1]+l[3]);}
  const shade=(y,k)=>{const t=Math.max(0,Math.min(1,(y-y0)/(y1-y0)))*.8+k*.35-.08;return t<.5?q.copy(A[0]).lerp(A[1],Math.max(0,t*2)):q.copy(A[1]).lerp(A[2],Math.min(1,t*2-1));};
  const total=lobes.reduce((s,l)=>s+l[3]**2,0);
  for(const l of lobes){ const m=Math.round(n*l[3]**2/total);
    for(let i=0;i<m;i++){ const u=r()*2-1,a=r()*6.283,w=Math.sqrt(1-u*u); v.set(w*Math.cos(a),u,w*Math.sin(a)); if(v.y<-.72) continue;
      const R=l[3]*(.9+r()*.2), px=l[0]+v.x*R, py=l[1]+v.y*R*(1-flat), pz=l[2]+v.z*R; let hid=false; for(const o of lobes) if(o!==l&&Math.hypot(px-o[0],(py-o[1])/(1-flat),pz-o[2])<o[3]*.82) hid=true; if(hid) continue;
      nn.set(px-mid[0],(py-mid[1])*1.1,pz-mid[2]).normalize().lerp(v,.55).normalize();
      t1.set(r()-.5,r()-.5,r()-.5).cross(v).normalize(); t2.crossVectors(v,t1); const s=size*(.7+r()*.6), k=r(), lift=s*(.12+r()*.35); shade(py,k);
      const P=(a,b,h)=>pos.push(px+t1.x*a*s+t2.x*b*s+v.x*h,py+t1.y*a*s+t2.y*b*s+v.y*h,pz+t1.z*a*s+t2.z*b*s+v.z*h);
      P(-1,0,0);P(0,-.52,lift);P(1,0,lift*.3);P(-1,0,0);P(1,0,lift*.3);P(0,.52,lift);
      for(let e=0;e<6;e++){nor.push(nn.x,nn.y,nn.z);const f=e===0||e===3?.84:1.04;c.push(q.r*f,q.g*f,q.b*f);sw.push(.6+py*.25);} }
  }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(c,3)); g.setAttribute('sway',new THREE.Float32BufferAttribute(sw,1)); return g;
}
function core(lobes, pal, detail, k, flat=0) {
  return mergeGeometries(lobes.map((l,i)=>{ let g=lumpy(ball(l[3]*k,detail),l[3]*.14,2.2/l[3],i+3); g=g.index?g.toNonIndexed():g; g.scale(1,1-flat,1); g.translate(l[0],l[1],l[2]); g.deleteAttribute('uv'); return g; }).map(g=>{
    let y0=1e9,y1=-1e9;for(const l of lobes){y0=Math.min(y0,l[1]-l[3]);y1=Math.max(y1,l[1]+l[3]);} const p=g.attributes.position,c=new Float32Array(p.count*3),s=new Float32Array(p.count),A=pal.map(col),q=new THREE.Color();
    for(let i=0;i<p.count;i++){const t=(p.getY(i)-y0)/(y1-y0)+noise(p.getX(i)*3,p.getZ(i)*3+p.getY(i)*2,4)*.22-(detail<2?.25:.02);t<.5?q.copy(A[0]).lerp(A[1],Math.max(0,t*2)):q.copy(A[1]).lerp(A[2],Math.min(1,t*2-1));q.toArray(c,i*3);s[i]=.6+p.getY(i)*.25;}
    g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('sway',new THREE.BufferAttribute(s,1));return g;}));
}
function strip(kit) { const gs=Object.values(kit.b).flat(); gs.forEach(g=>g.deleteAttribute('uv')); return mergeGeometries(gs); }
function treeGeo(kind, seed) {
  const r=rng(seed), k=new Kit(seed), pal=PAL[kind]; let lobes, n, size, h, flat=0;
  if(kind==='pine'){ h=3.7; lobes=[]; for(let i=0;i<5;i++){const y=1.05+i*.62,R=.98*(1-i*.17),m=i===4?1:5; for(let j=0;j<m;j++){const a=j/m*6.283+i*.6; lobes.push([m>1?Math.cos(a)*R*.5:0,y-(m>1?.0:.05),m>1?Math.sin(a)*R*.5:0,R*(m>1?.52:.75)]);}} n=2300; size=.085; flat=.3;
    k.add(cyl(.1,.19,1.4,8),'wood','#7d5b46',mat4(0,.65,0)); }
  else { const tall=kind==='olive'?1.25:1.45; h=3.5; k.add(tube([[0,-.15,0],[.05,.5,.02],[-.05,1.05,.03],[.04,tall+.6,0]],.14,10,8),'wood','#8a6650'); k.add(cyl(.16,.26,.4,9),'wood','#7d5b46',mat4(0,.12,0));
    k.add(tube([[0,1,0],[.3,1.45,.1],[.62,1.95,.1]],.065,7,6),'wood','#8a6650'); k.add(tube([[0,1.1,0],[-.3,1.6,-.05],[-.6,2.05,.1]],.06,7,6),'wood','#8a6650');
    lobes=[[0,tall+1.05,0,.92],[.72,tall+.62,.18,.66],[-.72,tall+.66,.1,.68],[.1,tall+.55,.68,.62],[-.05,tall+.6,-.7,.64],[.32,tall+1.55,.1,.58],[-.38,tall+1.42,-.1,.56]].map(l=>[l[0]+(r()-.5)*.16,l[1]+(r()-.5)*.14,l[2]+(r()-.5)*.16,l[3]*(.94+r()*.14)]); n=2500; size=kind==='blossom'?.075:.088; }
  const parts=[strip(k), core(lobes,pal,1,.93,flat), leafCloud(lobes,n,size,pal,r,{mid:[0,h*.55,0],flat})];
  if(kind==='fruit'){const f=new Kit(seed+1);for(let i=0;i<13;i++){const l=lobes[i%7],a=r()*6.28,y=(r()-.6)*.7;f.add(ball(.085,1),'felt',i%3?'#e0855f':'#edb163',mat4(l[0]+Math.cos(a)*l[3]*.95,l[1]+y*l[3],l[2]+Math.sin(a)*l[3]*.95),{sway:1});}parts.push(strip(f));}
  const k2=new Kit(seed); k2.add(cyl(.12,.2,1.7,5),'wood','#80604b',mat4(0,.8,0));
  return [mergeGeometries(parts), mergeGeometries([strip(k2),core(lobes.filter((_,i)=>kind!=='pine'||i%2===0),pal,1,1.04,flat)])];
}
export function bushGeo(seed=5, pal=PAL.bush, n=620) { const r=rng(seed), lobes=[[0,.26,0,.42],[.34,.2,.06,.3],[-.33,.2,-.03,.32],[.05,.2,.28,.28]]; return mergeGeometries([core(lobes,pal,1,.92),leafCloud(lobes,n,.055,pal,r,{mid:[0,0,0]})]); }
function tuftGeo() { const r=rng(9),pos=[],nor=[],c=[],sw=[],a=col('#789a5c'),b=col('#bccb84'); for(let i=0;i<7;i++){const an=r()*6.28,l=.13+r()*.15,x=(r()-.5)*.16,z=(r()-.5)*.16,dx=Math.cos(an),dz=Math.sin(an),w=.018+r()*.01,bend=.05+r()*.07; const P=(px,py,pz,t)=>{pos.push(px,py,pz);nor.push(dx*.25,1,dz*.25);const q=a.clone().lerp(b,t);c.push(q.r,q.g,q.b);sw.push(t);}; P(x-dz*w,-.02,z+dx*w,0);P(x+dz*w,-.02,z-dx*w,0);P(x+dx*bend,l,z+dz*bend,1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('sway',new THREE.Float32BufferAttribute(sw,1));return g; }
function flowerGeo(petals=5) { const pos=[],nor=[],c=[],sw=[],P=(x,y,z,q,s,n=[0,1,0])=>{pos.push(x,y,z);nor.push(...n);c.push(q[0],q[1],q[2]);sw.push(s);}, g=[.16,.27,.12], w=[1,1,1], m=[.86,.84,.86], y=[1.25,.95,.35]; const H=.24;
  P(-.008,0,0,g,0);P(.008,0,0,g,0);P(0,H,0,g,1); for(const s of[-1,1]){P(0,.05,0,g,.2);P(s*.09,.13,.03,g,.5);P(s*.03,.12,-.03,g,.5);}
  for(let i=0;i<petals;i++){const a=i/petals*6.283,b=a+.52,d=a-.52,R=.085; P(0,H,0,m,1);P(Math.cos(d)*R*.72,H+.022,Math.sin(d)*R*.72,w,1);P(Math.cos(a)*R,H+.012,Math.sin(a)*R,w,1);P(0,H,0,m,1);P(Math.cos(a)*R,H+.012,Math.sin(a)*R,w,1);P(Math.cos(b)*R*.72,H+.022,Math.sin(b)*R*.72,w,1);}
  for(let i=0;i<5;i++){const a=i/5*6.283,b=(i+1)/5*6.283;P(0,H+.04,0,y,1);P(Math.cos(a)*.028,H+.018,Math.sin(a)*.028,y,1);P(Math.cos(b)*.028,H+.018,Math.sin(b)*.028,y,1);}
  const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));q.setAttribute('color',new THREE.Float32BufferAttribute(c,3));q.setAttribute('sway',new THREE.Float32BufferAttribute(sw,1));return q; }

export const FLOWER = {coral:'#ef8f7c',lilac:'#b9a3dd',cream:'#fff3da',yellow:'#f6cf63',sky:'#9cc6e8',wine:'#a94862'};
/** extra = {trees:[], bushes:[], flowers:[{x,y,z,color,s}]} は港などの手置き分 */
export function createFoliage(t, extra) {
  const group=new THREE.Group(), leafX={normal:'normal=normalize(vNormal);'};
  const mTree=felt(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.92}),{wind:'leaf',fade:true,fuzz:.55,key:'tree',extra:leafX});
  const mSmall=felt(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.95}),{wind:'grass',fuzz:.35,key:'small',extra:leafX});
  const mBush=felt(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.92}),{wind:'leaf',fuzz:.55,key:'tree',extra:leafX});
  const fields=[], M=new THREE.Matrix4();
  const field=(geo,mat,list,near,far,max,cast)=>{ if(!list.length) return; const n=Math.min(max,list.length),m=new THREE.InstancedMesh(geo,mat,n); m.castShadow=cast; m.receiveShadow=true; m.frustumCulled=false; for(const p of list){p.m=mat4(p.x,p.y,p.z,p.tx||0,p.r||0,0,p.s||1);} m.setColorAt(0,new THREE.Color(1,1,1)); fields.push({m,list,near,far,n}); group.add(m); };
  const r=rng(t.seed*13+7), white=new THREE.Color(1,1,1), trees=[...t.plants,...extra.trees];
  for(const p of trees){p.y??=groundHeight(t,p.x,p.z)-.05; p.c=white.clone().setHSL(.1+r()*.08,.25*r(),.88+r()*.12);}
  let i=0; for(const kind of ['round','olive','pine','blossom','fruit']){const [hi,lo]=treeGeo(kind,31+i++*7),list=trees.filter(p=>p.kind===kind); field(hi,mTree,list,-1,20,80,true); field(lo,mTree,list,20,62,260,true);}
  const bushes=[...extra.bushes], tufts=[], flowers=[...extra.flowers.map(f=>({...f,r:r()*6,tx:(r()-.5)*.3,s:f.s||1.1,c:col(FLOWER[f.color]||f.color)}))];
  const avoid=extra.avoid||[], near2=(x,z)=>BUILT.some(b=>inRect(x,z,b));
  const grass=(x,z)=>tileAt(t,x,z)===TILE.grass&&roadDist(x,z)>.35&&!inRect(x,z,HARBOUR.gallery,.4)&&!inRect(x,z,HARBOUR.home,.3)&&!inRect(x,z,HARBOUR.quay,.25)&&!avoid.some(b=>inRect(x,z,b,.12));
  for(let z=3;z<HEIGHT-3;z+=.8)for(let x=3;x<WIDTH-3;x+=.8){const hand=(x>41&&x<72&&z>62)||near2(x,z); for(let q=0;q<(hand?3:1);q++){const px=x+r()*.8,pz=z+r()*.8; if(!grass(px,pz)) continue; const cl=noise(px*.35,pz*.35,55);
      if(r()<(hand?.78:.3)+cl*.5) tufts.push({x:px,z:pz,y:groundHeight(t,px,pz),r:r()*6.28,s:.75+r()*.7,c:white.clone().setHSL(.17+r()*.05,.3,.82+r()*.16)});
      if(cl>.25&&r()<(hand?.36:.13)) {const names=noise(px*.12,pz*.12,3)>0?['cream','lilac','sky']:['coral','yellow','cream']; flowers.push({x:px,z:pz,y:groundHeight(t,px,pz),r:r()*6.28,s:.75+r()*.45,tx:(r()-.5)*.35,c:col(FLOWER[names[r()*3|0]])});}
      if(r()<(near2(px,pz)?0:hand?.006:.02)&&roadDist(px,pz)>1.2) bushes.push({x:px,z:pz,s:.7+r()*.8,r:r()*6}); }}
  for(const b of bushes){b.y??=groundHeight(t,b.x,b.z)-.05;b.c??=white.clone().setHSL(.12+r()*.1,.2,.88+r()*.1);}
  field(bushGeo(),mBush,bushes,-1,46,300,true); field(tuftGeo(),mSmall,tufts,-1,24,5200,false); field(flowerGeo(),mSmall,flowers,-1,27,2600,false);
  let lx=1e9,lz=1e9,lr=0,on=new Set();
  const update=(x,z,reach=1)=>{ if(Math.hypot(x-lx,z-lz)<2&&Math.abs(reach-lr)<.2) return; lx=x;lz=z;lr=reach;
    for(const f of fields){ let n=0; const near=f.near<0?-1:f.near*reach, far=f.far*reach; for(const p of f.list){ const d=Math.hypot(p.x-x,p.z-(z-5)); if(d<near||d>=far||n>=f.n||(p.w&&!met(p.w,on))) continue; f.m.setMatrixAt(n,p.m); f.m.setColorAt(n,p.c); n++; } f.m.count=n; f.m.visible=n>0; f.m.instanceMatrix.needsUpdate=true; f.m.instanceColor.needsUpdate=true; } };
  return {group, update, setUnlocks(s){on=s;lx=1e9;}, materials:[mTree]};
}
