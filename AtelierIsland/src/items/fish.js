// 八つの魚。からだの作りかたは一つ、横から見た形・ひれ・もようは種類ごとに変える。頭は -x。
import * as THREE from 'three';
import {mat4, ball, extrude} from '../world/kit.js';
import {C, prof, round, loft, mix, step, place, lay, mul} from './shape.js';
const INK='#4a3a38';
/** 紡錘形のからだを1つ縫い、表面の点や、ひれの付け根を返す */
function sew(k, B, s) {
  const L=s.L, e=2e-3, up=prof(s.up), dn=prof(s.dn), wd=prof(s.wd), R=t=>round(t,s.nose??.06,s.end??.02), path=s.path??(t=>[(t-.5)*L,0]);
  const F=t=>{ const a=path(Math.max(0,t-e)), b=path(Math.min(1,t+e)), l=Math.hypot(b[0]-a[0],b[1]-a[1]), [x,y]=path(t); return {x,y,tx:(b[0]-a[0])/l,ty:(b[1]-a[1])/l}; };
  const U=t=>up(t)*R(t), D=t=>dn(t)*R(t), W=t=>wd(t)*R(t), P=(t,o)=>{ const f=F(t); return [f.x-f.ty*o,f.y+f.tx*o]; };
  k.put(loft({n:s.n??90,k:44,c:path,w:W,h:t=>[U(t),D(t)]}),s.m??'felt','#fff',B,{paint:(x,y,z,t,a)=>s.paint(t,Math.sin(a*Math.PI*2),x,z),ao:0,vary:.035});
  /** 表面。vは腹-1から背1、qは手前1か奥-1 */
  const at=(t,v,q=1,lift=0)=>{ const o=v>0?U(t)*v:D(t)*v, c=Math.sqrt(Math.max(0,1-v*v)), [x,y]=P(t,o), f=F(t), h=v>0?U(t):D(t), w=Math.max(.01,W(t)), g=(W(Math.min(1,t+.01))-W(Math.max(0,t-.01)))/(.02*L), n=[-g*c,v/h*w,c], nn=[n[0]*f.tx-n[1]*f.ty,n[0]*f.ty+n[1]*f.tx,q*Math.max(.05,n[2])], l=Math.hypot(...nn); return {p:[x+nn[0]/l*lift,y+nn[1]/l*lift,q*w*c+nn[2]/l*lift],n:nn}; };
  const dot=(t,v,r,c,{sy=r,sz=r*.35,m='felt',spin=0,sides=[1,-1]}={})=>{ for (const q of sides) { const a=at(t,v,q); k.put(ball(1,6),m,c,mul(B,place(a.p,a.n,r,sy,sz,spin*q)),{ao:0}); } };
  const line=(pts,c,r=.012,o={})=>{ for (const q of o.sides??[1,-1]) k.cord(pts.map(([t,v])=>at(t,v,q,r*.3).p),r,c,B,{m:'felt',...o}); };
  const seam=(pts,c,o={})=>{ for (const q of o.sides??[1,-1]) k.stitch(pts.map(([t,v])=>at(t,v,q,.006).p),c,B,o); };
  /** 背びれ・しりびれ。fは高さ、spikesがあれば先をとがらせる */
  const fin=(t0,t1,f,c,{bottom=false,lean=.5,spikes=0,rays=7,rc=null,th=.045,m='felt'}={})=>{ const g=prof(f), s=bottom?-1:1, edge=bottom?D:U, top=[], base=[], N=spikes?spikes*2:22; const tipAt=(u,k=1)=>{ const t=t0+(t1-t0)*u, h=g(u)*k, f=F(Math.min(1,t)), [x,y]=P(Math.min(1,t),s*(edge(t)*.9+h)); return [x+f.tx*lean*h,y+f.ty*lean*h]; };
    for (let i=0;i<=N;i++) { const u=i/N; top.push(tipAt(u,spikes&&i%2===0&&i<N?.74:1)); base.unshift(P(t0+(t1-t0)*u,s*edge(t0+(t1-t0)*u)*.8)); }
    k.put(extrude([...top,...base],th,.012),m,c,B,{ao:0}); if (rays) for (let i=1;i<=rays;i++) { const u=spikes?(i*2-1)/N:(i-.3)/(rays+.4), a=P(t0+(t1-t0)*u,s*edge(t0+(t1-t0)*u)*.92), b=tipAt(u,.88); if (u<1) for (const q of [1,-1]) k.cord([[...a,q*th*.52],[...b,q*th*.52]],.009,rc??mix(c,INK,.3).getStyle(),B,{n:3,k:5}); } };
  /** 尾びれ。fork 0=丸い、1=深いふたまた */
  const tail=(l,H,fork,c,{rays=4,rc=null,edge=null,th=.05,m='felt',low=1}={})=>{ const x=path(1)[0], y=path(1)[1], p=U(.96)*.9, S=new THREE.Shape(), Hd=H*low; S.moveTo(x-.1,y+p); S.quadraticCurveTo(x+l*.3,y+H*(fork>.2?.42:.7),x+l,y+H*(fork>.2?1:.62)); if (fork>.2) { S.quadraticCurveTo(x+l*(1.0-fork*.42),y+H*.42,x+l*(1-fork*.62),y); S.quadraticCurveTo(x+l*(1.0-fork*.42),y-Hd*.42,x+l,y-Hd); } else S.bezierCurveTo(x+l*(1.24-fork),y+H*.3,x+l*(1.24-fork),y-Hd*.3,x+l,y-Hd*.62); S.quadraticCurveTo(x+l*.3,y-Hd*(fork>.2?.42:.7),x-.1,y-p); S.closePath();
    k.put(extrude(S,th,.014,14),m,c,B,{ao:0,paint:edge?(X)=>mix(c,edge,step(x+l*.45,x+l*.95,X)):null}); for (let i=0;i<rays;i++) for (const d of [1,-1]) for (const q of [1,-1]) { const a=(i+.5)/rays, X=x+l*(fork>.2?.46+.38*a:.86), Y=(d>0?H:Hd)*(fork>.2?a*.8:a*.5); k.cord([[x+.02,y+d*p*.5*a,q*th*.5],[X,y+d*Y,q*th*.52]],.009,rc??mix(c,INK,.3).getStyle(),B,{n:4,k:5}); } };
  /** 胸びれ */
  const wing=(t,v,l,w,c,{down=.45,out=.5,tip=1.5,rays=3}={})=>{ for (const q of [1,-1]) { const a=at(t,v,q,.0), M=mul(B,lay(a.p,[1,-down,q*out],[.35,1,0])); k.petal(M,l,w,{th:.02,tip,a:c,b:mix(c,'#fff6e0',.35).getStyle()}); for (let i=0;i<rays;i++) { const o=(i-(rays-1)/2)/rays; for (const y of [.022,-.022]) k.cord([[l*.12,y,0],[l*.78,y,w*1.1*o]],.007,mix(c,INK,.3).getStyle(),M,{n:3,k:5}); } } };
  const gill=(t,c,{v0=-.72,v1=.7,bow=.035,r=.012}={})=>line(Array.from({length:9},(_,i)=>{ const v=v0+(v1-v0)*i/8; return [t+bow*(1-v*v)-bow,v]; }),c,r);
  const eye=(t,v,r,o={})=>{ for (const q of o.sides??[1,-1]) { const a=at(t,v,q,r*.05); k.eye(mul(B,place(a.p,[a.n[0]*.5,a.n[1]*.6+.05,a.n[2]])),r,o); } };
  const smile=(pts,c=INK,r=.014)=>line(pts,c,r);
  return {at,dot,line,seam,fin,tail,wing,gill,eye,smile,U,D,W,P,F};
}
/** 背・横・腹の三色を、ぼかしてつなぐ */
const tone=(back,side,belly,a=.3,b=-.35)=>{ const A=C(back),S=C(side),B=C(belly); return (t,v)=>v>0?S.clone().lerp(A,step(a-.28,a+.3,v)):S.clone().lerp(B,step(-b-.3,-b+.3,-v)); };
const swim=(roll=-.3,yaw=.3,y=0)=>mat4(0,y,0,0,yaw,roll);

