// ルーペ: フクロウの調べもの係。灰と白の羽、琥珀の大きな目、鼻にかけた丸めがね、深緑の肩かけ、わきに抱えた古地図の巻き物。
import {ell,cap,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,basis,norm,chain,V} from '../build.js';
import {mouth,snap} from '../face.js';
import {stitch,sprig,line,curve,rng} from '../paint.js';
import {basisAlong,comp} from '../parts.js';

const PI=Math.PI,WHITE=hex('#fbf6ec'),SILV=hex('#d6d0c6'),GREY=hex('#a49e97'),GREYD=hex('#767069'),INK=hex('#514c49'),AMBER=hex('#f2a02c'),AMBERD=hex('#8a4a14'),BEAK=hex('#e2ab55'),BEAKD=hex('#8d5c2c'),SHANK=hex('#d9a765'),
  GREEN='#3d6249',GREEND='#25432f',GOLD='#f3cc78',PAPER='#f0deb6',CORD='#a5362f';
const body=()=>makeField([
  ell([0,.460,.004],[.268,.285,.246],'breath',{k:0}),ell([0,.320,-.012],[.228,.165,.216],'hips',{k:.10}),ell([0,.670,-.004],[.220,.145,.188],'breath',{k:.10}),ell([0,.770,-.010],[.165,.085,.145],'chest',{k:.08}),
]);
// 首のない、横にひろい丸い頭。顔の面はすこし平ら
const headF=()=>makeField([
  ell([0,1.000,-.030],[.300,.222,.252],'head',{k:0}),...mir([ell([.140,.922,.018],[.192,.150,.205],'head',{k:.09}),ell([.118,1.000,.135],[.120,.118,.098],'head',{k:.07})]),ell([0,.880,.120],[.110,.060,.105],'head',{k:.05}),
]);
const EY=[.122,1.008],ER=.0685;
const faceFur=(x,y,z)=>z<0?.013:.0010+.0110*sstep(.085,.125,Math.hypot(Math.abs(x)-EY[0],y-EY[1]))*sstep(.05,.10,Math.hypot(x,(y-.925)));
// 顔の円盤（左右のまるい羽の面）のふち: 角度→表面の方向
const DC=[.118,.985];
// 肩かけ: [外の半径x, 半径z]と裾の高さ。前は胸もとで重なる
const shHem=(f)=>.560-.075*Math.pow(Math.max(0,Math.cos(f)),6)-.085*Math.pow(Math.max(0,-Math.cos(f)),3)+.010*Math.sin(f*2)**2;

