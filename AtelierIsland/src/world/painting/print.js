// 木版の見え方と、方眼の上で彫る「版」。輪郭、色面、つめの波、しぶきを、すべて頂点の形で作る。
import * as THREE from 'three';
import {unproject, reach, rng, smooth} from './plan.js';
export const INK='#22365a', DARK='#16325c', MID='#256495', PALE='#b2d3d5', WHITE='#f7f0df', TAN='#e6bd86', SALMON='#e29c7d', STRAW='#a5957a', SKIN='#efc9ac', SKY_LOW='#efe5d3';
const cache = new Map(), V = new THREE.Vector3();
export const rgb = c => { if (Array.isArray(c)) return c; let v = cache.get(c); if (!v) { v = new THREE.Color(c).toArray(); cache.set(c,v); } return v; };
export const blend = (a,b,t) => { a=rgb(a); b=rgb(b); return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]; };

/** 和紙の繊維とばれんの跡。r:こまかなむら g:繊維 */
export function paperTexture() {
  const S=256, r=rng(7), f=new Float32Array(S*S), g=new Float32Array(S*S), d=new Uint8Array(S*S*4), w=v=>(v%S+S)%S;
  for (const [n,a] of [[8,.2],[32,.22],[128,.3]]) { const q=Float32Array.from({length:n*n},r), k=n/S; for (let y=0;y<S;y++) for (let x=0;x<S;x++) { const u=x*k,v=y*k,i=u|0,j=v|0,s=u-i,t=v-j,I=(i+1)%n,J=(j+1)%n; f[y*S+x]+=a*((q[j*n+i]*(1-s)+q[j*n+I]*s)*(1-t)+(q[J*n+i]*(1-s)+q[J*n+I]*s)*t); } }
  for (let i=0;i<S*S;i++) f[i]+=r()*.28;
  for (let i=0;i<620;i++) { let x=r()*S,y=r()*S,a=(r()-.5)*1.5+(r()<.2?1.57:0); const l=8+r()*34,v=.25+r()*.6; for (let k=0;k<l;k++) { g[w(y|0)*S+w(x|0)]=Math.max(g[w(y|0)*S+w(x|0)],v*Math.sin(k/l*3.14)); a+=(r()-.5)*.25; x+=Math.cos(a); y+=Math.sin(a); } }
  for (let i=0;i<S*S;i++) { d[i*4]=f[i]*255; d[i*4+1]=g[i]*255; d[i*4+3]=255; }
  const t=new THREE.DataTexture(d,S,S); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=4; t.needsUpdate=true; return t;
}
export const NOISE = /*glsl*/`float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
// 距離が変わっても紙目の大きさが画面でほぼ同じになるよう、二段を混ぜる
vec2 washi(sampler2D t,vec3 w,float d){vec2 q=w.xy+w.z*vec2(.31,.87);float l=log2(max(d,1.)*.09),a=floor(l),s=exp2(-a)*.42;return mix(texture2D(t,q*s).rg,texture2D(t,q*s*.5).rg,l-a);}
vec3 press(vec3 c,vec2 g){float dark=1.-dot(c,vec3(.3,.5,.2));c=mix(c,vec3(.86,.8,.68),g.y*mix(.10,.035,dark)+smoothstep(.55,.9,g.x)*.10*dark);return c*(.87+.26*g.x);}
`;
export const MOVE = /*glsl*/`uniform float uT,uA;
vec3 swell(vec3 p,vec2 w){float a=uT*.7+w.y;return p+w.x*uA*vec3(.62*sin(a+p.y*.13),.34*sin(a+1.1+p.x*.09),.55*cos(a+p.y*.1)-.55);}
`;
/** 版の材料。mode: '' | 'ground' | 'sea'   uFade は掛け軸の門だけに使う */
export function printMaterial(U, {mode='', side=THREE.DoubleSide, map=null}={}) {
  return new THREE.ShaderMaterial({side, toneMapped:false, uniforms:{...U, uFade:{value:1}, uMap:{value:map}}, defines:{[mode?`M_${mode.toUpperCase()}`:'M_PLAIN']:1, ...(map?{USE_PMAP:1}:{})},
    vertexShader:`${MOVE} attribute vec3 ink; attribute vec2 aw; varying vec3 vC; varying vec3 vW; varying vec2 vA; varying vec2 vUv2;
void main(){vC=ink;vA=aw;vUv2=uv;vec3 p=position;
#ifdef M_PLAIN
p=swell(p,aw);
#endif
vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform sampler2D uPaper; uniform sampler2D uMap; uniform float uT,uFade; varying vec3 vC; varying vec3 vW; varying vec2 vA; varying vec2 vUv2; ${NOISE}
void main(){vec3 c=vC; float d=distance(cameraPosition,vW); vec2 g=washi(uPaper,vW,d);
if(uFade<1.){float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(ign>uFade)discard;}
#ifdef USE_PMAP
c*=texture2D(uMap,vUv2).rgb;
#endif
#ifdef M_GROUND
{float h=vW.y+(vn(vW.xz*1.3)-.5)*.05;float px=fwidth(h)+.002;
 c=mix(vec3(.36,.50,.53),c,smoothstep(.0,.26,h));                                   // 濡れた砂のぼかし
 float n=vn(vW.xz*vec2(.55,2.2));float r=abs(fract(h*7.+n*.8)-.5);c=mix(c,vec3(.52,.42,.29),(1.-smoothstep(.0,.06,r-.015))*smoothstep(.45,.75,n)*.42*smoothstep(.16,.3,h)*smoothstep(46.,14.,d));
 float s=h2(floor(vW.xz*7.));c=mix(c,vec3(.33,.3,.28),step(.965,s)*smoothstep(.09,.05,length(fract(vW.xz*7.)-.5)*.33)*.5*smoothstep(26.,10.,d));}
#endif
#ifdef M_SEA
{vec2 q=vW.xz; float f=vA.x, far=smoothstep(12.,75.,d);
 float n=vn(q*vec2(.16,.3)+vec2(uT*.04,0.)), n2=vn(q*vec2(.5,1.2)-vec2(uT*.07,uT*.03));
 float u=q.y*.52+.55*sin(q.x*.34+n*4.)+.2*sin(q.x*.9-uT*.35)+n2*.35, k=fract(u), w=fwidth(u);
 float id=floor(u), brk=vn(vec2(q.x*.22+id*7.3,id*3.1)), th=.36*smoothstep(.3,.8,brk);
 float line=smoothstep(th+w,th-w,abs(k-.5))*step(.02,th);
 float hair=smoothstep(.045+w,.02,abs(k-.08))*smoothstep(.35,.6,brk);
 vec3 deep=mix(vec3(.018,.128,.295),vec3(.010,.036,.112),smoothstep(.55,.85,brk)*smoothstep(.12,.0,abs(k-.42)));
 c=mix(c,deep,line*(.9-.45*far)); c=mix(c,vec3(.02,.05,.12),hair*.75*(1.-far)); c=mix(c,vec3(.012,.05,.135),far*.8);
 float e=-f+(n2-.5)*.55, a=sin(uT*.8+q.x*.12)*.16;                                    // 岸へ寄せる白い縁と、墨の細い線
 c=mix(vec3(.93,.87,.74),c,smoothstep(.34,.46,e+a)); float ln=abs(e+a-.47);c=mix(c,vec3(.02,.05,.12),smoothstep(.055,.015,ln)*.85);
 float e2=abs(e+a*1.6-1.15);c=mix(c,vec3(.93,.87,.74),smoothstep(.1,.03,e2)*smoothstep(.42,.62,n2));}
#endif
c=press(c,g); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`});
}