export const FISH = {
  // いわし: 細い青銀のからだに、点の列
  'fish-sardine'(k) { const f=sew(k,swim(-.46,.3),{L:2.1,m:'satin',up:[[0,.13],[.16,.22],[.4,.26],[.7,.18],[.93,.07],[1,.065]],dn:[[0,.11],[.2,.24],[.42,.29],[.7,.195],[.93,.07],[1,.065]],wd:[[0,.09],[.2,.17],[.45,.185],[.8,.09],[1,.035]],paint:tone('#47789f','#a9c6d8','#f4f1e6',.32)});
    f.tail(.42,.38,.85,'#93b4cb'); f.fin(.44,.58,[[0,.02],[.25,.19],[1,.05]],'#9fbdd2',{rays:4}); f.fin(.72,.86,[[0,.07],[1,.02]],'#cfdde4',{bottom:true,rays:4}); f.wing(.27,-.5,.28,.075,'#c3d6e2'); f.gill(.235,'#5f8aa8',{r:.014});
    for (let i=0;i<7;i++) f.dot(.31+i*.082,.24,.036-.002*i,'#254a6b',{sz:.014}); f.eye(.115,.2,.072); f.smile([[.016,-.2],[.03,-.38],[.06,-.42],[.09,-.24]]); f.seam([[.3,-.62],[.5,-.66],[.75,-.6],[.92,-.4]],'#c9d3d6',{r:.009,len:.05,gap:.045}); },
  // あじ: 尾の近くの、かたいうろこの列
  'fish-horsemackerel'(k) { const f=sew(k,swim(-.36,.3),{L:1.95,m:'satin',up:[[0,.13],[.14,.25],[.36,.33],[.62,.25],[.88,.075],[1,.06]],dn:[[0,.12],[.18,.27],[.4,.34],[.62,.25],[.88,.075],[1,.06]],wd:[[0,.1],[.2,.2],[.42,.22],[.75,.11],[1,.045]],paint:tone('#5f8a76','#b9cbb0','#fbf1dc',.36)});
    f.tail(.46,.44,.9,'#d6c07a',{edge:'#b79a4e'}); f.fin(.3,.45,[[0,.1],[.25,.24],[1,.03]],'#a9c2ae',{spikes:4,rays:4}); f.fin(.48,.88,[[0,.16],[.25,.09],[1,.035]],'#a9c2ae',{rays:8}); f.fin(.52,.88,[[0,.14],[.25,.08],[1,.035]],'#c5cfae',{bottom:true,rays:8}); f.wing(.29,-.2,.42,.075,'#d9c98d',{down:.25}); f.gill(.245,'#527a68',{r:.014}); f.dot(.268,.38,.045,'#33443f',{sz:.016});
    f.line([[.29,.42],[.4,.38],[.5,.12]],'#d3b66a',.013); for (let i=0;i<14;i++) { const u=i/13, t=.49+u*.47; f.dot(t,.1-.1*u,.026+.004*Math.sin(u*3.1),i%2?'#e0bd62':'#cfa44a',{sy:.05+.034*Math.sin(Math.min(1,u*1.15)*3.1),sz:.026,m:'metal'}); } f.eye(.12,.26,.09); f.smile([[.016,-.18],[.035,-.36],[.07,-.42],[.1,-.25]]); },
  // はぜ: 大きな頭、上向きの目、丸い尾
  'fish-goby'(k) { const f=sew(k,swim(-.1,.42),{L:1.85,nose:.1,up:[[0,.2],[.14,.31],[.3,.27],[.6,.17],[.9,.1],[1,.09]],dn:[[0,.16],[.16,.25],[.34,.24],[.6,.17],[.9,.1],[1,.09]],wd:[[0,.2],[.16,.35],[.3,.27],[.6,.14],[1,.05]],paint:(t,v)=>{ const c=tone('#a98e63','#d6bf92','#f8edd4',.3)(t,v), s=Math.sin(t*31+Math.sin(v*4)*.7)*step(-.35,.1,v)*step(.22,.36,t); return c.lerp(C('#7a5f40'),clampPos(s)*.5); }});
    f.tail(.42,.36,0,'#dcc799',{rays:4,edge:'#bf9f70'}); f.fin(.34,.52,[[0,.1],[.3,.25],[1,.03]],'#d8c294',{spikes:5,rays:5}); f.fin(.56,.86,[[0,.12],[.3,.2],[1,.08]],'#d8c294',{rays:7}); f.fin(.58,.86,[[0,.08],[.3,.13],[1,.05]],'#d9c79c',{bottom:true,rays:6}); f.wing(.3,-.25,.36,.17,'#ecd9ae',{down:.35,out:.75,tip:1.9,rays:4}); f.gill(.27,'#8a6f48',{r:.015,bow:.05});
    for (const [t,v,r] of [[.4,-.05,.05],[.52,-.02,.055],[.64,0,.05],[.76,0,.045],[.88,0,.04]]) f.dot(t,v,r*1.25,'#76593a',{sy:r,sz:.014}); f.eye(.135,.74,.1); f.dot(.17,-.12,.055,'#e9a58c',{sy:.036,sz:.012}); f.smile([[.02,-.12],[.05,-.36],[.1,-.42],[.145,-.3]],'#6b4a38',.017); },
  // きす: すらりと長く、砂の色。とがった口
  'fish-whiting'(k) { const f=sew(k,swim(-.56,.26),{L:2.35,m:'satin',nose:.03,up:[[0,.05],[.1,.115],[.28,.175],[.55,.15],[.9,.062],[1,.055]],dn:[[0,.045],[.12,.12],[.32,.17],[.55,.14],[.9,.06],[1,.055]],wd:[[0,.05],[.14,.12],[.35,.15],[.7,.09],[1,.035]],paint:tone('#b59f7a','#e9dfcc','#fffefa',.42)});
    f.tail(.32,.25,.5,'#efe2c8',{edge:'#d6bd94'}); f.fin(.31,.46,[[0,.08],[.22,.22],[1,.03]],'#efe3cb',{spikes:5,rays:5}); f.fin(.49,.87,[[0,.13],[.2,.11],[1,.045]],'#efe3cb',{rays:9}); f.fin(.51,.87,[[0,.09],[1,.035]],'#f1e4ca',{bottom:true,rays:8}); f.wing(.255,-.25,.27,.06,'#f0ddb8',{down:.3}); f.gill(.215,'#c29a6c',{r:.012}); f.seam([[.25,.18],[.5,.16],[.95,.05]],'#dba48c',{r:.011,len:.055,gap:.05}); f.eye(.115,.3,.062); f.dot(.155,-.2,.034,'#f0b7a2',{sy:.022,sz:.009}); f.smile([[.011,-.3],[.022,-.45],[.045,-.48],[.066,-.28]]); },
  // かれい: ひらたい楕円。目は片側に二つ、頭は右
  'fish-flounder'(k) { const f=sew(k,mat4(0,0,0,-.22,Math.PI-.3,.16),{L:1.72,nose:.13,end:.03,up:[[0,.2],[.12,.36],[.42,.6],[.72,.44],[.93,.12],[1,.1]],dn:[[0,.16],[.14,.36],[.42,.58],[.72,.43],[.93,.12],[1,.1]],wd:[[0,.09],[.3,.13],[.7,.09],[1,.045]],paint:(t,v,x,z)=>z<0?tone('#a08360','#bfa07a','#a98b65',.75,-.75)(t,v):C('#f5ead6')});
    f.fin(.13,.93,[[0,.05],[.45,.2],[1,.07]],'#d9b585',{rays:17,lean:.25}); f.fin(.2,.93,[[0,.06],[.42,.2],[1,.07]],'#d9b585',{bottom:true,rays:16,lean:.25}); f.tail(.4,.34,0,'#d9b585',{rays:4}); const s=[-1]; f.line(Array.from({length:12},(_,i)=>{ const u=i/11; return [.24+u*.72,.05+.3*Math.exp(-(((u-.12)/.12)**2))]; }),'#6d5238',.012,{sides:s}); f.line([[.215,-.62],[.25,-.3],[.255,0],[.225,.3]],'#6d5238',.014,{sides:s});
    for (const [t,v,r,c] of [[.36,.5,.06,'#e9b266'],[.52,.62,.05,'#f1dcb2'],[.66,.45,.055,'#e9b266'],[.42,-.42,.055,'#f1dcb2'],[.56,-.6,.06,'#e9b266'],[.72,-.36,.045,'#f1dcb2'],[.8,.36,.036,'#e9b266'],[.36,-.72,.035,'#6d5238'],[.6,-.18,.045,'#6d5238'],[.47,.26,.045,'#6d5238'],[.74,.68,.03,'#6d5238']]) f.dot(t,v,r,c,{sz:.02,sides:s});
    for (const [t,v] of [[.125,.42],[.165,-.12]]) { f.dot(t,v,.115,'#bfa07a',{sz:.075,sides:s}); const a=f.at(t,v,-1,.05); k.eye(mul(mat4(0,0,0,-.22,Math.PI-.3,.16),place(a.p,[a.n[0]*.3,a.n[1]*.3,a.n[2]])),.075,{}); } f.line([[.012,-.2],[.035,-.44],[.07,-.56],[.105,-.5]],'#5b4030',.018,{sides:s}); },
  // すずき: 長く大きな銀。大きな口と、とげの背びれ
  'fish-seabass'(k) { const f=sew(k,swim(-.5,.28),{L:2.3,m:'satin',nose:.05,up:[[0,.09],[.14,.2],[.34,.3],[.6,.22],[.9,.095],[1,.085]],dn:[[0,.17],[.16,.255],[.36,.31],[.6,.22],[.9,.095],[1,.085]],wd:[[0,.09],[.2,.18],[.4,.2],[.75,.11],[1,.045]],paint:tone('#5b6468','#d5d8d5','#fffdf5',.42)});
    f.tail(.42,.38,.45,'#8b9697',{edge:'#5f6a6d'}); f.fin(.3,.54,[[0,.12],[.3,.33],[1,.05]],'#a9b2b3',{spikes:8,rays:8}); f.fin(.57,.8,[[0,.2],[.3,.17],[1,.05]],'#a9b2b3',{rays:7}); f.fin(.62,.8,[[0,.16],[.3,.15],[1,.04]],'#c6cdcb',{bottom:true,rays:5}); f.wing(.27,-.35,.28,.085,'#c6cdcb'); f.gill(.24,'#5d737e',{r:.015}); f.gill(.2,'#93a5ab',{r:.009,v0:-.55,v1:.45}); f.seam([[.27,.3],[.5,.24],[.97,.05]],'#878f90',{r:.011,len:.06,gap:.045});
    for (const [t,v] of [[.34,.62],[.42,.72],[.5,.6],[.58,.7],[.4,.46]]) f.dot(t,v,.022,'#33444c',{sz:.01}); f.eye(.12,.34,.07); f.smile([[.012,-.08],[.03,-.24],[.075,-.42],[.115,-.4],[.14,-.22]],'#4a4444',.02); f.line([[.02,-.42],[.06,-.66],[.11,-.74]],'#a9b2b3',.011); },
  // まだい: 高い背の赤いからだに、青い点
  'fish-seabream'(k) { const f=sew(k,swim(-.2,.32),{L:1.65,nose:.09,up:[[0,.16],[.1,.36],[.3,.54],[.55,.42],[.88,.11],[1,.1]],dn:[[0,.14],[.16,.34],[.4,.42],[.62,.32],[.88,.1],[1,.095]],wd:[[0,.12],[.22,.24],[.42,.25],[.75,.12],[1,.05]],paint:tone('#cf4f45','#ec8c7b','#fde3d3',.3)});
    f.tail(.5,.5,.8,'#dd6155',{edge:'#a93f44'}); f.fin(.24,.82,[[0,.1],[.25,.25],[.6,.18],[1,.06]],'#dd6155',{spikes:10,rays:10}); f.fin(.6,.83,[[0,.17],[1,.05]],'#e98474',{bottom:true,rays:5}); f.wing(.33,-.3,.5,.095,'#f3a493',{down:.3}); f.fin(.36,.5,[[0,.2],[.3,.17],[1,.02]],'#e98474',{bottom:true,rays:3,lean:.9}); f.gill(.28,'#b8413f',{r:.016});
    for (const [t,v] of [[.36,.55],[.44,.72],[.44,.36],[.52,.54],[.53,.2],[.6,.7],[.61,.38],[.69,.5],[.69,.12],[.77,.36],[.37,.2],[.61,.04],[.84,.15]]) f.dot(t,v,.027,'#3f9fd8',{sz:.02,m:'gloss'}); f.eye(.16,.32,.09); f.line([[.105,.6],[.15,.66],[.2,.62]],'#3f8fc4',.016); f.dot(.2,-.18,.05,'#f7b7a2',{sy:.034,sz:.012}); f.smile([[.018,-.2],[.04,-.36],[.08,-.4],[.12,-.24]],'#7a3032',.016); },
  // たちうお: 銀のリボン。尾びれがなく、糸のように細くおわる
  'fish-cutlassfish'(k) { const path=t=>[(t-.5)*2.5,.24*Math.sin(t*6.1+.25)*(.35+.65*t)*1.15-(t-.5)*.1], B=mat4(0,0,0,0,.18,-.62), f=sew(k,B,{L:2.9,n:120,m:'satin',nose:.02,end:.01,path,up:[[0,.035],[.1,.14],[.2,.185],[.5,.165],[.8,.08],[1,.008]],dn:[[0,.05],[.1,.13],[.2,.175],[.5,.16],[.8,.075],[1,.008]],wd:[[0,.03],[.12,.085],[.5,.075],[1,.01]],paint:tone('#9db1c0','#e6edf1','#ffffff',.55,-.7)});
    f.fin(.13,.93,[[0,.05],[.12,.12],[.6,.1],[1,.01]],'#c6d6e1',{rays:26,lean:.5,th:.034}); f.wing(.175,-.2,.17,.05,'#b9cbd8'); f.gill(.15,'#7590a5',{r:.012}); f.seam(Array.from({length:12},(_,i)=>[.19+i*.066,-.1]),'#7f9db4',{r:.011,len:.07,gap:.05}); f.eye(.085,.3,.062); f.smile([[.008,-.1],[.03,-.26],[.065,-.42],[.1,-.3]],'#4d5b66',.013); for (const t of [.018,.034,.05]) f.dot(t,-.34,.013,'#ffffff',{sy:.026,sz:.012,m:'gloss'}); },
};
const clampPos=v=>Math.max(0,v);
