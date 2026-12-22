// ノクタ: コウモリの音楽堂支配人。紺の短毛、内側が桃色の大耳、金の星座の翼、燕尾服、指揮棒。
import {ell,cap,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,basis,norm,chain,V} from '../build.js';
import {eyes,mouth,snap} from '../face.js';
import {stitch,line,rng} from '../paint.js';
import {basisAlong,comp,cupEar,button} from '../parts.js';

const PI=Math.PI,NAVY=hex('#6a669c'),NAVYD=hex('#494673'),LEG=hex('#655c8c'),PINK='#f4b9b6',COAT='#4c4a58',COATD='#33313e',CREAM='#f7ecd6',GOLD='#f3cc78',SILVER='#d9d7e2',WING='#6d6298',RIM='#dca650';
const headF=()=>makeField([
  ell([0,.985,-.015],[.236,.198,.212],'head',{k:0}),...mir([ell([.135,.905,.020],[.160,.128,.180],'head',{k:.08})]),
  ell([0,.920,.165],[.098,.070,.080],'head',{k:.07}),...mir([ell([.034,.935,.220],[.042,.027,.028],'head',{k:.020})]),ell([0,.868,.155],[.080,.045,.075],'head',{k:.04}),
  // 頬の毛束。外下へ流れる
  ...mir([[.232,1.005,-.005,.262,1.040,-.03,.034],[.262,.925,.0,.318,.905,-.02,.040],[.245,.880,.015,.312,.838,.0,.040],[.200,.835,.03,.258,.782,.02,.036]].map(([x,y,z,X,Y,Z,r])=>cap([x,y,z],[X,Y,Z],r,.008,'head',{k:.022}))),
]);
const EY=[.108,1.000];
const faceFur=(x,y,z)=>z<0?.018:.0012+.0150*sstep(.03,.075,Math.hypot(Math.abs(x)-EY[0],y-EY[1]))*sstep(.05,.14,Math.hypot(x*.9,(y-.915)*1.2));
const torso=()=>makeField([ell([0,.62,0],[.132,.125,.104],'breath',{k:0}),ell([0,.46,0],[.128,.115,.108],'hips',{k:.08}),cap([0,.70,0],[0,.79,-.01],.066,.070,'chest',{k:.05})]);
// 燕尾服の型紙: [高さ, 半径x, 半径z]
const CT=[[.130,.285,.285],[.24,.248,.246],[.36,.205,.196],[.46,.172,.150],[.54,.158,.134],[.62,.166,.138],[.69,.164,.130],[.735,.135,.108],[.765,.090,.080]];
const ctAt=(y)=>{let a=0,b=1;const c=chain(CT);for(let i=0;i<22;i++){const m=(a+b)/2;c(m)[0]<y?a=m:b=m;}return c(a);};
const gap=(y)=>y>.50?lerp(.40,.62,sstep(.50,.62,y))-.30*sstep(.66,.76,y):.40;
// 前は腰で切れ、後ろは2枚の尖った尾になる
const hem=(f)=>f<.46?.480:f<1.55?lerp(.480,.165,Math.pow((f-.46)/1.09,.80)):lerp(.165,.420,Math.pow((f-1.55)/(PI-1.55),1.7));
// 翼の輪郭。手首からの扇で、P(u): 先頭の指先→波の縁→体側→肩の下
const W0=[.425,.600,-.030],TIPS=[[.350,-.345,-.030],[.095,-.560,-.050]],BOD=[[.222,.225,-.205],[.128,.612,-.118]];
const wingP=(u)=>{const t1=V.add(W0,TIPS[0]),t2=V.add(W0,TIPS[1]),t3=BOD[0],t4=BOD[1],arc=(a,b,k,q)=>{const m=V.add(a.map((v,i)=>v+(b[i]-v)*k),norm(V.sub(W0,a.map((v,i)=>(v+b[i])/2))),q*4*k*(1-k));return m;};
  if(u<.34)return arc(t1,t2,u/.34,.105);if(u<.68)return arc(t2,t3,(u-.34)/.34,.095);return arc(t3,t4,(u-.68)/.32,.0);};
const wingF=(u,v)=>{const p=wingP(u),b=Math.sin(PI*Math.pow(v,.85)),lead=sstep(.20,0,u),sag=sstep(.74,1,u),rib=.010*Math.sin(u/.34*PI)**2;return [lerp(W0[0],p[0],v)+b*(.055*lead-.010*sag),lerp(W0[1],p[1],v)+b*(.075*lead-.090*sag),lerp(W0[2],p[2],v)-b*(.022+rib)];};

