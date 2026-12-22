// 岸、海面、岩、桟橋、松、浜の舟、貝の岩かげ。立体は「色の三段塗り＋墨の外郭」で版画に寄せる。
import * as THREE from 'three';
import {Block, blend, rgb, INK, DARK, MID, PALE, WHITE, TAN, SALMON} from './print.js';
import {SIZE, PIER, ROCKS, PINES, BEACHED, GATE, landDistance, groundHeight, heightAt, rng, smooth} from './plan.js';
export const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),new THREE.Vector3(sx,sy,sz));
const line=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
function sheet(xs,zs,fn) { const B=new Block(); for (const z of zs) for (const x of xs) fn(B,x,z); const w=xs.length; for (let k=0;k<zs.length-1;k++) for (let i=0;i<w-1;i++) { const a=k*w+i; B.i.push(a,a+w,a+1,a+1,a+w,a+w+1); } return B; }
export function ground() { return sheet(line(-3,51,108),line(7,46,78),(B,x,z)=>{ const h=groundHeight(x,z), hill=smooth(5,1.5,Math.hypot(x-24,z-29.6)), west=smooth(12,8,x)*smooth(20,15,z), c=blend(blend('#e7d3a6','#d9bf8b',smooth(20,40,z)),'#b9b39c',Math.max(hill*.7,west*.75)); B.v(x,h,z,c); }); }
export function sea() { // 近くは細かく、遠くは粗い1枚。aw.x に水ぎわまでの距離を入れておく
  const xs=[-420,-220,-120,-70,-40,-22,...line(-12,60,72),70,88,118,168,268,468], zs=[-420,-260,-160,-100,-64,-40,-26,-16,-8,...line(-2,47,49),60,90];
  return sheet(xs,zs,(B,x,z)=>B.v(x,0,z,blend(PALE,'#8fbcc6',smooth(16,-30,z)),x>-13&&x<61&&z>-3&&z<48?Math.max(-6,Math.min(4,landDistance(x,z))):-6,0)); }

