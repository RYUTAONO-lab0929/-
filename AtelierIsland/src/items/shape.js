// 品物の絵のための道具箱。島の Kit に、頂点ごとの色ぬり・なめらかな筒・糸目・目玉を足す。
import * as THREE from 'three';
import {Kit, mat4, ball, makeMaterials} from '../world/kit.js';
import {tex} from '../world/textures.js';
import {felt} from '../world/shading.js';
export const C = c => new THREE.Color(c), TAU = Math.PI*2, clamp = (v,a=0,b=1) => Math.min(b,Math.max(a,v));
export const step = (a,b,v) => { const t=clamp((v-a)/(b-a)); return t*t*(3-2*t); };
export const mix = (a,b,t) => C(a).lerp(C(b),clamp(t));
export const mul = (...m) => m.reduce((a,b)=>new THREE.Matrix4().multiplyMatrices(a,b));
export const V3 = (...a) => new THREE.Vector3(...a);
/** [[t,値]...] を、行きすぎなしでなめらかにつなぐ */
export function prof(pts) { const n=pts.length, d=[], m=[]; for (let i=0;i<n-1;i++) d.push((pts[i+1][1]-pts[i][1])/(pts[i+1][0]-pts[i][0])); for (let i=0;i<n;i++) m.push(i===0?d[0]:i===n-1?d[n-2]:d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]));
  return t => { let i=0; while (i<n-2&&t>pts[i+1][0]) i++; const [x0,y0]=pts[i],[x1,y1]=pts[i+1],h=x1-x0,s=clamp((t-x0)/h),a=s*s,b=a*s; return y0*(2*b-3*a+1)+m[i]*h*(b-2*a+s)+y1*(3*a-2*b)+m[i+1]*h*(b-a); }; }