export function build(){
  const H=headF(),T0=torso(),eL=snap(H,EY[0],EY[1]),eR=[-eL[0],eL[1],eL[2]],mz=snap(H,0,.905)[2];
  const J={hips:{pos:[0,.44,0]},chest:{pos:[0,.58,0],parent:'hips'},breath:{pos:[0,.62,0],parent:'chest'},head:{pos:[0,.780,-.01],parent:'chest'},mouth:{pos:[0,.918,mz],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[eL[0],eL[1]+.058,eL[2]],'head');
    g('arm',s,[.132,.700,0],'chest');g('fore',s,[.285,.650,0],'arm'+s);g('hand',s,[.425,.600,.005],'fore'+s);g('leg',s,[.066,.42,0],'hips');g('shin',s,[.076,.245,.030],'leg'+s);g('foot',s,[.084,.060,.0],'shin'+s);
    g('wing',s+'0',W0,'fore'+s);J['wing'+s+'0'].pos=[s==='L'?W0[0]:-W0[0],W0[1],W0[2]];for(const i of [1,2])J['wing'+s+i]={pos:J['wing'+s+'0'].pos,parent:'wing'+s+'0'};}
  for(const [n,p] of [['skF',[0,.50,.09]],['skB',[0,.50,-.09]],['skL',[.11,.50,0]],['skR',[-.11,.50,0]]])J[n]={pos:p,parent:'hips'};
  const eP=(s)=>[[s*.165,1.000,-.050],[s*.215,1.140,-.060],[s*.258,1.300,-.055],[s*.272,1.462,-.030]],ec={L:chain(eP(1)),R:chain(eP(-1))},ets=[0,.36,.70];
  for(const s of 'LR')ets.forEach((t,i)=>{J['ear'+s+i]={pos:ec[s](t),parent:i?'ear'+s+(i-1):'head'};});
  const B=new Builder(J);B.rects={wingL:[0,0,.49,.36],wingR:[.51,0,.49,.36],coat:[0,.37,1,.20],head:[0,.58,.50,.24],ear:[.52,.58,.22,.30],waist:[.76,.58,.22,.24]};

  // 頭。頬は毛束で少し外へ張る
  B.sdf({name:'head',field:H,h:.028,mat:MAT.fur,furAt:faceFur,bone:'head',rect:'head',color:(x,y,z)=>mix3(mix3(NAVY,NAVYD,sstep(.0,-.22,z)*.35+sstep(.88,.80,y)*.45),hex('#7d79b0'),.5*Math.exp(-(x*x*.6+(y-.94)**2)/.012)*sstep(.1,.2,z)),uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return Math.abs(a)>1.9?null:[a/3.8+.5,(y-.77)/.42];}});
  // 銀の前髪: 大きく流れる巻き毛
  {const q=(x,y,z,l)=>{const h=H.hit([0,.985,0],[x,y-.985,z]);return V.add(h.p,h.n,l);},lk=(P,r,p,o=1)=>B.tube({name:'quiff',path:P,r:t=>r*Math.pow(Math.sin(PI*(.20+.80*t)),p)+.0012,flat:[1,.80],up:[0,0,1],seg:18,sides:12,capk:.7,color:(t,a)=>mix3(hex(SILVER),hex('#9c99b0'),.60*Math.pow(.5+.5*Math.sin(a*2*PI*6+t*5*o),2)+.15*t),mat:MAT.hair,fur:.003,bone:'head'});
    lk([q(.060,1.17,-.05,.006),q(.045,1.20,.03,.040),q(-.020,1.17,.085,.050),q(-.066,1.115,.125,.044),q(-.062,1.065,.165,.026),q(-.026,1.050,.190,.012)],.046,.75);
    lk([q(.080,1.17,-.03,.004),q(.072,1.19,.045,.034),q(.020,1.150,.110,.040),q(-.020,1.100,.150,.034),q(-.022,1.060,.185,.018),q(.006,1.052,.200,.008)],.036,.8,-1);
    lk([q(.020,1.19,-.07,.004),q(-.030,1.19,-.03,.034),q(-.085,1.16,.025,.040),q(-.115,1.110,.070,.026),q(-.108,1.085,.110,.012)],.034,.8);
    lk([q(.075,1.17,-.05,.010),q(.105,1.17,-.02,.040),q(.135,1.145,.020,.052),q(.128,1.135,.052,.036),q(.105,1.150,.056,.036)],.024,.75,-1);}
  // 鼻・口・牙・目
  const np=snap(H,0,.958);B.sdf({name:'nose',h:.0065,prims:[...mir([ell([.0115,np[1]+.002,np[2]+.001],[.0125,.0085,.010],'head',{k:.008})]),ell([0,np[1]-.005,np[2]+.003],[.0095,.008,.008],'head',{k:.010})],color:()=>hex('#3f3a5c'),mat:[.5,0,.15,0]});
  const seam=(x,y,l)=>{const h=H.hit([x*.4,y,.03],norm([x*.6,0,.25]));return V.add(h.p,h.n,l);};
  for(const s of [1,-1]){const L=s>0?'L':'R',p=[];for(let i=0;i<=8;i++){const t=i/8;p.push(seam(s*.078*t,.930-.014*Math.sin(PI*Math.min(1,t*1.1)*.9)+.014*t*t,.003));}J['mc'+L]={pos:p[8],parent:'head'};
    B.tube({name:'mouth',path:p,r:t=>.0033*(1-.5*t),seg:12,sides:5,color:'#2b2744',mat:MAT.fur,bone:t=>[['mc'+L,t*t+.0001],['head',1-t*t]]});
    // 小さな牙は口と一緒に開く
    const q=seam(s*.034,.915,.009);B.ball({name:'fang',at:xf(V.add(q,[0,-.004,0]),[PI,0,0]),r:[.0075,.0155,.006],seg:[7,5],color:'#fffaf0',mat:MAT.wet,bone:'mouth'});}
  mouth(B,H,{c:[0,.924,.2],w:.104,h:.078,origin:[0,.924,.05],lift:.007,tongue:'#ee9085',inner:'#7a2a34'});
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0245,.0395,.015],color:'#0f0c14',browC:'#38345a',browUp:.060,browOut:.012,browW:.05});
  // 大きな耳
  for(const [s,L] of [[1,'L'],[-1,'R']])cupEar(B,{path:ec[L],N:(t)=>norm([s*lerp(.42,.30,t),0,1]),wd:(t)=>Math.max(.0008,.166*Math.pow(Math.sin(PI*clamp(.10+t*.90)),.80)*lerp(1.0,.90,t)*(t>.999?0:1)),dp:.052,cup:1.72,nu:26,seg:18,rect:'ear',bone:'ear'+L,ts:ets,fur:.008,outer:'#5f5b90',inner:PINK,innerK:1,rim:[.955,.88],fade:[.0,.04,.985,.93]});

  // 体・脚・長い足
  B.sdf({name:'legs',h:.0235,prims:[ell([0,.455,0],[.122,.108,.104],'hips',{k:0}),...mir([cap([.060,.42,0],[.076,.245,.026],.068,.046,'legL',{k:.03}),cap([.076,.245,.026],[.084,.070,.0],.046,.036,'shinL',{k:.03})])],mat:MAT.fur,furAt:(x,y)=>y<.36?.007:0,color:(x,y,z)=>mix3(LEG,NAVYD,.35*sstep(.2,.05,y)),hide:(x,y,z)=>y>.52});
  for(const s of [1,-1]){const F='foot'+(s>0?'L':'R'),x=s*.088;B.sdf({name:'foot',h:.0165,floor:.003,prims:[ell([x,.040,.050],[.048,.038,.088],F,{k:0}),ell([x,.055,-.004],[.045,.050,.050],F,{k:.03}),ell([x-s*.020,.034,.128],[.028,.030,.036],F,{k:.010}),ell([x+s*.022,.034,.120],[.028,.030,.036],F,{k:.010})],mat:MAT.fur,color:(a,b)=>mix3(hex('#6f689a'),NAVYD,sstep(.04,0,b)*.6)});}

  // シャツと、二つの尖った裾のチョッキ
  const surf=(f,y,l)=>{const v=[Math.sin(f),0,Math.cos(f)],h=T0.hit([0,y,0],v,.5);return [h.p[0]+v[0]*l,y,h.p[2]+v[2]*l];};
  const wb=(x,y)=>[['breath',sstep(.50,.58,y)+.0001],['hips',1-sstep(.50,.58,y)]];
  B.grid({name:'shirt',nu:12,nv:6,fn:(u,v)=>surf((u-.5)*1.3,lerp(.60,.775,v),.010),color:'#fffaf0',mat:MAT.linen,bone:'chest'});
  B.grid({name:'waist',nu:28,nv:9,thick:.009,full:false,rect:'waist',fn:(u,v)=>{const f=(u-.5)*2.6,a=Math.abs(f),b=a<.34?.455-.052*(a/.34)+.030*sstep(.06,0,a):lerp(.403,.465,sstep(.34,1.1,a)),t=lerp(.625,.745,sstep(.02,.42,a)),y=lerp(b,t,v);return surf(f,y,.018+.012*sstep(.50,.44,y));},uv:(u,v,p)=>[u,(p[1]-.40)/.36],color:'#f6e8cc',edge:'#dcc497',mat:[.85,0,.3,.5],bone:wb});
  for(const y of [.585,.520]){for(const x of [.028])button(B,onto([x,y,surf(0,y,.030)[2]],[.1,0,1]),.0155,y>.55?'breath':'hips');}
  for(const y of [.655])B.ball({name:'button',p:surf(0,y,.012),r:[.007,.007,.005],seg:[8,5],color:GOLD,mat:MAT.gold,bone:'chest'});
  // 立ち襟と蝶ネクタイ
  B.lathe({name:'collar',p:[0,.735,-.005],rot:[.10,0,0],smooth:true,seg:20,profile:[[.082,-.02],[.090,.015],[.094,.046],[.090,.052],[.080,.045]],color:CREAM,mat:MAT.linen,bone:'chest'});
  for(const s of [1,-1])B.grid({name:'collar',nu:5,nv:4,thick:.007,fn:(u,v)=>{const f=s*(.10+u*.85),r=.098+.030*(1-v)*(1-u*.6);return [Math.sin(f)*r,.728+.056*v-.014*(1-v)*(1-u),Math.cos(f)*r-.002];},flip:s>0,color:'#fffaf0',edge:'#e3cfae',mat:MAT.linen,bone:'chest'});
  {const y=.727,z=.128;B.sdf({name:'bow',h:.0125,prims:[...mir([cap([.022,y,z],[.072,y+.004,z-.006],.017,.036,'chest',{k:.010}),ell([.078,y+.022,z-.010],[.019,.019,.018],'chest',{k:.014}),ell([.078,y-.018,z-.010],[.019,.019,.018],'chest',{k:.014}),cap([.028,y+.004,z+.022],[.068,y+.008,z+.027],.003,.005,'chest',{sub:1,k:.010})]),ell([0,y,z+.006],[.017,.022,.019],'chest',{k:.005})],mat:MAT.velvet,color:(x,q,w)=>mix3(hex('#4a4754'),hex('#26242e'),.6*sstep(z+.025,z-.01,w))});}

  // 燕尾服
  const cb=(x,y,z)=>{const up=sstep(.54,.66,y),lo=sstep(.48,.22,y),h=Math.max(0,1-up-lo),a=Math.atan2(x,z+.0001),c=Math.cos(a),s=Math.sin(a);return [['chest',up],['hips',h+.0001],[c>0?(s>0?'skL':'skR'):'skB',lo*c*c],[s>0?'skL':'skR',lo*s*s]];};
  const CP=(th,y,l=0)=>{const [,rx,rz]=ctAt(y),lo=sstep(.42,.14,y),w=.012*lo*Math.sin(th*6+.5);return [Math.sin(th)*(rx+w+l),y,Math.cos(th)*(rz+w+l)];};
  B.grid({name:'coat',nu:74,nv:16,thick:.013,rect:'coat',us:u=>u,fn:(u,v)=>{const q=1-2*Math.abs(u-.5),f0=.40+q*(PI-.40),b=hem(f0),y=lerp(b,.765,v),f=lerp(gap(y),PI,(f0-.40)/(PI-.40)),th=u<.5?f:2*PI-f;return CP(th,y);},uv:(u,v)=>[u,v],color:(u,v)=>mix3(hex(COAT),hex(COATD),.4*(.5+.5*Math.sin(u*41))*sstep(.7,0,v)),edge:'#6d6a7c',lining:'#5b4f7e',mat:[.9,0,.8,.45],bone:cb});
  // 剣襟
  for(const s of [1,-1]){B.grid({name:'lapel',nu:5,nv:10,thick:.009,fn:(u,v)=>{const y=lerp(.500,.768,v),gg=gap(y),w=v<.70?.34*Math.pow(v/.70,.85):lerp(.34,.16,(v-.70)/.30),f=gg-.015+u*w*(1+.35*v),p=CP(f,Math.min(y,.752),.012+.012*Math.sin(u*PI));return [s*p[0],p[1],p[2]];},flip:s<0,color:(u)=>mix3(hex('#5b5968'),hex('#3a3845'),.4*u),edge:'#7b788b',mat:MAT.velvet,bone:cb});
    const at=(f,y,l)=>{const p=CP(f,y,l),[,rx,rz]=ctAt(y);return onto([s*p[0],p[1],p[2]],norm([s*Math.sin(f)/rx,.05,Math.cos(f)/rz]));};
    button(B,at(.62,.512,.006),.0215,'hips');
    if(s>0){const Q=at(.98,.668,.012);for(const [x,h,r] of [[-.020,.046,.34],[0,.060,.0],[.020,.046,-.34]])B.ball({name:'chief',at:comp(Q,xf([x,h*.40,.008],[0,0,r])),r:[.0135,h*.62,.007],seg:[8,6],color:(p)=>mix3(hex('#f7d98e'),hex('#c98f3c'),.6*sstep(.004,.013,Math.abs(p[0]))),mat:[.4,.6,.2,0],bone:'chest'});B.box({name:'chief',at:comp(Q,xf([0,-.004,.007],[0,0,-.06])),size:[.066,.014,.010],round:.004,color:'#5b5968',mat:MAT.velvet,bone:'chest'});}}

  // 腕・白い袖口・指のある手
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=J['arm'+L].pos,b=J['fore'+L].pos,c=J['hand'+L].pos,d=norm(V.sub(c,b)),up='arm'+L,lo='fore'+L,ha='hand'+L,A=basisAlong(b,d);
    B.sdf({name:'sleeve',h:.0225,kappa:.03,prims:[ell(m([.112,.700,0]),[.068,.060,.066],[['chest',.5],[up,.5]],{k:0}),cap(a,b,.062,.054,up,{k:.03}),cap(b,V.add(b,d,.078),.054,.060,lo,{k:.03})],mat:[.9,0,.8,.45],color:(x,y,z)=>mix3(hex(COAT),hex(COATD),.6*Math.pow(.5+.5*Math.sin(x*s*88+z*30),3))});
    B.lathe({name:'cuff',at:A,smooth:true,seg:18,profile:[[.044,.080],[.056,.084],[.060,.104],[.064,.130],[.058,.136],[.046,.128]],color:t=>mix3(hex('#fffaf0'),hex('#dcc7a4'),t<.2||t>.8?.4:0),mat:MAT.linen,bone:lo});
    button(B,comp(A,onto([s*.012,.110,.060],[s*.2,0,1])),.0115,lo,{seg:10});
    const hp=V.add(c,d,.022),fg=(o,l,r)=>{const q=V.add(V.add(hp,d,.022),[0,0,o]),e=V.add(V.add(q,d,l),[0,.004,o*.7]);return cap(q,e,r,r*.80,ha,{k:.008});};
    B.sdf({name:'hand',h:.0145,prims:[cap(V.add(c,d,-.050),c,.030,.033,ha,{k:0}),ell(hp,[.038,.034,.040],ha,{k:.02}),...(s>0?[fg(-.026,.040,.0165),fg(.002,.052,.0175),fg(.029,.040,.0165)]:[-1,0,1].map(i=>ell(V.add(V.add(hp,d,.026),[0,-.006,i*.025]),[.022,.022,.0165],ha,{k:.007}))),cap(V.add(hp,[-s*.012,.010,.024]),V.add(hp,[s*.010,.036,.046]),.0175,.014,ha,{k:.012})],mat:MAT.fur,color:()=>hex('#6a6598')});}
  B.bakeAO([H,makeField([ell([0,.44,0],[.15,.22,.13],'x'),ell([0,.63,0],[.13,.12,.11],'x')])],{strength:.7,tint:[.42,.38,.48]});

  // 翼: 表と裏に星座を描く。体のそばは胸、外側は手首と2本の指の骨に付く
  const uvW=(p)=>[clamp((p[0]-.08)/.74),clamp((p[1]-.0)/.66)];
  for(const s of [1,-1]){const L=s>0?'L':'R',wb2=(u,v)=>{const c=sstep(.40,.72,u)*Math.pow(v,1.1),lo=c*sstep(.95,.70,u),a=sstep(.34,.02,u),k=sstep(.62,.34,u)*(1-a),e=1-c;return [['chest',c-lo+.0001],['hips',lo],['wing'+L+'0',e*(1-a-k)+.0001],['wing'+L+'1',e*a],['wing'+L+'2',e*k]].filter(q=>q[1]>0).slice(0,5);};
    const M=[.85,0,.5,.32],mk=(z,fl)=>B.grid({name:'wing',nu:34,nv:12,rect:'wing'+L,flip:fl,fn:(u,v)=>{const p=wingF(u,Math.max(v,.02));return [s*p[0],p[1],p[2]+z];},uv:(u,v,p)=>uvW([s*p[0],p[1]]),color:(u,v)=>mix3(hex(WING),hex('#433b6a'),.55*sstep(.2,1,Math.abs(Math.sin(u/.34*PI)))*(1-v*.3)),mat:M,bone:(x,y,z2,u,v)=>wb2(u,v)});
    mk(.004,s<0);mk(-.004,s>0);
    const T=(path,r,seg,w,col=RIM)=>B.tube({name:'rim',path:t=>{const p=path(t);return [s*p[0],p[1],p[2]];},r,seg,sides:6,color:t=>mix3(hex(col),hex('#b97f35'),.35*Math.sin(t*40)**2),mat:[.4,.75,.1,.1],bone:w});
    T(t=>wingF(0,t),t=>lerp(.0125,.0085,t),12,t=>wb2(0,t));T(t=>wingF(1,t),.0075,12,t=>wb2(1,t));
    for(const u of [.34,.68])T(t=>wingF(u,t),t=>lerp(.0065,.0055,t),10,t=>wb2(u,t),'#a37a56');
    T(t=>wingF(t*.34,1),t=>.0080+.004*Math.abs(2*t-1)**6,12,t=>wb2(t*.34,1));T(t=>wingF(.34+t*.34,1),t=>.0080+.004*Math.abs(2*t-1)**6,12,t=>wb2(.34+t*.34,1));}
  // 指揮棒（propRの原点は握り、+yが先）
  B.tube({name:'baton',path:[[0,-.045,0],[0,.13,0],[0,.300,0]],r:t=>lerp(.0085,.0050,t),seg:5,sides:8,color:GOLD,mat:MAT.gold,bone:'propR'});B.lathe({name:'baton',smooth:true,seg:10,profile:[[0,-.075],[.010,-.070],[.0145,-.055],[.0125,-.036],[.0085,-.024]],color:'#e3b25c',mat:MAT.gold,bone:'propR'});

  const spec={id:'nocta',height:1.48,seed:71,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.170,.905,.14,.055],cheekCol:'#e08aa0',breath:3.9,furContrast:1.1,breathAmp:.012,earLoose:.85,earK:[.30,.30,.35],kneeOut:.15,skirtFollow:.9,tailSway:0,
    base:{hRx:-.375,hRy:.150,hRz:.185,hRa:-.15,hRb:-.35,hRc:-1.95,eRx:-.55,eRy:-1,eRz:-.35, hLx:.385,hLy:.245,hLz:.090,hLa:.15,hLb:-.15,hLc:.95,eLx:.4,eLy:-1,eLz:-.35,
      pRx:-.392,pRy:.182,pRz:.210,pRa:.12,pRb:0,pRc:.50, wLa:.02,wLb:.10,wLc:.06,wLf:.0,wRa:.06,wRb:.22,wRc:-.10,wRf:.18,mo:.92,mc:.55,na:-.07,nc:-.04},
    // 爪先立ちで滑るような歩き。翼はたたんで後ろへ流す
    walk:{v0:.95,f0:1.18,stride:.36,duty:.56,lift:.060,sink:-.006,bob:.014,air:.014,sway:.008,roll:.022,twist:.10,arm:.030,armL:.8,armR:.5,lean:-.035,narrow:.35,toe:.75,heel:-.42,toeLen:.135},
    sit:{seat:.36,y:-.075,z:-.03,fz:.185,fy:.066,toe:.10,lean:-.04,skirt:.30,spread:1.0},
    sitPose(o,t,{C}){fold(o,C,.85,1);},
    thinkHand:[.075,.235,.200,-.3,.2,2.0,.7,-.9,.1],
    moods:{joy:{hLy:.05,hRy:.10,pRy:.10,mo:.40,wLc:.20,wRc:.20,earLa:-.10,earRa:-.10},happy:{wLc:.06,wRc:.06},anger:{earLa:.75,earRa:.75,hLy:-.16,hLx:-.08,wLf:.5,wRf:.3},sad:{earLa:.85,earRa:.85,earLc:-.35,earRc:.35,hLy:-.34,hLx:-.10,hRy:-.20,hRx:.06,pRy:-.20,pRx:.06,pRc:.5,wLf:.75,wRf:.55,wLb:.5,wRb:.4},surprise:{earLa:-.22,earRa:-.22,wLc:.28,wRc:.28,hLy:.05},think:{wLf:.75,wLb:.7,earRa:.15,earRc:-.12}},
    idle(o,t,{C,pulse}){const a=Math.sin(t*1.05);o[C.pRc]+=.10*Math.sin(t*2.1);o[C.hLy]+=.012*a;o[C.wLc]+=.05*a;o[C.wRc]+=.05*a;o[C.wLa]+=.04*Math.sin(t*.8);const p=pulse(t%6.1,2.2,2.27,2.33,2.5),q=pulse(t%9.3,6,6.07,6.13,6.3);o[C.earLa]-=.18*p;o[C.earRa]-=.18*q;const e=pulse(t%12,7,7.6,9.4,10);o[C.arc]+=e*.9;o[C.nc]+=.09*e*Math.sin(t*2.1);},
    walkPose(o,p,k,{C}){const a=Math.sin(p*2),m=.92*Math.min(1,k);for(const [q,v] of [['hLx',.205],['hLy',.010],['hLz',.165],['hLa',-.5],['hLb',-.2],['hLc',-.2+PI*.5],['hRx',-.215],['hRy',.045],['hRz',.185],['hRc',-1.75],['pRx',-.222],['pRy',.075],['pRz',.215],['pRc',.35]])o[C[q]]+=(v-o[C[q]])*m;o[C.pRc]+=.14*k*Math.sin(p);fold(o,C,.80,m,.55);o[C.wLb]+=.10*a*k;o[C.wRb]+=.10*a*k;o[C.wLc]+=.07*a*k;o[C.wRc]+=.07*a*k;o[C.fLp]+=.34*k;o[C.fRp]+=.34*k;},
    talk(o,t,{C}){const a=Math.sin(t*1.4),b=Math.sin(t*2.1+1);o[C.hLx]+=.0;o[C.hLy]+=-.07+.09*a;o[C.hLz]+=.07*b+.05;o[C.hLb]+=.35*a;o[C.wLc]+=.12*a-.05;o[C.wLb]+=.12*b;o[C.pRc]+=.28*Math.sin(t*2.8);o[C.hRc]+=.12*Math.sin(t*2.8);o[C.hRy]+=.03*b;o[C.pRy]+=.03*b;o[C.wRc]+=.05*b;},
    // 職業: 四拍子を振る。右手は下・内・外・上、左手は音のふくらみを支える
    work(o,t,{C,pulse}){const b=(t*1.45)%4,i=b|0,f=b-i,e=f*f*(3-2*f),X=[-.255,-.165,-.375,-.290],Y=[-.015,.085,.105,.275],n=(i+1)%4,ic=Math.sin(PI*f);
      const x=lerp(X[i],X[n],e),y=lerp(Y[i],Y[n],e)-.045*ic*(i===3?.2:1),z=.230+.035*ic;o[C.hRx]=x;o[C.hRy]=y;o[C.hRz]=z;o[C.pRx]=x-.012;o[C.pRy]=y+.030;o[C.pRz]=z+.028;o[C.pRa]=.75-.55*sstep(0,.28,y);o[C.pRc]=.25+(x+.27)*-1.5+.25*Math.cos(PI*f);o[C.hRc]=-1.75;
      const s=t*1.45/8*2*PI,w=.5+.5*Math.sin(s),br=pulse((t*1.45)%16,11,12,15,15.8);o[C.hLx]=lerp(.255,.385,w);o[C.hLy]=lerp(.055,.250,w)+.02*Math.sin(t*4.55);o[C.hLz]=lerp(.255,.110,w);o[C.hLb]=lerp(-.7,-.1,w);o[C.wLc]+=.16*w-.10+.06*ic;o[C.wLf]=.35*(1-w);o[C.wLb]+=.35*(1-w);o[C.wRc]+=.18*sstep(0,.28,y)-.05;o[C.wRb]+=.15;
      o[C.hy]+=.012*ic-.004;o[C.nb]+=(x+.27)*-.5+.10*Math.sin(s);o[C.na]+=.07*Math.cos(2*PI*f)*.6-.05*w;o[C.nc]+=.06*Math.sin(s*2);o[C.cc]+=.035*Math.sin(s*2);o[C.cb]+=.07*Math.sin(s);o[C.arc]+=br;o[C.mo]=.25+.5*w*(1-br);},
  };
  return {spec,builder:B};
}
// 翼をたたむ: 指を寄せ、背中側へ回す
const fold=(o,C,f,k,a=.15)=>{for(const [q,v] of [['wLf',f],['wRf',f],['wLb',.95],['wRb',.95],['wLa',a],['wRa',a],['wLc',-.10],['wRc',-.10]])o[C[q]]+=(v-o[C[q]])*k;};