export function build(){
  const H=headF(),B0=body(),eL=snap(H,EY[0],EY[1]),eR=[-eL[0],eL[1],eL[2]],mz=snap(H,0,.900)[2],bz=snap(H,0,.952)[2];
  const J={hips:{pos:[0,.38,0]},chest:{pos:[0,.57,0],parent:'hips'},breath:{pos:[0,.50,.02],parent:'chest'},head:{pos:[0,.790,-.012],parent:'chest'},mouth:{pos:[0,.908,mz],parent:'head'},lens:{pos:[0,1.000,bz+.055],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[eL[0],eL[1]+.092,eL[2]-.01],'head');J['ear'+s+'0']={pos:[s==='L'?.130:-.130,1.155,.105],parent:'head'};
    g('arm',s,[.208,.690,0],'chest');g('fore',s,[.325,.560,.010],'arm'+s);g('hand',s,[.415,.425,.030],'fore'+s);g('leg',s,[.106,.300,0],'hips');g('shin',s,[.112,.175,.022],'leg'+s);g('foot',s,[.118,.055,.0],'shin'+s);g('shawl',s,[.170,.70,0],'chest');}
  J.shawlB={pos:[0,.70,-.12],parent:'chest'};J.tail0={pos:[0,.330,-.190],parent:'hips'};J.note={pos:[-.262,.395,.120],parent:'hips'};
  const B=new Builder(J);B.rects={body:[0,0,.80,.27],head:[0,.28,.80,.27],shawl:[0,.56,1,.24],map:[0,.81,.42,.18],note:[.82,0,.16,.18]};

  // 頭。羽の模様と顔の円盤は絵で重ねる
  const disc=(x,y,z)=>sstep(.168,.140,Math.hypot(Math.abs(x)-DC[0],(y-DC[1])*1.0))*sstep(.02,.08,z);
  B.sdf({name:'head',field:H,h:.0270,mat:MAT.fur,furAt:faceFur,bone:'head',rect:'head',color:(x,y,z)=>{const b=mix3(GREY,GREYD,sstep(1.06,1.22,y)*.55+sstep(.02,-.24,z)*.35);return mix3(mix3(b,SILV,sstep(.98,.84,y)*.7),WHITE,Math.max(disc(x,y,z)*.92,sstep(.90,.83,y)*sstep(-.05,.1,z)));},
    uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return [Math.abs(a)/PI,(y-.77)/.46];}});
  const at=(x,y,l)=>{const h=H.hit([x*.55,y,.0],norm([x*.45,0,.25]));return V.add(h.p,h.n,l);};
  // 円盤のふちを縁どる短い羽
  for(const s of [1,-1])for(let i=0;i<19;i++){const a=lerp(-1.75,1.55,i/18),r=.160,x=DC[0]+Math.cos(a)*r,y=DC[1]+Math.sin(a)*r*1.02,h=H.hit([s*x*.5,.985,-.02],norm([s*x*.5,y-.985,Math.sqrt(Math.max(.004,.062-(x*.5)**2-(y-.985)**2))]));
    const o=norm([s*Math.cos(a),Math.sin(a),-.25]),n=h.n,Y=norm(V.sub(o,n.map(v=>v*V.dot(n,o)))),X=norm(V.cross(Y,n));B.ball({name:'rim',at:basis(V.add(h.p,n,.0015),X,Y,n),r:[.0205,.0330,.0085],seg:[7,5],color:(p)=>mix3(mix3(WHITE,SILV,.4),GREYD,sstep(-.006,.022,p[1])),mat:[.9,0,.6,.1],bone:'head'});}
  // 眉の羽: くちばしの上から外へはね上がる
  for(const s of [1,-1])for(const [k,x1,y1,z1,x2,y2,z2,r] of [[0,.172,1.186,.140,.316,1.268,.050,.030],[1,.182,1.160,.145,.336,1.205,.030,.026],[2,.150,1.202,.120,.262,1.302,.045,.025]]){const p0=at(s*.072,1.128,.004),P=[p0,[s*x1,y1,z1+.020],[s*(x1+x2)*.5,(y1+y2)*.5+.010,(z1+z2)*.5+.010],[s*x2,y2,z2]];
    B.tube({name:'brow',path:P,r:t=>r*Math.pow(Math.sin(PI*(.10+.90*t)),.75)*(t>.999?0:1)+.0004,flat:[1,.55],up:[0,.4,1],seg:13,sides:9,capk:.4,color:(t,a)=>mix3(mix3(WHITE,GREY,sstep(.25,.60,t)),INK,sstep(.62,.95,t)*.9+.10*Math.sin(a*2*PI*3)**2),mat:[.92,0,.6,.1],bone:t=>{const q=sstep(.28,.55,t);return [['head',1-q+.0001],['ear'+(s>0?'L':'R')+'0',q]];}});}
  // 大きな琥珀の目。まばたきで縮むと、後ろのまぶたが見える
  for(const s of [1,-1]){const L=s>0?'L':'R',p=s>0?eL:eR,h=H.hit([p[0],p[1],0],[0,0,1]),n=norm([h.n[0]*.62,h.n[1]*.25,h.n[2]]),T=onto(p,n);
    const cap3=(r,d,z,seg,o)=>B.ball({name:'eye',at:comp(T,xf([o.dx||0,0,z],[PI/2,0,0])),r:[r,d,r],seg,to:.5,...o});
    cap3(.0800,.0150,-.003,[22,4],{color:(q)=>mix3(hex('#6d655f'),hex('#a79f97'),sstep(.072,.080,Math.hypot(q[0],q[2]))),mat:[.8,0,.5,.1],bone:'head'});
    cap3(.0715,.0215,.000,[20,5],{color:(q)=>mix3(SILV,hex('#b9b1a7'),sstep(-.03,.05,q[2])),mat:[.85,0,.5,.1],bone:'head'});
    cap3(ER,.0285,.001,[24,10],{color:(q)=>{const r=Math.hypot(q[0],q[2])/ER,a=Math.atan2(q[0],q[2]);return mix3(mix3(hex('#ffcf6e'),AMBER,sstep(.66,.86,r)),AMBERD,sstep(.86,.98,r)*.9+.14*Math.pow(.5+.5*Math.sin(a*12),2)*sstep(.6,.75,r));},mat:MAT.gloss,bone:'eye'+L});
    cap3(.0405,.0095,.0228,[22,5],{dx:-s*.005,color:'#1a110e',mat:MAT.gloss,bone:'eye'+L});
    B.ball({name:'eye',at:T.then(xf([-s*.005-.016,.021,.0295],[-.40,-.30,0])),r:[.0145,.0160,.0050],seg:[9,6],color:'#ffffff',mat:MAT.wet,bone:'eye'+L});
    B.ball({name:'eye',at:T.then(xf([-s*.005+.017,-.023,.0290],[.35,.25,0])),r:[.0070,.0070,.0030],seg:[7,5],color:'#ffe9c4',mat:MAT.wet,bone:'eye'+L});
    // 上まぶた: 目の上のほうだけを覆う、几帳面そうな線
    {const R=.0725,D=.0330,ly=(x)=>.0480-.15*(x/R)**2*R;B.grid({name:'lid',at:T,nu:16,nv:4,thick:.005,full:false,fn:(u,v)=>{const x=(u*2-1)*R*.86,y1=Math.sqrt(Math.max(0,R*R-x*x)),y=lerp(Math.min(ly(x),y1-.002),y1,v),k=Math.sqrt(Math.max(0,1-(x*x+y*y)/(R*R)));return [x,y,.002+D*k];},color:(u,v)=>mix3(mix3(WHITE,GREY,.45),INK,sstep(.22,.0,v)*.85),edge:'#4a4340',mat:[.85,0,.5,.1],bone:'head'});}
    const w=.052;B.tube({name:'eye',at:T,path:[[-w,-.016,.013],[-w*.55,.010,.023],[0,.019,.026],[w*.55,.010,.023],[w,-.016,.013]],r:t=>.0038+.0040*Math.sin(PI*t),seg:12,sides:6,color:'#3a302c',mat:MAT.wet,bone:'arc'+L});
    const bp=H.hit([p[0],p[1]+.092,0],[0,0,1]),bt=onto(bp.p,bp.n,[0,1,0],.012);B.tube({name:'eye',at:bt,path:[[-s*.034,-.004,.002],[0,.006,.007],[s*.034,-.004,0]],r:t=>.0088*(1-.5*t),seg:8,sides:6,color:'#4d4744',mat:MAT.fur,bone:'brow'+L});}
  // くちばしと口もと
  B.sdf({name:'beak',h:.0078,prims:[ell([0,.962,bz+.004],[.0270,.0300,.0260],'head',{k:0}),cap([0,.950,bz+.016],[0,.916,bz+.026],.0205,.0085,'head',{k:.014})],mat:[.32,0,.10,0],color:(x,y,z)=>mix3(BEAK,BEAKD,sstep(.938,.912,y)*.8+sstep(.975,.990,y)*.35)});
  for(const s of [1,-1])B.ball({name:'beak',at:onto([s*.0125,.962,bz+.0275],[s*.5,.2,1]),r:[.0042,.0028,.002],seg:[6,4],color:'#7c4f28',mat:MAT.skin,bone:'head'});
  const seam=(x,y,l=.002)=>{const h=H.hit([x*.4,y,.03],norm([x*.6,0,.3]));return V.add(h.p,h.n,l);};
  for(const s of [1,-1]){const L=s>0?'L':'R',p=[];for(let i=0;i<=7;i++){const t=i/7;p.push(seam(s*(.012+.070*t),.921-.012*Math.sin(PI*Math.min(1,t*1.1)*.9)+.014*t*t,.003));}J['mc'+L]={pos:p[7],parent:'head'};
    B.tube({name:'mouth',path:p,r:t=>.0036*(1-.5*t),seg:11,sides:5,color:'#7a675a',mat:MAT.fur,bone:t=>[['mc'+L,t*t+.0001],['head',1-t*t]]});}
  mouth(B,H,{c:[0,.914,.2],w:.092,h:.066,round:.55,origin:[0,.914,.05],lift:.007,tongue:'#ec9a8a',inner:'#7a2f34'});

  // 鼻にのせた金の丸めがね
  {const b='lens',Q=[1,-1].map(s=>{const p=s>0?eL:eR,n=norm([s*.20,-.02,1]);return onto([p[0]+s*.002,p[1]-.020,p[2]+.030],n);});
    Q.forEach((T,i)=>{const s=i?-1:1;B.ring({name:'glasses',at:T,R:.0885,r:.0064,seg:34,sides:7,color:GOLD,mat:MAT.gold,bone:b});B.ring({name:'glasses',at:T.then(xf([0,0,.002])),R:.0815,r:.0026,seg:30,sides:4,color:'#8d5a2a',mat:MAT.gold,bone:b});
      const a=T([s*.0885,.012,0]),eh=H.hit([0,1.02,-.03],[s*1,0,-.10]),e=V.add(eh.p,eh.n,-.012);B.tube({name:'glasses',path:[a,[lerp(a[0],e[0],.5)+s*.040,lerp(a[1],e[1],.4),lerp(a[2],e[2],.5)+.012],[e[0]+s*.004,e[1],e[2]]],r:.0050,seg:8,sides:6,color:GOLD,mat:MAT.gold,bone:b});B.ball({name:'glasses',p:a,r:.0092,seg:[8,6],color:'#e3b25c',mat:MAT.gold,bone:b});});
    const l=Q[0]([-.0850,-.018,0]),r=Q[1]([.0850,-.018,0]);B.tube({name:'glasses',path:[l,[l[0]*.5,l[1]+.010,l[2]+.012],[0,l[1]+.013,l[2]+.015],[r[0]*.5,r[1]+.010,r[2]+.012],r],r:.0062,seg:12,sides:7,color:GOLD,mat:MAT.gold,bone:b});}

  // 体の羽、羽毛のもも、細いすね、三本のつめ先
  B.sdf({name:'body',field:B0,h:.0290,mat:MAT.fur,kappa:.04,rect:'body',hide:(x,y,z)=>y>.735,color:(x,y,z)=>mix3(GREYD,WHITE,sstep(-.10,.10,z)*.92+.08),uv:(x,y,z)=>{const a=Math.atan2(x,z);return [Math.abs(a)/PI,(y-.15)/.60];}});
  B.sdf({name:'thigh',h:.0225,prims:mir([ell([.104,.265,.0],[.102,.110,.108],'legL',{k:0}),cap([.108,.200,.014],[.113,.140,.018],.062,.040,'legL',{k:.04})]),mat:MAT.fur,fur:.012,color:(x,y,z)=>mix3(WHITE,SILV,sstep(.22,.12,y)*.8),hide:(x,y,z)=>B0.d(x,y,z)<-.03});
  for(const s of [1,-1]){const L=s>0?'L':'R',F='foot'+L,x=s*.118;B.sdf({name:'shank',h:.0135,prims:[cap([s*.112,.165,.020],[x,.060,.002],.027,.025,'shin'+L,{k:0}),ell([x,.052,.002],[.032,.028,.032],F,{k:.02})],mat:MAT.scale,color:(a,b)=>mix3(SHANK,hex('#a87840'),.45*Math.pow(.5+.5*Math.sin(b*330),3))});
    const T=[[-.052,.108],[.002,.132],[.056,.104]],pr=[ell([x,.036,.012],[.042,.033,.046],F,{k:0}),cap([x,.030,-.01],[x-s*.004,.022,-.072],.022,.016,F,{k:.02})];for(const [dx,dz] of T)pr.push(cap([x+s*dx*.35,.034,.030],[x+s*dx,.026,dz-.012],.024,.0215,F,{k:.014}),ell([x+s*dx,.027,dz],[.0235,.0235,.0255],F,{k:.010}));
    B.sdf({name:'foot',h:.0145,floor:.003,prims:pr,mat:MAT.scale,color:(a,b,c)=>mix3(SHANK,hex('#a87840'),sstep(.03,.0,b)*.5+.25*Math.pow(.5+.5*Math.sin(c*190),4))});
    for(const [dx,dz] of T)B.tube({name:'claw',path:[[x+s*dx,.034,dz+.012],[x+s*dx*1.03,.031,dz+.034],[x+s*dx*1.04,.012,dz+.045]],r:t=>.0112*Math.pow(1-t,.65)+.0004,seg:5,sides:7,capk:.3,color:t=>mix3(hex('#5a4a40'),hex('#2f2624'),t),mat:[.35,0,0,0],bone:F});}
  // 尾羽
  for(const [i,l] of [[-2,.190],[2,.190],[-1,.215],[1,.215],[0,.230]]){const at0=xf([i*.034,.345,-.205-.006*(2-Math.abs(i))],[.42,0,i*.15]);B.grid({name:'tail',at:at0,nu:5,nv:8,thick:.010,fn:(u,v)=>{const w=.040*Math.pow(Math.sin(PI*(.16+.80*v)),.55)*(v>.98?.35:1);return [(u-.5)*2*w,-l*v,-.010*Math.cos((u-.5)*3)-.012*v*v];},flip:false,color:(u,v)=>mix3(mix3(GREY,GREYD,Math.abs(u-.5)<.08?.9:.2),v>.90?WHITE:hex('#5e5854'),v>.90?.9:.8*sstep(.15,.5,Math.sin(v*17))),mat:[.9,0,.55,.1],bone:'tail0'});}

  // 肩かけ
  const surf=(f,y,l)=>{const v=[Math.sin(f),0,Math.cos(f)],h=B0.hit([0,y,0],v,.6);return [h.p[0]+v[0]*l,y,h.p[2]+v[2]*l];};
  const shb=(x,y,z)=>{const a=Math.atan2(x,z),s=Math.sin(a),c=Math.cos(a),k=sstep(.74,.60,y),S=s>0?'L':'R',q=s*s*k,b=Math.max(0,-c)**2*k;return [['chest',1-.80*q-.8*b+.0001],['arm'+S,q*.42],['shawl'+S,q*.38],['shawlB',b*.8]];};
  const SH=(th,v,l=0)=>{const f=Math.abs(th),y=lerp(shHem(th),.812,v),q=1-v,s2=Math.sin(th)**2,rx=lerp(.165,.424,Math.pow(q,.52)),rz=lerp(.140,.292-.012*Math.max(0,Math.cos(th)),Math.pow(q,.60)),w=.011*q*Math.sin(th*8+.5)+.004*q*Math.sin(th*15);return [Math.sin(th)*(rx+w+l),y,Math.cos(th)*(rz+w+l)];};
  B.grid({name:'shawl',nu:68,nv:9,thick:.012,rect:'shawl',fn:(u,v)=>{const th=(u-.5)*2*(PI+.16)+PI,q=1-v,p=SH(th,v,.012*sstep(.12,.0,u)*(.3+q));return p;},uv:(u,v)=>[u,v],color:(u,v)=>mix3(hex(GREEN),hex(GREEND),.45*Math.pow(.5+.5*Math.sin((u-.5)*2*(PI+.16)*8+.5+PI/2),2)*(1-v)+.30*sstep(.75,1,v)),edge:'#c9a65a',lining:'#1f3a29',mat:MAT.felt,bone:shb});
  {const r=rng(6),N=64;for(let i=0;i<N;i++){const th=(i+.5)/N*2*PI,p=SH(th,.012,.002),l=.034+r()*.010,n=[Math.sin(th),0,Math.cos(th)],dx=(r()-.5)*.012,W=shb(...p);B.tube({name:'fringe',path:[[p[0],p[1]+.004,p[2]],[p[0]+n[0]*.004+dx*.4,p[1]-l*.5,p[2]+n[2]*.004],[p[0]+n[0]*.002+dx,p[1]-l,p[2]+n[2]*.002]],r:t=>.0066-.0024*Math.sin(PI*Math.min(1,t*1.5))+.001*t,seg:2,sides:4,caps:false,color:t=>mix3(hex('#e6c67c'),hex('#a9843c'),t*.6),mat:MAT.linen,bone:()=>W});}}
  // 折り返した襟
  B.grid({name:'collar',nu:46,nv:4,thick:.011,fn:(u,v)=>{const th=(u-.5)*2*(PI-.10)+PI,f=Math.abs(th-PI)/PI,q=v,p=SH(th,lerp(1.0,.76-.14*sstep(.72,1,f),q),.004+.012*Math.sin(q*PI*.62)+.004*Math.sin(th*9)*q);return [p[0],p[1]+.012*Math.sin(q*PI),p[2]];},flip:true,color:(u,v)=>mix3(hex('#4b7357'),hex(GREEND),.35*(1-v)),edge:'#c9a65a',lining:GREEND,mat:MAT.felt,bone:'chest'});
  // 甲虫のブローチ
  {const p=SH(.02,.60,.034),T=onto([p[0],p[1],p[2]],[0,.30,1]);
    B.ring({name:'brooch',at:T,R:.0365,sy:1.12,r:.0052,seg:24,sides:6,color:GOLD,mat:MAT.gold,bone:'chest'});B.ball({name:'brooch',at:comp(T,xf([0,0,-.003],[PI/2,0,0])),r:[.0345,.0070,.0385],seg:[16,5],to:.5,color:'#f4e7c8',mat:MAT.pearl,bone:'chest'});
    B.ball({name:'brooch',at:T.then(xf([0,-.005,.004])),r:[.0165,.0215,.0115],seg:[14,8],color:(q)=>mix3(hex('#2f8f73'),hex('#1b4a40'),Math.abs(q[0])<.0016?1:.35*sstep(.0,-.02,q[1])),mat:MAT.gloss,bone:'chest'});B.ball({name:'brooch',at:T.then(xf([0,.0185,.0045])),r:[.0095,.0075,.0075],seg:[9,6],color:'#23473d',mat:MAT.gloss,bone:'chest'});
    for(const s of [1,-1]){for(const [y,a] of [[.006,.35],[-.005,0],[-.016,-.4]])B.tube({name:'brooch',at:T,path:[[s*.012,y,.004],[s*.023,y+Math.sin(a)*.010,.0065],[s*.027,y+Math.sin(a)*.018-.003,.003]],r:.0016,seg:4,sides:4,color:GOLD,mat:MAT.gold,bone:'chest'});B.tube({name:'brooch',at:T,path:[[s*.003,.024,.006],[s*.009,.031,.006]],r:.0013,seg:3,sides:4,color:GOLD,mat:MAT.gold,bone:'chest'});}}

  // ななめ掛けの革ひもと、腰の手帳
  {const P=[];for(let i=0;i<=10;i++){const t=i/10,f=lerp(.95,-1.05,t),y=lerp(.690,.400,t);P.push(surf(f,y,.015));}const Q=[];for(let i=0;i<=10;i++){const t=i/10,f=-1.05-t*(2*PI-2.0),y=lerp(.400,.690,t);Q.push(surf(f,y,.015));}
    for(const W of [P,Q])B.tube({name:'strap',path:W,r:.0125,flat:[.38,1],up:[0,0,1],seg:22,sides:7,color:'#80563a',mat:MAT.leather,bone:(t,p)=>[['breath',sstep(.36,.5,p[1])+.0001],['hips',1-sstep(.36,.5,p[1])]]});
    const q=surf(-1.05,.370,.040),n=norm([Math.sin(-1.05),-.12,Math.cos(-1.05)]),T=onto(q,n);J.note.pos=[q[0],q[1]+.05,q[2]];
    B.box({name:'note',at:T.then(xf([0,-.012,0])),size:[.112,.140,.034],round:.006,color:'#7a4a33',mat:MAT.leather,bone:'note',rect:'note'});B.box({name:'note',at:T.then(xf([.004,-.012,0])),size:[.108,.130,.024],round:.003,color:'#f3e4c4',mat:MAT.paper,bone:'note'});
    B.tube({name:'note',at:T,path:[[.062,-.066,.004],[.062,.066,.004]],r:t=>.0068*(t>.86?1-(t-.86)*5.5:1),seg:14,sides:7,color:t=>t>.93?hex('#3b302c'):t>.86?hex('#e9c998'):t<.08?hex('#d98a7a'):hex('#c9962f'),mat:MAT.wood,bone:'note'});
    B.tube({name:'note',at:T,path:[[-.030,.052,.004],[-.020,.092,-.012],[.020,.092,-.012],[.030,.052,.004]],r:.0062,flat:[.6,1],seg:10,sides:6,color:'#80563a',mat:MAT.leather,bone:'note'});B.ball({name:'note',at:T.then(xf([.040,-.012,.0185])),r:[.0085,.0085,.005],seg:[8,5],color:GOLD,mat:MAT.gold,bone:'note'});}

  B.bakeAO([H,B0],{strength:.8,tint:[.52,.47,.44]});const nA=B.count;
  // 翼の腕: 羽が輪になって重なり、先は三枚の指羽
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=J['arm'+L].pos,b=J['fore'+L].pos,c=J['hand'+L].pos,d=norm(V.sub(c,b)),e=norm(V.sub(b,a)),up='arm'+L,lo='fore'+L,ha='hand'+L;
    B.sdf({name:'wing',h:.0235,kappa:.035,prims:[ell(m([.180,.690,0]),[.080,.076,.080],[['chest',.5],[up,.5]],{k:0}),cap(a,b,.074,.074,up,{k:.04}),cap(b,V.add(c,d,-.02),.074,.056,lo,{k:.04}),cap(V.add(c,d,-.04),c,.054,.052,ha,{k:.02})],mat:MAT.fur,color:(x,y,z)=>mix3(GREY,GREYD,.35*Math.pow(.5+.5*Math.sin((x*s-y)*60),2)),hide:(x,y,z)=>B0.d(x,y,z)<-.03});
    const ringF=(o,dir,y,R,n,l,w,bone,ph,tone)=>{const A=basisAlong(o,dir);for(let i=0;i<n;i++){const t=(i+ph)/n*2*PI,F=comp(A,comp(xf([Math.sin(t)*R,y,Math.cos(t)*R],[0,t,0]),xf([0,0,0],[.20,0,0])));
      B.ball({name:'feather',at:F.then(xf([0,l*.5,0])),r:[w,l*.62,.0085],seg:[7,6],color:(p)=>{const v=p[1]/(l*.62);return mix3(mix3(tone,INK,.75*sstep(.15,.45,v)*sstep(.80,.55,v)),WHITE,sstep(.60,.82,v));},mat:[.9,0,.6,.1],bone});}};
    ringF(b,d,-.035,.070,9,.094,.034,lo,.7,mix3(GREY,WHITE,.2));ringF(b,d,.045,.062,8,.090,.031,lo,.2,mix3(GREY,WHITE,.35));
    const hp=V.add(c,d,.030),fg=(o,l,r)=>{const q=V.add(V.add(hp,d,.016),[0,0,o]),k=V.add(V.add(q,d,l),[0,.002,o*.45]);return [cap(q,k,r,r*.62,ha,{k:.009})];};
    B.sdf({name:'hand',h:.0165,prims:[cap(V.add(c,d,-.02),V.add(c,d,.015),.048,.048,ha,{k:0}),ell(hp,[.044,.044,.054],ha,{k:.025}),...fg(-.034,.064,.0225),...fg(0,.080,.0235),...fg(.034,.064,.0225),cap(V.add(hp,[-s*.026,.010,.030]),V.add(hp,[-s*.044,-.010,.052]),.0200,.0150,ha,{k:.012})],mat:MAT.fur,color:(x,y,z)=>{const q=V.dot(V.sub([x,y,z],hp),d);return mix3(mix3(SILV,GREYD,.7*sstep(.030,.050,q)*sstep(.082,.062,q)),WHITE,sstep(.070,.090,q));}});}
  B.bakeAO([H],{strength:.8,tint:[.52,.47,.44],from:nA});

  // 古地図の巻き物（propL）: 原点は中ほど、+yが上
  {const b='propL',R=.0400,HH=.200;B.grid({name:'scroll',closed:true,nu:26,nv:6,rect:'map',fn:(u,v)=>{const t=u*2*PI;return [Math.sin(t)*R,(v-.5)*2*HH,Math.cos(t)*R];},color:PAPER,mat:MAT.paper,bone:b});
    for(const s of [1,-1]){B.tube({name:'scroll',path:t=>{const a=t*2.3*2*PI,r=R*(1-.30*t);return [Math.sin(a)*r,s*(HH+.0005),Math.cos(a)*r];},r:.0032,seg:42,sides:4,color:'#c9aa74',mat:MAT.paper,bone:b});
      B.lathe({name:'scroll',at:xf([0,s*HH,0],[s>0?0:PI,0,0]),smooth:true,seg:14,profile:[[.0375,-.004],[.0365,-.003],[.0165,-.003]],color:'#dcc190',mat:MAT.paper,bone:b});
      B.lathe({name:'scroll',at:xf([0,s*HH,0],[s>0?0:PI,0,0]),smooth:true,seg:14,profile:[[.0150,-.010],[.0150,.010],[.0215,.016],[.0240,.030],[.0190,.043],[.0085,.050],[0,.051]],color:t=>mix3(hex('#6b412c'),hex('#a26a43'),.5+.5*Math.sin(t*9)),mat:MAT.wood,bone:b});B.ring({name:'scroll',p:[0,s*(HH+.012),0],rot:[PI/2,0,0],R:.0170,r:.0036,seg:14,sides:5,color:GOLD,mat:MAT.gold,bone:b});}
    // めくれた紙の端と、赤い組みひも
    B.grid({name:'scroll',nu:5,nv:8,thick:.004,fn:(u,v)=>{const a=.55+u*.62,r=R+.003+.016*u*u;return [Math.sin(a)*r,(v-.5)*2*HH*.985,Math.cos(a)*r];},color:(u,v)=>mix3(hex(PAPER),hex('#c9a76c'),.5*sstep(.6,1,u)),edge:'#c39f62',mat:MAT.paper,bone:b});
    for(const y of [.045,.058])B.ring({name:'scroll',p:[0,y,0],rot:[PI/2,0,0],R:.0465,r:.0044,seg:22,sides:5,color:CORD,mat:MAT.linen,bone:b});
    for(const s of [1,-1]){B.tube({name:'scroll',path:[[0,.052,.049],[s*.022,.066,.055],[s*.032,.046,.053],[s*.012,.044,.052],[0,.052,.049]],r:.0038,seg:12,sides:5,color:CORD,mat:MAT.linen,bone:b});B.tube({name:'scroll',path:[[0,.050,.050],[s*.012,.020,.054],[s*.016,-.014,.052]],r:t=>.0038+(t>.75?.0035:0),seg:8,sides:5,color:t=>hex(t>.75?'#c4524a':CORD),mat:MAT.linen,bone:b});}}
  // 仕事のときだけ出す虫めがね（propR、+yがレンズ）
  {const b='propR';B.lathe({name:'loupe',smooth:true,seg:12,profile:[[0,-.080],[.011,-.077],[.0145,-.060],[.0125,-.030],[.0145,.0],[.0120,.030],[.0085,.042]],color:t=>mix3(hex('#5f3826'),hex('#94603c'),.5+.5*Math.sin(t*7)),mat:MAT.wood,bone:b});B.lathe({name:'loupe',smooth:true,seg:12,profile:[[.0110,.036],[.0125,.044],[.0080,.056],[.0070,.076]],color:GOLD,mat:MAT.gold,bone:b});
    B.ring({name:'loupe',p:[0,.132,0],R:.0600,r:.0072,seg:32,sides:7,color:GOLD,mat:MAT.gold,bone:b});B.ring({name:'loupe',p:[0,.132,0],R:.0530,r:.0028,seg:28,sides:4,color:'#8d5a2a',mat:MAT.gold,bone:b});
    B.tube({name:'loupe',path:t=>{const a=lerp(1.75,2.75,t);return [Math.cos(a)*.040,.132+Math.sin(a)*.040,.001];},r:t=>.0042*Math.sin(PI*(.1+.8*t)),flat:[1,.4],seg:8,sides:5,color:'#ffffff',mat:MAT.wet,bone:b});}

  const spec={id:'loupe',height:1.27,seed:113,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.195,.905,.175,.050],cheekCol:'#f0a08c',breath:3.4,furContrast:1.1,breathAmp:.013,earLoose:.45,earK:[.55],kneeOut:.12,mcAmp:.018,skirtFollow:0,tailK:[.6],tailSway:.05,
    sway:[{bone:'shawlL',a:.3,c:.3,flap:-.25},{bone:'shawlR',a:.3,c:.3,flap:.25},{bone:'shawlB',a:-.5,c:.2},{bone:'note',a:.8,c:1.0}],
    base:{hRx:-.405,hRy:.060,hRz:.170,hRa:-1.26,hRb:.83,hRc:.0,eRx:-.8,eRy:-.7,eRz:-.3,hLx:.375,hLy:-.075,hLz:.215,hLa:-1.50,hLb:.10,hLc:-1.46,eLx:1,eLy:-.3,eLz:-.3,pLx:.300,pLy:.065,pLz:.288,pLa:-.10,pLb:.1,pLc:-.24,pRx:-.36,pRy:.05,pRz:.22,pRs:0,mo:.50,mc:.45,na:-.03,nc:.03},
    // 背すじをのばし、小またで左右にゆれながらきっちり歩く
    walk:{v0:.80,f0:1.55,stride:.22,duty:.60,lift:.040,sink:.002,bob:.008,sway:.022,roll:.115,twist:.05,arm:.03,armL:.1,armR:.8,lean:-.015,narrow:.80,toe:.20,heel:.20,toeLen:.12},
    sit:{seat:.22,y:-.095,z:-.02,fz:.20,fy:.085,toe:.35,lean:-.04,skirt:0,spread:1.1},
    sitPose(o,t,{C}){o[C.ta]+=.95;},
    thinkHand:null,
    moods:{joy:{hRy:.10,hRx:.02,hRa:.45,mo:.5,earLc:.30,earRc:-.30,hop:.8},happy:{earLc:.12,earRc:-.12,mo:.3},anger:{earLa:.35,earRa:.35,earLc:-.35,earRc:.35,hRy:-.05,hRx:.03,eye:-.20,browV:.6},sad:{earLc:-.75,earRc:.75,earLa:.2,earRa:.2,hRy:-.14,hRx:.05,eye:-.30},surprise:{eye:.16,earLa:-.25,earRa:-.25,earLc:.55,earRc:-.55,hRy:.07},think:{hRx:.235,hRy:.200,hRz:.040,hRa:-1.19,hRb:-.71,hRc:1.17,eRy:.2,eRz:.3,oL:0,earLc:.18,earRc:.10}},
    // めがねを直し、首をくるりと回して、頁の間違いを探すように見る
    idle(o,t,{C,pulse}){const u=t%12,p=pulse(u,3,3.7,5.2,5.9),q=pulse(u,7.4,8.0,9.6,10.3),e=pulse(t%5.1,2,2.06,2.10,2.26),to=(k,v)=>{o[C[k]]+=(v-o[C[k]])*p;};to('hRx',-.170);to('hRy',.300+.012*Math.sin(t*9)*p);to('hRz',.235);to('hRa',-2.45);to('hRb',.12);to('hRc',1.17);to('eRy',-.5);to('eRz',0);
      o[C.lens]+=.55*pulse(u,3.9,4.15,4.6,4.9);o[C.na]+=.09*p;o[C.mo]*=1-.8*Math.max(p,q);o[C.nb]+=.50*q-.12*p;o[C.nc]+=.16*q;o[C.gx]+=.4*q;o[C.earLc]+=.35*e;o[C.earRc]-=.20*e;},
    walkPose(o,p,k,{C}){const s=Math.sin(p*2);o[C.na]-=.05*k*s;o[C.pLc]+=.03*k*Math.sin(p);o[C.hRx]+=.03*k;o[C.hRy]-=.06*k;o[C.nc]-=.06*k*Math.cos(p-1.9);},
    talk(o,t,{C}){const a=Math.sin(t*1.6),q=.5+.5*a;o[C.hRx]+=.03*q;o[C.hRy]+=.04+.17*q;o[C.hRz]+=.03;o[C.hRa]+=.60*q;o[C.hRb]-=.15*q;o[C.hRc]-=.90*q;o[C.na]+=.04*Math.sin(t*3.2);o[C.nc]+=.05*Math.sin(t*.9);o[C.earLc]+=.10*a;o[C.earRc]-=.10*a;},
    // 職業: 巻き物の古地図を横にかかえ、虫めがねですみからすみまで見る。見つけると顔を上げてうなずく
    work(o,t,{C,pulse}){const u=t%9,w=pulse(t%18,.1,.9,17,17.8),l=pulse(u,6.4,6.9,8.0,8.6),m=1-l,x=.085*Math.sin(u*1.25)*m,to=(k,v)=>{o[C[k]]+=(v-o[C[k]])*w;};
      to('pLx',.065);to('pLy',-.035);to('pLz',.385);to('pLa',.18);to('pLb',-.35);to('pLc',-1.44);
      to('hLx',.225);to('hLy',-.045);to('hLz',.295);to('hLa',-1.27);to('hLb',-.32);to('hLc',-.84);to('eLy',-.6);to('eLz',0);
      to('hRx',-.150+x*.75);to('hRy',.030+.17*l);to('hRz',.300);to('hRa',-1.76-.5*l);to('hRb',.02);to('hRc',1.28);to('eRy',-.6);to('eRz',0);
      to('pRx',-.118+x*.80);to('pRy',.044+.18*l);to('pRz',.342);to('pRa',.74-.57*l);to('pRb',0);to('pRc',-.62+.45*l);o[C.pRs]=w;
      o[C.na]+=(.17*m-.05*l+.10*Math.max(0,Math.sin(t*7))*l)*w;o[C.nb]+=(-.05+x*1.9)*w;o[C.nc]+=.05*Math.sin(u*1.25)*w;o[C.gy]-=.7*w*m;o[C.ca]+=.05*w*m;o[C.lens]+=.35*w*m;o[C.mo]*=1-.85*w*m;o[C.earLc]+=.35*l*w;o[C.earRc]-=.35*l*w;},
  };
  return {spec,builder:B};
}

