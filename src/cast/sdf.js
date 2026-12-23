// 符号付き距離場(SDF)を組み合わせて、継ぎ目のない粘土のような形を作る。DOM・three不使用。
// 部品は1個ずつ骨と色を持ち、近さに応じて重みが混ざるので、関節も色もなめらかにつながる。
const rotInv=(e)=>{ // XYZ順オイラー角の逆行列（行優先）
  const [x,y,z]=e,a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),f=Math.cos(z),g=Math.sin(z);
  const m=[c*f,-c*g,d, a*g+b*f*d,a*f-b*g*d,-b*c, b*g-a*f*d,b*f+a*g*d,a*c];
  return [m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]];
};
export const ell=(p,r,bone,o)=>({t:'e',p,r:Array.isArray(r)?r:[r,r,r],bone,k:.03,...o});
export const cap=(a,b,ra,rb,bone,o)=>({t:'c',a,b,ra,rb,bone,k:.03,...o});
export const tor=(p,R,r,bone,o)=>({t:'t',p,R,r,bone,k:.02,...o}); // 軸はローカルz
export const mir=(list)=>list.concat(list.map(q=>{
  const f=v=>[-v[0],v[1],v[2]],o={...q};
  if(q.p)o.p=f(q.p); if(q.a){o.a=f(q.a);o.b=f(q.b);}
  if(q.rot)o.rot=[q.rot[0],-q.rot[1],-q.rot[2]];
  if(typeof q.bone==='string'&&q.bone.endsWith('L'))o.bone=q.bone.slice(0,-1)+'R';
  return o;
}));

function compile(q){
  if(q.t==='c'){
    const [ax,ay,az]=q.a,bx=q.b[0]-ax,by=q.b[1]-ay,bz=q.b[2]-az,ra=q.ra,dr=q.rb-q.ra,inv=1/(bx*bx+by*by+bz*bz||1);
    return (x,y,z)=>{const px=x-ax,py=y-ay,pz=z-az;let h=(px*bx+py*by+pz*bz)*inv;h=h<0?0:h>1?1:h;
      const dx=px-bx*h,dy=py-by*h,dz=pz-bz*h;return Math.sqrt(dx*dx+dy*dy+dz*dz)-ra-dr*h;};
  }
  const [cx,cy,cz]=q.p,m=q.rot?rotInv(q.rot):null;
  let f;
  if(q.t==='t'){const {R,r}=q;f=(x,y,z)=>{const l=Math.sqrt(x*x+y*y)-R;return Math.sqrt(l*l+z*z)-r;};}
  else{const a=1/q.r[0],b=1/q.r[1],c=1/q.r[2],mr=Math.min(...q.r);
    f=(x,y,z)=>{const x1=x*a,y1=y*b,z1=z*c,k0=Math.sqrt(x1*x1+y1*y1+z1*z1);if(k0<1e-4)return -mr;
      const x2=x1*a,y2=y1*b,z2=z1*c;return k0*(k0-1)/Math.sqrt(x2*x2+y2*y2+z2*z2);};}
  return m?(x,y,z)=>{x-=cx;y-=cy;z-=cz;return f(m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z);}
    :(x,y,z)=>f(x-cx,y-cy,z-cz);
}

