// 後から来た3人（ミモザ、グラノ、ノクタ）で共有する小さな部品。DOM・three不使用。
import {MAT,mix3,hex,sstep,clamp,xf,onto,norm,V} from './build.js';
const PI=Math.PI;

// 座標系を何段でも重ねる（basisのthenは2段目より先を省くため）
export const comp=(a,b)=>{const r=(v)=>a(b(v));r.n=(v)=>a.n(b.n(v));r.then=(o)=>comp(r,o);return r;};

// 向きdに沿ってローカルyが伸びる座標系（袖や袖口に使う）
export const basisAlong=(p,d)=>comp(onto(p,d,[0,0,1]),xf([0,0,0],[PI/2,0,0]));
export const chainWeights=(name,ts)=>(v)=>{const n=ts.length-1;let i=0;while(i<n&&v>ts[i+1])i++;if(i===n)return [[name+n,1]];const k=sstep(.35,1,(v-ts[i])/(ts[i+1]-ts[i]));return [[name+i,1-k+.0001],[name+(i+1),k]];};

// 断面が内側へくぼむ耳。path(t)が芯線、N(t)がくぼみの向き、wd(t)が半幅
export function cupEar(B,{path,N,wd,dp,cup=1.35,rect,bone,ts,seg=16,nu=20,fur=.012,outer,inner,innerK=.85,rim=[.80,.45],fade=[.02,.16,.90,.66],mat=MAT.fur}){
  const e=.004,fr=(t)=>{const p=path(t),d=norm(V.sub(path(Math.min(1,t+e)),path(Math.max(0,t-e)))),x=norm(V.cross(d,N(t)));return {p,x,z:norm(V.cross(x,d))};},o=hex(outer),i=hex(inner),W=chainWeights(bone,ts);
  B.grid({name:'ear',nu,nv:seg,closed:true,rect,flip:true,mat,fur,uv:(u,v)=>[u,v],fn:(u,v)=>{const t=clamp(v),f=fr(t),a=u*2*PI,w=wd(t),c=Math.cos(a),s=Math.sin(a),k=s>0?s*(1-cup*(1-Math.abs(c)**1.6)):s,D=dp*(.35+.65*Math.sqrt(Math.max(0,1-(2*t-1)**4)))*Math.min(1,w/.03);
      return [0,1,2].map(m=>f.p[m]+f.x[m]*c*w+f.z[m]*k*D);},
    color:(u,v)=>{const s=Math.sin(u*2*PI),c=Math.abs(Math.cos(u*2*PI));return mix3(o,i,s>0?sstep(rim[0],rim[1],c)*sstep(fade[0],fade[1],v)*sstep(fade[2],fade[3],v)*innerK:0);},bone:(x,y,z,u,v)=>W(v)});
}

// 面に貼る金ボタン
export const button=(B,at,r,bone,{color='#f3cc78',name='button',seg=12}={})=>B.lathe({name,inv:true,at:at.then(xf([0,0,0],[PI/2,0,0])),profile:[[0,r*.42],[r*.45,r*.42],[r*.58,r*.26],[r*.9,r*.36],[r,r*.12],[r*.9,-r*.2]],smooth:true,seg,color:(t)=>mix3(hex(color),hex('#a8701f'),Math.abs(t-.4)<.11?.6:0),mat:MAT.gold,bone});

// 葉っぱ1枚（薄い粒）。atのyが葉先
export const leaf3=(B,at,l,w,bone,color='#71854c',name='leaf')=>B.ball({name,at:at.then(xf([0,l*.5,0])),r:[w,l*.5,w*.22],seg:[6,5],color:(p)=>mix3(hex(color),hex('#b9c48a'),.5*sstep(w*.45,0,Math.abs(p[0]))),mat:[.8,0,.3,.2],bone});

// 五弁の白い花。atのzが花の正面
export function flower(B,at,r,bone,{petal='#fffaf0',core='#f0b53a',name='flower'}={}){
  for(let i=0;i<5;i++){const a=i*PI*.4;B.ball({name,at:at.then(xf([-Math.sin(a)*r*.56,Math.cos(a)*r*.56,0],[-.28,0,a])),r:[r*.47,r*.52,r*.15],seg:[6,4],color:(p)=>mix3(hex(petal),hex('#efd9b4'),sstep(-r*.05,-r*.5,p[1])*.8),mat:[.85,0,.35,0],bone});}
  B.ball({name,at:at.then(xf([0,0,r*.14])),r:[r*.22,r*.22,r*.15],seg:[7,4],color:core,mat:[.8,0,.5,0],bone});
}

// 横方向に閉じた布の裾の重み。widerは裾の始まりと終わりの高さ
export const skirtBones=(top,bot)=>(x,y,z)=>{const lo=sstep(top,bot,y),a=Math.atan2(x,z+.0001),c=Math.cos(a),s=Math.sin(a);return [['hips',1-lo+.0001],[c>0?'skF':'skB',lo*c*c],[s>0?'skL':'skR',lo*s*s]];};