// うろこ状に重なる羽。下の段から描いて、上の段を重ねる。k=0は白い胸、1は灰色の背
function feathers(g,w,h,{n,rows,y0,dy,seed,k}){const r=rng(seed);for(let j=rows-1;j>=0;j--)for(let i=-1;i<=n;i++){const x=w*(i+(j%2)*.5)/n,y=h*(y0+j*dy),q=clamp(k(Math.abs(x/w*PI),y/h)),W=w/n*.60,H=h*dy*1.05,c=(a,b,e)=>`rgb(${Math.round(lerp(a[0],b[0],q)+e)},${Math.round(lerp(a[1],b[1],q)+e)},${Math.round(lerp(a[2],b[2],q)+e)})`,e=(r()-.5)*10;
  g.beginPath();g.moveTo(x-W,y-H*.7);g.bezierCurveTo(x-W,y+H*.35,x-W*.55,y+H*.95,x,y+H);g.bezierCurveTo(x+W*.55,y+H*.95,x+W,y+H*.35,x+W,y-H*.7);g.closePath();g.fillStyle=c([250,245,236],[158,151,144],e);g.fill();g.save();g.clip();
  const s=g.createLinearGradient(0,y-H*.4,0,y+H);s.addColorStop(0,`rgba(90,82,76,${.10+.28*q})`);s.addColorStop(.7,'rgba(90,82,76,0)');g.fillStyle=s;g.fillRect(x-W,y-H,W*2,H*2);
  if(q>.5){g.strokeStyle='rgba(240,234,224,.85)';g.lineWidth=9;g.beginPath();g.arc(x,y+H*.12,W*.98,.25*PI,.75*PI);g.stroke();}g.restore();
  g.fillStyle=q>.5?'rgba(84,77,72,.75)':'rgba(140,130,121,.80)';g.beginPath();g.moveTo(x,y-H*.10);g.quadraticCurveTo(x+W*.20,y+H*.45,x,y+H*.72);g.quadraticCurveTo(x-W*.20,y+H*.45,x,y-H*.10);g.fill();
  g.strokeStyle=q>.5?'rgba(104,96,90,.55)':'rgba(176,165,154,.65)';g.lineWidth=3;g.beginPath();g.moveTo(x-W,y);g.bezierCurveTo(x-W,y+H*.35,x-W*.55,y+H*.95,x,y+H);g.bezierCurveTo(x+W*.55,y+H*.95,x+W,y+H*.35,x+W,y);g.stroke();}}

