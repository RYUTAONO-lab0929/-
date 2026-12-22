// プレイヤー: 島に来たばかりの小さな人。ベレー帽、絵具のついた上っ張り、斜めがけの革かばん。
import {ell,cap,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,basis,norm,chain,V} from '../build.js';
import {eyes,mouth,snap} from '../face.js';
import {stitch,stroke,rng,sprig,leaf} from '../paint.js';

const PI=Math.PI,SKIN='#ffe0c4',HAIR='#80543c',HAIRD='#583523',SMOCK='#fbf0dc',SMOCKD='#dcc3a0',NAVY='#5f7691',BOOT='#8a5a3e',GOLD='#f3cc78',LEA='#a5683f';
const headF=()=>makeField([ell([0,.905,0],[.192,.178,.180],'head',{k:0}),...mir([ell([.095,.850,.045],[.108,.092,.118],'head',{k:.07}),ell([.196,.885,-.005],[.026,.036,.022],'head',{k:.014})]),ell([0,.800,.06],[.075,.050,.085],'head',{k:.05}),ell([0,.880,.184],[.012,.010,.011],'head',{k:.014})]);
const EY=[.080,.915];
const torso=()=>makeField([ell([0,.60,0],[.132,.115,.112],'breath',{k:0}),ell([0,.44,0],[.150,.13,.130],'hips',{k:.09}),cap([0,.66,0],[0,.76,0],.060,.058,'chest',{k:.05})]);
const SM=[[.285,.262,.240],[.33,.246,.225],[.42,.212,.194],[.52,.176,.158],[.61,.156,.134],[.675,.132,.112],[.712,.090,.082]];