/** 両端を丸く閉じる係数 */
export const round = (t,a=.1,b=.1) => Math.sqrt(Math.max(0,1-(1-Math.min(1,t/a))**2))*Math.sqrt(Math.max(0,1-(1-Math.min(1,(1-t)/b))**2));
/** 芯の線 c(t)=[x,y] に沿う筒。w=奥行きの半分、h=高さの半分(または[上,下])、cup=ふちの反り。uvは(t, 角度/1周) */
export function loft({n=40,k=20,c,w,h,cup=()=>0,z=()=>0,wave=null}) {
  const pos=[], uv=[], ix=[], e=1e-3;
  for (let i=0;i<=n;i++) { const t=.5-.5*Math.cos(Math.PI*i/n), a=c(Math.max(0,t-e)), b=c(Math.min(1,t+e)), L=Math.hypot(b[0]-a[0],b[1]-a[1])||1, nx=-(b[1]-a[1])/L, ny=(b[0]-a[0])/L, [x,y]=c(t), H=h(t), [u,d]=Array.isArray(H)?H:[H,H], W=w(t), Q=cup(t);
    for (let j=0;j<k;j++) { const f=j/k*TAU, s=Math.sin(f), q=Math.cos(f), N=(s>0?u:d)*s+Q*q*q+(wave?wave(t,q):0); pos.push(x+nx*N,y+ny*N,z(t)+W*q); uv.push(t,j/k); if (i) { const o=(i-1)*k+j, p=(i-1)*k+(j+1)%k; ix.push(o,o+k,p, p,o+k,p+k); } } }
  for (const i of [0,n]) { const o=pos.length/3, q=i*k; let s=[0,0,0]; for (let j=0;j<k;j++) for (let v=0;v<3;v++) s[v]+=pos[(q+j)*3+v]/k; pos.push(...s); uv.push(i?1:0,0); for (let j=0;j<k;j++) i?ix.push(q+j,o,q+(j+1)%k):ix.push(q+j,q+(j+1)%k,o); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
/** 格子の面。f(u,v)=[x,y,z] */
export function sheet(nu,nv,f,flip=false) { const pos=[], uv=[], ix=[]; for (let j=0;j<=nv;j++) for (let i=0;i<=nu;i++) { pos.push(...f(i/nu,j/nv)); uv.push(i/nu,j/nv); if (i&&j) { const o=j*(nu+1)+i; flip?ix.push(o-nu-2,o-1,o-nu-1, o-1,o,o-nu-1):ix.push(o-nu-2,o-nu-1,o-1, o-1,o-nu-1,o); } } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
const UV = {paint:.5,felt:.9,cloth:1.5,plaster:.5,wood:.8,stone:.8,marble:.5,satin:.8};
/** 面ごとに向きを見て模様を振る。小さな丸い物でも模様が流れない */
function faceUV(g, s) { g.computeBoundingBox(); const b=g.boundingBox.getSize(V3()), L=b.x>=b.y&&b.x>=b.z?0:b.y>=b.z?1:2, p=g.attributes.position.array, n=p.length/3, uv=new Float32Array(n*2), A=V3(), B=V3();
  for (let i=0;i<n;i+=3) { const o=i*3; A.set(p[o+3]-p[o],p[o+4]-p[o+1],p[o+5]-p[o+2]); B.set(p[o+6]-p[o],p[o+7]-p[o+1],p[o+8]-p[o+2]); A.cross(B); const x=Math.abs(A.x),y=Math.abs(A.y),z=Math.abs(A.z), k=x>y&&x>z?0:y>z?1:2; let u=k===0?2:0, v=k===1?2:1; if (v===L) [u,v]=[v,u]; for (let j=0;j<3;j++) { uv[(i+j)*2]=p[o+j*3+u]*s+b.x*3.17; uv[(i+j)*2+1]=p[o+j*3+v]*s+b.y*5.7; } }
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2)); }
export class ItemKit extends Kit {
  /** paint(x,y,z,u,v)=>色。部品の中の座標で、頂点ごとに塗る */
  put(g, m, color, matrix, {paint=null, uv=1, keepUV=false, ...o}={}) {
    g=g.index?g.toNonIndexed():g.clone(); const p=g.attributes.position, q=g.attributes.uv, cs=paint&&Array.from({length:p.count},(_,i)=>paint(p.getX(i),p.getY(i),p.getZ(i),q?.getX(i),q?.getY(i)));
    if (!keepUV) faceUV(g,(UV[m]??1)*uv); super.add(g,m,paint?'#ffffff':color,matrix,{ao:.12,vary:.04,...o,keepUV:true});
    if (cs) { const c=this.b[m].at(-1).attributes.color; cs.forEach((x,i)=>c.setXYZ(i,c.getX(i)*x.r,c.getY(i)*x.g,c.getZ(i)*x.b)); } return this; }
  /** 糸目。線にそって短い糸をならべる */
  stitch(pts, color, matrix=null, {r=.013,len=.07,gap=.05,m='cloth',closed=false}={}) { const q=new THREE.CatmullRomCurve3(pts.map(p=>V3(...p)),closed), L=q.getLength(), n=Math.max(1,Math.round(L/(len+gap))), g=new THREE.CapsuleGeometry(r,len,3,7), up=V3(0,1,0);
    for (let i=0;i<n;i++) { const u=(i+.5)/n, M=new THREE.Matrix4().compose(q.getPointAt(u),new THREE.Quaternion().setFromUnitVectors(up,q.getTangentAt(u)),V3(1,1,1)); this.put(g,m,color,matrix?mul(matrix,M):M,{ao:0}); } return this; }
  /** 四角いふちどりの糸目 */
  border(w,h,z,color,matrix,o={}) { for (const [a,b] of [[[-w,-h],[w,-h]],[[w,-h],[w,h]],[[w,h],[-w,h]],[[-w,h],[-w,-h]]]) this.stitch([[...a,z],[(a[0]+b[0])/2,(a[1]+b[1])/2,z],[...b,z]],color,matrix,o); return this; }
  /** ひも・線。先を丸める */
  cord(pts, r, color, matrix=null, {m='felt',n=30,k=8,closed=false,ends=true}={}) { this.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V3(...p)),closed),n,r,k,closed),m,color,matrix,{ao:0}); if (ends&&!closed) for (const p of [pts[0],pts.at(-1)]) this.put(ball(r,1),m,color,mul(matrix??mat4(),mat4(...p)),{ao:0}); return this; }
  /** 住民とおなじ、黒いつやの目。mは表面の置き場所(zが外) */
  eye(m, r, {ring='#f7ead0',iris='#160e0c'}={}) { if (ring) this.put(ball(1,8),'felt',ring,mul(m,mat4(0,0,0,0,0,0,r*1.36,r*1.36,r*.42)),{ao:0}); this.put(ball(1,8),'gloss',iris,mul(m,mat4(0,0,r*.2,0,0,0,r*.98,r*1.02,r*.62)),{ao:0}); this.put(ball(1,5),'shine','#ffffff',mul(m,mat4(-r*.3,r*.4,r*.66,0,0,0,r*.32,r*.32,r*.2)),{ao:0}); this.put(ball(1,2),'shine','#b99a8e',mul(m,mat4(r*.3,-r*.42,r*.6,0,0,0,r*.16,r*.13,r*.14)),{ao:0}); return this; }
  /** 花びら・葉・胸びれ。x方向へのびる、厚みのあるフェルト */
  petal(M, l, w, {th=.022,rise=0,curl=0,cup=0,tip=1.5,a='#fff',b=a,m='felt',shape=null,wave=null,n=16,k=12,paint=null}={}) { const W=shape?prof(shape):t=>Math.pow(Math.max(0,Math.sin(Math.PI*Math.pow(t,tip))),.7), A=C(a), B=C(b);
    this.put(loft({n,k,c:t=>[l*t,rise*t+curl*t*t],w:t=>Math.max(.004,w*W(t)),h:t=>th*Math.max(.1,round(t,.12,.12)),cup:t=>cup*W(t),wave}),m,a,M,{paint:paint??((x,y,z,t)=>A.clone().lerp(B,step(0,.75,t))),ao:0}); return this; }
}
/** 点pに、外向きnをzにして置く */
export function place(p, n, sx=1, sy=sx, sz=sx, spin=0) { const q=new THREE.Quaternion().setFromUnitVectors(V3(0,0,1),V3(...n).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0,0,1),spin)); return new THREE.Matrix4().compose(V3(...p),q,V3(sx,sy,sz)); }
/** x軸とz軸のおおよその向きから置き場所を作る（花びらやひれ用） */
export function lay(p, X, Z) { const x=V3(...X).normalize(), y=V3(...Z).cross(x).normalize(), z=x.clone().cross(y); return new THREE.Matrix4().makeBasis(x,y,z).setPosition(...p); }