const star=(g,x,y,r,c='#f8d27c')=>{g.save();g.translate(x,y);g.fillStyle=c;for(const [k,a] of [[1,0],[.5,PI/4]]){g.save();g.rotate(a);g.beginPath();for(let i=0;i<8;i++){const q=i*PI/4,R=(i%2?.15:1)*r*k*(k===1&&i%4===2?1.25:1);i?g.lineTo(Math.sin(q)*R,-Math.cos(q)*R):g.moveTo(0,-R);}g.closePath();g.fill();g.restore();}g.fillStyle='#fff3c8';g.beginPath();g.arc(0,0,r*.14,0,7);g.fill();g.restore();};
const con=(g,w,h,pts,links,big)=>{const P=pts.map(([x,y])=>[x*w,(1-y)*h]);g.strokeStyle='#e9bb62';g.lineWidth=5;for(const [a,b] of links)line(g,[P[a],P[b]]);P.forEach(([x,y],i)=>{g.fillStyle='#f2c66c';g.beginPath();g.arc(x,y,9,0,7);g.fill();if(big.includes(i))star(g,x,y,34);});};
const night=(g,w,h,seed)=>{const r=rng(seed);for(let i=0;i<260;i++){g.strokeStyle=r()<.5?'rgba(150,136,200,.16)':'rgba(40,32,74,.20)';g.lineWidth=2+r()*4;const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*24,y+24+r()*50);g.stroke();}for(let i=0;i<150;i++){g.fillStyle=`rgba(246,212,138,${(.35+r()*.6).toFixed(2)})`;g.beginPath();g.arc(r()*w,r()*h,1.5+r()*3.6,0,7);g.fill();}};
// 翼の絵の座標: x=(世界x-.08)/.74, y=世界y/.66（リグの置き姿勢）
const PAINT={
  wingL(g,w,h){night(g,w,h,5);con(g,w,h,[[.30,.30],[.36,.43],[.38,.56],[.50,.53],[.56,.70],[.52,.36],[.45,.62]],[[0,1],[1,3],[2,1],[3,4],[3,5]],[0,2,5,4]);for(const [x,y,r] of [[.68,.76,48],[.78,.56,60],[.66,.48,38],[.88,.46,30],[.30,.66,26],[.60,.24,28],[.44,.22,24],[.62,.60,18]])star(g,w*x,h*(1-y),r);
    g.fillStyle='#f4c96e';g.beginPath();g.arc(w*.30,h*.22,17,0,7);g.arc(w*.308,h*.205,14,0,7,true);g.fill('evenodd');},
  wingR(g,w,h){night(g,w,h,9);con(g,w,h,[[.30,.36],[.40,.50],[.48,.36],[.57,.52],[.60,.70],[.68,.44]],[[0,1],[1,2],[2,3],[3,4],[3,5]],[0,2,4]);for(const [x,y,r] of [[.78,.60,52],[.70,.74,30],[.86,.46,28],[.44,.68,28],[.58,.22,34],[.40,.24,26],[.76,.42,20]])star(g,w*x,h*(1-y),r);},
  coat(g,w,h){const r=rng(3);for(let i=0;i<700;i++){g.strokeStyle=r()<.5?'rgba(130,126,150,.12)':'rgba(16,14,24,.18)';g.lineWidth=2;const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*8,y+10+r()*18);g.stroke();}
    stitch(g,[[0,h*.965],[w,h*.965]],{w:3,color:'#8b879c',dash:[12,9]});stitch(g,[[w*.5,h*.10],[w*.5,h*.95]],{w:3,color:'#77738a',dash:[12,9]});},
  head(g,w,h){const P=(a,y)=>[(a/3.8+.5)*w,(1-(y-.77)/.42)*h];for(const s of [1,-1]){const [x,y]=P(s*.80,.905);star(g,x,y,h*.125,'#f6cd76');for(const [a,q,k] of [[1.02,.898,.046],[.98,.930,.030],[.62,.878,.026]]){const [X,Y]=P(s*a,q);star(g,X,Y,h*k,'#efbe7a');}for(const [a,q] of [[1.05,.872],[.72,.945],[.95,.868]]){const [X,Y]=P(s*a,q);g.fillStyle='#f2c98a';g.beginPath();g.arc(X,Y,h*.007,0,7);g.fill();}}},
  // 耳の内側の筋
  ear(g,w,h){const r=rng(6);for(let i=0;i<30;i++){const y=h*(1.05-.94*(i+r()*.6)/30);g.strokeStyle=i%3?'rgba(214,120,112,.20)':'rgba(255,214,196,.30)';g.lineWidth=2+r()*4;g.beginPath();g.moveTo(w*.03,y);g.bezierCurveTo(w*.10,y-h*(.10+r()*.04),w*.34,y-h*(.13+r()*.05),w*.47,y-h*.02);g.stroke();}
    const s=g.createLinearGradient(0,0,w*.5,0);s.addColorStop(0,'rgba(120,70,110,.35)');s.addColorStop(.2,'rgba(120,70,110,0)');s.addColorStop(.8,'rgba(120,70,110,0)');s.addColorStop(1,'rgba(120,70,110,.35)');g.fillStyle=s;g.fillRect(w*.02,0,w*.46,h);},
  waist(g,w,h){const r=rng(2);g.strokeStyle='rgba(196,164,112,.35)';g.lineWidth=2;for(let i=0;i<260;i++){const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+4,y+10);g.stroke();}stitch(g,[[w*.5,h*.05],[w*.5,h*.88]],{w:3,color:'#c9a76a'});for(const s of [-1,1])stitch(g,[[w*(.5+s*.03),h*.97],[w*(.5+s*.13),h*.985]],{w:3,color:'#c9a76a'});},
};