export function build(){
  const H=headF(),T0=torso(),eL=snap(H,EY[0],EY[1]),eR=[-eL[0],eL[1],eL[2]],mz=snap(H,0,.835)[2];
  const J={hips:{pos:[0,.42,0]},chest:{pos:[0,.55,0],parent:'hips'},breath:{pos:[0,.58,0],parent:'chest'},head:{pos:[0,.745,0],parent:'chest'},mouth:{pos:[0,.842,mz],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[eL[0]+.004,eL[1]+.050,eL[2]-.004],'head');
    g('arm',s,[.128,.655,0],'chest');g('fore',s,[.215,.550,.01],'arm'+s);g('hand',s,[.290,.440,.025],'fore'+s);g('leg',s,[.075,.38,0],'hips');g('shin',s,[.082,.215,.02],'leg'+s);g('foot',s,[.088,.075,.0],'shin'+s);}
  for(const [n,p] of [['skF',[0,.46,.08]],['skB',[0,.46,-.08]],['skL',[.11,.46,0]],['skR',[-.11,.46,0]]])J[n]={pos:p,parent:'hips'};
  J.earL0={pos:[.17,.93,-.05],parent:'head'};J.earR0={pos:[-.17,.93,-.05],parent:'head'};J.tail0={pos:[.215,.46,.02],parent:'hips'};
  const B=new Builder(J);B.rects={smock:[0,0,1,.40],head:[0,.42,.50,.28],bag:[.52,.42,.24,.24],book:[.78,.42,.2,.26]};

  // 顔
  B.sdf({name:'head',field:H,h:.0205,mat:MAT.skin,bone:'head',rect:'head',color:(x,y,z)=>mix3(mix3(hex(SKIN),hex('#f0b896'),sstep(.86,.76,y)*.35),hex('#ff9f8e'),.60*Math.exp(-((Math.abs(x)-.118)**2+(y-.862)**2)/.0017)*sstep(0,.08,z)),uv:(x,y,z)=>{const a=Math.atan2(x,z);return Math.abs(a)>1.7?null:[a/3.4+.5,(y-.75)/.32];}});
  const seam=(x,y,l)=>{const h=H.hit([x*.4,y,.03],norm([x*.6,0,.25]));return V.add(h.p,h.n,l);};
  for(const s of [1,-1]){const L=s>0?'L':'R',p=[];for(let i=0;i<=7;i++){const t=i/7;p.push(seam(s*.046*t,.843+.010*t*t,.0015));}J['mc'+L]={pos:p[7],parent:'head'};B.tube({name:'mouth',path:p,r:t=>.0034*(1-.5*t),seg:10,sides:5,color:'#8a4a3c',mat:MAT.skin,bone:t=>[['mc'+L,t*t+.0001],['head',1-t*t]]});}
  mouth(B,H,{c:[0,.842,.2],w:.078,h:.062,origin:[0,.842,.04],lift:.004,tongue:'#f08f8c',inner:'#8a3038'});
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0220,.0365,.013],color:'#2a1812',browC:'#6e452f',browUp:.050,browOut:.024,browW:.052});

  // 髪: 内巻きのおかっぱ。前髪は横へ流す
  const hair=[ell([0,.935,-.030],[.206,.190,.196],'head',{k:0}),...mir([ell([.172,.855,-.02],[.062,.110,.085],'earL0',{k:.05}),ell([.150,.785,.005],[.060,.050,.065],'earL0',{k:.045})]),ell([0,.80,-.125],[.150,.085,.085],'head',{k:.06}),
    ell([0,.845,.155],[.128,.108,.13],'head',{sub:1,k:.030}),ell([0,.90,.17],[.112,.062,.10],'head',{sub:1,k:.03})];
  const L=(x0,x1,y1,r)=>{const q=H.hit([0,.90,0],[x1,y1-.90,.18]).p,m=H.hit([0,.90,0],[(x0+x1)*.5,.13,.16]).p;return cap(V.add(m,[0,.012,.008]),V.add(q,[0,0,.008]),r,r*.32,'head',{k:.010});};
  hair.push(L(.10,.02,.955,.027),L(.07,-.045,.958,.027),L(.02,-.095,.950,.028),L(-.04,-.140,.930,.026),L(.12,.085,.962,.024),L(.14,.150,.930,.026));
  B.sdf({name:'hair',h:.0195,prims:hair,hide:(x,y,z)=>H.d(x,y,z)<-.02||y>1.05,mat:[.55,0,.6,0],color:(x,y,z)=>{const a=Math.atan2(x,z)*16+y*6;return mix3(hex(HAIR),hex(HAIRD),.55*Math.pow(.5+.5*Math.sin(a+Math.sin(y*40)*.5),3)+.25*sstep(.95,.78,y));}});
  // ベレー帽（色はopts.color）
  B.sdf({name:'beret',h:.0205,prims:[ell([-.018,1.056,-.028],[.234,.068,.216],'head',{k:0,rot:[-.10,0,.10]}),ell([-.060,1.092,-.035],[.165,.060,.155],'head',{k:.05,rot:[-.10,0,.16]}),cap([-.045,1.130,-.035],[-.050,1.158,-.032],.017,.016,'head',{k:.022}),ell([0,.985,-.018],[.17,.06,.16],'head',{sub:1,k:.02})],mat:MAT.felt,tint:1,color:(x,y,z)=>mix3([1,1,1],[.62,.58,.62],sstep(1.045,1.005,y))});
  B.grid({name:'beret',nu:34,nv:3,closed:true,fn:(u,v)=>{const t=u*2*PI,r=1+.02*Math.sin(v*PI)-.10*v*v,x=Math.sin(t)*.207*r,z=Math.cos(t)*.200*r-.022;return [x-.004,1.004+.052*v+x*.10-(z+.02)*.10*-1*.6,z];},tint:1,color:'#b9b4bd',mat:MAT.felt,bone:'head'});

  // ズボンと長靴
  B.sdf({name:'legs',h:.021,prims:[ell([0,.42,0],[.14,.10,.12],'hips',{k:.03}),...mir([cap([.075,.38,0],[.082,.20,.02],.078,.066,'legL',{k:.03}),cap([.082,.20,.02],[.085,.135,.01],.066,.068,'shinL',{k:.02})])],col:NAVY,mat:MAT.felt,hide:(x,y,z)=>y>.42});
  for(const s of [1,-1]){const F='foot'+(s>0?'L':'R'),x=s*.090;B.sdf({name:'boot',h:.0165,floor:.004,prims:[ell([x,.050,.045],[.062,.050,.092],F,{k:0}),ell([x,.062,.075],[.058,.044,.060],F,{k:.03}),cap([x,.07,.0],[x-s*.003,.125,.004],.054,.058,[[F,.6],['shin'+(s>0?'L':'R'),.4]],{k:.03})],mat:MAT.leather,color:(a,b,c)=>mix3(hex(BOOT),hex('#4e3022'),sstep(.030,.018,b)*.9)});
    B.lathe({name:'boot',p:[x-s*.003,.120,.004],smooth:true,seg:18,profile:[[.060,-.006],[.076,.0],[.079,.014],[.074,.027],[.060,.026]],color:'#e9cfa6',mat:MAT.linen,bone:'shin'+(s>0?'L':'R')});
    B.tube({name:'boot',path:[[x-.030,.092,.066],[x,.100,.078],[x+.030,.092,.066]],r:.0045,seg:6,sides:5,color:'#f1dcb4',mat:MAT.linen,bone:F});}

  // 上っ張り
  const skb=(x,y,z)=>{const up=sstep(.54,.62,y),lo=sstep(.50,.30,y),h=Math.max(0,1-up-lo),a=Math.atan2(x,z+.0001),c=Math.cos(a),s=Math.sin(a);if(up>0)return [['breath',up*sstep(.71,.64,y)+.0001],['chest',up*sstep(.64,.71,y)],['hips',h]];return [['hips',h+.0001],[c>0?'skF':'skB',lo*c*c],[s>0?'skL':'skR',lo*s*s]];};
  const SP=(u,v,l=0)=>{const [y,rx,rz]=chain(SM)(v),th=u*2*PI,lo=sstep(.60,.28,y),w=.011*lo*(Math.sin(th*8+.5)+.4*Math.sin(th*13));return [Math.sin(th)*(rx+w+l),y+.008*lo*Math.sin(th*8+1.6),Math.cos(th)*(rz+w+l)];};
  B.grid({name:'smock',nu:72,nv:16,closed:true,thick:.010,rect:'smock',fn:(u,v)=>SP(u,v),uv:(u,v)=>[(u+.5)%1===0?.999:((u+.5)%1),v],color:(u,v)=>mix3(hex(SMOCK),hex(SMOCKD),.5*Math.pow(.5+.5*Math.cos(u*2*PI*8+.5+PI),2)*(1-v)),edge:'#e6cfa8',lining:SMOCKD,mat:MAT.linen,bone:skb});
  // 丸襟とスカーフ（帽子と同じ色）
  for(const s of [1,-1])B.grid({name:'collar',nu:14,nv:4,thick:.008,fn:(u,v)=>{const f=s*(.09+u*2.6),r=lerp(.074,.150,v)*(1-.12*sstep(.75,1,u)*v);return [Math.sin(f)*r,.728-.034*v-.026*v*v+.004*Math.sin(v*PI),Math.cos(f)*r*.94];},flip:s>0,color:'#fffdf4',edge:'#cfae7c',mat:MAT.linen,bone:'chest'});
  B.sdf({name:'scarf',h:.0135,tint:1,prims:[ell([0,.700,.128],[.022,.022,.018],'chest',{k:0}),cap([.012,.702,.122],[.062,.716,.120],.014,.027,'chest',{k:.010}),cap([-.012,.702,.122],[-.062,.716,.120],.014,.027,'chest',{k:.010}),cap([.008,.69,.130],[.034,.622,.150],.012,.021,'chest',{k:.010}),cap([-.008,.69,.130],[-.028,.630,.150],.012,.020,'chest',{k:.010})],mat:MAT.velvet,color:(x,y,z)=>mix3([1,1,1],[.68,.62,.66],.5+.5*Math.sin(x*170))});
  for(const y of [.575,.505,.430]){const v=vAt(y),p=SP(0,v,.004);B.ball({name:'button',at:onto(p,[0,.12,1]),r:[.0125,.0125,.007],seg:[10,6],color:'#a4683e',mat:MAT.wood,bone:skb(p[0],p[1],p[2])[0][0]==='breath'?'breath':'hips'});}
  // 大きな前ポケットと鉛筆
  for(const s of [1,-1]){const u=(s*.62/(2*PI)+1)%1,p=SP(u,vAt(.40),.002),n=norm([Math.sin(s*.62),.30,Math.cos(s*.62)]),T=onto(p,n),bb=()=>skb(p[0],p[1],p[2]);B.grid({name:'pocket',at:T,nu:8,nv:5,thick:.009,fn:(u,v)=>{const x=(u-.5)*.105;return [x,-.048+v*.090+.016*Math.pow(Math.abs(u-.5)*2,4)*(1-v),.014-.05*(u-.5)**2+.005*v];},color:(u,v)=>v>.88?hex('#ead2aa'):hex('#f7e8cd'),edge:'#dcc296',mat:MAT.linen,bone:bb});
    if(s<0)for(const [x,h,r,c] of [[-.018,.085,.10,'#8fb7c9'],[.012,.095,-.08,'#eb8f78']]){const S=T.then(xf([x,.020,.006],[0,0,r]));B.tube({name:'pocket',at:S,path:[[0,-.02,0],[0,h*.62,0]],r:.0068,seg:2,sides:7,color:c,mat:MAT.wood,bone:bb});B.tube({name:'pocket',at:S,path:[[0,h*.62,0],[0,h*.84,0]],r:t=>.0065*(1-.8*t),seg:3,sides:7,color:t=>t>.6?hex(c):hex('#f0d3a4'),mat:MAT.wood,bone:bb});}}

  // かばんと斜めのひも
  {const path=chain([[.205,.455,.075],[.150,.555,.125],[.055,.640,.142],[-.045,.705,.112],[-.105,.735,.02],[-.075,.690,-.095],[.045,.600,-.138],[.150,.520,-.120],[.205,.455,-.045]]);
    B.tube({name:'strap',path,r:.0135,flat:[.35,1],up:[0,.4,1],seg:40,sides:7,caps:false,color:LEA,mat:MAT.leather,bone:(t,p)=>[['chest',sstep(.52,.64,p[1])+.0001],['hips',1-sstep(.52,.64,p[1])]]});
    const T=xf([.268,.365,-.005],[0,1.18,0]).then(xf([0,0,0],[-.05,0,0]));B.box({name:'bag',at:T,size:[.165,.125,.062],round:.022,color:LEA,mat:MAT.leather,bone:'tail0'});
    B.grid({name:'bag',at:T,nu:12,nv:10,thick:.008,rect:'bag',fn:(u,v)=>{const x=(u-.5)*.172,q=1-v,t=q*1.0;const b=.012*Math.cos((u-.5)*PI);if(t<.28){const k=t/.28*PI/2;return [x,.056+.012*Math.sin(PI/2)*Math.cos(0)*1+(-.0+.0*k),-.024+.060*(t/.28)*1.0];}const k=(t-.28)/.72;return [x*(1-.03*k),.066-.012*Math.min(1,k*6)*.6-k*(.080+b),.036+.006*Math.sin(Math.min(1,k*5)*PI/2)];},flip:false,color:'#b4764a',edge:'#8d5533',mat:MAT.leather,bone:'tail0'});
    B.box({name:'bag',at:T.then(xf([0,-.022,.047])),size:[.022,.030,.010],round:.004,color:GOLD,mat:MAT.gold,bone:'tail0'});
    B.tube({name:'bag',at:T,path:[[-.055,.078,-.012],[.055,.078,-.012]],r:.018,seg:3,sides:10,color:'#f3e6cc',mat:MAT.paper,bone:'tail0'});}

  // 腕と手
  for(const s of [1,-1]){const Z=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=m([.128,.655,0]),b=m([.215,.550,.01]),c=m([.290,.440,.025]),d=norm(V.sub(c,b)),up='arm'+Z,lo='fore'+Z,ha='hand'+Z,A=basisAlong(b,d);
    B.sdf({name:'sleeve',h:.0215,kappa:.03,prims:[ell(m([.112,.655,0]),[.064,.058,.064],[['chest',.45],[up,.55]],{k:0}),cap(a,b,.060,.064,up,{k:.03}),cap(b,V.add(b,d,.075),.066,.062,lo,{k:.03})],mat:MAT.linen,color:(x,y,z)=>{const q=(x*s-.128)*.65-(y-.655)*.76;return mix3(hex(SMOCK),hex(SMOCKD),.55*Math.pow(.5+.5*Math.sin(q*92+Math.sin(z*36)),3)*sstep(.03,.10,q));}});
    B.lathe({name:'cuff',at:A,smooth:true,seg:18,profile:[[.052,.062],[.066,.066],[.070,.078],[.069,.092],[.062,.100],[.044,.096]],color:'#f0dcb8',mat:MAT.linen,bone:lo});
    const hp=V.add(c,d,.026);B.sdf({name:'hand',h:.0145,prims:[cap(V.add(c,d,-.045),c,.030,.034,ha,{k:0}),ell(hp,[.041,.043,.044],ha,{k:.02}),cap(hp,V.add(hp,d,.034),.036,.027,ha,{k:.02}),cap(V.add(hp,[-s*.012,.006,.030]),V.add(V.add(hp,[-s*.022,0,.046]),d,.020),.0155,.013,ha,{k:.012})],col:SKIN,mat:MAT.skin});}

  // 仕事のときだけ出す写生帳と鉛筆
  B.box({name:'sketch',p:[0,0,-.006],size:[.155,.205,.012],round:.004,color:'#6f8aa3',mat:MAT.leather,bone:'propL'});B.box({name:'sketch',p:[0,0,.003],size:[.143,.193,.010],round:.003,color:'#fff8e8',mat:MAT.paper,bone:'propL',rect:'book'});for(let i=0;i<7;i++)B.ring({name:'sketch',at:xf([-.063+i*.021,.103,0],[0,PI/2,0]),R:.009,r:.002,seg:8,sides:4,color:'#cfc6ba',mat:MAT.gold,bone:'propL'});
  B.tube({name:'sketch',path:[[0,-.02,0],[0,.085,0]],r:.0065,seg:2,sides:7,color:'#eb8f78',mat:MAT.wood,bone:'propR'});B.tube({name:'sketch',path:[[0,-.02,0],[0,-.045,0]],r:t=>.0065*(1-.85*t),seg:3,sides:7,color:t=>t>.6?hex('#4a3a34'):hex('#f0d3a4'),mat:MAT.wood,bone:'propR'});
  B.bakeAO([H,makeField([ell([0,.42,0],[.18,.20,.15],'x'),ell([0,.60,0],[.13,.11,.11],'x'),ell([-.02,1.05,-.03],[.20,.05,.19],'x')])],{strength:.75,tint:[.60,.44,.38]});

  const spec={id:'player',height:1.18,seed:53,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,tint:'#d9705e',foot:J.footL.pos,cheek:[.115,.860,.13,.045],cheekCol:'#ff8272',breath:3.2,breathAmp:.012,earLoose:.45,earK:[.5],kneeOut:.15,skirtFollow:.7,tailK:[.8],tailSway:.05,
    base:{hLx:.262,hLy:-.105,hLz:.065,hLa:-.2,hLb:.15,hLc:-.25,eLx:.6,eLy:-.1,eLz:-.8, hRx:-.235,hRy:-.105,hRz:.065,hRa:-.2,hRb:-.15,hRc:.25,eRx:-.6,eRy:-.1,eRz:-.8,
      pRx:-.06,pRy:.03,pRz:.27,pRa:.5,pRb:0,pRc:-.45,pRs:0, pLx:.045,pLy:-.02,pLz:.255,pLa:-.75,pLb:-.12,pLc:.08,pLs:0,mo:.45,mc:.5,nc:.02},
    walk:{v0:1.5,f0:1.70,stride:.42,duty:.56,dutyFast:.18,lift:.075,sink:.012,bob:.016,sway:.012,roll:.035,twist:.12,arm:.13,lean:.045,narrow:.7,toe:.55,heel:.30,toeLen:.11},
    sit:{seat:.21,y:-.10,z:-.02,fz:.215,fy:.085,toe:.30,lean:-.04,skirt:.40,spread:1.0},
    thinkHand:[.075,.185,.205,-.2,.2,2.75,.7,-.8,.1],
    moods:{joy:{hLy:.16,hRy:.16,hLx:.05,hRx:-.05,hLz:.05,hRz:.05,hLc:1.4,hRc:-1.4},surprise:{hLy:.12,hRy:.12,hLz:.14,hRz:.14,hLc:1.5,hRc:-1.5},anger:{hLx:-.02,hRx:.02}},
    idle(o,t,{C,pulse}){const p=pulse(t%8,4,4.6,6.2,6.8);o[C.nb]+=p*.30;o[C.gx]+=p*.5;o[C.na]-=p*.06;},
    walkPose(o,p,k,{C}){o[C.tb]+=.16*k*Math.sin(p);},
    talk(o,t,{C}){const a=.5+.5*Math.sin(t*1.9),b=.5+.5*Math.sin(t*1.3+2);o[C.hLy]+=.10+.09*a;o[C.hLz]+=.12;o[C.hLx]-=.03;o[C.hLc]=.9+.5*a;o[C.hRy]+=.06+.08*b;o[C.hRz]+=.10;o[C.hRc]=-.7-.5*b;o[C.eLy]=-.7;o[C.eRy]=-.7;},
    // 職業: 立ったまま写生する
    work(o,t,{C,pulse}){const u=t%7,lk=pulse(u,4.2,4.6,5.8,6.3),x=.028*Math.sin(t*7.1)*(1-lk),y=.022*Math.sin(t*5.3+1)*(1-lk);o[C.pLs]=1;o[C.pRs]=1;o[C.hLx]=.110;o[C.hLy]=-.085;o[C.hLz]=.225;o[C.hLa]=-.5;o[C.hLb]=-.3;o[C.hLc]=-1.0;o[C.eLx]=.8;o[C.eLy]=-.5;
      o[C.pRx]=.030+x;o[C.pRy]=.012+y;o[C.pRz]=.300-y*.7;o[C.hRx]=-.012+x;o[C.hRy]=.030+y;o[C.hRz]=.292-y*.7;o[C.hRa]=-.8;o[C.hRb]=.6;o[C.hRc]=1.1;o[C.eRx]=-.8;o[C.eRy]=-.5;o[C.na]+=.30*(1-lk)-.06*lk;o[C.nb]+=.10*lk;o[C.gy]-=.6*(1-lk);o[C.mo]*=.25+.75*lk;},
  };
  return {spec,builder:B};
}
const vAt=(y)=>{let v=0;for(let i=0;i<=100;i++)if(chain(SM)(i/100)[0]<=y)v=i/100;return v;};
const basisAlong=(p,d)=>onto(p,d,[0,0,1]).then(xf([0,0,0],[PI/2,0,0]));
const PAINT={
  smock(g,w,h){const r=rng(21);stitch(g,[[0,h*.945],[w,h*.945]],{w:4,color:'#c99a62',dash:[14,10]});stitch(g,[[w*.488,h*.10],[w*.488,h*.94]],{w:3,color:'#c99a62',dash:[12,9]});stitch(g,[[w*.512,h*.10],[w*.512,h*.94]],{w:3,color:'#c99a62',dash:[12,9]});
    // 裾の青い花の刺繍
    for(let i=0;i<22;i++){const x=w*(i+.5)/22,y=h*.875;leaf(g,x-4,y+8,-2.4,20,.36,{fill:'#8fae7a',edge:'#5f7d50'});leaf(g,x+4,y+8,-.7,20,.36,{fill:'#8fae7a',edge:'#5f7d50'});for(let k=0;k<5;k++){const a=k*1.257-PI/2;g.fillStyle='#7f9fc4';g.beginPath();g.ellipse(x+Math.cos(a)*8,y-6+Math.sin(a)*8,6,4.4,a,0,7);g.fill();}g.fillStyle='#f2c65a';g.beginPath();g.arc(x,y-6,4,0,7);g.fill();}
    for(let i=0;i<15;i++){const x=w*(.30+r()*.42),y=h*(.30+r()*.46),c=['#8fc0d0','#f0a08c','#f3d27a','#b7a0da','#9cc49a'][i%5];g.globalAlpha=.85;stroke(g,[[x,y],[x+10+r()*16,y-8+r()*8],[x+22+r()*22,y+r()*10-5]],8+r()*10,c,.85,i+3);}g.globalAlpha=1;},
  head(g,w,h){const P=(a,y)=>[(a/3.4+.5)*w,(1-(y-.75)/.32)*h];stroke(g,[P(-.54,.866),P(-.66,.872),P(-.80,.884)],h*.040,'#8cc3d4',.95,5);stroke(g,[P(-.57,.846),P(-.68,.850),P(-.79,.860)],h*.034,'#f3cf6c',.95,8);
    g.fillStyle='rgba(206,122,90,.5)';for(const s of [1,-1])for(const [a,y] of [[.30,.880],[.38,.872],[.36,.890]]){g.beginPath();g.arc(...P(s*a,y),h*.006,0,7);g.fill();}},
  bag(g,w,h){const m=w*.07;stitch(g,[[m,h*.3],[m,h-m],[w-m,h-m],[w-m,h*.3]],{w:5,color:'#f0d7a6'});sprig(g,[[w*.22,h*.74],[w*.5,h*.60],[w*.78,h*.74]],{l:w*.12,n:6,w:4,fill:'#e9c98a',edge:'#7a4726'});},
  book(g,w,h){g.strokeStyle='#8a7a70';g.lineWidth=5;g.beginPath();g.moveTo(w*.15,h*.6);g.bezierCurveTo(w*.35,h*.35,w*.5,h*.7,w*.85,h*.45);g.stroke();g.beginPath();g.arc(w*.68,h*.28,w*.09,0,7);g.stroke();for(let i=0;i<5;i++){g.beginPath();g.moveTo(w*.2,h*(.7+i*.04));g.lineTo(w*(.5+.08*i),h*(.7+i*.04));g.stroke();}},
};