/** 島の材料に、つや・銀の布・透きとおるガラスを足した一式 */
export function itemMaterials(T, env) {
  const S=(o,f={})=>felt(new THREE.MeshStandardMaterial({vertexColors:true,metalness:0,...o}),{outdoor:false,...f});
  return {...makeMaterials(T,env,{outdoor:false}),
    gloss:S({roughness:.16,envMap:env,envMapIntensity:.55},{fuzz:.12}), shine:S({roughness:.5,emissive:0xffffff,emissiveIntensity:.12},{fuzz:0}),
    satin:S({roughness:.46,metalness:.3,envMap:env,envMapIntensity:.75,bumpMap:T.felt,bumpScale:.7},{fuzz:.4}),
    felt2:S({side:THREE.DoubleSide,roughness:.95,map:T.felt,bumpMap:T.felt,bumpScale:1},{fuzz:.5}), crystal2:S({roughness:.08,envMap:env,envMapIntensity:1.1,transparent:true,opacity:.62},{fuzz:.6}), steam:S({roughness:.9,transparent:true,opacity:.8,depthWrite:false},{fuzz:.5}), paperS:S({roughness:.9,side:THREE.DoubleSide,bumpMap:T.plaster,bumpScale:.4},{fuzz:.12}),
    sheen:new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.72,depthWrite:false}),
    crystal:S({roughness:.05,envMap:env,envMapIntensity:1.5,transparent:true,opacity:.12,depthWrite:false},{fuzz:.4})};
}
/** その場で描いた絵を貼る材料 */
export const picture = (c, o={}) => felt(new THREE.MeshStandardMaterial({map:tex(c,{repeat:false}),roughness:.85,vertexColors:true,...o}),{outdoor:false,fuzz:.12,key:'pic'});
