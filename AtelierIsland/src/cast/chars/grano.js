// グラノ: ウォンバットの石工。石灰色の四角い体、角ばった大きな鼻、石粉まみれの革前掛け、白い小鳥の像。
import {ell,cap,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,basis,norm,chain,V} from '../build.js';
import {eyes,mouth,snap} from '../face.js';
import {stitch,line,rng} from '../paint.js';
import {basisAlong,comp,button,skirtBones} from '../parts.js';

const PI=Math.PI,FUR=hex('#c3b7af'),FURD=hex('#9d9089'),FURL=hex('#dcd1c7'),EARIN=hex('#7a6a64'),PAW='#9a8b85',DARK=hex('#6a5c57'),SHIRT='#f7eddb',LEA='#80503c',LEAD='#66402f',GOLD='#f3cc78',MARB='#fdf6ea';
const body=()=>makeField([
  ell([0,.42,.010],[.338,.265,.288],'breath',{k:0}),ell([0,.28,.0],[.322,.175,.270],'hips',{k:.10}),ell([0,.63,-.005],[.306,.180,.232],'breath',{k:.12}),ell([0,.735,-.01],[.20,.09,.165],'chest',{k:.08}),
  ...mir([cap([.180,.25,.005],[.208,.105,.020],.152,.130,'legL',{k:.06}),cap([.206,.13,.02],[.210,.065,.035],.128,.110,'shinL',{k:.05})]),
],{floor:.02});
// 横に広く、あごの張った頭
const headF=()=>makeField([
  ell([0,1.015,-.030],[.305,.200,.280],'head',{k:0}),...mir([ell([.172,.910,.010],[.222,.158,.236],'head',{k:.10}),ell([.150,1.085,-.03],[.130,.105,.190],'head',{k:.08})]),
  ell([0,.965,.185],[.180,.130,.125],'head',{k:.08}),ell([0,.868,.170],[.135,.066,.115],'head',{k:.05}),
]);
const EYE=[.172,1.050];
const faceFur=(x,y,z)=>z<0?.018:.0012+.0168*sstep(.02,.06,Math.hypot(Math.abs(x)-EYE[0],y-EYE[1]))*sstep(.09,.17,Math.hypot(x*.85,(y-.955)*1.1));
// 前掛けの型紙: [高さ, 半径x, 半径z]。脇から後ろで開く
const AP=[[.185,.412,.366],[.27,.395,.352],[.38,.378,.338],[.48,.366,.326],[.57,.352,.298],[.66,.330,.268],[.72,.300,.235]];
const apAt=(y)=>{let a=0,b=1;const c=chain(AP);for(let i=0;i<22;i++){const m=(a+b)/2;c(m)[0]<y?a=m:b=m;}return c(a);};
const TH=2.05,top=(f)=>f<.62?.682:f<1.25?lerp(.682,.520,Math.pow((f-.62)/.63,.62)):.520;

