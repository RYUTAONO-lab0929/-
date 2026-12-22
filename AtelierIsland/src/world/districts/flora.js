// 五つの花と、浜の貝・石・果物。花畑・採取点の両方で同じ形を使う。
import * as THREE from 'three';
import {rng} from '../terrain.js';
import {Kit, mat4, ball, lathe, tube, lumpy, cyl, rbox} from '../kit.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const C = c => new THREE.Color(c);
class Mesh3 { constructor() { this.p=[]; this.n=[]; this.c=[]; this.s=[]; }
  tri(a,b,c,ca,cb=ca,cc=ca,n=[0,1,0]) { const H=this.h||1; for (const [v,q] of [[a,ca],[b,cb],[c,cc]]) { this.p.push(...v); this.n.push(...n); this.c.push(q.r,q.g,q.b); this.s.push(Math.min(1,Math.max(0,v[1]/H))); } }
  stem(h,w,col,lean=0) { for (const [dx,dz] of [[w,0],[0,w]]) { this.tri([-dx,0,-dz],[dx,0,dz],[lean+dx*.7,h,dz*.7],col,col,col,[.3,.8,.5]); this.tri([-dx,0,-dz],[lean+dx*.7,h,dz*.7],[lean-dx*.7,h,-dz*.7],col,col,col,[.3,.8,.5]); } }
  leaf(y,a,l,w,up,c1,c2) { const x=Math.cos(a), z=Math.sin(a), m=[x*l*.5,y+up*.8,z*l*.5], t=[x*l,y+up*.55,z*l]; this.tri([0,y,0],[m[0]-z*w,m[1],m[2]+x*w],t,c1,c2,c2,[x*.3,.9,z*.3]); this.tri([0,y,0],t,[m[0]+z*w,m[1],m[2]-x*w],c1,c2,c2,[x*.3,.9,z*.3]); }
  petal(o,a,l,w,rise,c1,c2,tip=.6) { const x=Math.cos(a), z=Math.sin(a), n=[x*.4,.9,z*.4], q=(r,s,y)=>[o[0]+x*r-z*s,o[1]+y,o[2]+z*r+x*s], A=q(l*.6,-w,rise*.7), B=q(l*.6,w,rise*.7), T1=q(l,-w*tip,rise), T2=q(l,w*tip,rise); this.tri(o,A,B,c1,c2,c2,n); this.tri(A,T1,B,c2,c2,c2,n); this.tri(B,T1,T2,c2,c2,c2,n); }
  dome(o,r,h,c1,c2,k=8) { for (let i=0;i<k;i++) { const a=i/k*6.283, b=(i+1)/k*6.283; this.tri([o[0],o[1]+h,o[2]],[o[0]+Math.cos(b)*r,o[1],o[2]+Math.sin(b)*r],[o[0]+Math.cos(a)*r,o[1],o[2]+Math.sin(a)*r],c1,c2,c2); } }
  geo() { const g=new THREE.BufferGeometry(), A=(k,v,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(v,n)); A('position',this.p,3); A('normal',this.n,3); A('color',this.c,3); A('sway',this.s,1); return g; } }
