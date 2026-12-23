// ポルカ: ハリネズミのパン屋。ビスケット色の太い針、赤い水玉の頭巾、麦の刺繍の白い前かけ、木べら。
import {ell,cap,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,basis,norm,chain,V} from '../build.js';
import {eyes,mouth,snap} from '../face.js';
import {stitch,line,leaf,curve,at,rng} from '../paint.js';
import {basisAlong,comp,button} from '../parts.js';

const PI=Math.PI,CREAM=hex('#fff2dd'),CREAMD=hex('#eccba2'),BIS=hex('#c98f55'),BISD=hex('#94603a'),TIP=hex('#ffe9c4'),PAW='#e2ad86',RED='#d2433c',REDD='#a82c2e',WHITE='#fff9ee',GOLD='#f3cc78',WOOD='#b87a48';
const body=()=>makeField([
  ell([0,.345,0],[.262,.225,.238],'breath',{k:0}),ell([0,.235,0],[.250,.150,.222],'hips',{k:.10}),ell([0,.490,-.005],[.205,.140,.172],'breath',{k:.10}),ell([0,.580,-.01],[.145,.070,.125],'chest',{k:.06}),
  ...mir([cap([.125,.200,.0],[.130,.080,.020],.108,.092,'legL',{k:.05}),cap([.130,.10,.015],[.134,.050,.028],.092,.080,'shinL',{k:.04})]),
],{floor:.02});
// 上を向いた小さな鼻先へすぼむ、まるい頭
const headF=()=>makeField([
  ell([0,.825,-.020],[.268,.212,.240],'head',{k:0}),...mir([ell([.135,.745,.022],[.160,.128,.182],'head',{k:.08})]),
  ell([0,.775,.175],[.118,.086,.105],'head',{k:.07}),ell([0,.796,.268],[.056,.048,.062],'head',{k:.055}),ell([0,.712,.140],[.080,.045,.080],'head',{k:.04}),
]);
const EY=[.112,.852],HC=[0,.825,-.020];
const faceFur=(x,y,z)=>z<-.02?0:.0012+.0135*sstep(.03,.07,Math.hypot(Math.abs(x)-EY[0],y-EY[1]))*sstep(.06,.14,Math.hypot(x*.9,(y-.775)*1.1));
// 頭巾の広がり: aは左右、bは前後の傾き
const dirK=(a,b)=>[Math.sin(a),Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b)],KA=1.17,kF=(a)=>.93-.30*(a/KA)**2,kB=(a)=>-.42+.62*(a/KA)**2;
// 前かけの型紙: [高さ, 半径x, 半径z]
const AP=[[.120,.352,.338],[.19,.336,.322],[.28,.312,.296],[.36,.292,.272],[.410,.280,.256],[.43,.276,.250]];
const apAt=(y)=>{let a=0,b=1;const c=chain(AP);for(let i=0;i<22;i++){const m=(a+b)/2;c(m)[0]<y?a=m:b=m;}return c(a);};
const TH=1.72;
// 鉢を抱える左手と、木べらを上から握る右手の向き
const HB=[-1.24,-.48,-.92],HS=[-2.09,.01,1.57];

