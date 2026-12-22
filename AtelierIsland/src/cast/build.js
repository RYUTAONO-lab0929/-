// 部品を1つの骨付きメッシュへまとめる組み立て台。DOM・three不使用（配列だけを扱う）。
import {makeField,surfaceNet} from './sdf.js';

export const hex=(s)=>{const n=parseInt(s.slice(1),16);return [n>>16,(n>>8)&255,n&255].map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
export const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
export const sstep=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const norm=(a)=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
export const V={sub,add,dot,cross,norm};

// 質感 [粗さ, 金属, 起毛, 織り目]
export const MAT={fur:[.95,0,1,0],skin:[.72,0,.10,0],scale:[.7,0,.3,0],felt:[.95,0,.5,1],velvet:[.85,0,1,.35],linen:[.92,0,.25,1],
  leather:[.55,0,.1,.3],gold:[.3,1,0,0],gloss:[.12,0,0,0],wet:[.35,0,0,0],wood:[.6,0,0,.15],paint:[.4,0,0,0],pearl:[.3,.12,.2,0],paper:[.95,0,0,.3],hair:[.7,0,.5,0]};

// 回転つきの置き場所を作る。rotはXYZ順オイラー角
export function xf(p=[0,0,0],rot=[0,0,0],s=1){
  const [x,y,z]=rot,a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),f=Math.cos(z),g=Math.sin(z);
  return basis(p,[c*f,a*g+b*f*d,b*g-a*f*d],[-c*g,a*f-b*g*d,b*f+a*g*d],[d,-b*c,a*c],s);
}
export function basis(p,X,Y,Z,s=1){
  const t=(v)=>[p[0]+s*(X[0]*v[0]+Y[0]*v[1]+Z[0]*v[2]),p[1]+s*(X[1]*v[0]+Y[1]*v[1]+Z[1]*v[2]),p[2]+s*(X[2]*v[0]+Y[2]*v[1]+Z[2]*v[2])];
  t.n=(v)=>[X[0]*v[0]+Y[0]*v[1]+Z[0]*v[2],X[1]*v[0]+Y[1]*v[1]+Z[1]*v[2],X[2]*v[0]+Y[2]*v[1]+Z[2]*v[2]];
  t.then=(o)=>{const r=(v)=>t(o(v));r.n=(v)=>t.n(o.n(v));r.then=t.then;return r;};
  return t;
}
// zが外を向く座標系（表面に物を貼る時に使う）
export const onto=(p,n,up=[0,1,0],lift=0)=>{const Z=norm(n),X=norm(cross(up,Z));return basis(add(p,Z,lift),X,cross(Z,X),Z);};
export const chain=(pts)=>(t)=>{ // Catmull-Rom。数値配列なら何次元でも可
  const n=pts.length-1,f=clamp(t)*n,i=Math.min(Math.floor(f),n-1),u=f-i,a=pts[Math.max(i-1,0)],b=pts[i],c=pts[i+1],d=pts[Math.min(i+2,n)];
  return b.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*u+(2*a[j]-5*b[j]+4*c[j]-d[j])*u*u+(3*b[j]-a[j]-3*c[j]+d[j])*u*u*u));
};