/** 頭を手前(南)の上へ少し傾けて、カメラから花の顔が見えるようにする */
function tilt(m, from, o, a) { const c=Math.cos(a), s=Math.sin(a); for (let i=from*3;i<m.p.length;i+=3) { const y=m.p[i+1]-o[1], z=m.p[i+2]-o[2]; m.p[i+1]=o[1]+y*c-z*s; m.p[i+2]=o[2]+y*s+z*c; const ny=m.n[i+1], nz=m.n[i+2]; m.n[i+1]=ny*c-nz*s; m.n[i+2]=ny*s+nz*c; } }
export function flower(kind) {
  const m=new Mesh3(), g1=C('#5f8a4d'), g2=C('#93b565'), r=rng(kind.length*13);
  if (kind==='sunflower') { const h=m.h=.92, o=[.02,h,.03]; m.stem(h,.02,g1,.02); for (const [y,a] of [[.2,.4],[.32,3.3],[.48,1.9],[.56,5]]) m.leaf(y,a,.26,.085,.08,g1,g2); const k=m.p.length/3; for (let i=0;i<15;i++) m.petal(o,i*.4189,.25,.036,.02,C('#e79a2c'),C('#ffce45'),.3); for (let i=0;i<13;i++) m.petal([o[0],o[1]+.018,o[2]],i*.4833+.2,.2,.034,.03,C('#e08a26'),C('#ffdb62'),.3); m.dome([o[0],o[1]+.02,o[2]],.115,.055,C('#8a5a30'),C('#5b3a22'),9); tilt(m,k,o,.75); }
  else if (kind==='iris') { const h=m.h=.62, o=[0,h,0]; m.stem(h,.013,g1); for (let i=0;i<5;i++) m.leaf(0,i*1.3,.2,.026,.44-.05*i,C('#4f7f56'),C('#86ab6c')); const v=C('#6a54b8'), l=C('#a893e6'), y=C('#ffd76a'); for (let i=0;i<3;i++) { const a=i*2.094+.5; m.petal(o,a,.17,.06,-.075,y,l,.7); m.petal([0,h+.004,0],a,.075,.02,-.01,y,y,.5); m.petal(o,a+1.047,.085,.055,.15,v,C('#8b74d4'),.6); } }
  else if (kind==='poppy') { const h=m.h=.5, o=[0,h,0]; m.stem(h,.011,C('#6f8f58')); for (let i=0;i<4;i++) m.leaf(.03+i*.04,i*1.7,.17,.04,.06,g1,g2); const k=m.p.length/3; for (let i=0;i<4;i++) m.petal(o,i*1.571,.15,.115,.05,C('#8e2a2a'),C('#e8573f'),.75); for (let i=0;i<4;i++) m.petal([0,h+.01,0],i*1.571+.785,.115,.09,.06,C('#8e2a2a'),C('#f27355'),.75); m.dome([0,h+.02,0],.036,.03,C('#3d3a3a'),C('#5b4b48'),6); tilt(m,k,o,.45); }
  else if (kind==='cornflower') { const h=m.h=.52, o=[0,h,0]; m.stem(h,.011,C('#7a987c')); for (let i=0;i<5;i++) m.leaf(.03+i*.07,i*2.2,.16,.017,.08,C('#6d8f74'),C('#a3bb91')); const k=m.p.length/3; m.dome([0,h-.05,0],.03,.06,g1,g1,5); for (let i=0;i<9;i++) m.petal(o,i*.698,.13,.03,.035,C('#3654b4'),C('#5f86e8'),1.35); for (let i=0;i<6;i++) m.petal([0,h+.012,0],i*1.047+.3,.065,.02,.05,C('#5a3fa8'),C('#8467d8'),1.2); tilt(m,k,o,.4); }
  else { const h=m.h=.56; m.stem(h-.05,.014,C('#5e7a4c')); for (let i=0;i<9;i++) m.leaf(.05+i*.045,i*2.4,.15,.055,.05,C('#4b7549'),C('#7fa460')); for (const [x,y,z,s] of [[0,h,0,1],[.13,h-.13,.06,.72],[-.12,h-.1,-.04,.78]]) { const o=[x,y,z], a1=C('#c4557a'), a2=C('#f3a3b5'), a3=C('#fbd0d4'); m.stem; for (let L=0;L<3;L++) for (let i=0;i<5;i++) m.petal([x,y+L*.012*s,z],i*1.2566+L*.6,(.12-.03*L)*s,(.075-.018*L)*s,(.035+.035*L)*s,a1,L?a2:a3,.75); m.dome([x,y+.04*s,z],.03*s,.04*s,a2,a1,5); } }
  return m.geo();
}
function pack(k) { const list=Object.values(k.b).flat(); list.forEach(g=>g.deleteAttribute('uv')); return mergeGeometries(list); }
/** 採取点に置く小物。原点が地面 */
export function prize(kind) {
  const k=new Kit(kind.length*7+3);
  if (kind==='shell-scallop') for (const [x,z,s,a,c] of [[0,0,1,-.2,'#f6d8c6'],[.2,.1,.6,.9,'#f1b7a2']]) { const g=new THREE.BufferGeometry(), p=[], ix=[], N=20; p.push(0,.02,.1); for (let i=0;i<=N;i++) { const q=(i/N-.5)*2.5, R=.2*(1+.045*(i%2)); p.push(Math.sin(q)*R*.62,.06+.02*(i%2),-Math.cos(q)*R*.55+.06, Math.sin(q)*R,.012+.02*(i%2),-Math.cos(q)*R+.1); if (i) { const o=1+(i-1)*2; ix.push(0,o+2,o, o,o+2,o+1, o+1,o+2,o+3); } } g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setIndex(ix); const f=g.toNonIndexed(); f.computeVertexNormals(); f.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(f.attributes.position.count*2),2)); k.add(f,'paint',c,mat4(x,.03,z,.25,a,0,s*1.35),{top:'#fff2e4'}); }
  else if (kind==='shell-whelk') { k.add(lathe([[0,0],[.045,.05],[.1,.12],[.13,.2],[.1,.25],[.105,.27],[.07,.31],[.072,.33],[.04,.36],[.02,.41],[0,.42]],12),'paint','#e2b48c',mat4(0,.11,0,1.2,.6),{top:'#fbe8d2'}); k.add(tube([[-.05,.05,.03],[-.12,.05,.1],[-.1,.03,.2]],.045,8,6),'paint','#f0a98f',mat4(0,.02,0)); }
  else if (kind.startsWith('stone')) { const c={'stone-lapis':['#2f4f9e','#5877c9'],'stone-marble':['#e9e4da','#ffffff'],'stone-ochre':['#c08a3c','#e6b765']}[kind]; for (const [x,z,s,q] of [[0,0,1,1],[.24,.06,.62,2],[-.2,.12,.5,3],[.05,.24,.4,5]]) { const g=new THREE.IcosahedronGeometry(.2,0), p=g.attributes.position, v=new THREE.Vector3(); for (let i=0;i<p.count;i++) { v.fromBufferAttribute(p,i); const f=1+.24*Math.sin(v.x*31+v.y*17+v.z*23+q); p.setXYZ(i,v.x*f,v.y*f*1.15,v.z*f); } g.computeVertexNormals(); k.add(g,'paint',c[0],mat4(x,.1*s,z,q,q*2,0,s),{top:c[1],ao:.1}); } if (kind==='stone-lapis') for (let i=0;i<7;i++) k.add(ball(.014,0),'paint','#f3d072',mat4(Math.sin(i*2)*.15,.12+.09*(i%2),Math.cos(i*2)*.12)); }
  else for (const [x,z,s] of [[0,0,1],[.19,.08,.9],[-.1,.19,.95]]) { k.add(ball(.105*s,2),'paint','#ec8b3a',mat4(x,.1*s,z),{top:'#f9b45c'}); k.add(cyl(.008,.012,.05,4),'paint','#5e7a4c',mat4(x,.21*s,z)); k.add(rbox(.09,.008,.045,.002),'paint','#6f9a58',mat4(x+.045,.215*s,z,0,.5,.3)); }
  return pack(k);
}