export function curve(pts, closed=false, step=14) {
  const n=pts.length, out=[], at=i=>closed?pts[(i+n)%n]:pts[Math.max(0,Math.min(n-1,i))];
  for (let i=0;i<(closed?n:n-1);i++) { const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2), k=Math.max(1,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/step));
    for (let j=0;j<k;j++) { const t=j/k,t2=t*t,t3=t2*t, f=q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t2+(3*b[q]-a[q]-3*c[q]+d[q])*t3); out.push([f(0),f(1)]); } }
  if (!closed) out.push(pts[n-1]); return out;
}
export function inside(p, x, y) { let r=false; for (let i=0,j=p.length-1;i<p.length;j=i++) if ((p[i][1]>y)!==(p[j][1]>y) && x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0]) r=!r; return r; }
/** 線の上を等しい間かくで歩き、点と向きを返す */
export function walk(pts, step) { const out=[]; let left=0; for (let i=0;i<pts.length-1;i++) { const a=pts[i],b=pts[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]); if (!l) continue; let s=left; for (;s<l;s+=step) out.push([a[0]+(b[0]-a[0])*s/l,a[1]+(b[1]-a[1])*s/l,(b[0]-a[0])/l,(b[1]-a[1])/l]); left=s-l; } return out; }

/** 三角形を貯める箱。全部を1つの網にして1回で描く */
export class Block {
  constructor() { this.p=[]; this.c=[]; this.a=[]; this.i=[]; }
  get n() { return this.p.length/3; }
  v(x,y,z,c,amp=0,ph=0) { this.p.push(x,y,z); this.c.push(c[0],c[1],c[2]); this.a.push(amp,ph); return this.n-1; }
  add(g, m, color, {amp=0, ph=0, light=true}={}) {               // threeの形を、向きで三段に塗り分けて足す
    if (!g.attributes.normal) g.computeVertexNormals(); if (m) g.applyMatrix4(m); const p=g.attributes.position, q=g.attributes.normal, o=this.n;
    for (let i=0;i<p.count;i++) { const t=q.getY(i)*.75+q.getZ(i)*.3+q.getX(i)*.22, k=light?(t>.5?1.06:t>-.05?.9:.7):1, c=rgb(typeof color==='function'?color(p.getX(i),p.getY(i),p.getZ(i)):color); this.v(p.getX(i),p.getY(i),p.getZ(i),[c[0]*k,c[1]*k,c[2]*k],amp,ph); }
    if (g.index) for (let i=0;i<g.index.count;i++) this.i.push(o+g.index.getX(i)); else for (let i=0;i<p.count;i++) this.i.push(o+i); g.dispose(); return this;
  }
  build(mat, name) { const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3)); g.setAttribute('ink',new THREE.Float32BufferAttribute(this.c,3)); g.setAttribute('aw',new THREE.Float32BufferAttribute(this.a,2)); g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(this.n*2),2)); g.setIndex(this.i); const m=new THREE.Mesh(g,mat); m.name=name; m.frustumCulled=false; this.p=this.c=this.a=this.i=[]; return m; }
}