export class Builder{
  constructor(bones){this.bones=bones;this.bi=Object.fromEntries(Object.keys(bones).map((n,i)=>[n,i]));
    this.pos=[];this.nor=[];this.col=[];this.mat=[];this.ex=[];this.uv=[];this.si=[];this.sw=[];this.idx=[];this.rects={};this.log={};}
  get count(){return this.pos.length/3;}
  vert(p,n,c,m,o,uv,w){
    this.pos.push(p[0],p[1],p[2]);this.nor.push(n[0],n[1],n[2]);this.col.push(c[0],c[1],c[2]);this.mat.push(m[0],m[1],m[2],m[3]);
    this.ex.push(o.fur||0,o.mosaic||0,o.tint||0,o.glow||0);
    if(uv&&o.rect){const r=this.rects[o.rect];this.uv.push(r[0]+uv[0]*r[2],1-(r[1]+(1-uv[1])*r[3]));}else this.uv.push(0,0);
    // 骨の重みを強い順に4つへ
    let e=typeof w==='string'?[[w,1]]:w;if(e.length>4)e=e.slice().sort((a,b)=>b[1]-a[1]).slice(0,4);
    let s=0;for(const q of e)s+=q[1];if(!(s>0)||!Number.isFinite(p[0]+p[1]+p[2]+n[0]+n[1]+n[2]))throw new Error('形の数値が壊れとる: '+(o.name||'')+' '+JSON.stringify(e));
    for(let i=0;i<4;i++){const q=e[i];if(q){let b=this.bi[q[0]];if(b===undefined&&this.bones[q[0]]){this.bi=Object.fromEntries(Object.keys(this.bones).map((n,i)=>[n,i]));b=this.bi[q[0]];}if(b===undefined)throw new Error('骨がない: '+q[0]);this.si.push(b);this.sw.push(q[1]/s);}else{this.si.push(0);this.sw.push(0);}}
    return this.count-1;
  }
  tri(a,b,c){ // 法線に合わせて表裏をそろえる
    if(a===b||b===c||a===c)return;const P=this.pos,N=this.nor,i=a*3,j=b*3,k=c*3;
    const ux=P[j]-P[i],uy=P[j+1]-P[i+1],uz=P[j+2]-P[i+2],vx=P[k]-P[i],vy=P[k+1]-P[i+1],vz=P[k+2]-P[i+2];
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;if(x*x+y*y+z*z<1e-16)return;
    if(x*(N[i]+N[j]+N[k])+y*(N[i+1]+N[j+1]+N[k+1])+z*(N[i+2]+N[j+2]+N[k+2])<0)this.idx.push(a,c,b);else this.idx.push(a,b,c);
  }
  // なめらか一体成形。color(x,y,z,n,base)で塗り分け、hide(x,y,z)が真の面は省く
  sdf(o){
    const F=o.field||makeField(o.prims,o),h=o.h||.02,M=surfaceNet(F,h),map=new Int32Array(M.pos.length/3).fill(-1),base=[0,0,0],kap=o.kappa||.03;
    const nv=map.length,hid=o.hide?new Uint8Array(nv):null;
    if(hid)for(let i=0;i<nv;i++)hid[i]=o.hide(M.pos[i*3],M.pos[i*3+1],M.pos[i*3+2])?1:0;
    const def=o.col?hex(o.col):[.8,.8,.8],cols=new Map();for(const q of F.prims)cols.set(q,q.col?hex(q.col):def);
    const W=new Map(),mk=(i,shift)=>{
      const x=M.pos[i*3],y=M.pos[i*3+1],z=M.pos[i*3+2],n=[M.nor[i*3],M.nor[i*3+1],M.nor[i*3+2]];
      W.clear();let s=0;base[0]=base[1]=base[2]=0;
      F.soft(x,y,z,kap,(q,w)=>{const c=cols.get(q);s+=w;base[0]+=c[0]*w;base[1]+=c[1]*w;base[2]+=c[2]*w;if(typeof q.bone==='string')W.set(q.bone,(W.get(q.bone)||0)+w);else for(const [b,k] of q.bone)W.set(b,(W.get(b)||0)+w*k);});
      base[0]/=s;base[1]/=s;base[2]/=s;
      const c=o.color?o.color(x,y,z,n,base):base;let u=o.uv&&!shift?o.uv(x,y,z,n):null;
      if(u)u=[clamp(u[0],.002,.998),clamp(u[1],.004,.996)];else if(!shift&&o.uv)none[i]=1;
      const oo=o.furAt?{...o,fur:o.furAt(x,y,z)}:o;
      return this.vert([x,y,z],n,c,o.matAt?o.matAt(x,y,z):o.mat,oo,u,o.bone?(typeof o.bone==='string'?o.bone:o.bone(x,y,z)):[...W]);};
    const none=new Uint8Array(nv),alt=new Map(),get=(i)=>map[i]<0?(map[i]=mk(i)):map[i],bare=(i)=>{if(none[i])return map[i];let q=alt.get(i);if(q===undefined)alt.set(i,q=mk(i,true));return q;},start=this.idx.length;
    for(let t=0;t<M.idx.length;t+=3){const a=M.idx[t],b=M.idx[t+1],c=M.idx[t+2];if(hid&&hid[a]&&hid[b]&&hid[c])continue;let A=get(a),Q=get(b),D=get(c);if(none[a]+none[b]+none[c]){A=bare(a);Q=bare(b);D=bare(c);}this.tri(A,Q,D);} // 絵の端をまたぐ面は絵なしにする
    this.note(o.name||'sdf',start);return F;
  }
  note(n,start){this.log[n]=(this.log[n]||0)+(this.idx.length-start)/3;}
  // 布や帯。fn(u,v)→位置。thickで裏地と縁もつく
  grid(o){
    const {nu,nv,fn}=o,T=o.at||null,e=1e-3,start=this.idx.length,color=typeof o.color==='function'?o.color:null,c0=color?null:hex(o.color||'#cccccc');
    const wrap=!!o.closed,P=(u,v)=>fn(wrap?u-Math.floor(u):u,v),N=(u,v)=>{
      const u0=wrap?u-e:Math.max(0,u-e),u1=wrap?u+e:Math.min(1,u+e),v0=Math.max(0,v-e),v1=Math.min(1,v+e);
      let n=cross(sub(P(u1,v),P(u0,v)),sub(P(u,v1),P(u,v0)));if(Math.hypot(...n)<1e-12){const vv=clamp(v,.02,.98);n=cross(sub(P(u1,vv),P(u0,vv)),sub(P(u,Math.min(1,vv+e)),P(u,Math.max(0,vv-e))));}
      n=norm(n);return o.flip?[-n[0],-n[1],-n[2]]:n;};
    const put=(p,n,u,v,c,oo)=>{const q=T?T(p):p,m=T?T.n(n):n;return this.vert(q,m,c,oo.mat,oo,oo.rect?(oo.uv?oo.uv(u,v,p):[u,v]):null,typeof oo.bone==='string'?oo.bone:oo.bone(q[0],q[1],q[2],u,v));};
    const us=[],vs=[];for(let i=0;i<=nu;i++)us.push(o.us?o.us(i/nu):i/nu);for(let j=0;j<=nv;j++)vs.push(o.vs?o.vs(j/nv):j/nv);
    const row=nu+1,A=this.count,pts=[],ns=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=us[i],v=vs[j],p=P(u,v),n=N(u,v);pts.push(p);ns.push(n);put(p,n,u,v,color?color(u,v,p):c0,o);}
    const quads=(b,s=1)=>{for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const q=b+j*row+i;this.tri(q,q+1,q+row+1);this.tri(q,q+row+1,q+row);}};
    quads(A);
    if(o.thick){
      const t=o.thick,lin=o.lining?hex(o.lining):null,inner={...o,rect:null,fur:0,mosaic:0};
      if(o.full!==false){const B=this.count;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const k=j*row+i,n=ns[k];put(add(pts[k],n,-t),[-n[0],-n[1],-n[2]],us[i],vs[j],lin||(color?color(us[i],vs[j],pts[k]):c0),inner);}quads(B);}
      const rim=(list,dir)=>{ // 縁: 丸めた3列
        let prev=null;for(const k of list){const p=pts[k],n=ns[k],q=pts[dir(k)],d=norm(sub(p,q)),u=us[k%row],v=vs[Math.floor(k/row)],c=o.edge?hex(o.edge):color?color(u,v,p):c0,r=[];
          for(let a=0;a<=2;a++){const w=Math.PI*a/2,off=add(add(p,n,-t/2),n,t/2*Math.cos(w));r.push(put(add(off,d,t*.5*Math.sin(w)),norm(add([n[0]*Math.cos(w),n[1]*Math.cos(w),n[2]*Math.cos(w)],d,Math.sin(w)+.01)),u,v,c,inner));}
          if(prev)for(let a=0;a<2;a++){this.tri(prev[a],r[a],r[a+1]);this.tri(prev[a],r[a+1],prev[a+1]);}prev=r;}};
      const bot=[],top=[],l=[],r=[];for(let i=0;i<=nu;i++){bot.push(i);top.push(nv*row+i);}for(let j=0;j<=nv;j++){l.push(j*row);r.push(j*row+nu);}
      rim(bot,k=>k+row);rim(top,k=>k-row);if(!wrap){rim(l,k=>k+1);rim(r,k=>k-1);}
    }
    this.note(o.name||'grid',start);
  }
  // 太さの変わる管。wideで断面をつぶし、向きwで幅の方向を決める
  tube(o){
    const path=Array.isArray(o.path)?chain(o.path):o.path,seg=o.seg||12,sides=o.sides||8,r=typeof o.r==='function'?o.r:()=>o.r,cr=o.caps===false?0:3;
    const L=[],e=1e-3;let up=o.up||[0,0,1];
    for(let i=0;i<=seg;i++){const t=i/seg,p=path(t),d=norm(sub(path(Math.min(1,t+e)),path(Math.max(0,t-e))));
      let x=sub(up,d.map(v=>v*dot(up,d)));if(Math.hypot(...x)<1e-4)x=Math.abs(d[1])<.9?cross(d,[0,1,0]):cross(d,[1,0,0]);x=norm(x);up=x;L.push({p,d,x,y:cross(d,x),r:r(t),t});}
    const rows=[],a=L[0],b=L[seg];
    for(let i=0;i<cr;i++){const w=Math.PI/2*i/cr;rows.push({...a,p:add(a.p,a.d,-a.r*Math.cos(w)*(o.capk??1)),r:a.r*Math.sin(w),n:-Math.cos(w)});}
    for(const q of L)rows.push({...q,n:0});
    for(let i=cr-1;i>=0;i--){const w=Math.PI/2*i/cr;rows.push({...b,p:add(b.p,b.d,b.r*Math.cos(w)*(o.capk??1)),r:b.r*Math.sin(w),n:Math.cos(w)});}
    const start=this.idx.length,color=typeof o.color==='function'?o.color:null,c0=color?null:hex(o.color),fl=o.flat||[1,1],B=this.count,T=o.at;
    for(const q of rows)for(let j=0;j<=sides;j++){const th=j/sides*Math.PI*2,c=Math.cos(th),s=Math.sin(th),k=Math.sqrt(Math.max(0,1-q.n*q.n));
      const off=[0,1,2].map(m=>q.x[m]*c*fl[0]+q.y[m]*s*fl[1]);let n=norm([0,1,2].map(m=>(q.x[m]*c/fl[0]+q.y[m]*s/fl[1])*k+q.d[m]*q.n)),p=add(q.p,off,q.r);
      if(T){p=T(p);n=T.n(n);}
      this.vert(p,n,color?color(q.t,j/sides,p):c0,o.mat,o,o.rect?[j/sides,q.t]:null,typeof o.bone==='string'?o.bone:o.bone(q.t,p));}
    const row=sides+1;for(let i=0;i<rows.length-1;i++)for(let j=0;j<sides;j++){const q=B+i*row+j;this.tri(q,q+1,q+row+1);this.tri(q,q+row+1,q+row);}
    this.note(o.name||'tube',start);
  }
  ball(o){const s=o.seg||[12,8],r=Array.isArray(o.r)?o.r:[o.r,o.r,o.r],T=o.at||xf(o.p,o.rot),start=this.idx.length,B=this.count,c0=typeof o.color==='function'?null:hex(o.color),a0=o.from??0,a1=o.to??1;
    for(let j=0;j<=s[1];j++)for(let i=0;i<=s[0];i++){const f=Math.PI*lerp(a0,a1,j/s[1]),t=i/s[0]*Math.PI*2,n=[Math.sin(f)*Math.sin(t),Math.cos(f),Math.sin(f)*Math.cos(t)];
      const p=[n[0]*r[0],n[1]*r[1],n[2]*r[2]],m=norm([n[0]/r[0],n[1]/r[1],n[2]/r[2]]);this.vert(T(p),T.n(m),c0||o.color(p,n),o.mat,o,o.rect?o.uv(p):null,o.bone);}
    const row=s[0]+1;for(let j=0;j<s[1];j++)for(let i=0;i<s[0];i++){const q=B+j*row+i;this.tri(q,q+1,q+row+1);this.tri(q,q+row+1,q+row);}
    this.note(o.name||'ball',start);}
  // 回転体。profile=[[半径,高さ],...] 軸はローカルy
  lathe(o){const P=o.profile,seg=o.seg||16,T=o.at||xf(o.p,o.rot),start=this.idx.length,color=typeof o.color==='function'?o.color:null,c0=color?null:hex(o.color),row=seg+1;
    for(let j=0;j<P.length-1;j++){ // 角を立てるため区間ごとに頂点を持つ
      const [r0,y0]=P[j],[r1,y1]=P[j+1],l=Math.hypot(r1-r0,y1-y0)||1,nr=(y1-y0)/l,ny=-(r1-r0)/l,B=this.count;
      const sm=(k)=>{let a=nr,b=ny;if(o.smooth){const q=P[k-1],w=P[k],e=P[k+1];a=0;b=0;for(const [s,t] of [[q,w],[w,e]])if(s&&t){const m=Math.hypot(t[0]-s[0],t[1]-s[1])||1;a+=(t[1]-s[1])/m;b-=(t[0]-s[0])/m;}const m=Math.hypot(a,b)||1;a/=m;b/=m;}return [a,b];};
      for(const [k,r,y] of [[j,r0,y0],[j+1,r1,y1]]){const [a,b]=sm(k),sg=o.inv?-1:1;for(let i=0;i<=seg;i++){const t=i/seg*Math.PI*2,s=Math.sin(t),c=Math.cos(t),p=[r*s*(o.sx||1),y,r*c*(o.sz||1)];
        this.vert(T(p),T.n(norm([a*s*sg/(o.sx||1),b*sg,a*c*sg/(o.sz||1)])),color?color(k/(P.length-1),t,p):c0,o.mat,o,null,typeof o.bone==='string'?o.bone:o.bone(T(p)));}}
      for(let i=0;i<seg;i++){const q=B+i;this.tri(q,q+1,q+row+1);this.tri(q,q+row+1,q+row);}}
    this.note(o.name||'lathe',start);}
  // 角の丸い箱。sizeは全長
  box(o){const T=o.at||xf(o.p,o.rot),H=o.size.map(v=>v/2),r=Math.min(o.round??.01,...H),start=this.idx.length,c0=hex(o.color);
    const ax=(h)=>[-h,-h+r*.35,-h+r,h-r,h-r*.35,h];
    for(let a=0;a<3;a++)for(const s of [-1,1]){const u=(a+1)%3,v=(a+2)%3,U=ax(H[u]),W=ax(H[v]),B=this.count;
      for(const q of W)for(const w of U){const p=[0,0,0];p[a]=s*H[a];p[u]=w;p[v]=q;const c=p.map((k,i)=>clamp(k,-H[i]+r,H[i]-r)),n=norm(sub(p,c)),P=add(c,n,r);
        const face=o.rect&&a===2&&s===(o.face||1);this.vert(T(P),T.n(n),c0,o.mat,o,face?[P[0]/o.size[0]+.5,P[1]/o.size[1]+.5]:null,o.bone);}
      for(let j=0;j<5;j++)for(let i=0;i<5;i++){const q=B+j*6+i;this.tri(q,q+1,q+7);this.tri(q,q+7,q+6);}}
    this.note(o.name||'box',start);}
  // 鎖。輪を交互にひねって並べる
  links(o){const path=Array.isArray(o.path)?chain(o.path):o.path,n=o.n,r=o.r,start=this.idx.length;
    for(let i=0;i<n;i++){const t=(i+.5)/n,p=path(t),d=norm(sub(path(Math.min(1,t+.01)),path(Math.max(0,t-.01)))),x=norm(cross(d,Math.abs(d[2])>.9?[1,0,0]:[0,0,1])),y=cross(d,x),k=i%2?.9:-.6;
      const X=norm([0,1,2].map(m=>x[m]*Math.cos(k)+y[m]*Math.sin(k))),at=basis(p,X,d,cross(X,d)),b=typeof o.bone==='string'?o.bone:o.bone(t);
      const M=7,K=3,B=this.count,c=hex(o.color);for(let a=0;a<=M;a++)for(let q=0;q<=K;q++){const A=a/M*Math.PI*2,Q=q/K*Math.PI*2,R=r+r*.36*Math.cos(Q);const pp=[R*.72*Math.cos(A),R*1.12*Math.sin(A),r*.36*Math.sin(Q)];
        this.vert(at(pp),at.n(norm([Math.cos(Q)*Math.cos(A),Math.cos(Q)*Math.sin(A),Math.sin(Q)])),c,o.mat||MAT.gold,o,null,b);}
      for(let a=0;a<M;a++)for(let q=0;q<K;q++){const w=B+a*(K+1)+q;this.tri(w,w+1,w+K+2);this.tri(w,w+K+2,w+K+1);}}
    this.note(o.name||'links',start);}
  ring(o){const M=o.seg||24,K=o.sides||6,T=o.at||xf(o.p,o.rot),B=this.count,c=hex(o.color),start=this.idx.length,sy=o.sy||1;for(let a=0;a<=M;a++)for(let q=0;q<=K;q++){const A=a/M*Math.PI*2,Q=q/K*Math.PI*2,R=o.R+o.r*Math.cos(Q);
      this.vert(T([R*Math.cos(A),R*sy*Math.sin(A),o.r*Math.sin(Q)]),T.n(norm([Math.cos(Q)*Math.cos(A),Math.cos(Q)*Math.sin(A),Math.sin(Q)])),c,o.mat,o,null,o.bone);}
    for(let a=0;a<M;a++)for(let q=0;q<K;q++){const w=B+a*(K+1)+q;this.tri(w,w+1,w+K+2);this.tri(w,w+K+2,w+K+1);}
    this.note(o.name||'ring',start);}
  // 近くの形による柔らかい陰を頂点色へ焼く
  bakeAO(fields,{strength=.75,tint=[.42,.30,.26],from=0}={}){
    const S=[.025,.06,.12],P=this.pos,N=this.nor;
    for(let i=from;i<this.count;i++){let a=0;const k=i*3;
      for(const s of S){const x=P[k]+N[k]*s,y=P[k+1]+N[k+1]*s,z=P[k+2]+N[k+2]*s;let d=Math.max(0,y);for(const F of fields){if(x<F.lo[0]-s||y<F.lo[1]-s||z<F.lo[2]-s||x>F.hi[0]+s||y>F.hi[1]+s||z>F.hi[2]+s)continue;const e=F.d(x,y,z);if(e<d)d=e;}a+=clamp((s-Math.max(d,-s*.3))/s);}
      a=clamp(a/3*strength);for(let j=0;j<3;j++)this.col[k+j]*=lerp(1,tint[j],a);}
  }
}