export function build(){
  const H=headF(),B0=body(),eL=snap(H,EYE[0],EYE[1]),eR=[-eL[0],eL[1],eL[2]],mo=snap(H,0,.880);
  const J={hips:{pos:[0,.36,0]},chest:{pos:[0,.56,0],parent:'hips'},breath:{pos:[0,.5,.02],parent:'chest'},head:{pos:[0,.785,-.02],parent:'chest'},mouth:{pos:[0,.893,mo[2]],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['ear'+s+'0']={pos:[s==='L'?.215:-.215,1.165,-.06],parent:'head'};J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[eL[0],eL[1]+.056,eL[2]],'head');
    g('arm',s,[.285,.680,.0],'chest');g('fore',s,[.405,.535,.02],'arm'+s);g('hand',s,[.495,.385,.045],'fore'+s);g('leg',s,[.180,.26,.005],'hips');g('shin',s,[.200,.15,.040],'leg'+s);g('foot',s,[.210,.065,.025],'shin'+s);}
  for(const [n,p] of [['skF',[0,.50,.22]],['skB',[0,.46,-.20]],['skL',[.30,.50,0]],['skR',[-.30,.50,0]]])J[n]={pos:p,parent:'hips'};
  J.brush={pos:[-.300,.485,.225],parent:'hips'};
  const B=new Builder(J);B.rects={apron:[0,0,1,.40],pocket:[.02,.74,.24,.20],head:[0,.42,.58,.30],scarf:[.60,.42,.38,.24],marble:[.60,.68,.30,.24]};

  // 頭
  B.sdf({name:'head',field:H,h:.0295,mat:MAT.fur,furAt:faceFur,bone:'head',rect:'head',color:(x,y,z)=>{const b=mix3(FUR,FURD,sstep(.0,-.25,z)*.35+sstep(1.10,1.22,y)*.25+sstep(.86,.78,y)*.35);return mix3(b,FURL,.6*Math.exp(-(x*x*.55+(y-.900)**2)/.010)*sstep(.1,.22,z));},
    uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return Math.abs(a)>1.9?null:[a/3.8+.5,(y-.76)/.46];}});
  for(const s of [1,-1]){const b='ear'+(s>0?'L':'R')+'0';B.sdf({name:'ear',h:.0165,prims:[ell([s*.246,1.186,-.055],[.062,.067,.038],b,{k:0,rot:[0,s*.45,-s*.25]}),ell([s*.259,1.187,-.014],[.036,.041,.025],b,{sub:1,k:.02,rot:[0,s*.45,-s*.25]}),ell([s*.215,1.145,-.06],[.060,.050,.045],'head',{k:.03})],mat:MAT.fur,fur:.011,hide:(x,y,z)=>H.d(x,y,z)<-.02,
      color:(x,y,z)=>mix3(FUR,EARIN,sstep(.055,.028,Math.hypot(x-s*.262,y-1.198))*sstep(-.050,-.026,z))});}
  // 四角い鼻: 上が広く、下がすぼむ角の丸い石のような形
  const nz=snap(H,0,.985)[2],T=xf([0,.992,nz-.008],[-.16,0,0]),tap=(v)=>T([v[0]*(1+.95*v[1]),v[1],v[2]+.10*v[1]]);tap.n=T.n;tap.then=T.then;
  B.box({name:'nose',at:tap,size:[.162,.140,.096],round:.036,color:'#6a6066',mat:[.62,0,.22,.30],bone:'head'});
  for(const s of [1,-1])B.ball({name:'nose',at:T.then(xf([s*.036,-.056,.0425],[.75,s*.2,s*.35])),r:[.0115,.0065,.004],seg:[8,5],color:'#3b3236',mat:MAT.skin,bone:'head'});
  // 口もと
  const seam=(x,y,l=.002)=>{const h=H.hit([x*.4,y,.05],norm([x*.6,0,.3]));return V.add(h.p,h.n,l);};
  B.sdf({name:'lip',h:.0125,prims:mir([ell(seam(.030,.899,-.006),[.026,.0115,.013],'head',{k:.010})]),mat:MAT.fur,color:()=>mix3(FUR,FURD,.25)});
  for(const s of [1,-1]){const p=[];for(let i=0;i<=8;i++){const t=i/8;p.push(seam(s*.104*t,.893-.022*Math.sin(PI*Math.min(1,t*1.08)*.86)+.022*t*t,.004));}J['mc'+(s>0?'L':'R')]={pos:p[8],parent:'head'};
    B.tube({name:'mouth',path:p,r:t=>.0042*(1-.55*t),seg:14,sides:5,color:'#5c4742',mat:MAT.fur,bone:t=>[['mc'+(s>0?'L':'R'),t*t],['head',1.0001-t*t]]});}
  mouth(B,H,{c:[0,.888,.3],w:.150,h:.074,round:.55,origin:[0,.888,.08],lift:.009,tongue:'#ea8f86'});
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0215,.0345,.0135],browC:'#6d5d56',browUp:.056,browOut:.012,browW:.062});

  // 体と足（四本の丸い爪先）
  B.sdf({name:'body',field:B0,h:.0305,mat:MAT.fur,fur:.017,kappa:.04,hide:(x,y,z)=>y>.50||(y>.255&&Math.abs(Math.atan2(x,z))<1.75),color:(x,y,z)=>mix3(mix3(FUR,FURD,sstep(.30,.08,y)*.55+sstep(0,-.3,z)*.2),FURL,sstep(.15,.3,z)*sstep(.4,.2,y)*.25)});
  for(const s of [1,-1]){const L='foot'+(s>0?'L':'R'),x=s*.212,toes=[-1.5,-.5,.5,1.5].map(i=>ell([x+i*.047+s*.006,.042,.152-Math.abs(i)*.014],[.030,.039,.052],L,{k:.010}));
    B.sdf({name:'foot',h:.0205,floor:.003,prims:[ell([x,.054,.050],[.108,.054,.112],L,{k:0}),ell([x,.078,.015],[.096,.058,.082],L,{k:.03}),...toes],col:PAW,mat:MAT.fur,color:(a,b,c,n,q)=>mix3(q,DARK,sstep(.035,.0,b)*.6)});}

  // シャツ
  const surf=(f,y,l)=>{const v=[Math.sin(f),0,Math.cos(f)],h=B0.hit([0,y,0],v,.6);return [h.p[0]+v[0]*l,y,h.p[2]+v[2]*l];};
  const bw=(x,y)=>[['breath',sstep(.76,.62,y)*sstep(.24,.4,y)+.001],['chest',sstep(.62,.76,y)],['hips',sstep(.4,.24,y)]];
  B.grid({name:'shirt',nu:40,nv:9,closed:true,fn:(u,v)=>surf(u*2*PI,lerp(.445,.790,v),.012+.0025*Math.sin(u*2*PI*9+v*4)),color:(u,v)=>mix3(hex(SHIRT),hex('#cfb992'),.5*Math.pow(.5+.5*Math.sin(u*2*PI*9+v*4),3)),mat:MAT.linen,bone:bw});
  // 革の前掛け。胸当てから裾まで一枚
  const skb=skirtBones(.50,.22),apb=(x,y,z)=>y>.50?bw(x,y).concat([['hips',sstep(.60,.50,y)*1.5]]):skb(x,y,z);
  const AS=(th,y,l=0)=>{const [,rx,rz]=apAt(y),lo=sstep(.45,.18,y),w=.012*lo*Math.sin(th*5+.6);return [Math.sin(th)*(rx+w+l),y,Math.cos(th)*(rz+w+l)];};
  B.grid({name:'apron',nu:64,nv:12,thick:.016,rect:'apron',fn:(u,v)=>{const th=(u-.5)*2*TH,f=Math.abs(th),b=.185+.030*sstep(1.2,TH,f),t=top(f);return AS(th,b+(t-b)*v);},uv:(u,v,p)=>[u,(p[1]-.18)/.51],color:(u,v)=>mix3(hex(LEA),hex(LEAD),.35*(.5+.5*Math.sin(u*37+v*5))),edge:'#a87450',lining:'#75513c',mat:[.68,0,.22,.45],bone:apb});
  const on=(th,y,l)=>{const p=AS(th,y,l),q=apAt(y),e=apAt(y-.03),sl=(e[1]-q[1])/.03;return onto(p,norm([Math.sin(th)/q[1],sl*2.6,Math.cos(th)/q[2]]));};
  // 肩ひも、背中で留まる帯と結び目
  for(const s of [1,-1]){B.tube({name:'strap',path:[AS(s*.50,.640,.018),AS(s*.54,.700,.022),surf(s*.75,.755,.028),surf(s*1.35,.785,.012),surf(PI-s*.75,.755,.026),surf(PI-s*.45,.66,.024),surf(PI-s*.30,.515,.030)],r:.030,flat:[.30,1],up:[0,.3,1],seg:22,sides:8,color:LEAD,mat:MAT.leather,bone:(t,p)=>bw(p[0],p[1])});
    button(B,on(s*.50,.655,.028),.024,'breath');}
  B.grid({name:'strap',nu:24,nv:2,thick:.012,fn:(u,v)=>{const th=TH-.12+u*(2*PI-2*TH+.24),y=.482+.034*v;const p=surf(th,y,.030);return p;},color:LEAD,edge:'#a87450',mat:MAT.leather,bone:bw});
  {const p=surf(PI,.498,.045),k=(a,b,ra,rb)=>cap(V.add(p,a),V.add(p,b),ra,rb,'hips',{k:.010});B.sdf({name:'knot',h:.0135,prims:[ell(p,[.026,.024,.022],'hips',{k:0}),k([.02,.004,0],[.082,.026,-.012],.012,.024),k([-.02,.004,0],[-.082,.026,-.012],.012,.024),k([.008,-.012,0],[.045,-.105,-.030],.011,.017),k([-.008,-.012,0],[-.040,-.120,-.030],.011,.017)],col:LEAD,mat:MAT.leather});}
  // 四角い大きなポケットと鑿、脇の小さなポケット
  {const pk=(th,y,w,h,name='pocket')=>{const T=on(th,y,.004),p=AS(th,y);B.grid({name,at:T,nu:10,nv:6,thick:.012,fn:(u,v)=>{const k=Math.abs(u-.5)*2;return [(u-.5)*w*(1-.06*(1-v)),(v-.5)*h+.026*Math.pow(k,4)*(1-v),.018-.060*w/.16*(u-.5)**2+.008*v];},rect:'pocket',color:'#8f5c46',edge:'#b98458',mat:[.66,0,.22,.45],bone:()=>skb(...p)});return [T,()=>skb(...p)];};
    const [T,b]=pk(-.42,.345,.172,.132);
    // 鑿: 平らな鋼の柄が上を向く
    for(const [x,r,w,h] of [[-.034,.06,.036,.118],[.040,-.20,.040,.138]]){const S=comp(T,xf([x,.040,.012],[0,0,r]));const q=(v)=>S([v[0]*(1+1.6*v[1]),v[1]+h*.42,v[2]]);q.n=S.n;q.then=S.then;B.box({name:'chisel',at:q,size:[w,h,.026],round:.007,color:'#b9b0a6',mat:[.42,.35,.1,.1],bone:b()});B.box({name:'chisel',at:S.then(xf([0,h*.98,0])),size:[w*1.32,.034,.034],round:.009,color:'#dcd2c4',mat:[.55,.15,.1,.1],bone:b()});}}
  // 腰から下がる刷毛
  {const p=AS(-.80,.500,.030);B.tube({name:'strap',path:[AS(-1.05,.508,.018),AS(-.85,.512,.026),AS(-.60,.505,.018)],r:.021,flat:[.32,1],up:[0,0,1],seg:8,sides:7,color:'#a06c4b',mat:MAT.leather,bone:'hips'});button(B,on(-.60,.505,.026),.012,'hips');
    const n=[Math.sin(-.8),0,Math.cos(-.8)],Y=norm(V.add([0,1,0],n,-.20)),Q=basis(V.add([p[0],p[1]-.012,p[2]],n,.014),norm(V.cross(Y,n)),Y,norm(V.cross(norm(V.cross(Y,n)),Y))),b='brush';J.brush.pos=[p[0],p[1],p[2]+.01];
    B.ring({name:'brush',at:Q.then(xf([0,-.012,.006],[0,.6,0])),R:.018,r:.0045,seg:12,sides:5,color:GOLD,mat:MAT.gold,bone:b});
    B.lathe({name:'brush',at:Q,smooth:true,seg:12,profile:[[0,-.020],[.013,-.022],[.016,-.034],[.0145,-.07],[.019,-.095]],color:'#a87a58',mat:MAT.wood,bone:b});
    B.lathe({name:'brush',at:Q,smooth:true,seg:14,profile:[[.019,-.092],[.0245,-.096],[.0235,-.108],[.025,-.112],[.0255,-.128],[.022,-.134]],color:GOLD,mat:MAT.gold,bone:b});
    B.lathe({name:'brush',at:Q,smooth:true,seg:26,sz:.72,profile:[[.022,-.130],[.034,-.165],[.046,-.215],[.056,-.262],[.050,-.270],[0,-.264]],color:(t,a)=>mix3(hex('#f1e2bd'),hex('#bd9f6e'),.65*Math.pow(.5+.5*Math.sin(a*13),2)+.15*t),mat:MAT.hair,bone:b});}

  // 首に巻いた更紗のスカーフ
  B.grid({name:'scarf',nu:32,nv:4,closed:true,thick:.008,rect:'scarf',fn:(u,v)=>{const th=u*2*PI,c=Math.cos(th),r=lerp(.255,.185,v)+.010*Math.sin(v*PI)+.004*Math.sin(th*7+v*5);return [Math.sin(th)*r,.742-.030*c+.050*v,c*r*.84+.006];},uv:(u,v)=>[u,.70+.28*v],color:'#6d5a86',edge:'#8a74a4',mat:MAT.linen,bone:'chest'});
  {const pz=(x,y)=>{const f=Math.atan2(x,.3);return Math.max(AS(f,Math.min(y,.70),.030)[2],surf(f,Math.min(y,.78),.040)[2]);};
    B.grid({name:'scarf',nu:12,nv:9,thick:.008,rect:'scarf',fn:(u,v)=>{const q=1-v,w=.225*(1-q)+.006,x=.020+(u-.5)*2*w+.075*q,y=.785-.045*(1-Math.abs(u-.5)*2)*(1-q)-.180*q;return [x,y,pz(x,y)+.012*Math.sin(q*PI)+.008*Math.sin(u*9+q*3)*(1-q)];},uv:(u,v)=>[u,.02+.64*v],color:'#6d5a86',edge:'#8a74a4',mat:MAT.linen,bone:'chest'});}

  // 腕は動くと脇が見えるので、胴の陰は焼きこまない
  B.bakeAO([H,B0],{strength:.9,tint:[.44,.35,.32]});const nArm=B.count;
  // 腕: ひじまでまくった厚い袖、毛の前腕、大きな手
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=J['arm'+L].pos,b=J['fore'+L].pos,c=J['hand'+L].pos,d=norm(V.sub(c,b)),up='arm'+L,lo='fore'+L,ha='hand'+L,A=basisAlong(b,d);
    B.sdf({name:'sleeve',h:.029,kappa:.035,prims:[ell(m([.250,.680,0]),[.105,.100,.105],[['chest',.5],[up,.5]],{k:0}),cap(a,b,.104,.112,up,{k:.04}),ell(V.add(b,d,.005),[.114,.112,.112],lo,{k:.04})],mat:[.95,0,.7,.35],hide:(x,y,z)=>B0.d(x,y,z)<-.035,color:(x,y,z)=>{const q=(x*s-.285)*.62-(y-.68)*.78;return mix3(hex(SHIRT),hex('#c5ab80'),.45*Math.pow(.5+.5*Math.sin(q*70+Math.sin(z*30)*1.3),3)*sstep(.03,.12,q));}});
    for(const [y,R,r] of [[.030,.090,.032],[.066,.084,.027]])B.ring({name:'cuff',at:comp(A,xf([0,y,0],[PI/2,0,0])),R,r,seg:20,sides:7,color:y>.05?'#f7ecd6':'#e9d9b9',mat:[.95,0,.7,.35],bone:lo});
    B.sdf({name:'arm',h:.026,prims:[cap(V.add(b,d,.03),V.add(c,d,-.01),.082,.074,lo,{k:0}),cap(V.add(c,d,-.03),V.add(c,d,.01),.075,.076,ha,{k:.02})],mat:MAT.fur,fur:.012,color:()=>mix3(FUR,FURD,.3)});
    const hp=V.add(c,d,.045);
    B.sdf({name:'hand',h:.021,prims:[cap(V.add(c,d,-.01),V.add(c,d,.035),.074,.078,ha,{k:0}),ell(hp,[.076,.076,.072],ha,{k:.03}),...[-1,0,1].map(i=>cap(V.add(V.add(hp,d,.012),[0,0,i*.045]),V.add(V.add(hp,d,.070-Math.abs(i)*.010),[0,0,i*.041]),.033,.028,ha,{k:.007})),cap(V.add(hp,[-s*.048,.012,.034]),V.add(hp,[-s*.074,-.015,.050]),.028,.024,ha,{k:.015})],col:PAW,mat:MAT.fur,color:(x,y,z,n,q)=>mix3(q,DARK,.35*sstep(.03,.10,V.dot(V.sub([x,y,z],hp),d)))});}

  // 手に持つ物は原点に置いてあるので、陰を焼いたあとで足す
  B.bakeAO([H],{strength:.9,tint:[.44,.35,.32],from:nArm});
  // 白い小鳥の像と二段の台座（propLの原点は台座の底）
  {const b='propL',M=[.42,0,.25,.12];B.box({name:'plinth',p:[0,.024,0],size:[.250,.048,.150],round:.008,color:MARB,mat:M,bone:b,rect:'marble'});B.box({name:'plinth',p:[-.004,.066,0],size:[.172,.038,.112],round:.007,color:MARB,mat:M,bone:b,rect:'marble'});
    // 横向きの小鳥。-x が顔
    for(const [z,o] of [[.026,.06],[-.026,-.14]]){const g=Math.sign(z);B.grid({name:'bird',nu:28,nv:5,thick:.013,flip:g<0,fn:(u,v)=>{const a=lerp(1.42,.34,u)-o,fe=Math.abs(Math.sin(u*7*PI)),l=(lerp(.182,.082,Math.pow(u,.75))+.014*Math.pow(fe,.6))*lerp(.10,1,v);return [.004+.030*u+Math.cos(a)*l,.140+Math.sin(a)*l,z+g*(.010+.040*Math.pow(v,1.4)+.0045*fe*v)];},color:(u,v)=>mix3(hex('#fffaf0'),hex('#dccab4'),.6*Math.pow(1-Math.abs(Math.sin(u*7*PI)),3)*sstep(.25,.5,v)+.30*sstep(.05,0,Math.abs(v-.42))),edge:'#fffaf0',mat:[.5,0,.35,0],bone:b});}
    B.sdf({name:'bird',h:.0105,prims:[ell([-.010,.130,0],[.058,.045,.042],b,{k:0,rot:[0,0,-.25]}),ell([-.052,.170,0],[.0345,.034,.032],b,{k:.022}),cap([-.080,.170,0],[-.100,.165,0],.0105,.004,b,{k:.007}),...[-1,0,1].map(i=>cap([.035,.118,i*.006],[.100,.112-Math.abs(i)*.004,i*.022],.018,.0125,b,{k:.010}))],mat:[.5,0,.35,0],color:(x,y,z,n)=>mix3(hex('#fffaf0'),hex('#e4d3bd'),.5*sstep(.2,-.7,n[1])+.15*Math.pow(.5+.5*Math.sin(x*210+y*160),4)*sstep(.17,.20,y))});
    for(const z of [.029,-.029])B.ball({name:'bird',p:[-.062,.177,z],r:[.0045,.0045,.0025],seg:[6,4],color:'#b9a48c',mat:MAT.skin,bone:b});}
  // 仕事のときだけ握る鑿（propR、-yが刃先）
  {const b='propR';B.lathe({name:'tool',smooth:true,seg:12,profile:[[0,.090],[.020,.088],[.0235,.076],[.0195,.05],[.0185,0],[.0215,-.034],[.018,-.042]],color:t=>mix3(hex('#c48d5c'),hex('#8a5836'),t),mat:MAT.wood,bone:b});B.lathe({name:'tool',smooth:true,seg:12,profile:[[.019,-.036],[.0205,-.040],[.019,-.056],[.011,-.062]],color:GOLD,mat:MAT.gold,bone:b});const q=(v)=>[v[0]*(1-2.4*(v[1]+.05)),v[1]-.105,v[2]*(1+7*(v[1]+.02))];q.n=v=>v;B.box({name:'tool',at:q,size:[.026,.100,.014],round:.003,color:'#cfcac4',mat:[.3,.8,0,0],bone:b});}

  const spec={id:'grano',height:1.27,seed:61,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.25,.95,.2,.09],cheekCol:'#e8928a',breath:4.6,furContrast:1.8,breathAmp:.018,earLoose:.25,earK:[.5],kneeOut:.55,skirtFollow:.45,tailSway:0,
    sway:[{bone:'brush',a:1.1,c:1.3}],
    base:{hLx:.450,hLy:.150,hLz:.140,hLa:-.25,hLb:.15,hLc:2.55,eLx:.9,eLy:-.7,eLz:-.25, hRx:-.345,hRy:-.155,hRz:.085,hRa:-.45,hRb:.75,hRc:.85,eRx:-.8,eRy:-.1,eRz:-.65,
      pLx:.462,pLy:.287,pLz:.165,pLa:.02,pLb:-.12,pLc:-.03, pRx:-.33,pRy:-.17,pRz:.12,pRs:0,mc:.4,mo:.92,nc:-.02},
    // 地面を踏みしめる、左右に揺れる重い歩き
    walk:{v0:.70,f0:.92,stride:.27,duty:.66,lift:.075,sink:.018,bob:.026,sway:.050,roll:.125,twist:.07,arm:.045,armL:.12,armR:1.0,lean:.055,narrow:1.0,toe:.10,heel:.10},
    sit:{seat:.10,y:-.02,z:-.02,fz:.25,fy:.115,toe:.75,spread:1.08,lean:-.05,skirt:.42},
    thinkHand:null,
    moods:{joy:{hRx:.02,hRy:.46,hRz:.06,hRa:.2,hRc:-3.2,hLy:.07,pLy:.07,hop:.7},surprise:{hRx:-.06,hRy:.20,hRz:.14,hRc:-1.7},anger:{hRx:.02,hRy:.02,nb:0},sad:{hLy:-.10,pLy:-.10,hRx:.05,hRy:-.05},happy:{hRy:.02},think:{hRx:.255,hRy:.335,hRz:.245,hRa:-1.7,hRb:-.5,hRc:-.9,eRy:-.9,eRz:.6,oL:0}},
    idle(o,t,{C,pulse}){const p=pulse(t%10,5,5.8,8,8.8);o[C.nb]+=.30*p;o[C.na]-=.02*p;o[C.pLb]+=.55*p*Math.sin(t*1.2);o[C.gx]+=.4*p;o[C.mo]*=1-.6*p;const e=pulse(t%5.7,2,2.06,2.10,2.25);o[C.earRa]-=.35*e;o[C.earRc]-=.2*e;},
    walkPose(o,p,k,{C}){const d=2.07,st=Math.pow(Math.max(0,Math.cos(2*(p-d)-.9)),6);o[C.hy]-=.012*k*st;o[C.na]+=.05*k*st;o[C.pLc]+=.05*k*Math.sin(p);o[C.hRx]-=.02*k;o[C.hRc]-=.55*k;o[C.hRb]-=.5*k;o[C.hRx]-=.055*k;},
    talk(o,t,{C}){const a=Math.sin(t*1.25),k=.5+.5*a;o[C.hRx]+=.09*k;o[C.hRy]+=.12+.17*k;o[C.hRz]+=.20;o[C.hRa]=-.8;o[C.hRb]=.2;o[C.hRc]=-.9-.5*k;o[C.eRy]=-.8;o[C.eRz]=-.1;o[C.pLy]+=.012*a;o[C.hLy]+=.012*a;},
    // 職業: 像を胸の前へ下ろし、鑿で削り、粉を吹いて、かざして確かめる
    work(o,t,{C,pulse}){const u=t%9,w=pulse(u,.2,1.0,8.2,8.9),c=pulse(u,.9,1.3,4.6,5.0),bl=pulse(u,5.1,5.4,6.0,6.3),lk=pulse(u,6.3,6.9,7.7,8.3);
      const hit=Math.pow(Math.max(0,Math.sin(t*7.4)),3)*c,to=(k,v,m)=>{o[C[k]]+=(v-o[C[k]])*m;};
      to('pLx',.090,w);to('pLy',-.055+.12*lk,w);to('pLz',.440,w);to('pLb',.30+.5*Math.sin(u*.9)*.3+.5*lk,w);to('pLa',.10-.15*lk,w);
      to('hLx',.195,w);to('hLy',-.105+.12*lk,w);to('hLz',.375,w);to('hLc',-3.6+2*PI-.55,w);to('hLa',-.5,w);to('hLb',-.75,w);
      o[C.pRs]=1;const hx=-.105-.030*hit,hy=.165+.030*hit,hz=.440;to('hRx',hx-.045,w*(1-.4*lk));to('hRy',hy-.10*bl-.16*lk,w);to('hRz',hz-.040,w);to('hRa',-1.2,w);to('hRb',.6,w);to('hRc',1.35,w);to('eRz',-.2,w);to('eRy',-.6,w);
      to('pRx',hx+.018-.02*lk,1);to('pRy',hy-.10*bl-.16*lk,1);to('pRz',hz+.030,1);to('pRc',.72,1);to('pRa',.10,1);o[C.pRs]=w;
      o[C.na]+=.20*w+.045*hit+.10*bl-.22*lk;o[C.nb]+=.05*w-.10*lk;o[C.nc]+=.10*lk;o[C.ca]+=.07*w+.02*hit+.07*bl;o[C.gy]-=.6*w*(1-lk);o[C.mo]*=1-w;o[C.mo]+=.42*bl;o[C.mw]-=.45*bl;o[C.eye]-=.25*c+.35*bl;o[C.hy]-=.006*hit;o[C.mc]+=.3*lk;},
  };
  return {spec,builder:B};
}