/** 頂点を法線方向にふくらませ、裏面だけ描くと墨の輪郭になる */
export class Props {
  constructor() { this.face=new Block(); this.rim=new Block(); }
  add(g,m,color,{ink=.035,light=true}={}) { g=g.index?g.toNonIndexed():g; if (!g.attributes.normal) g.computeVertexNormals(); if (m) g.applyMatrix4(m);
    if (ink) { const p=g.attributes.position,n=p.count,key=new Map(),nr=g.attributes.normal,o=this.rim.n,c=rgb(INK); const id=i=>`${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      for (let i=0;i<n;i++) { const k=id(i),s=key.get(k)||[0,0,0]; s[0]+=nr.getX(i);s[1]+=nr.getY(i);s[2]+=nr.getZ(i);key.set(k,s); } for (let i=0;i<n;i++) { const s=key.get(id(i)),l=Math.hypot(...s)||1; this.rim.v(p.getX(i)+s[0]/l*ink,p.getY(i)+s[1]/l*ink,p.getZ(i)+s[2]/l*ink,c); this.rim.i.push(o+i); } }
    this.face.add(g,null,color,{light}); return this; }
  box(w,h,d,m,c,o) { return this.add(new THREE.BoxGeometry(w,h,d),m,c,o); }
  /** 墨の線を立体の上に置く */
  ink(pts,r=.02,c=INK,n=pts.length*4) { this.face.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),n,r,4),null,c,{light:false}); return this; }
}
function rock(P,x,z,r,h,seed,{y=null,flat=1}={}) { const q=rng(seed*97+5), g=new THREE.IcosahedronGeometry(1,2), p=g.attributes.position, K=Array.from({length:7},()=>{ const a=q()*6.28,b=q()*1.1-.15; return [Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b),.72+q()*.2]; }), y0=y??groundHeight(x,z)-.25;
  for (let i=0;i<p.count;i++) { let X=p.getX(i),Y=p.getY(i),Z=p.getZ(i); for (const k of K) { const d=X*k[0]+Y*k[1]+Z*k[2]-k[3]; if (d>0) { X-=k[0]*d;Y-=k[1]*d;Z-=k[2]*d; } } p.setXYZ(i,X*r*1.12,Y*(h*.5+.12)*flat,Z*r*1.12); }
  g.deleteAttribute('normal'); g.computeVertexNormals(); const cy=y0+h*.5; P.add(g,M4(x,cy,z,0,q()*6),(X,Y)=>{ const t=smooth(y0,y0+h,Y); return t<.45?blend('#27466a','#7f93a0',t/.45):blend('#7f93a0','#d8cba8',(t-.45)/.55); },{ink:.045});
  // 皴（しわ）の線
  for (let i=0;i<4;i++) { const a=1.57+(q()-.5)*2.2, u=Math.cos(a),v=Math.sin(a),s=.55+q()*.3; P.ink([[x+u*r*.62,cy+h*.36*s,z+v*r*.66],[x+u*r*.98,cy+h*.08,z+v*r*1.0],[x+u*r*1.02+.05,cy-h*.2,z+v*r*1.05]],.013); } }

export function props() {
  const P=new Props(), q=rng(12);
  ROCKS.forEach(([x,z,r,h],i)=>rock(P,x,z,r,h,i+1)); rock(P,5.6,11.9,3.5,1.35,40,{y:2.15,flat:1}); // 貝の岩かげの屋根
  // 桟橋
  const {x0,x1,z0,z1,y}=PIER, end=z1-1.5; for (let z=z0+.17,i=0;z<end;z+=.34,i++) P.box(x1-x0,.09,.3,M4((x0+x1)/2+(q()-.5)*.05,heightAt(12.3,z)-.045,z,0,(q()-.5)*.02),blend(TAN,'#b98d5e',q()*.6),{ink:.014});
  for (const x of [x0+.1,x1-.1]) { for (let z=z0+.3;z<end-2;z+=2.1) { P.add(new THREE.CylinderGeometry(.1,.12,2.5,8),M4(x,y-.75,z),'#93704d',{ink:.018}); P.add(new THREE.TorusGeometry(.12,.03,5,10),M4(x,y+.34,z,1.57),WHITE,{ink:.008}); } P.box(.12,.12,end-z0,M4(x,y-.15,(z0+end)/2),'#a8815a',{ink:.014}); }
  // 松。雲のような葉の重なりに、放射の線
  PINES.forEach(([x,z,h],k)=>{ const y0=groundHeight(x,z)-.1, b=k%2?-1:1, T=[[x,y0,z],[x+.25*b,y0+h*.3,z],[x-.15*b,y0+h*.6,z-.1],[x+.35*b,y0+h*.95,z]]; P.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(T.map(p=>new THREE.Vector3(...p))),12,.17,7),null,'#8a6a50',{ink:.03});
    for (const [u,v,s] of [[.9,.55,1],[-1,.68,.9],[.2,1,1.15],[-.4,.86,.8],[1,.82,.75]]) { const X=x+u*b*h*.24,Y=y0+h*v,g=new THREE.SphereGeometry(1,12,7,0,6.3,0,1.75); P.add(g,M4(X,Y,z+(q()-.5)*.5,0,q()*6,0,s*h*.24,s*h*.1,s*h*.2),(a,c)=>blend('#1f4a50','#6f9a86',smooth(Y-.1,Y+h*.1,c)),{ink:.03}); for (let i=0;i<7;i++) { const a=(i+.5)/7*3.14; P.ink([[X+Math.cos(a)*s*h*.06,Y+s*h*.045,z+s*h*.19],[X+Math.cos(a)*s*h*.2,Y+Math.sin(a)*s*h*.07,z+s*h*.2]],.012); } } });
  beached(P); shells(P,q); sign(P); gateStones(P);
  { const y0=groundHeight(28.9,20.5); rock(P,28.9,20.5,.42,.75,51); P.add(new THREE.ConeGeometry(.26,.24,9),M4(28.9,y0+.68,20.5),WHITE,{ink:.016}); }       // 富士の形の石
  for (let i=0;i<46;i++) { const x=3+q()*42,z=12+q()*26; if (landDistance(x,z)<.7||Math.hypot(x-24,z-30)<2||SOLID(x,z)) continue; P.add(new THREE.IcosahedronGeometry(.07+q()*.11,0),M4(x,heightAt(x,z)+.02,z,q()*3,q()*3,0,1.3,.7,1),q()<.4?'#6f8794':'#cbbd9a',{ink:.012}); } // 小石
  for (let i=0;i<26;i++) { const x=6+q()*36,z=35+q()*4; if (landDistance(x,z)<1||Math.abs(x-24)<3) continue; const y=heightAt(x,z); for (let k=0;k<5;k++) { const a=(k-2)*.28; P.ink([[x+k*.05,y,z],[x+k*.05+a*.3,y+.24,z],[x+k*.05+a*.75,y+.36+q()*.12,z+.05]],.016,k%2?'#3c6a62':'#1f4a50',4); } }  // 浜の草
  return P;
}
const SOLID=(x,z)=>ROCKS.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+.2);
function beached(P) { const {x,z,rot,len}=BEACHED, y=groundHeight(x,z)-.06, base=M4(x,y,z,0,rot), n=28, m=8, L=len/2, g=(side)=>{ const p=[],ix=[]; for (let i=0;i<=n;i++) { const t=i/n*2-1, w=.74*Math.pow(1-Math.abs(t)**2.6,.62)+.02, lift=.95*Math.pow(Math.abs(t),3)*(t<0?1.5:.9), top=.62+lift, bot=.03+lift*.86; for (let k=0;k<=m;k++) { const s=k/m*2-1, a=Math.abs(s); p.push(t*L,bot+(top-bot)*Math.pow(a,1.9)+(side?.05:0),Math.sign(s)*w*Math.pow(a,.62)*(side?.92:1)); } } for (let i=0;i<n;i++) for (let k=0;k<m;k++) { const a=i*(m+1)+k; side?ix.push(a,a+m+1,a+1,a+1,a+m+1,a+m+2):ix.push(a,a+1,a+m+1,a+1,a+m+2,a+m+1); } const o=new THREE.BufferGeometry(); o.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); o.setIndex(ix); o.computeVertexNormals(); return o; };
  P.add(g(false),base,(X,Y)=>blend('#e9d9bd',SALMON,smooth(y+.2,y+.45,Y)),{ink:.03}); P.add(g(true),base,'#d8ab74',{ink:0});
  const at=(X,Y,Z)=>new THREE.Vector3(X,Y,Z).applyMatrix4(base).toArray(); for (const s of [-1,1]) { const e=[],f=[]; for (let i=0;i<=16;i++) { const t=i/16*2-1,w=.74*Math.pow(1-Math.abs(t)**2.6,.62)+.02,l=.95*Math.pow(Math.abs(t),3)*(t<0?1.5:.9); e.push(at(t*L,.65+l,s*w)); f.push(at(t*L*.96,.4+l*.92,s*w*.88)); } P.ink(e,.045,'#a5673f',48); P.ink(f,.014,INK,48); }
  for (const X of [-1.9,-.7,.5,1.7]) P.box(.2,.06,1.36,base.clone().multiply(M4(X,.56,0)),TAN,{ink:.012}); for (let i=0;i<3;i++) P.add(new THREE.CylinderGeometry(.03,.03,4.6,6),base.clone().multiply(M4(.1,.68+i*.05,-.25+i*.22,0,.04*i,1.57)),'#c79a66',{ink:.01});
  P.box(1.5,.1,1.5,base.clone().multiply(M4(-1.3,.72,0,0,0,.03)),'#b8a582',{ink:.014}); for (let i=0;i<16;i++) for (const s of [-1,1]) P.ink([at(-2+i*.095,.72,s*.76),at(-2.02+i*.095,.5,s*.82)],.01,INK,2);
}
function shells(P,q) { // 岩かげの奥に、ほたて貝と巻き貝
  const fan=(x,z,s,c,ry)=>{ const y=heightAt(x,z), p=[0,0,0], ix=[], n=15; for (let i=0;i<=n;i++) { const a=(i/n-.5)*2.5, r=i%2?1:.93; p.push(Math.sin(a)*r*.36,Math.cos(a)*r*.7,(i%2?.13:.07)*Math.cos(a)); } for (let i=1;i<=n;i++) ix.push(0,i+1,i,0,i,i+1); const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p.map(v=>v*1.6),3)); g.setIndex(ix); g.computeVertexNormals(); P.add(g,M4(x,y-.02,z,-.5,ry,0,s),c,{ink:0,light:false}); const m=M4(x,y,z+.03,-.5,ry,0,s*1.6); P.ink(Array.from({length:18},(_,i)=>{ const a=i===0||i===17?0:((i-1)/15-.5)*2.5, r=i===0||i===17?0:(i%2?.95:1); return new THREE.Vector3(Math.sin(a)*r*.36,Math.cos(a)*r*.7,.1*r).applyMatrix4(m).toArray(); }),.013,INK,60); for (let i=1;i<7;i++) { const a=(i/7-.5)*2.3; P.ink([new THREE.Vector3(Math.sin(a)*.06,.1,.05).applyMatrix4(m).toArray(),new THREE.Vector3(Math.sin(a)*.32,Math.cos(a)*.62,.15).applyMatrix4(m).toArray()],.008,INK,2); } };
  fan(5,12.72,.5,'#eab9a2',.2); fan(6.35,12.75,.4,'#f3e4c6',-.3); fan(4.35,13.3,.26,'#d99a86',.5); fan(6.9,13.5,.24,'#e9c49a',-.5); fan(5.65,12.6,.3,'#c9d9d2',0);
  for (const [x,z,s] of [[5.9,12.95,.3],[4.7,13.05,.2]]) { const y=heightAt(x,z); for (let i=0;i<5;i++) P.add(new THREE.TorusGeometry(s*(.5-i*.09),s*(.26-i*.045),6,12),M4(x+i*s*.16,y+s*(.35+i*.3),z,1.4,0,-.25),i%2?'#d8b48c':'#f0dfc0',{ink:.01}); }
}
function sign(P) { const x=20.6,z=33.6,y=groundHeight(x,z); for (const s of [-.5,.5]) P.box(.1,1.35,.1,M4(x+s,y+.6,z),'#8f6a49',{ink:.016}); P.box(1.42,.84,.07,M4(x,y+1.02,z+.04),TAN,{ink:.022}); P.box(1.7,.09,.26,M4(x,y+1.52,z,.0),'#6b5140',{ink:.018}); }
function gateStones(P) { for (const s of [-1,1]) P.box(.52,.24,.44,M4(GATE.x+s*1.45,groundHeight(GATE.x+s*1.45,GATE.z)+.08,GATE.z),'#8d9aa0',{ink:.022}); }
/** 掛け軸の形の門。絵の外の部屋へ戻る */
export function gate() { const P=new Props(), {x,z}=GATE, y=groundHeight(x,z), H=3.5, B='#27456b', G='#c49a52';
  for (const s of [-1,1]) { P.box(.34,H,.06,M4(x+s*1.45,y+H/2,z),B,{ink:.02}); P.box(.08,H-.9,.075,M4(x+s*1.27,y+H/2,z),G,{ink:.01}); for (let i=0;i<8;i++) P.add(new THREE.TorusGeometry(.075,.012,4,12),M4(x+s*1.5,y+.42+i*.38,z+.036),G,{ink:0,light:false}); }
  P.box(3.24,.5,.06,M4(x,y+H-.1,z),B,{ink:.02}); P.box(2.7,.07,.075,M4(x,y+H-.4,z),G,{ink:.01}); for (let i=0;i<9;i++) P.add(new THREE.TorusGeometry(.09,.013,4,12),M4(x-1.28+i*.32,y+H-.1,z+.036),G,{ink:0,light:false});
  for (const [Y,r] of [[y+H+.2,.075]]) { P.add(new THREE.CylinderGeometry(r,r,3.5,10),M4(x,Y,z,0,0,1.57),'#6b4433',{ink:.018}); for (const s of [-1,1]) P.add(new THREE.SphereGeometry(r*1.7,10,8),M4(x+s*1.8,Y,z),'#efe3c8',{ink:.016}); }
  for (const s of [-1,1]) P.add(new THREE.CylinderGeometry(.11,.11,.66,10),M4(x+s*1.45,y+.12,z,0,0,1.57),'#6b4433',{ink:.018}); for (const s of [-.62,.62]) P.box(.12,1.5,.02,M4(x+s,y+H-.86,z+.045),'#eadfc6',{ink:.01});   // 風帯
  P.ink([[x-.9,y+H+.24,z],[x,y+H+.85,z],[x+.9,y+H+.24,z]],.022,'#7a4a30'); return P; }