export function build(){
  const H=headF(),B0=body(),eL=snap(H,EY[0],EY[1]),eR=[-eL[0],eL[1],eL[2]],mz=snap(H,0,.728)[2];
  const J={hips:{pos:[0,.26,0]},chest:{pos:[0,.46,0],parent:'hips'},breath:{pos:[0,.38,.01],parent:'chest'},head:{pos:[0,.600,-.01],parent:'chest'},mouth:{pos:[0,.745,mz],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[eL[0],eL[1]+.056,eL[2]],'head');g('ear',s+'0',[0,0,0],'head');J['ear'+s+'0'].pos=[s==='L'?.232:-.232,.895,.045];
    g('arm',s,[.200,.525,0],'chest');g('fore',s,[.312,.418,.010],'arm'+s);g('hand',s,[.408,.314,.025],'fore'+s);g('leg',s,[.124,.200,0],'hips');g('shin',s,[.130,.120,.028],'leg'+s);g('foot',s,[.136,.052,.012],'shin'+s);}
  for(const [n,p] of [['skF',[0,.40,.20]],['skB',[0,.40,-.18]],['skL',[.24,.40,0]],['skR',[-.24,.40,0]]])J[n]={pos:p,parent:'hips'};
  J.knot={pos:[-.095,1.010,.075],parent:'head'};
  const B=new Builder(J);B.rects={apron:[0,0,1,.30],ker:[0,.32,.62,.34],ging:[.64,.32,.36,.34],head:[0,.68,.50,.28],pocket:[.52,.68,.26,.24],bib:[.80,.68,.20,.20]};

  // 頭。顔だけがクリーム色で、後ろは針の地肌
  const faceM=(x,y,z)=>sstep(-.035,.030,z+.05*Math.sin(Math.atan2(y-.82,Math.abs(x))*5)*.3-.10*sstep(.86,1.02,y));
  B.sdf({name:'head',field:H,h:.026,mat:MAT.fur,furAt:faceFur,bone:'head',rect:'head',color:(x,y,z)=>{const c=mix3(CREAM,CREAMD,sstep(.76,.64,y)*.45+.55*Math.exp(-((Math.abs(x)-.0)**2*.5+(y-.93)**2)/.004));return mix3(BISD,c,faceM(x,y,z));},
    uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return Math.abs(a)>1.9?null:[a/3.8+.5,(y-.60)/.42];}});
  for(const s of [1,-1]){const b='ear'+(s>0?'L':'R')+'0';B.sdf({name:'ear',h:.0145,prims:[ell([s*.262,.922,.040],[.056,.058,.030],b,{k:0,rot:[0,s*.50,-s*.30]}),ell([s*.270,.922,.070],[.034,.037,.022],b,{sub:1,k:.014,rot:[0,s*.50,-s*.30]}),ell([s*.232,.892,.035],[.045,.040,.032],'head',{k:.025})],mat:MAT.fur,fur:.006,hide:(x,y,z)=>H.d(x,y,z)<-.02,
      color:(x,y,z)=>mix3(hex('#c08a58'),hex('#f3b49c'),sstep(.046,.026,Math.hypot(x-s*.272,y-.924))*sstep(.036,.054,z))});}
  // 鼻と口もと
  const nz=snap(H,0,.812);B.sdf({name:'nose',h:.0085,prims:[ell([0,nz[1]+.004,nz[2]+.004],[.036,.027,.024],'head',{k:0}),ell([0,nz[1]-.010,nz[2]+.006],[.018,.018,.018],'head',{k:.014})],col:'#5a352c',mat:[.30,0,.08,0]});
  B.ball({name:'nose',p:[-.010,nz[1]+.017,nz[2]+.022],r:[.009,.005,.004],seg:[7,4],color:'#f0d9d0',mat:MAT.wet,bone:'head'});
  const seam=(x,y,l=.002)=>{const h=H.hit([x*.4,y,.03],norm([x*.6,0,.3]));return V.add(h.p,h.n,l);};
  B.tube({name:'mouth',path:[0,1,2,3].map(i=>seam(0,.786-i*.0095,.001)),r:.0028,seg:5,sides:5,color:'#8d5a40',mat:MAT.fur,bone:'head'});
  for(const s of [1,-1]){const L=s>0?'L':'R',p=[];for(let i=0;i<=8;i++){const t=i/8;p.push(seam(s*.080*t,.757-.021*Math.sin(PI*Math.min(1,t*1.08)*.86)+.018*t*t,.003+.0035*t*t));}J['mc'+L]={pos:p[8],parent:'head'};
    B.tube({name:'mouth',path:p,r:t=>.0036*(1-.5*t),seg:12,sides:5,color:'#8d5a40',mat:MAT.fur,bone:t=>[['mc'+L,t*t+.0001],['head',1-t*t]]});}
  mouth(B,H,{c:[0,.750,.2],w:.112,h:.084,round:.55,origin:[0,.750,.05],lift:.008,tongue:'#f08f88',inner:'#82303a'});
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0245,.0385,.015],browC:'#a06a40',browUp:.056,browOut:.012,browW:.05});

  // 頭巾: 額から頭頂までを包む布。後ろの三角は針の上へ流れる
  const kp=(a,b,l)=>{const h=H.hit(HC,dirK(a,b),.6);return V.add(h.p,h.n,l);},ripple=(a,b)=>.0045*Math.sin(a*9+b*3)+.004*Math.sin(b*11-a*4);
  B.grid({name:'kerchief',nu:34,nv:11,thick:.009,full:false,rect:'ker',fn:(u,v)=>{const a=(u-.5)*2*KA,b=lerp(kF(a),kB(a),v);return kp(a,b,.017+.006*sstep(.10,0,v)+ripple(a,b)*sstep(0,.2,v));},uv:(u,v)=>[u,1-v],color:(u,v)=>mix3(hex(RED),hex(REDD),.35*(.5+.5*Math.sin(u*31+v*9))*sstep(.05,.3,v)),edge:'#e8685c',mat:MAT.linen,bone:'head'});
  B.tube({name:'kerchief',path:t=>{const a=(t-.5)*2*KA;return kp(a,kF(a)+.02,.019);},r:t=>.0125*(1-.35*Math.abs(2*t-1)**3),flat:[1,.75],seg:34,sides:7,color:t=>mix3(hex('#dc544a'),hex(REDD),.4*Math.pow(.5+.5*Math.sin(t*60),4)),mat:MAT.linen,bone:'head'});
  // 結び目と、ぴんと立つ二枚の布先
  {const K=J.knot.pos,F=basis(K,norm([.94,.22,.10]),norm([-.18,.90,.38]),norm([.02,-.38,.92]));
    B.sdf({name:'knot',h:.0115,prims:[ell(F([0,0,.004]),[.032,.028,.028],'knot',{k:0}),ell(F([0,-.018,-.006]),[.040,.020,.024],'knot',{k:.012}),cap(F([.004,.018,.030]),F([-.004,-.022,.032]),.003,.003,'knot',{sub:1,k:.010})],mat:MAT.linen,color:(x,y,z)=>mix3(hex(RED),hex(REDD),.35*Math.sin(x*120)**2)});
    for(const [r,l,w] of [[.62,.150,.050],[-.74,.135,.046]])B.grid({name:'knot',at:comp(F,xf([0,.010,0],[.10,0,-r])),nu:8,nv:9,thick:.008,rect:'ker',fn:(u,v)=>{const k=.30+.70*Math.sin(PI*Math.min(1,v*.74+.10)),q=v>.72?1-((v-.72)/.28)**1.6*.93:1,x=(u-.5)*2*w*k*q;return [x,.010+l*v,.020*Math.cos((u-.5)*5)*(1-v*.3)-.020*v*v];},uv:(u,v)=>[(r>0?.20:.60)+(u-.5)*.17,.50+(v-.5)*.42],color:(u,v)=>mix3(hex(RED),hex(REDD),.55*sstep(.35,0,v)),edge:'#e8685c',mat:MAT.linen,bone:'knot'});}
  // 頭巾の下からのぞく前髪
  {const pr=[];for(const [a,l,s] of [[-.34,.052,-.25],[-.17,.066,-.12],[.02,.060,.10],[.19,.050,.26]]){const p=kp(a,kF(a)+.02,.006),q=kp(a+s*.42,kF(a)+.02+l*4.2,.010);pr.push(cap(p,q,.019,.004,'head',{k:.008}));}
    B.sdf({name:'hair',h:.0115,prims:pr,mat:MAT.fur,color:(x,y,z)=>mix3(BIS,TIP,.45*sstep(.96,.90,y))});}

  // 針: 根元が濃く、先がクリーム色の太い円錐。後ろへ流れる
  const quill=(p,d,l,r,bone,bend=.018)=>{const m=V.add(V.add(p,d,l*.55),[0,-1,-.4],-bend*.5),e=V.add(V.add(p,d,l),[0,-1,-.3],bend*.5),k=.5+.5*Math.sin(p[0]*91+p[1]*57);
    B.tube({name:'quill',path:[V.add(p,d,-.012),m,e],r:t=>r*Math.pow(1-t,.72),seg:4,sides:5,caps:false,color:t=>mix3(mix3(BISD,BIS,sstep(0,.45,t)+.0),TIP,sstep(.52,.92,t)*(.80+.2*k)),mat:[.62,0,.35,.05],bone});};
  {const N=330,ga=PI*(3-Math.sqrt(5));for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),f=i*ga,d=[Math.sin(f)*r,y,Math.cos(f)*r],a=Math.asin(clamp(d[0],-1,1)),b=Math.atan2(d[2],d[1]);
      if(y<-.62||d[2]>.10-.12*sstep(-.1,-.6,y)||(Math.abs(a)<KA+.02&&b>kB(a)-.09&&b<1.6))continue;if(Math.hypot(Math.abs(d[0])-.86,y-.34)<.20&&d[2]>-.12)continue;
      const h=H.hit(HC,d,.6),v=norm([h.n[0]*1.0,h.n[1]*.80-.16,h.n[2]-.42]);quill(h.p,v,lerp(.118,.142,sstep(.1,-.7,d[2]))*(.92+.16*((i*37%11)/11)),.0290,'head');}}
  {let n=0;for(let j=0;j<8;j++){const y=.150+j*.056,m=j%2;for(let i=-7;i<=7;i++){const th=PI+(i+m*.5)*.232;if(Math.abs(th-PI)>lerp(1.52,1.02,sstep(.30,.50,y)))continue;const v=[Math.sin(th),0,Math.cos(th)],h=B0.hit([0,y,0],v,.6);if(h.t<.05||(Math.abs(y-.405)<.045&&Math.abs(th-PI)<.42))continue;
      quill(h.p,norm([h.n[0],h.n[1]*.6-.34,h.n[2]]),.112*(.92+.16*((n++*29%7)/7)),.0290,y>.46?()=>[['breath',.6],['chest',.4]]:y>.30?'breath':'hips');}}}

  // 体と足
  B.sdf({name:'body',field:B0,h:.0285,mat:MAT.fur,furAt:(x,y,z)=>z>.0||y<.14?.012:0,kappa:.04,hide:(x,y,z)=>y>.60||(y>.20&&z>.06),color:(x,y,z)=>mix3(BISD,mix3(CREAM,CREAMD,sstep(.25,.08,y)*.5),Math.max(sstep(-.03,.05,z),sstep(.16,.10,y)))});
  for(const s of [1,-1]){const L='foot'+(s>0?'L':'R'),x=s*.138,toes=[-1,0,1].map(i=>ell([x+i*.045+s*.006,.038,.122-Math.abs(i)*.014],[.030,.035,.044],L,{k:.010}));
    B.sdf({name:'foot',h:.018,floor:.003,prims:[ell([x,.046,.040],[.082,.046,.092],L,{k:0}),ell([x,.066,.008],[.074,.048,.066],L,{k:.03}),...toes],col:PAW,mat:MAT.fur,color:(a,b,c,n,q)=>mix3(q,hex('#a8704e'),sstep(.035,.0,b)*.5)});}
  B.sdf({name:'tail',h:.0165,prims:[ell([0,.150,-.262],[.040,.036,.044],'hips',{k:0})],col:'#e6c49c',mat:MAT.fur,fur:.010});

  // 格子のブラウス
  const surf=(f,y,l)=>{const v=[Math.sin(f),0,Math.cos(f)],h=B0.hit([0,y,0],v,.6);return [h.p[0]+v[0]*l,y,h.p[2]+v[2]*l];},bw=(x,y)=>[['breath',sstep(.60,.50,y)*sstep(.28,.38,y)+.001],['chest',sstep(.50,.60,y)],['hips',sstep(.38,.28,y)]];
  B.grid({name:'blouse',nu:36,nv:8,rect:'ging',fn:(u,v)=>surf((u-.5)*4.0,lerp(.400,.615,v),.013+.013*sstep(.53,.46,lerp(.400,.615,v))*sstep(0,.15,v)+.002*Math.sin(u*80)),uv:(u,v)=>[u,v*.80],color:'#f2a552',mat:MAT.linen,bone:bw});
  for(const s of [1,-1])B.grid({name:'collar',nu:14,nv:4,thick:.007,fn:(u,v)=>{const f=s*(.05+u*1.75),r=lerp(.118,.196,v*(1-.25*u)),sc=.006*Math.abs(Math.sin(u*PI*4))*v;return [Math.sin(f)*(r+sc),.632-.050*v-.012*v*v*(1-u),Math.cos(f)*(r+sc)*.92+.004];},flip:s>0,color:(u,v)=>mix3(hex(WHITE),hex('#e6cda8'),.7*sstep(.35,0,v)),edge:'#e2c79c',mat:MAT.linen,bone:'chest'});
  {const p=surf(0,.585,.036);B.lathe({name:'button',inv:true,at:onto(p,[0,.15,1]).then(xf([0,0,0],[PI/2,0,0])),profile:[[0,.012],[.010,.012],[.017,.007],[.018,-.004]],smooth:true,seg:12,color:RED,mat:MAT.gloss,bone:'chest'});}

  // 白い前かけ: 裾にひだ、麦の刺繍、パンのポケット
  const skb=(x,y,z)=>{const lo=sstep(.40,.16,y),a=Math.atan2(x,z+.0001),c=Math.max(0,Math.cos(a)),s=Math.sin(a);return [['breath',(1-lo)*.5+.0001],['hips',(1-lo)*.5],['skF',lo*c*c],[s>0?'skL':'skR',lo*s*s]];};
  const AS=(th,y,l=0)=>{const [,rx,rz]=apAt(y),lo=sstep(.38,.13,y),w=.010*lo*Math.sin(th*7+.6);return [Math.sin(th)*(rx+w+l),y,Math.cos(th)*(rz+w+l)];};
  B.grid({name:'apron',nu:54,nv:9,thick:.010,rect:'apron',fn:(u,v)=>{const th=(u-.5)*2*TH;return AS(th,lerp(.132+.030*sstep(1.1,TH,Math.abs(th)),.415,v));},uv:(u,v,p)=>[u,(p[1]-.13)/.29],color:(u,v)=>mix3(hex(WHITE),hex('#e4d2b4'),.35*Math.pow(.5+.5*Math.sin((u-.5)*2*TH*7+.6+PI),2)*(1-v)+.2*v),edge:'#efdcb8',lining:'#ead9bc',mat:MAT.linen,bone:skb});
  B.grid({name:'frill',nu:88,nv:2,thick:.006,full:false,fn:(u,v)=>{const th=(u-.5)*2*TH,k=1-v,p=AS(th,lerp(.098,.150,v)+.030*sstep(1.1,TH,Math.abs(th)),.004+.010*k),w=.0105*k*Math.sin(th*27);return [p[0]+Math.sin(th)*w,p[1]+.003*Math.sin(th*27+1),p[2]+Math.cos(th)*w];},color:(u,v)=>mix3(hex('#fffdf6'),hex('#dcc6a2'),.6*Math.pow(.5+.5*Math.sin((u-.5)*2*TH*27+PI),2)+.2*v),edge:'#f3e2c2',mat:MAT.linen,bone:skb});
  // 胸当てと、ふち飾りつきの肩ひも
  B.grid({name:'bib',nu:16,nv:7,thick:.010,rect:'bib',fn:(u,v)=>{const f=(u-.5)*2,w=lerp(.80,.64,v)-.0;return surf(f*w,lerp(.400,.545-.018*(1-Math.abs(f))**2,v),.029);},uv:(u,v)=>[u,v],color:(u,v)=>mix3(hex(WHITE),hex('#ead8ba'),.25*(1-v)),edge:'#efdcb8',mat:MAT.linen,bone:bw});
  for(const s of [1,-1]){const P=chain([surf(s*.60,.520,.036),surf(s*.66,.575,.036),[s*.142,.628,.060],[s*.150,.640,-.02],[s*.140,.600,-.115],surf(PI-s*.62,.520,.030)]);
    B.tube({name:'strap',path:P,r:.024,flat:[.30,1],up:[0,0,1],seg:18,sides:8,color:WHITE,mat:MAT.linen,bone:(t,p)=>bw(p[0],p[1])});
    B.grid({name:'frill',nu:40,nv:2,thick:.005,full:false,fn:(u,v)=>{const t=.05+u*.80,p=P(t),q=P(Math.min(1,t+.01)),d=norm(V.sub(q,p)),o=norm([s*1.0,.45,.05]),z=norm(V.cross(d,o)),e=.35+.65*Math.sin(PI*u),w=v*e*.052,r=.0085*v*Math.sin(u*2*PI*9);return [0,1,2].map(m=>p[m]+o[m]*(.016+w)+z[m]*r+(m===1?.004:0));},flip:s>0,color:(u,v)=>mix3(hex('#fffdf6'),hex('#dcc6a2'),.5*Math.pow(.5+.5*Math.sin(u*2*PI*9),2)+.3*(1-v)),edge:'#f3e2c2',mat:MAT.linen,bone:(x,y)=>bw(x,y)});
    button(B,onto(surf(s*.60,.528,.050),norm([s*.5,.1,1])),.0165,'breath');}
  // 帯と、背中の大きな蝶結び
  B.grid({name:'sash',nu:46,nv:2,closed:true,thick:.009,full:false,fn:(u,v)=>{const th=u*2*PI,y=lerp(.388,.428,v),b=sstep(1.2,2.2,Math.min(th,2*PI-th));return surf(th,y,lerp(.037,.038,b)+.004*Math.sin(v*PI));},color:(u,v)=>mix3(hex(RED),hex(REDD),.3*Math.abs(v-.5)*2),edge:'#e8685c',mat:MAT.linen,bone:'breath'});
  {const p=surf(PI,.410,.072),q=(x,y,z=0)=>V.add(p,[x,y,-z]),c=(a,b,ra,rb,o)=>cap(a,b,ra,rb,'breath',{k:.012,...o});
    B.sdf({name:'bow',h:.0145,prims:[...[1,-1].flatMap(s=>[c(q(s*.020,0,.004),q(s*.070,.014,.014),.018,.032),ell(q(s*.098,.024,.020),[.058,.054,.036],'breath',{k:.02,rot:[0,-s*.25,s*.35]}),c(q(s*.040,.006,.046),q(s*.112,.034,.064),.004,.009,{sub:1})]),ell(q(0,0,.012),[.030,.032,.028],'breath',{k:.006})],mat:MAT.linen,color:(x,y,z)=>mix3(hex(RED),hex(REDD),.45*Math.pow(.5+.5*Math.sin(x*70+y*50),2))});
    for(const s of [1,-1])B.grid({name:'bow',nu:5,nv:8,thick:.007,fn:(u,v)=>{const w=.020+.022*v,x=(u-.5)*2*w+s*(.010+.055*v);return q(x,-.012-.180*v+(v>.95?.018*(1-Math.abs(u-.5)*2):0),.034+.070*Math.sin(v*PI*.5)+.008*Math.sin(v*7+s));},flip:false,color:(u,v)=>mix3(hex(RED),hex(REDD),.4*(1-v)),edge:'#e8685c',mat:MAT.linen,bone:(x,y)=>[['breath',.3+.0001],['skB',.7]]});}
  // パンの絵のポケット
  {const th=.40,y=.285,n0=AS(th,y,.006),[,rx,rz]=apAt(y),n=norm([Math.sin(th)/rx,1.1,Math.cos(th)/rz]),T=onto(n0,n),W=skb(...n0);
    B.grid({name:'pocket',at:T,nu:12,nv:7,thick:.010,rect:'pocket',fn:(u,v)=>{const k=Math.abs(u-.5)*2;return [(u-.5)*.150*(1-.06*(1-v)),(v-.5)*.118+.026*Math.pow(k,4)*(1-v),.014-.052*(u-.5)**2+.006*v];},color:'#fff4de',edge:'#e9b48a',mat:MAT.linen,bone:()=>W});
    // さしてある麦の穂
    for(const [x,r,h] of [[-.036,.22,.075],[-.012,.02,.092],[.014,-.20,.070]]){const S=comp(T,xf([x,.050,.006],[0,0,r]));B.tube({name:'wheat',at:S,path:[[0,-.02,0],[0,h*.6,0]],r:.0035,seg:2,sides:5,color:'#d9a94c',mat:MAT.hair,bone:()=>W});
      for(let i=0;i<7;i++){const k=i===6?0:(i%2?1:-1);B.ball({name:'wheat',at:comp(S,xf([k*.0085,h*.5+i*.0088,.002],[0,0,-k*.45])),r:[.0068,.0125,.0065],seg:[6,5],color:(p)=>mix3(hex('#f0c25e'),hex('#c98a34'),sstep(.004,-.012,p[1])),mat:MAT.hair,bone:W});}}}

  // 腕: ふくらんだ格子の袖、赤い袖口、小さな手
  const occ=[H,B0];B.bakeAO(occ,{strength:.8,tint:[.60,.44,.36]});const nA=B.count;
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=J['arm'+L].pos,b=J['fore'+L].pos,c=J['hand'+L].pos,d=norm(V.sub(c,b)),e=norm(V.sub(b,a)),up='arm'+L,lo='fore'+L,ha='hand'+L,A=basisAlong(a,e);
    B.sdf({name:'sleeve',h:.022,kappa:.03,rect:'ging',prims:[ell(m([.188,.530,0]),[.076,.070,.074],[['chest',.5],[up,.5]],{k:0}),ell(V.add(a,e,.055),[.094,.090,.092],up,{k:.035})],uv:(x,y,z,n)=>[clamp(.5+z*1.9),clamp(.45+((x*s-.2)*.7-(y-.5)*.7)*1.6,.02,.98)],mat:[.95,0,.5,.35],color:(x,y,z)=>hex('#f2a552')});
    B.lathe({name:'cuff',at:A.then(xf([0,.092,0])),smooth:true,seg:20,profile:[[.056,-.012],[.070,-.006],[.074,.010],[.070,.026],[.056,.030]],color:(t)=>mix3(hex(RED),hex(REDD),t<.2||t>.8?.5:0),mat:MAT.linen,bone:up});
    B.sdf({name:'arm',h:.022,prims:[cap(V.add(b,e,-.03),b,.056,.058,up,{k:0}),cap(b,V.add(c,d,-.01),.057,.050,lo,{k:.03}),cap(V.add(c,d,-.02),c,.050,.052,ha,{k:.02})],mat:MAT.fur,fur:.009,color:()=>CREAM});
    const hp=V.add(c,d,.032);B.sdf({name:'hand',h:.018,prims:[cap(V.add(c,d,-.02),V.add(c,d,.015),.050,.054,ha,{k:0}),ell(hp,[.056,.054,.056],ha,{k:.03}),...[-1,0,1].map(i=>ell(V.add(V.add(hp,d,.034),[0,0,i*.029]),[.026,.026,.0225],ha,{k:.008})),ell(V.add(hp,[-s*.040,.004,.034]),[.0225,.026,.0225],ha,{k:.012})],mat:MAT.fur,color:(x,y,z)=>mix3(hex('#f7d9b6'),hex(PAW),.8*sstep(.02,.07,V.dot(V.sub([x,y,z],hp),d)))});}
  B.bakeAO([H],{strength:.8,tint:[.60,.44,.36],from:nA});

  // 木べら（propR）: 原点は握り、+yが先。中ほどに細い穴
  {const b='propR',woodC=(t,p)=>mix3(hex(WOOD),hex('#8f5830'),.40*Math.pow(.5+.5*Math.sin(p[0]*210+Math.sin(p[1]*26)*2),2));
    B.tube({name:'spatula',path:[[0,-.105,0],[0,-.02,0],[0,.10,0],[0,.165,.004]],r:t=>.0125+.0035*Math.pow(Math.abs(1-2*t),3)-.002*t,seg:9,sides:9,color:(t,a,p)=>woodC(t,p),mat:MAT.wood,bone:b});
    B.ring({name:'spatula',p:[0,-.085,0],rot:[PI/2,0,0],R:.0135,r:.0035,seg:12,sides:5,color:RED,mat:MAT.linen,bone:b});
    const oc=[0,.232,.006],R=(a)=>{const c=Math.cos(a),s=Math.sin(a);return [Math.sign(c)*Math.pow(Math.abs(c),.80)*.058*(1+.10*s),s*(s>0?.078:.088)];};
    B.grid({name:'spatula',nu:40,nv:5,closed:true,thick:.016,fn:(u,v)=>{const a=u*2*PI,[x,y]=R(a),q=1-v,hx=.0075*Math.cos(a),hy=.034*Math.sin(a);return [lerp(hx,x,q),oc[1]+lerp(hy,y,q),oc[2]+.008-.010*(x*q/.058)**2+.014*sstep(.0,.08,y*q)*.5];},flip:false,color:(u,v,p)=>woodC(0,p),edge:'#d29a64',lining:'#a96c3e',mat:MAT.wood,bone:b});}
  // 仕事のときだけ抱えるこね鉢と生地（propL、原点は鉢の底）
  {const b='propL';B.lathe({name:'bowl',smooth:true,seg:28,profile:[[0,.004],[.062,0],[.072,.006],[.106,.044],[.128,.092],[.134,.100],[.128,.108],[.118,.100]],color:(t)=>mix3(hex('#f6ecd9'),hex('#d9854f'),Math.abs(t-.62)<.10?.85:0),mat:[.30,0,.1,.05],bone:b});
    B.sdf({name:'dough',h:.019,prims:[ell([0,.088,0],[.112,.038,.112],b,{k:0}),ell([-.02,.112,.01],[.060,.030,.055],b,{k:.03}),ell([.045,.106,-.02],[.040,.026,.040],b,{k:.03})],mat:[.7,0,.3,0],color:(x,y,z)=>mix3(hex('#fbe6bd'),hex('#e8c48a'),.5*Math.sin(x*60+z*30)**2)});}

  const spec={id:'polka',height:1.17,seed:83,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.175,.755,.165,.060],cheekCol:'#ff9080',breath:2.6,furContrast:.9,breathAmp:.016,earLoose:.7,earK:[.6],kneeOut:.4,mcAmp:.015,skirtFollow:.55,tailSway:0,
    sway:[{bone:'knot',a:1.0,c:1.4}],
    base:{hRx:-.375,hRy:.155,hRz:.140,hRa:-.75,hRb:1.0,hRc:-1.05,eRx:-.8,eRy:-.75,eRz:-.25,hLx:.415,hLy:-.005,hLz:.090,hLa:-.55,hLb:-.55,hLc:.75,eLx:.6,eLy:-.7,eLz:-.4,pRx:-.392,pRy:.200,pRz:.158,pRa:.10,pRb:.10,pRc:.36,pLx:.02,pLy:-.09,pLz:.33,pLs:0,mo:.95,mc:.5,na:-.05,nc:.05},
    // 小さな足でせかせかと急ぐ
    walk:{v0:1.05,f0:2.35,stride:.21,duty:.46,dutyFast:.06,lift:.052,sink:.0,bob:.020,air:.006,sway:.014,roll:.075,twist:.12,arm:.045,armL:1.1,armR:.5,lean:.085,narrow:.85,toe:.35,heel:.16,toeLen:.11},
    sit:{seat:.10,y:-.055,z:-.02,fz:.195,fy:.085,toe:.65,lean:-.05,skirt:.45,spread:1.05},
    thinkHand:[.105,.150,.225,-2.47,-.2,-1.45,.8,-.7,.1],
    moods:{joy:{hLx:-.03,hLy:.22,hLa:-.2,hLc:.75,hRy:.06,pRy:.06,mo:.4,hop:1.2},happy:{hRy:.02,pRy:.02},anger:{hLx:-.05,hLy:-.09,hLz:-.03},sad:{hRx:.03,hRy:-.13,pRx:.03,pRy:-.13,pRc:.35,hLy:-.13,hLx:-.04},surprise:{hLy:.12,hLc:.5,hRy:.05,pRy:.05},think:{pRc:.12}},
    // じっとしていられず、木べらで拍子をとる
    idle(o,t,{C,pulse}){const b=Math.sin(t*2.6),p=pulse(t%6.3,2.4,2.7,4.2,4.6),k=pulse(t%4.7,1,1.06,1.10,1.25);o[C.pRc]+=.09*b;o[C.hRy]+=.010*b;o[C.pRy]+=.010*b;o[C.hy]+=.004*Math.abs(b);o[C.hLy]+=.012*Math.sin(t*1.3+1);o[C.nb]-=.22*p;o[C.gx]-=.4*p;o[C.nc]+=.05*p;o[C.earLa]-=.4*k;o[C.earLc]-=.2*k;},
    walkPose(o,p,k,{C}){o[C.pRc]+=.10*k*Math.sin(p*2);o[C.hLy]+=.03*k;o[C.hLx]-=.02*k;},
    talk(o,t,{C}){const a=Math.sin(t*2.4),q=.5+.5*Math.sin(t*1.7);o[C.pRc]+=.26*a;o[C.pRa]+=.10*Math.sin(t*1.7);o[C.hRy]+=.025*a;o[C.pRy]+=.025*a;o[C.hLy]+=.05+.12*q;o[C.hLx]-=.02*q;o[C.hLc]+=.45*q;o[C.hy]+=.008*Math.abs(a);},
    // 職業: こね鉢を抱えて木べらで力いっぱい混ぜ、ときどき持ち上げて生地を確かめる
    work(o,t,{C,pulse}){const u=t%7,w=pulse(t%14,.1,.7,13.2,13.8),l=pulse(u,4.6,5.1,6.1,6.6),m=1-l,x=.036*Math.sin(t*6.2)*m,z=.030*Math.cos(t*6.2)*m,to=(k,v)=>{o[C[k]]+=(v-o[C[k]])*w;};
      to('pLx',.045);to('pLy',-.085+.012*l);to('pLz',.385);to('pLa',.10-.10*l);to('pLc',-.05+.02*Math.sin(t*6.2)*m);o[C.pLs]=w*.92;
      to('hLx',.180);to('hLy',-.050);to('hLz',.270);to('hLa',HB[0]);to('hLb',HB[1]);to('hLc',HB[2]);to('eLx',.9);to('eLy',-.6);to('eLz',-.1);
      to('hRx',-.100+x);to('hRy',.140+.070*l);to('hRz',.240+z);to('hRa',HS[0]);to('hRb',HS[1]);to('hRc',HS[2]);to('eRy',-.35);
      to('pRx',-.070+x);to('pRy',.165+.070*l);to('pRz',.277+z);to('pRa',2.50-.35*l);to('pRb',0);to('pRc',-.46-.8*x);
      o[C.na]+=(.10-.06*l)*w;o[C.nb]+=.05*w+x*1.2;o[C.ca]+=.05*w;o[C.cb]+=x*1.6;o[C.gy]-=.6*w;o[C.hy]+=.006*Math.sin(t*12.4)*m*w;o[C.mo]*=1-.55*w*m;},
  };
  return {spec,builder:B};
}