/** 一枚の版木。depth(x,y) が奥行き、amp が揺れの大きさ。order が大きいほど手前に摺る */
export class Plate {
  constructor(block, {depth, floor=.08, amp=.5, top=8, phase=0, seed=1}) { Object.assign(this,{b:block,depth,floor,amp,top,phase,r:rng(seed)}); }
  D(x,y) { const a=this.depth(x,y), f=typeof this.floor==='function'?this.floor(x,y):this.floor, b=f===null?Infinity:reach(y,f); if (b>a*3) return a; const k=1.2, h=Math.max(k-Math.abs(a-b),0)/k; return Math.min(a,b)-h*h*k*.25; }
  v(x,y,c,o=0,lift=0) { const D=this.D(x,y); unproject(x,y,D*(1-o*.002)-lift,V); return this.b.v(V.x,V.y,V.z,c,this.amp*smooth(.2,this.top,V.y),this.phase); }
  fill(pts, color, {order=0, L=70, round=true, step=14, lift=0}={}) {
    let q=round?curve(pts,true,step):pts.slice(); let A=0; for (let i=0,j=q.length-1;i<q.length;j=i++) A+=q[j][0]*q[i][1]-q[i][0]*q[j][1]; if (A<0) q.reverse();
    const f=typeof color==='function'?color:()=>rgb(color); let tri=THREE.ShapeUtils.triangulateShape(q.map(p=>new THREE.Vector2(p[0],p[1])),[]);
    const mid=new Map(), long=(a,b)=>Math.hypot(q[a][0]-q[b][0],q[a][1]-q[b][1])>L, m=(a,b)=>{ const k=a<b?a*1e6+b:b*1e6+a; let i=mid.get(k); if (i===undefined) { i=q.push([(q[a][0]+q[b][0])/2,(q[a][1]+q[b][1])/2])-1; mid.set(k,i); } return i; };
    // 長い辺を同じ所で割るので、隣と隙間ができない
    for (let pass=0,go=true;go&&pass<9;pass++) { go=false; const out=[]; for (const t of tri) { let [a,b,c]=t; const n=[long(a,b),long(b,c),long(c,a)], s=n.filter(Boolean).length; if (!s) { out.push(t); continue; } go=true;
      if (s===3) { const x=m(a,b),y=m(b,c),z=m(c,a); out.push([a,x,z],[x,b,y],[z,y,c],[x,y,z]); continue; }
      while (s===1?!long(a,b):long(c,a)) [a,b,c]=[b,c,a];
      if (s===1) { const x=m(a,b); out.push([a,x,c],[x,b,c]); } else { const x=m(a,b),y=m(b,c); out.push([x,b,y],[a,x,y],[a,y,c]); } } tri=out; }
    const o=q.map(p=>this.v(p[0],p[1],rgb(f(p[0],p[1])),order,lift)); for (const t of tri) this.b.i.push(o[t[0]],o[t[1]],o[t[2]]); return this;
  }
  /** 筆の線。w:太さ、a/b:入りと抜きの細り（0で針のように） */
  stroke(pts, w, color=INK, {order=8, a=.35, b=.1, step=12, round=true, lift=0, jitter=.16, grow=.18}={}) {
    const q=round?curve(pts,false,step):pts, n=q.length, f=typeof color==='function'?color:()=>rgb(color); let pl,pr; const s0=this.r()*9;
    for (let i=0;i<n;i++) { const t=i/(n-1), p=q[Math.max(0,i-1)], e=q[Math.min(n-1,i+1)], l=Math.hypot(e[0]-p[0],e[1]-p[1])||1, nx=-(e[1]-p[1])/l, ny=(e[0]-p[0])/l;
      const h=w/2*(a+(1-a)*smooth(0,grow,t))*(b+(1-b)*smooth(1,1-grow*2,t))*(1+jitter*Math.sin(i*.9+s0)), L=typeof lift==='function'?lift(t):lift;
      const c=f(q[i][0],q[i][1],t), x=this.v(q[i][0]+nx*h,q[i][1]+ny*h,c,order,L), y=this.v(q[i][0]-nx*h,q[i][1]-ny*h,c,order,L); if (i) this.b.i.push(pl,pr,x,pr,y,x); pl=x; pr=y; }
    return this;
  }
  /** つめの形の波がしら。根元から伸びて巻きこむ。先ほど手前へせり出す */
  claw(x,y,ang,size,curl=1,{order=10,pale=true,push=.012}={}) {
    const n=9, len=size*1.42, turn=2.25+this.r()*.6, C=[]; let X=x,Y=y,A=ang-curl*.75; const w0=size*(.56+this.r()*.12);
    for (let i=0;i<=n;i++) { const t=i/n; C.push([X,Y,A,w0*(Math.pow(1-t,.95)+.32*Math.sin(t*3.14)*(1-t))]); A+=curl*turn/n*(.35+1.3*t); X+=Math.cos(A)*len/n; Y+=Math.sin(A)*len/n; }
    const side=(k,s)=>{ const [a,b,c,w]=C[k]; return [a+Math.sin(c)*w*s*curl,b-Math.cos(c)*w*s*curl]; }, lift=t=>size*push*t*t, W=rgb(WHITE), P=rgb(PALE);
    let q=null; for (let k=0;k<=n;k++) { const t=k/n,o=side(k,.5),m=side(k,-.08),i=side(k,-.5), pc=pale?blend(W,P,.95*smooth(.02,.2,t)*smooth(.98,.6,t)):W, z=lift(t), s=[this.v(o[0],o[1],W,order,z),this.v(m[0],m[1],W,order,z),this.v(m[0],m[1],pc,order+.4,z),this.v(i[0],i[1],pc,order+.4,z)];
      if (q) for (const j of [0,2]) this.b.i.push(q[j],q[j+1],s[j],q[j+1],s[j+1],s[j]); q=s; }
    const out=[],inn=[]; for (let k=0;k<=n;k++) { out.push(side(k,.54)); if (k>2) inn.push(side(k,-.54)); }
    this.stroke(out,Math.max(4.6,size*.1),INK,{order:order+2,a:.25,b:.55,round:false,lift,grow:.35}); this.stroke(inn,Math.max(3.6,size*.075),INK,{order:order+2,a:.2,b:.6,round:false,lift:t=>lift(.33+t*.67),grow:.4}); return this;
  }
  /** 手のひらのように三本ずつ並べる */
  paw(x,y,ang,size,curl=1,o={}) { const c=Math.cos(ang),s=Math.sin(ang); this.claw(x-s*size*.42*curl,y+c*size*.42*curl,ang+curl*.5,size*.68,curl,o); this.claw(x,y,ang,size,curl,{...o,order:(o.order??10)+1}); if (this.r()<.72) this.claw(x+s*size*.5*curl,y-c*size*.5*curl,ang-curl*.45,size*.6,curl,{...o,order:(o.order??10)+.5}); return this; }
  /** 縁に沿ってつめを並べる。side は進む向きに対して左(-1)右(1) */
  fringe(pts, side, {size=62, step=46, lean=0, curl=1, jitter=.5, order=10, single=false, push}={}) {
    for (const [x,y,tx,ty] of walk(curve(pts,false,10),step)) { const a=Math.atan2(tx*side,-ty*side)+lean+(this.r()-.5)*jitter*2, s=size*(.68+this.r()*.6), c=typeof curl==='function'?curl(x,y):curl||(this.r()<.5?-1:1), k=s*.3; this[single?'claw':'paw'](x-Math.cos(a)*k+(this.r()-.5)*10,y-Math.sin(a)*k,a,s,c,{order:order+(this.r()*2),...(push!==undefined?{push}:{})}); } return this; }
  /** 泡の中の巻き毛。墨の弧と、うすい水色のかげ */
  curls(region, {gap=44, size=26, not=[], order=6, pale=.6, ang=.2, keep=.85}={}) {
    const q=curve(region,true,20), xs=q.map(p=>p[0]), ys=q.map(p=>p[1]), x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
    for (let y=y0,k=0;y<y1;y+=gap*.8,k++) for (let x=x0+(k%2)*gap/2;x<x1;x+=gap) { const X=x+(this.r()-.5)*gap*.6, Y=y+(this.r()-.5)*gap*.6, on=this.r()<keep, s=size*(.7+this.r()*.65), flip=this.r()<.3?-1:1, A=ang+(this.r()-.5)*1.3; if (!on||!inside(q,X,Y)||not.some(p=>inside(p,X,Y))) continue;
      // 泡の指の輪かく：ふくらみを二つ三つ続け、最後を巻く
      const o=[], m=1+(this.r()*2.4|0), C=Math.cos(A), S=Math.sin(A), put=(u,v)=>o.push([X+(u*C-v*S)*flip,Y+u*S+v*C]); let u0=0; for (let h=0;h<m;h++) { const r=s*(.5+this.r()*.35), last=h===m-1, e=last?.95:-.35; for (let i=h?1:0;i<=9;i++) { const t=-3.05+(e+3.05)*i/9, sh=last?1-.45*smooth(-1.2,.95,t):1; put(u0+r+Math.cos(t)*r*sh,Math.sin(t)*r*1.25*sh); } u0+=r*1.86; }
      if (this.r()<pale) { const c=curve([[X+C*s*.5*flip,Y+S*s*.5+s*.2],[X+C*s*1.2*flip,Y+S*s*1.2-s*.1],[X+C*s*2*flip,Y+S*s*2+s*.35]],false,10); this.stroke(c,s*.85,PALE,{order:order-1,a:.35,b:.3,round:false,grow:.45}); }
      this.stroke(o,s*.2+1.6,INK,{order,a:.15,b:.6,round:false,grow:.4}); } return this; }
  /** 色面に残した白い粒 */
  dots(region, n, {min=2, max=11, order=5, not=[], pow=3, color=WHITE, lift=0}={}) {
    const q=curve(region,true,20), xs=q.map(p=>p[0]), ys=q.map(p=>p[1]), x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys), c=rgb(color);
    for (let i=0,t=0;i<n&&t<n*12;t++) { const x=x0+this.r()*(x1-x0), y=y0+this.r()*(y1-y0); if (!inside(q,x,y)||not.some(p=>inside(p,x,y))) continue; i++; this.dot(x,y,min+Math.pow(this.r(),pow)*(max-min),c,order,typeof lift==='function'?lift(this.r()):lift); } return this; }
  dot(x,y,s,c,order=5,lift=0) { const k=s>5?7:5, a0=this.r()*6, o=this.v(x,y,c,order,lift); let p=0; for (let i=0;i<k;i++) { const a=a0+i/k*6.283, m=s*(.75+this.r()*.5), j=this.v(x+Math.cos(a)*m,y+Math.sin(a)*m,c,order,lift); if (i) this.b.i.push(o,p,j); p=j; } this.b.i.push(o,p,o+1); }
  /** 丸い体や頭。手前へふくらませて、輪郭をつける */
  dome(x,y,rx,ry,rot,color,{order=4,bulge=.02,line=4.5}={}) { const N=14, c=rgb(color), C=Math.cos(rot),S=Math.sin(rot), P=(a,k)=>[x+Math.cos(a)*rx*k*C-Math.sin(a)*ry*k*S,y+Math.cos(a)*rx*k*S+Math.sin(a)*ry*k*C], o=this.v(x,y,c,order,Math.min(rx,ry)*bulge); let prev=null;
    for (const k of [.55,1]) { const ring=[]; for (let i=0;i<N;i++) { const p=P(i/N*6.283,k); ring.push(this.v(p[0],p[1],c,order,Math.min(rx,ry)*bulge*Math.sqrt(1-k*k*.98))); } for (let i=0;i<N;i++) { const j=(i+1)%N; if (prev) this.b.i.push(prev[i],ring[i],prev[j],ring[i],ring[j],prev[j]); else this.b.i.push(o,ring[i],ring[j]); } prev=ring; }
    if (line) { const e=[]; for (let i=0;i<=N;i++) e.push(P(i/N*6.283,1)); this.stroke(e,line,INK,{order:order+1,a:.7,b:.7,round:false}); } return this; }
}