const PAINT={
  // 羽の一枚一枚。横は0が正面、1が背中（左右は鏡なので、背中に絵の継ぎ目が出ない）。前は白地に灰のふち、横と後ろは灰地に白い先
  body(g,w,h){feathers(g,w,h,{n:13,rows:13,y0:.02,dy:.078,seed:3,k:(a)=>sstep(1.0,1.8,a)});},
  // 頭の後ろの羽。顔の円盤には細かな筋だけを引く
  head(g,w,h){const P=(a,y)=>[a/PI*w,(1-(y-.77)/.46)*h],r=rng(9),[cx,cy]=P(.47,1.005),[ex,ey]=P(.40,.975);
    g.save();g.beginPath();g.rect(0,0,w,h);g.moveTo(ex+w*.215,ey);g.ellipse(ex,ey,w*.215,h*.38,0,0,2*PI,true);g.clip('evenodd');feathers(g,w,h,{n:12,rows:12,y0:.0,dy:.090,seed:7,k:(a,y)=>sstep(.65,1.10,a)+sstep(.36,.22,y)*.9});g.restore();g.clearRect(0,h*.40,w*.20,h*.60);
    for(let i=0;i<56;i++){const a=i/56*2*PI,q1=h*(.235+r()*.045);g.strokeStyle=i%2?'rgba(168,158,148,.50)':'rgba(200,190,180,.60)';g.lineWidth=3+r()*2;g.beginPath();g.moveTo(cx+Math.cos(a)*h*.175*1.6,cy+Math.sin(a)*h*.175);g.lineTo(cx+Math.cos(a+.06)*q1*1.6,cy+Math.sin(a+.06)*q1);g.stroke();}},
  shawl(g,w,h){const o={fill:'#d9b45f',edge:'#8f6b28'},r=rng(5);g.strokeStyle='rgba(150,190,150,.13)';g.lineWidth=2;for(let i=0;i<900;i++){const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*8,y+8+r()*14);g.stroke();}
    stitch(g,[[0,h*.945],[w,h*.945]],{w:5,color:'#e3c274',dash:[15,9]});stitch(g,[[0,h*.60],[w,h*.60]],{w:4,color:'#e3c274',dash:[13,9]});
    // 裾をめぐる葉の刺繍。葉のあいだに小さな本と虫
    const n=12;for(let i=0;i<n;i++){const x=w*(i+.5)/n,s=w/n;sprig(g,[[x-s*.46,h*.80],[x-s*.22,h*.86],[x,h*.80],[x+s*.20,h*.74]],{l:s*.17,n:6,w:4,...o,grow:.1});const X=x+s*.36,Y=h*.79;
      if(i%2){g.fillStyle='#efe2c0';g.strokeStyle='#8f6b28';g.lineWidth=3;for(const q of [1,-1]){g.beginPath();g.moveTo(X,Y+h*.035);g.quadraticCurveTo(X+q*s*.06,Y+h*.012,X+q*s*.12,Y+h*.030);g.lineTo(X+q*s*.12,Y-h*.045);g.quadraticCurveTo(X+q*s*.06,Y-h*.062,X,Y-h*.040);g.closePath();g.fill();g.stroke();}}
      else{g.fillStyle='#7fb89a';g.strokeStyle='#e3c274';g.lineWidth=3;g.beginPath();g.ellipse(X,Y,s*.055,h*.045,0,0,7);g.fill();g.stroke();g.beginPath();g.moveTo(X,Y-h*.045);g.lineTo(X,Y+h*.045);g.stroke();for(const q of [1,-1])for(const k of [-1,0,1]){g.beginPath();g.moveTo(X+q*s*.05,Y+k*h*.02);g.lineTo(X+q*s*.10,Y+k*h*.034);g.stroke();}}}},
  // 島の古地図
  map(g,w,h){const r=rng(14),ink='rgba(112,74,44,.85)';for(let i=0;i<160;i++){g.fillStyle=r()<.5?'rgba(190,148,86,.10)':'rgba(255,248,226,.16)';g.beginPath();g.ellipse(r()*w,r()*h,20+r()*70,10+r()*40,r()*3,0,7);g.fill();}
    g.strokeStyle='#8a5b34';g.lineWidth=7;for(const y of [.05,.075,.925,.95]){g.beginPath();g.moveTo(0,h*y);g.lineTo(w,h*y);g.stroke();}
    for(const [x,y,s] of [[.18,.35,1],[.52,.62,1.15],[.82,.33,.95]]){g.fillStyle='rgba(150,170,112,.55)';g.strokeStyle=ink;g.lineWidth=6;g.beginPath();for(let i=0;i<=26;i++){const a=i/26*2*PI,q=s*(1+.20*Math.sin(a*3+x*9)+.10*Math.sin(a*5+y*20)),X=w*x+Math.cos(a)*q*w*.105,Y=h*y+Math.sin(a)*q*h*.125;i?g.lineTo(X,Y):g.moveTo(X,Y);}g.closePath();g.fill();g.stroke();for(const [a,b] of [[-.03,-.02],[.03,.02]]){g.beginPath();g.moveTo(w*(x+a-.022),h*(y+b+.03));g.lineTo(w*(x+a),h*(y+b-.035));g.lineTo(w*(x+a+.022),h*(y+b+.03));g.stroke();}}
    g.strokeStyle='#a5362f';g.lineWidth=6;g.setLineDash([16,12]);curve(g,[[w*.20,h*.40],[w*.34,h*.60],[w*.50,h*.58],[w*.68,h*.44],[w*.80,h*.36]]);g.setLineDash([]);g.beginPath();for(const q of [1,-1]){g.moveTo(w*(.80-.016),h*(.36-.022*q));g.lineTo(w*(.80+.016),h*(.36+.022*q));}g.stroke();
    g.strokeStyle='rgba(92,132,146,.7)';g.lineWidth=4;for(let i=0;i<34;i++){const x=w*r(),y=h*(.13+r()*.74);g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+9,y-9,x+18,y);g.quadraticCurveTo(x+27,y-9,x+36,y);g.stroke();}
    g.save();g.translate(w*.35,h*.24);g.strokeStyle=ink;g.fillStyle='#a5362f';g.lineWidth=4;for(let i=0;i<4;i++){g.rotate(PI/2);g.beginPath();g.moveTo(0,0);g.lineTo(8,-10);g.lineTo(0,-44);g.lineTo(-8,-10);g.closePath();i%2?g.fill():0;g.stroke();}g.restore();},
  note(g,w,h){const m=w*.10;stitch(g,[[m,m],[w-m,m],[w-m,h-m],[m,h-m],[m,m]],{w:4,color:'#d9a962',dash:[11,8]});g.strokeStyle='#e3b860';g.lineWidth=7;g.beginPath();g.arc(w*.47,h*.44,w*.17,0,7);g.stroke();g.lineWidth=11;g.beginPath();g.moveTo(w*.59,h*.545);g.lineTo(w*.74,h*.69);g.stroke();},
};