const PAINT={
  pocket(g,w,h){const m=w*.07;stitch(g,[[m,m*1.2],[w-m,m*1.2]],{w:7,color:'#dfae6a',dash:[18,12]});stitch(g,[[m,m*1.2],[m,h*.72],[w*.2,h*.90],[w*.8,h*.90],[w-m,h*.72],[w-m,m*1.2]],{w:7,color:'#dfae6a',dash:[18,12]});const r=rng(3);for(let i=0;i<90;i++){g.fillStyle='rgba(250,240,228,.30)';g.beginPath();g.ellipse(w*(.3+r()*.5),h*(.45+r()*.4),2+r()*7,2+r()*5,r()*3,0,7);g.fill();}},
  apron(g,w,h){const r=rng(9),X=(th)=>(th/(2*TH)+.5)*w,Y=(y)=>(1-(y-.18)/.51)*h;
    for(let i=0;i<240;i++){g.fillStyle=r()<.5?'rgba(60,30,18,.10)':'rgba(200,140,96,.10)';g.beginPath();g.ellipse(r()*w,r()*h,20+r()*50,8+r()*26,r()*3,0,7);g.fill();}
    for(let i=0;i<70;i++){g.strokeStyle='rgba(225,176,130,.18)';g.lineWidth=2;const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*60,y+(r()-.5)*30);g.stroke();}
    const S={w:5,color:'#dfae6a',dash:[15,10]},tp=[];for(let i=0;i<=120;i++){const th=-TH*.985+i/120*TH*1.97;tp.push([X(th),Y(top(Math.abs(th))-.014)]);}stitch(g,tp,S);const bt=[];for(let i=0;i<=80;i++){const th=-TH*.985+i/80*TH*1.97;bt.push([X(th),Y(.185+.030*sstep(1.2,TH,Math.abs(th))+.020)]);}stitch(g,bt,S);
    // 右よりの大きな当て革
    const q=[[X(-.13),Y(.215)],[X(-.17),Y(.560)],[X(.62),Y(.560)],[X(.74),Y(.500)],[X(.82),Y(.215)]];g.fillStyle='rgba(150,98,68,.35)';g.beginPath();q.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.fill();g.strokeStyle='rgba(58,30,18,.55)';g.lineWidth=7;line(g,q);stitch(g,q.map(([a,b],i)=>[a+(i<2?12:-12),b+(i&&i<4?12:0)]),S);
    // 脇の小さなポケット
    {const p=[[X(.98),Y(.455)],[X(1.02),Y(.345)],[X(1.32),Y(.345)],[X(1.36),Y(.455)]];g.fillStyle='rgba(158,104,74,.45)';g.beginPath();p.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.fill();g.strokeStyle='rgba(58,30,18,.6)';g.lineWidth=7;line(g,[...p,p[0]]);stitch(g,p.map(([a,b],i)=>[a+(i<2?11:-11),b+(i&&i<3?-11:11)]),S);}
    // 刻印: 山なみと古い石の門
    g.save();g.translate(X(.33),Y(.375));const m=w/(2*TH*.36)*.96;g.scale(m,m);const go='#e3bd7c',ed='rgba(74,40,22,.9)',P=(v,f=go)=>{g.beginPath();v.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.closePath();g.fillStyle=f;g.fill();g.strokeStyle=ed;g.lineWidth=.0022;g.stroke();};
    P([[-.108,-.010],[-.072,-.052],[-.060,-.046],[-.022,-.092],[0,-.068],[.018,-.078],[.052,-.044],[.088,-.004],[.060,-.022],[.034,-.044],[.016,-.058],[0,-.050],[-.022,-.072],[-.046,-.036],[-.058,-.032]]);
    P([[-.104,.062],[-.086,.040],[-.070,.030],[-.050,.034],[-.040,.050],[.052,.054],[.072,.042],[.098,.060],[.080,.068],[-.090,.070]]);
    for(const x of [-.034,.018])P([[x,-.022],[x+.017,-.022],[x+.016,.046],[x+.001,.046]]);P([[-.042,-.026],[-.034,-.046],[.0,-.058],[.034,-.046],[.043,-.026],[.030,-.024],[.020,-.036],[.0,-.042],[-.018,-.036],[-.028,-.024]]);P([[-.040,.044],[-.010,.044],[-.012,.054],[-.040,.054]]);P([[.012,.044],[.042,.044],[.042,.054],[.012,.054]]);P([[.050,.010],[.060,.006],[.062,.048],[.050,.048]]);P([[-.002,.018],[.006,.012],[.006,.050],[-.004,.050]]);g.restore();
    // 石の粉
    const dust=(th,y,s,n)=>{for(let i=0;i<n;i++){const a=r()*7,d=Math.pow(r(),1.7)*s,x=X(th)+Math.cos(a)*d,z=Y(y)+Math.sin(a)*d*.8,k=(1-d/s);g.fillStyle=`rgba(250,240,228,${(.10+.45*k*r()).toFixed(2)})`;g.beginPath();g.ellipse(x,z,2+r()*9*k,2+r()*6*k,r()*3,0,7);g.fill();}};
    for(const [a,y,s,n] of [[.36,.205,150,420],[.98,.235,230,900],[1.25,.300,170,420],[.52,.635,120,420],[-.18,.225,170,480],[-.55,.220,130,300],[-1.05,.205,110,260],[-.35,.250,60,120],[-.40,.600,60,100],[1.75,.24,130,260],[-1.7,.26,120,220],[.05,.205,90,180]])dust(a,y,s,n);
    for(let i=0;i<900;i++){g.fillStyle='rgba(250,240,228,.35)';g.fillRect(r()*w,h*(.25+.75*r()),2+r()*3,2+r()*3);}},
  // 頬: 石畳のような六つの欠片
  head(g,w,h){const P=(a,y)=>[(a/3.8+.5)*w,(1-(y-.76)/.46)*h],r=rng(4);for(const s of [1,-1])for(const q of [
      [[.80,1.004],[.94,1.012],[.93,.984],[.76,.976]],[[.97,1.010],[1.09,.998],[1.12,.972],[.96,.982]],[[1.12,.992],[1.22,.968],[1.28,.940],[1.15,.966]],
      [[.75,.968],[.86,.972],[.83,.914],[.74,.924]],[[.89,.972],[1.02,.970],[1.04,.912],[.90,.904]],[[1.06,.966],[1.18,.954],[1.26,.914],[1.12,.910]]]){
      const v=q.map(([a,y])=>P(s*a,y));g.beginPath();v.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.closePath();g.fillStyle='#ecd9c4';g.fill();g.save();g.clip();for(let i=0;i<30;i++){g.fillStyle=r()<.5?'rgba(255,248,236,.5)':'rgba(190,164,142,.28)';g.beginPath();g.ellipse(v[0][0]+(r()-.5)*160,v[0][1]+r()*140,10+r()*18,4+r()*6,-.6*s,0,7);g.fill();}g.restore();g.lineWidth=4;g.strokeStyle='rgba(150,128,114,.55)';line(g,[...v,v[0]]);}},
  scarf(g,w,h){g.fillStyle='#64507f';g.fillRect(0,0,w,h);const r=rng(17);for(let j=0;j<9;j++)for(let i=0;i<10;i++){const x=w*(i+.5+(j%2)*.5)/10,y=h*(j+.5)/9,c=['#e0a05c','#c9697e','#e6c07a'][(i+j)%3];g.strokeStyle=c;g.lineWidth=5;g.beginPath();for(let k=0;k<=16;k++){const t=k/16,a=t*5+i,q=w*.034*(1-t*.75);k?g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q):g.moveTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}g.stroke();g.fillStyle=['#8f6fb4','#d98a70'][i%2];g.beginPath();g.ellipse(x+w*.045,y+h*.03,w*.012,h*.010,r()*3,0,7);g.fill();}
    g.strokeStyle='rgba(230,176,110,.7)';g.lineWidth=5;for(const y of [.665,.695,.985]){g.beginPath();g.moveTo(0,h*(1-y));g.lineTo(w,h*(1-y));g.stroke();}},
  marble(g,w,h){const r=rng(31);for(let i=0;i<16;i++){g.strokeStyle=r()<.6?'rgba(190,164,142,.40)':'rgba(214,170,150,.35)';g.lineWidth=2+r()*5;let x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);for(let k=0;k<6;k++){x+=(r()-.3)*w*.2;y+=(r()-.5)*h*.25;g.lineTo(x,y);}g.stroke();}},
};