export function makeField(prims,{floor=null}={}){
  const fs=prims.map(compile),n=prims.length,ks=prims.map(q=>q.k),sub=prims.map(q=>!!q.sub);
  const d=(x,y,z)=>{
    let r=1e3;
    for(let i=0;i<n;i++){
      const e=fs[i](x,y,z),k=ks[i];
      if(sub[i]){const v=-e,h=k-Math.abs(r-v);r=(r>v?r:v)+(h>0?h*h/(4*k):0);}
      else{const h=k-Math.abs(r-e);r=(r<e?r:e)-(h>0?h*h/(4*k):0);}
    }
    if(floor!==null&&floor-y>r)r=floor-y;
    return r;
  };
  const lo=[1e3,1e3,1e3],hi=[-1e3,-1e3,-1e3];
  for(const q of prims){ if(q.sub)continue;
    const put=(p,r)=>{for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p[j]-r[j]);hi[j]=Math.max(hi[j],p[j]+r[j]);}};
    if(q.t==='c'){put(q.a,[q.ra,q.ra,q.ra]);put(q.b,[q.rb,q.rb,q.rb]);}
    else if(q.t==='t'){const s=q.R+q.r;put(q.p,[s,s,s]);}
    else{const s=q.rot?Math.max(...q.r):0;put(q.p,q.rot?[s,s,s]:q.r);}
  }
  // 重み: 近い部品ほど強い
  const soft=(x,y,z,kappa,visit)=>{
    let m=1e3;for(let i=0;i<n;i++)if(!sub[i]){const e=fs[i](x,y,z);tmp[i]=e;if(e<m)m=e;}
    for(let i=0;i<n;i++)if(!sub[i]){const w=Math.exp((m-tmp[i])/kappa);if(w>.02)visit(prims[i],w);}
  };
  const tmp=new Float64Array(n);
  const grad=(x,y,z,o)=>{const e=.003;
    const gx=d(x+e,y,z)-d(x-e,y,z),gy=d(x,y+e,z)-d(x,y-e,z),gz=d(x,y,z+e)-d(x,y,z-e),l=Math.hypot(gx,gy,gz)||1;
    o[0]=gx/l;o[1]=gy/l;o[2]=gz/l;o[3]=l/(2*e);return o;};
  // 点oから向きvへ外側から内向きに探し、最も外側の表面を返す
  const hit=(o,v,far=1)=>{const l=Math.hypot(...v),u=v.map(a=>a/l);let t=far;
    for(let i=0;i<90;i++){const e=d(o[0]+u[0]*t,o[1]+u[1]*t,o[2]+u[2]*t);if(e<.0004)break;t-=Math.max(e*.8,.0003);if(t<0){t=0;break;}}
    const p=[o[0]+u[0]*t,o[1]+u[1]*t,o[2]+u[2]*t],g=grad(p[0],p[1],p[2],[0,0,0,0]);return {p,n:[g[0],g[1],g[2]],t};};
  return {d,grad,soft,hit,lo,hi,prims};
}

// サーフェスネット法: 場を格子で調べ、なめらかな面を張る。遠い塊は中心の1点で飛ばす。
export function surfaceNet(F,h){
  const m=h*2.5,o=F.lo.map(v=>v-m),n=F.hi.map((v,i)=>Math.ceil((v+m-o[i])/h)+1),[nx,ny,nz]=n,B=5;
  const S=new Float32Array(nx*ny*nz),sx=1,sy=nx,sz=nx*ny,R=h*B*.87*1.45+h;
  for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){
    const half=(B-1)/2,c=F.d(o[0]+(i+half)*h,o[1]+(j+half)*h,o[2]+(k+half)*h),far=Math.abs(c)>R;
    const I=Math.min(i+B,nx),J=Math.min(j+B,ny),K=Math.min(k+B,nz);
    for(let c2=k;c2<K;c2++)for(let b=j;b<J;b++)for(let a=i;a<I;a++)S[a+b*sy+c2*sz]=far?c:F.d(o[0]+a*h,o[1]+b*h,o[2]+c2*h);
  }
  const id=new Int32Array(nx*ny*nz).fill(-1),pos=[],nor=[],idx=[],g=[0,0,0,0];
  const C=[0,sx,sy,sx+sy,sz,sx+sz,sy+sz,sx+sy+sz],E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const q=i+j*sy+k*sz;let s=0;for(let c=0;c<8;c++)if(S[q+C[c]]<0)s++;
    if(s===0||s===8)continue;
    let x=0,y=0,z=0,c=0;
    for(const [a,b] of E){const u=S[q+C[a]],v=S[q+C[b]];if((u<0)===(v<0))continue;const t=u/(u-v);
      const ax=a&1,ay=(a>>1)&1,az=a>>2,bx=b&1,by=(b>>1)&1,bz=b>>2;x+=ax+(bx-ax)*t;y+=ay+(by-ay)*t;z+=az+(bz-az)*t;c++;}
    x=o[0]+(i+x/c)*h;y=o[1]+(j+y/c)*h;z=o[2]+(k+z/c)*h;
    F.grad(x,y,z,g);let e=F.d(x,y,z)/Math.max(g[3],.3);e=Math.max(-h*.5,Math.min(h*.5,e));x-=g[0]*e;y-=g[1]*e;z-=g[2]*e;
    id[q]=pos.length/3;pos.push(x,y,z);nor.push(g[0],g[1],g[2]);
  }
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const q=i+j*sy+k*sz,a=S[q]<0;
    const quad=(u,v)=>{const A=id[q],Bq=id[q-u],Cq=id[q-u-v],D=id[q-v];if(A<0||Bq<0||Cq<0||D<0)return;idx.push(A,Bq,Cq,A,Cq,D);};
    if(a!==(S[q+sx]<0))quad(sy,sz); if(a!==(S[q+sy]<0))quad(sx,sz); if(a!==(S[q+sz]<0))quad(sx,sy);
  }
  return {pos,nor,idx};
}
