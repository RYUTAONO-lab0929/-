// 顔の共通部品。目・笑い目・眉・口を、頭の形の表面に正確に沿わせて置く。
import {MAT,onto,xf,norm,mix3,hex} from './build.js';
export const snap=(F,x,y)=>F.hit([x,y,0],[0,0,1]).p;
export function eyes(B,F,{pos,names=['L','R'],r=[.021,.033,.014],color='#160e0c',sink=.35,browC='#5a3d2e',browW=.055,browUp=.056,browOut=.010,out=0}){
  for(const s of names){const g=s==='L'?1:-1,p=pos[s],h=F.hit([p[0],p[1],0],[0,0,1]),n=norm([h.n[0]*.8,h.n[1]*.3,h.n[2]]),T=onto([p[0],p[1],p[2]],n,[0,1,0],out);
    B.ball({name:'eye',at:T,r,seg:[14,10],color,mat:MAT.gloss,bone:'eye'+s});
    B.ball({name:'eye',at:T.then(xf([-.006,r[1]*.42,r[2]*.86],[-.35,-.1,0])),r:[r[0]*.33,r[1]*.24,r[2]*.22],seg:[8,5],color:'#ffffff',mat:MAT.wet,bone:'eye'+s});
    B.ball({name:'eye',at:T.then(xf([.007,-r[1]*.42,r[2]*.84],[.3,.1,0])),r:[r[0]*.16,r[1]*.10,r[2]*.14],seg:[6,4],color:'#8f7a72',mat:MAT.wet,bone:'eye'+s});
    const w=r[0]*1.5;B.tube({name:'eye',at:T,path:[[-w,-.008,.004],[-w*.55,.010,.010],[0,.017,.012],[w*.55,.010,.010],[w,-.008,.004]],r:t=>.0032+.0035*Math.sin(Math.PI*t),seg:10,sides:6,color,mat:MAT.wet,bone:'arc'+s});
    const bw=browW/2;const bh=F.hit([p[0],p[1]+browUp,0],[0,0,1]),bt=onto(bh.p,norm([bh.n[0]*.8,bh.n[1]*.5,bh.n[2]]),[0,1,0],browOut);B.tube({name:'eye',at:bt,path:[[-g*bw,-.002,.004],[0,.007,.007],[g*bw,-.003,0]],r:t=>.0075*(1-.55*t),seg:8,sides:6,color:browC,mat:MAT.fur,bone:'brow'+s});
  }
}
// 表面に沿う口。開くと濃い口の中と舌が見え、mouth骨の拡大で動く
export function mouth(B,F,{c,w,h,origin,tongue='#e58a80',inner='#6e2430',lift=.004,round=.5}){
  const O=origin||[0,c[1],0],shape=(u,v)=>{const x=(u*2-1),X=x*w/2,top=h*.18*(1-x*x)*-.5+h*.10*x*x,bot=-h*Math.pow(Math.max(0,1-Math.abs(x)**2.2),round);return [X,top+(bot-top)*v];};
  const pt=(u,v,l)=>{const [x,y]=shape(u,v),q=F.hit([O[0]+x*.4,c[1]+y*.7,O[2]],norm([x*.6,y*.3,.6]));return [q.p[0]+q.n[0]*l,q.p[1]+q.n[1]*l,q.p[2]+q.n[2]*l];};
  const cache=(l)=>{const N=16,M=6,G=[];for(let j=0;j<=M;j++)for(let i=0;i<=N;i++)G.push(pt(i/N,j/M,l));return (u,v)=>{const a=Math.min(N-1e-6,Math.max(0,u*N)),b=Math.min(M-1e-6,Math.max(0,v*M)),i=a|0,j=b|0,s=a-i,t=b-j,q=(m,n)=>G[n*(N+1)+m];return [0,1,2].map(k=>(q(i,j)[k]*(1-s)+q(i+1,j)[k]*s)*(1-t)+(q(i,j+1)[k]*(1-s)+q(i+1,j+1)[k]*s)*t);};};
  const f1=cache(lift),f2=cache(lift+.0025),d=hex(inner),k=hex('#3c1018'),tg=hex(tongue);
  B.grid({name:'mouth',nu:16,nv:6,fn:f1,color:(u,v)=>mix3(k,d,Math.min(1,v*1.6)),mat:MAT.wet,bone:'mouth',flip:true});
  B.grid({name:'mouth',nu:12,nv:4,fn:(u,v)=>{const x=u*2-1,cu=.5+x*.34,hi=.52+.16*x*x;return f2(cu,hi+(.95-hi)*v);},color:(u,v)=>mix3(tg,hex('#c96a68'),Math.abs(u-.5)<.05?.45:.0),mat:MAT.wet,bone:'mouth',flip:true});
}