const PAINT={
  apron(g,w,h){const X=(th)=>(th/(2*TH)+.5)*w,Y=(y)=>(1-(y-.13)/.29)*h,r=rng(7);
    g.strokeStyle='rgba(206,178,132,.16)';g.lineWidth=2;for(let i=0;i<500;i++){const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*5,y+8+r()*16);g.stroke();}
    g.strokeStyle='#d2433c';g.lineWidth=9;g.beginPath();g.moveTo(0,h*.905);g.lineTo(w,h*.905);g.stroke();stitch(g,[[0,h*.865],[w,h*.865]],{w:4,color:'#e6a24c',dash:[14,10]});
    // 裾をめぐる麦の穂
    for(let i=0;i<11;i++){const x=w*(i+.5)/11,s=i%2?1:-1,P=[[x-s*w*.030,h*.80],[x-s*w*.006,h*.68],[x+s*w*.014,h*.52]];g.strokeStyle='#b98534';g.lineWidth=5;curve(g,P);
      for(let k=0;k<9;k++){const [a,b,q]=at(P,.42+k*.068),z=k%2?1:-1;leaf(g,a,b,q+z*.62,h*.095,.40,{fill:'#e9b44c',edge:'#a36a24'});}const [a,b,q]=at(P,1);leaf(g,a,b,q,h*.10,.36,{fill:'#e9b44c',edge:'#a36a24'});leaf(g,x-s*w*.022,h*.765,-PI/2-s*.9,h*.12,.24,{fill:'#9db06a',edge:'#66803c'});}
    // 粉
    for(const [a,y,s] of [[-.55,.33,60],[.95,.26,70],[-1.1,.22,60],[.1,.20,50]])for(let i=0;i<120;i++){const q=r()*7,d=Math.pow(r(),1.6)*s;g.fillStyle=`rgba(236,214,176,${(.15+.4*r()*(1-d/s)).toFixed(2)})`;g.beginPath();g.ellipse(X(a)+Math.cos(q)*d,Y(y)+Math.sin(q)*d,2+r()*5,2+r()*4,0,0,7);g.fill();}},
  // 水玉の頭巾
  ker(g,w,h){const r=rng(5);g.strokeStyle='rgba(120,20,24,.10)';g.lineWidth=2;for(let i=0;i<400;i++){const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+14,y+(r()-.5)*4);g.stroke();}
    const nx=11,ny=7,R=w*.0245;for(let j=0;j<ny;j++)for(let i=-1;i<=nx;i++){const x=w*(i+.5+(j%2)*.5)/nx,y=h*(j+.5)/ny;g.fillStyle='#fff6e6';g.beginPath();g.ellipse(x+(r()-.5)*5,y+(r()-.5)*5,R*(.95+r()*.1),R*(.95+r()*.1),0,0,7);g.fill();}
    },
  ging(g,w,h){const n=14;for(let i=0;i<n;i++){g.fillStyle='rgba(255,246,224,.62)';g.fillRect(w*i/n,0,w*.5/n,h);}for(let i=0;i<n;i++){g.fillStyle='rgba(255,246,224,.55)';g.fillRect(0,h*i/n,w,h*.5/n);}},
  // ほおのうずまき（焼きたてのロールパン）
  head(g,w,h){const P=(a,y)=>[(a/3.8+.5)*w,(1-(y-.60)/.42)*h];for(const s of [1,-1]){for(const [k,c,lw] of [[0,'#e58f62',15],[1,'#f3b487',6]]){g.strokeStyle=c;g.lineWidth=lw;g.beginPath();for(let i=0;i<=34;i++){const t=i/34,a=-.6+t*8.4,q=.120*(1-t*.88),[x,y]=P(s*(.86+Math.cos(a)*q),.752+Math.sin(a)*q*.225);i?g.lineTo(x,y-k*2):g.moveTo(x,y-k*2);}g.stroke();}}},
  pocket(g,w,h){const m=w*.06;stitch(g,[[m,m*1.6],[m,h*.72],[w*.2,h*.90],[w*.8,h*.90],[w-m,h*.72],[w-m,m*1.6]],{w:6,color:'#d2433c',dash:[16,11]});stitch(g,[[m,m*1.4],[w-m,m*1.4]],{w:6,color:'#d2433c',dash:[16,11]});
    // 丸い田舎パン
    g.save();g.translate(w*.5,h*.54);g.fillStyle='#d68c46';g.strokeStyle='#8f5426';g.lineWidth=6;g.beginPath();g.ellipse(0,0,w*.27,h*.21,0,0,7);g.fill();g.stroke();g.fillStyle='rgba(255,226,170,.55)';g.beginPath();g.ellipse(-w*.05,-h*.06,w*.18,h*.10,-.2,0,7);g.fill();g.strokeStyle='#fff0cf';g.lineWidth=10;for(const x of [-.12,0,.12]){g.beginPath();g.moveTo(w*(x-.03),h*.10);g.quadraticCurveTo(w*(x+.03),0,w*(x+.02),-h*.12);g.stroke();}g.restore();},
  bib(g,w,h){const m=w*.05;stitch(g,[[m,h],[m*1.2,m*1.6],[w*.5,m*3.2],[w-m*1.2,m*1.6],[w-m,h]],{w:4,color:'#e6a24c',dash:[12,9]});g.save();g.translate(w*.5,h*.54);g.scale(.62,1.25);g.fillStyle='#d2433c';g.strokeStyle='#8f2426';g.lineWidth=3;g.beginPath();g.moveTo(0,h*.15);g.bezierCurveTo(-w*.24,-h*.02,-w*.13,-h*.20,0,-h*.07);g.bezierCurveTo(w*.13,-h*.20,w*.24,-h*.02,0,h*.15);g.fill();g.stroke();g.restore();},
};
