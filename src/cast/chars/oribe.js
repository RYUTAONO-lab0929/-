// オリベ: カメの茶人。苔色の体、六角もようの大きな甲羅、白いひげと長い眉、茶の羽織、手に緑釉の茶わん。
import {ell,cap,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,norm,chain,V} from '../build.js';
import {eyes,mouth,snap} from '../face.js';
import {stitch,curve,rng} from '../paint.js';
import {basisAlong,skirtBones} from '../parts.js';

const PI=Math.PI,MOSS=hex('#93a56f'),MOSSD=hex('#66794c'),PALE=hex('#c5c892'),HAIR='#fffaf0',HAIRD='#cfc0a6',HAO='#8a6248',HAOD='#5d3e2d',ROBE='#efe6c8',ROBED='#cdbf94',OBI='#5f7a58',OBID='#40573d',GOLD='#f3cc78';
const headF=()=>makeField([
  ell([0,1.015,.006],[.230,.184,.210],'head',{k:0}),...mir([ell([.112,.945,.046],[.148,.110,.172],'head',{k:.08})]),
  ell([0,.965,.175],[.098,.068,.070],'head',{k:.06}),ell([0,.990,.232],[.036,.026,.022],'head',{k:.032}),ell([0,.905,.120],[.085,.040,.080],'head',{k:.04}),
]);
const EY=[.114,1.026];
const torso=()=>makeField([ell([0,.60,0],[.172,.140,.142],'breath',{k:0}),ell([0,.43,0],[.186,.160,.166],'hips',{k:.09}),cap([0,.68,0],[0,.88,.0],.090,.092,'chest',{k:.05})]);
// 着物と羽織の型紙: [高さ, 半径x, 半径z]
const RB=[[.112,.226,.226],[.20,.224,.220],[.32,.216,.206],[.43,.208,.192],[.52,.198,.176],[.60,.190,.166]];
const HA=[[.165,.296,.282],[.25,.288,.272],[.38,.270,.246],[.52,.248,.218],[.63,.236,.198],[.70,.208,.172],[.745,.160,.140],[.775,.116,.112]];
const at=(T,y)=>{let a=0,b=1;const c=chain(T);for(let i=0;i<22;i++){const m=(a+b)/2;c(m)[0]<y?a=m:b=m;}return c(a);};
const gap=(y)=>lerp(.56,.34,sstep(.16,.62,y))+.10*sstep(.68,.76,y);
// 甲羅: 後ろへふくらむ丸い盾。六角のうろこを一枚ずつ盛り上げる
const SC=[0,.622,-.118],SR=[.548,.442,.255],HX=.168;
const hexAt=(x,y)=>{ // 最寄りの六角の中心と、縁までの近さ
  const h=HX*Math.sqrt(3)/2;let best=null,e2=9,d1=9;const j0=Math.round(y/h);for(let j=j0-1;j<=j0+1;j++){const o=(j&1)?HX/2:0,i0=Math.round((x-o)/HX);for(let i=i0-1;i<=i0+1;i++){const cx=i*HX+o,cy=j*h,d=Math.hypot(x-cx,y-cy);if(d<d1){e2=d1;d1=d;best=[cx,cy];}else if(d<e2)e2=d;}}
  return {c:best,d:d1,e:(e2-d1)/2};};
const RIM=.885;
const shellP=(u,v)=>{const a=u*2*PI,r=v,X=Math.sin(a)*r,Y=Math.cos(a)*r,zz=Math.sqrt(Math.max(0,1-r*r)),x=X*SR[0],y=Y*SR[1];let l=0;
  if(r<RIM){const q=hexAt(x,y);l=.026*sstep(.001,.024,q.e)+.012*sstep(.075,.0,q.d);l*=sstep(RIM,RIM-.04,r);}
  else{const k=Math.abs(Math.sin(a*10));l=.022*sstep(RIM,RIM+.03,r)*sstep(.0,.35,k);}
  return [SC[0]+x*(1+l*.6),SC[1]+y*(1+l*.6),SC[2]-zz*SR[2]-l*.95];};

export function build(){
  const H=headF(),T0=torso(),eL=snap(H,EY[0],EY[1]),eR=[-eL[0],eL[1],eL[2]],mz=snap(H,0,.930)[2];
  const J={hips:{pos:[0,.370,0]},chest:{pos:[0,.540,0],parent:'hips'},breath:{pos:[0,.58,0],parent:'chest'},head:{pos:[0,.830,-.005],parent:'chest'},mouth:{pos:[0,.936,mz],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[eL[0],eL[1]+.056,eL[2]-.01],'head');
    g('arm',s,[.170,.680,.005],'chest');g('fore',s,[.292,.562,.012],'arm'+s);g('hand',s,[.392,.455,.026],'fore'+s);g('leg',s,[.096,.320,0],'hips');g('shin',s,[.103,.195,.030],'leg'+s);g('foot',s,[.110,.070,.0],'shin'+s);}
  for(const [n,p] of [['skF',[0,.42,.12]],['skB',[0,.42,-.12]],['skL',[.15,.42,0]],['skR',[-.15,.42,0]]])J[n]={pos:p,parent:'hips'};
  J.tail0={pos:[0,.21,-.20],parent:'hips'};J.beard={pos:[0,.915,.165],parent:'head'};
  const B=new Builder(J);B.rects={haori:[0,0,1,.30],head:[0,.31,.56,.26],shell:[.57,.31,.42,.42],robe:[0,.58,.55,.20],cup:[0,.80,.50,.14]};

  // 頭。額と頬にうすい六角もよう
  B.sdf({name:'head',field:H,h:.0225,mat:MAT.scale,bone:'head',rect:'head',color:(x,y,z)=>mix3(mix3(mix3(MOSS,MOSSD,sstep(1.08,1.18,y)*.45+sstep(-.02,-.2,z)*.4),PALE,.85*sstep(.985,.915,y+.12*Math.abs(x)*sstep(.1,.2,Math.abs(x)))*sstep(-.05,.10,z)),hex('#e9b58c'),.30*Math.exp(-((Math.abs(x)-.158)**2+(y-.962)**2)/.0026)),
    uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return Math.abs(a)>2.2?null:[a/4.4+.5,(y-.84)/.36];}});
  // 首
  B.tube({name:'neck',path:[[0,.70,-.004],[0,.79,.0],[0,.90,.0]],r:t=>.104+.006*Math.sin(t*PI*3),seg:7,sides:18,caps:false,color:t=>mix3(MOSSD,MOSS,t),mat:MAT.scale,bone:t=>[['chest',1.0001-sstep(.35,.9,t)],['head',sstep(.35,.9,t)]]});
  // 鼻の穴・口・目
  for(const s of [1,-1]){const h=H.hit([s*.015,.999,0],[0,.10,1]);B.ball({name:'nose',at:onto(h.p,h.n,[0,1,0],-.001),r:[.0050,.0066,.003],seg:[8,5],color:'#4d5636',mat:MAT.scale,bone:'head'});}
  const seam=(x,y,l)=>{const h=H.hit([x*.4,y,.03],norm([x*.6,0,.25]));return V.add(h.p,h.n,l);};
  for(const s of [1,-1]){const L=s>0?'L':'R',p=[];for(let i=0;i<=8;i++){const t=i/8;p.push(seam(s*.092*t,.945-.010*Math.sin(PI*Math.min(1,t*1.08)*.86)+.018*t*t,.002));}J['mc'+L]={pos:p[8],parent:'head'};
    B.tube({name:'mouth',path:p,r:t=>.0038*(1-.5*t),seg:14,sides:5,color:'#55603c',mat:MAT.scale,bone:t=>[['mc'+L,t*t+.0001],['head',1-t*t]]});}
  mouth(B,H,{c:[0,.938,.2],w:.094,h:.060,origin:[0,.938,.05],lift:.006,tongue:'#e58f84',inner:'#7c3434'});
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0230,.0370,.0145],browC:'#e9dcc0',browUp:.056,browOut:-.030,browW:.05});
  // まぶたの線
  for(const s of [1,-1]){const h=[-1,-.5,0,.5,1].map(k=>{const x=s*EY[0]+k*.030,y=EY[1]+.036-.012*k*k,q=H.hit([x,y,0],[0,0,1]);return V.add(q.p,q.n,.0015);});B.tube({name:'lid',path:h,r:t=>.0046*Math.sin(PI*(.12+.76*t)),seg:9,sides:5,color:'#6d7d4e',mat:MAT.scale,bone:'head'});}
  // 白い毛の束
  const lock=(name,P,r,bone,o={})=>B.tube({name,path:P,r:t=>r*Math.pow(Math.sin(PI*((o.a??.22)+(1-(o.a??.22))*t)),o.p??.8)+.0010,flat:o.flat||[1,.70],up:o.up||[0,0,1],seg:o.seg||12,sides:o.sides||9,capk:.7,color:(t,a)=>mix3(hex(HAIR),hex(HAIRD),.60*Math.pow(.5+.5*Math.sin(a*2*PI*4+t*4),2)+.10*t),mat:MAT.hair,fur:.004,bone});
  // 長い眉: 目の上から外へ垂れる
  for(const s of [1,-1]){const L='brow'+(s>0?'L':'R'),q=(x,y,l)=>{const h=H.hit([0,1.0,0],norm([x,y-1.0,.17]));return V.add(h.p,h.n,l);};
    lock('brow',[q(s*.046,1.092,.008),q(s*.100,1.112,.018),q(s*.160,1.090,.022),[s*.236,1.020,.110],[s*.256,.935,.105]],.0250,L,{seg:16,a:.18});
    lock('brow',[q(s*.066,1.108,.012),q(s*.115,1.128,.020),q(s*.172,1.100,.020),[s*.250,1.040,.080]],.0180,L,{seg:12});}
  // 口ひげと、胸まで届くあごひげ
  for(const s of [1,-1]){lock('beard',[seam(s*.010,.963,.010),seam(s*.052,.962,.016),seam(s*.105,.938,.018),[s*.158,.880,.176],[s*.172,.825,.170]],.0200,(t)=>[['head',1.0001-.6*sstep(.4,1,t)],['beard',.6*sstep(.4,1,t)]],{seg:15,a:.20});}
  {const bb=(x,y)=>{const k=sstep(.900,.780,y);return [['head',1-k+.0001],['beard',k]];},C=(x0,x1,y1,z1,r,b=.0,y0=.900-x0*x0*4.2)=>[cap([x0,y0,.165-Math.abs(x0)*.15],[lerp(x0,x1,.5)*1.12,lerp(.893,y1,.52),z1+.014+b],r,r*1.02,'beard',{k:.018}),cap([lerp(x0,x1,.5)*1.12,lerp(.893,y1,.52),z1+.014+b],[x1,y1,z1],r*1.02,r*.14,'beard',{k:.018})];
    B.sdf({name:'beard',h:.0180,prims:[ell([0,.884,.150],[.074,.034,.052],'beard',{k:0}),...C(0,.004,.640,.262,.044,.008),...C(-.046,-.040,.680,.246,.036),...C(.046,.044,.690,.244,.036),...C(-.078,-.088,.745,.214,.028),...C(.078,.088,.750,.214,.028)],mat:MAT.fur,fur:.008,bone:bb,color:(x,y,z)=>mix3(hex(HAIR),hex(HAIRD),.55*Math.pow(.5+.5*Math.sin(x*125+Math.sin(y*22)*1.6),3)+.15*sstep(.85,.70,y))});}

  // 足と短い尾
  B.sdf({name:'legs',h:.0230,prims:[ell([0,.40,0],[.150,.110,.140],'hips',{k:0}),...mir([cap([.096,.320,0],[.103,.195,.026],.090,.078,'legL',{k:.05}),cap([.103,.195,.026],[.110,.080,.004],.078,.082,'shinL',{k:.04})])],mat:MAT.scale,color:(x,y)=>mix3(MOSS,MOSSD,.3+.3*sstep(.2,.05,y)),hide:(x,y)=>y>.30});
  for(const s of [1,-1]){const F='foot'+(s>0?'L':'R'),x=s*.112;B.sdf({name:'foot',h:.0165,floor:.003,prims:[ell([x,.058,.028],[.092,.060,.108],F,{k:0}),ell([x,.080,-.01],[.082,.056,.078],F,{k:.03})],mat:MAT.scale,color:(a,b)=>mix3(MOSS,MOSSD,.2+.5*sstep(.05,0,b))});
    for(const i of [-1,0,1])B.ball({name:'foot',at:xf([x+i*.046,.030,.122-Math.abs(i)*.018],[.2,i*.35,0]),r:[.0215,.0230,.0200],seg:[10,7],color:'#eee0b8',mat:[.5,0,.1,0],bone:F});}
  B.sdf({name:'tail',h:.0190,prims:[cap([0,.215,-.20],[.0,.135,-.315],.056,.020,'tail0',{k:0}),cap([0,.135,-.315],[.006,.120,-.360],.020,.006,'tail0',{k:.02})],mat:MAT.scale,color:(x,y,z)=>mix3(MOSS,MOSSD,.3+.4*sstep(-.24,-.34,z))});

  // 着物
  const bw=(x,y)=>[['breath',sstep(.74,.66,y)*sstep(.48,.55,y)+.0001],['chest',sstep(.66,.74,y)],['hips',sstep(.55,.48,y)]],skb=skirtBones(.42,.18),cb=(x,y,z)=>y>.42?bw(x,y):skb(x,y,z);
  const surf=(f,y,l)=>{const v=[Math.sin(f),0,Math.cos(f)],h=T0.hit([0,y,0],v,.5);return [h.p[0]+v[0]*l,y,h.p[2]+v[2]*l];};
  const RP=(th,y,l=0)=>{const [,rx,rz]=at(RB,y),w=.006*sstep(.42,.12,y)*Math.sin(th*7+1);return [Math.sin(th)*(rx+w+l),y,Math.cos(th)*(rz+w+l)];};
  B.grid({name:'robe',nu:52,nv:10,closed:true,thick:.010,rect:'robe',fn:(u,v)=>RP((u-.5)*2*PI,lerp(.112,.60,v)),uv:(u,v)=>[u,v],color:(u,v)=>mix3(hex(ROBE),hex(ROBED),.35*Math.pow(.5+.5*Math.sin((u-.5)*2*PI*7+1+PI),3)*(1-v)+.10),edge:'#d8cb9f',lining:ROBED,mat:MAT.linen,bone:cb});
  B.grid({name:'robe',nu:26,nv:6,fn:(u,v)=>surf((u-.5)*3.2,lerp(.56,.80,v),.022),color:(u,v)=>mix3(hex(ROBE),hex(ROBED),.15),mat:MAT.linen,bone:bw});
  // 重ねたえり
  for(const [s,l,c,cd,w] of [[-1,.026,'#fffaf0','#dccdb0',.018],[-1,.034,'#7c9470','#566e4c',.023],[1,.044,'#7c9470','#566e4c',.023]]){const P=[surf(s*1.12,.760,-.020),surf(s*.84,.742,l-.026),surf(s*.52,.690,l+.004),surf(s*.18,.610,l),surf(-s*.22,.530,l-.004)];
    B.tube({name:'collar',path:P.map(p=>s<0&&l<.03?[p[0]*1.0,p[1]+.020,p[2]]:p),r:w,flat:[.32,1],up:[0,0,1],seg:18,sides:8,color:(t,a)=>mix3(hex(c),hex(cd),.5*Math.pow(Math.abs(Math.sin(a*2*PI)),8)),mat:MAT.linen,bone:(t,p)=>bw(p[0],p[1])});}
  // 帯
  B.grid({name:'obi',nu:40,nv:4,closed:true,thick:.010,full:false,fn:(u,v)=>{const a=u*2*PI,y=lerp(.420,.512,v),p=RP(a,y,.012+.005*Math.sin(v*PI));return p;},color:(u,v)=>mix3(hex(OBI),hex(OBID),.35+.35*Math.sin(v*PI*6)),edge:'#87a07c',mat:MAT.felt,bone:bw});

  // 羽織。前が開き、背は甲羅の下へ入る
  const HP=(th,y,l=0)=>{const [,rx,rz]=at(HA,y),lo=sstep(.50,.16,y),w=.013*lo*Math.sin(th*6+.9);return [Math.sin(th)*(rx+w+l),y,Math.cos(th)*(rz+w+l)];},TH1=2.25;
  const hb=(x,y,z)=>{const lo=sstep(.46,.22,y),up=sstep(.52,.64,y),h=Math.max(0,1-lo-up),a=Math.atan2(x,z),c=Math.max(0,Math.cos(a))**2,s=1-c;return [['chest',up],['hips',h+.0001],[x>0?'skL':'skR',lo*(s+.5*c)],['skF',lo*c*.5]];};
  for(const s of [1,-1]){B.grid({name:'haori',nu:30,nv:15,thick:.013,flip:s<0,rect:'haori',fn:(u,v)=>{const y=lerp(.165,.770,v),th=lerp(gap(y),TH1,u),p=HP(th,y+.006*(1-v)*Math.sin(th*6+2));return [s*p[0],p[1],p[2]];},uv:(u,v)=>[s>0?.5+u*.5:.5-u*.5,v],color:(u,v)=>mix3(hex(HAO),hex(HAOD),.45*Math.pow(.5+.5*Math.sin(lerp(.5,TH1,u)*6+.9+PI),2)*(1-v)+.15*v),edge:'#a87c5c',lining:'#c9a878',mat:[.92,0,.5,.8],bone:hb});
    // 前のえり
    B.grid({name:'haori',nu:4,nv:16,thick:.010,flip:s<0,fn:(u,v)=>{const y=lerp(.170,.768,v),f=gap(y)-.020+u*(.155+.05*v),p=HP(f,y,.013+.006*Math.sin(u*PI));return [s*p[0],p[1],p[2]];},color:(u,v)=>mix3(hex('#a57a58'),hex('#7a5540'),.5*Math.abs(u-.5)*2),edge:'#c49a70',mat:[.9,0,.5,.7],bone:hb});}
  // 腕: 羽織のたっぷりした袖と、つめのある手
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=J['arm'+L].pos,b=J['fore'+L].pos,c=J['hand'+L].pos,d=norm(V.sub(c,b)),up='arm'+L,lo='fore'+L,ha='hand'+L,A=basisAlong(b,d);
    B.sdf({name:'sleeve',h:.0245,kappa:.035,prims:[ell(m([.152,.678,.002]),[.078,.072,.080],[['chest',.5],[up,.5]],{k:0}),cap(a,b,.076,.084,up,{k:.04}),cap(b,V.add(b,d,.030),.084,.080,lo,{k:.04})],mat:[.92,0,.5,.8],color:(x,y,z)=>{const q=(x*s-.17)*.7-(y-.68)*.7;return mix3(hex(HAO),hex(HAOD),.45*Math.pow(.5+.5*Math.sin(q*60+z*22),3)*sstep(.02,.10,q)+.1);}});
    // 袖口: 下に向かってふくらむ。dnは茶わんを持つ姿勢で「下」になる向き
    const dn=norm([s*-.10,-.45,-.88]),dq=V.sub(dn,d.map(v=>v*V.dot(dn,d))),X=A.n([1,0,0]),Z=A.n([0,0,1]),pa=Math.atan2(V.dot(dq,X),V.dot(dq,Z));
    B.grid({name:'sleeve',at:A,closed:true,nu:30,nv:7,thick:.011,fn:(u,v)=>{const t=u*2*PI,k=.5+.5*Math.cos(t-pa),r=lerp(.080,.086,v)+.052*Math.pow(k,1.6)*Math.pow(v,1.1);return [Math.sin(t)*r,-.004+.108*v,Math.cos(t)*r];},color:(u,v)=>mix3(hex(HAO),hex(HAOD),.35*Math.pow(.5+.5*Math.sin(u*2*PI*5),3)),edge:'#c49a70',lining:'#c9a878',mat:[.92,0,.5,.8],bone:lo});
    B.lathe({name:'cuff',at:A,smooth:true,seg:18,profile:[[.052,.060],[.062,.085],[.066,.112],[.060,.120],[.050,.112]],color:t=>mix3(hex(ROBE),hex(ROBED),t>.7?.6:.1),mat:MAT.linen,bone:lo});
    const hp=V.add(c,d,.022);B.sdf({name:'hand',h:.0175,prims:[cap(V.add(c,d,-.055),c,.044,.048,ha,{k:0}),ell(hp,[.054,.050,.054],ha,{k:.03}),...[-1,0,1].map(i=>ell(V.add(V.add(hp,d,.032),[0,0,i*.030]),[.025,.025,.021],ha,{k:.012})),ell(V.add(hp,[-s*.036,.006,.036]),[.021,.026,.021],ha,{k:.012})],mat:MAT.scale,color:(x,y,z)=>mix3(MOSS,MOSSD,.15+.2*sstep(.06,.0,V.dot(V.sub([x,y,z],c),d)))});
    for(const i of [-1,0,1])B.ball({name:'hand',p:V.add(V.add(hp,d,.052),[0,0,i*.032]),r:[.0105,.0105,.0095],seg:[7,5],color:'#eee0b8',mat:[.5,0,.1,0],bone:ha});}

  // 甲羅
  const shb=(x,y)=>[['chest',sstep(.38,.62,y)+.0001],['hips',1-sstep(.38,.62,y)]];
  B.grid({name:'shell',nu:120,nv:34,closed:true,rect:'shell',vs:t=>Math.max(.004,Math.pow(t,.92)),flip:true,fn:shellP,uv:(u,v,p)=>[clamp(.5-(p[0]-SC[0])/(SR[0]*2.16)),clamp(.5+(p[1]-SC[1])/(SR[1]*2.16))],
    color:(u,v)=>{const a=u*2*PI,x=Math.sin(a)*v*SR[0],y=Math.cos(a)*v*SR[1];if(v>=RIM)return mix3(hex('#c9a35c'),hex('#7d6a3c'),.7*sstep(.4,.0,Math.abs(Math.sin(a*10))));const q=hexAt(x,y);return mix3(mix3(hex('#d3ab5e'),hex('#7f8f4e'),sstep(.018,.066,q.d)),hex('#4f5a34'),sstep(.012,.0,q.e)*.9);},mat:[.46,0,.12,0],bone:shb});
  // 甲羅のふちと、前側の淡い面
  B.tube({name:'shell',path:t=>{const a=t*2*PI;return [SC[0]+Math.sin(a)*SR[0]*1.002,SC[1]+Math.cos(a)*SR[1]*1.002,SC[2]-.006];},r:t=>.033+.004*Math.abs(Math.sin(t*2*PI*10)),flat:[.72,1],up:[0,1,0],seg:80,sides:9,caps:false,color:t=>mix3(hex('#d6b26c'),hex('#85703f'),.7*sstep(.4,.0,Math.abs(Math.sin(t*2*PI*10)))),mat:[.46,0,.12,0],bone:(t,p)=>shb(p[0],p[1])});
  B.grid({name:'shell',nu:48,nv:5,closed:true,fn:(u,v)=>{const a=u*2*PI,r=lerp(.30,1,v);return [SC[0]+Math.sin(a)*SR[0]*r,SC[1]+Math.cos(a)*SR[1]*r,SC[2]+.010-.020*(1-v)];},color:(u,v)=>mix3(hex('#cdbb86'),hex('#a08d55'),.6*Math.pow(.5+.5*Math.cos(u*2*PI*10),4)+.3*(1-v)),mat:[.6,0,.1,0],bone:shb});

  B.bakeAO([H,makeField([ell([0,.45,0],[.20,.26,.18],'x'),ell([0,.62,0],[.18,.14,.15],'x')])],{strength:.68,tint:[.46,.42,.32]});
  // 茶わん（propRの原点が中心）。白い土に緑の釉薬がたれる
  {const b='propR',R=.074,h=.084,wall=(t)=>lerp(.046,R,Math.pow(t,.55))+.0015*Math.sin(t*19);
    B.grid({name:'cup',nu:36,nv:8,closed:true,rect:'cup',fn:(u,v)=>{const a=(u-.5)*2*PI,r=wall(v)*(1+.018*Math.sin(a*3+1));return [Math.sin(a)*r,-h/2+h*v+.0015*Math.sin(a*2),Math.cos(a)*r];},color:'#f0e4c8',mat:[.22,0,0,0],bone:b});
    B.lathe({name:'cup',smooth:true,seg:28,profile:[[wall(1),h/2-.001],[wall(1)-.001,h/2+.004],[wall(1)-.006,h/2+.004],[wall(1)-.009,h/2-.004],[wall(1)-.012,h/2-.022]],color:t=>mix3(hex('#4f8a62'),hex('#356647'),t),mat:[.18,0,0,0],bone:b});
    B.lathe({name:'cup',seg:24,smooth:true,profile:[[.001,h/2-.0165],[.030,h/2-.0170],[wall(1)-.0095,h/2-.0180]],inv:true,color:t=>mix3(hex('#a9c256'),hex('#8dab45'),t),mat:[.20,0,0,0],bone:b});
    B.lathe({name:'cup',seg:20,smooth:true,profile:[[0,-h/2-.012],[.030,-h/2-.012],[.034,-h/2-.006],[.033,-h/2+.002],[.048,-h/2+.003]],color:'#c9ab7e',mat:[.6,0,0,0],bone:b});
    for(const [x,z,r] of [[.016,.010,.0040],[-.020,-.006,.0032],[.004,-.022,.0028]])B.ball({name:'cup',p:[x,h/2-.0165,z],r:[r,.0016,r],seg:[7,4],color:'#dbe6a2',mat:MAT.wet,bone:b});}

  const spec={id:'oribe',height:1.19,seed:173,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.158,.962,.150,.050],cheekCol:'#e88f74',breath:5.6,breathAmp:.013,browAlways:true,kneeOut:.35,skirtFollow:.7,tailK:[.6],tailSway:.10,
    sway:[{bone:'beard',a:.35,c:.40}],
    base:{hLx:.108,hLy:.0,hLz:.262,hLa:-1.039,hLb:.304,hLc:-1.302,eLx:.8,eLy:-.7,eLz:-.1, hRx:-.108,hRy:.0,hRz:.262,hRa:-1.039,hRb:-.304,hRc:1.302,eRx:-.8,eRy:-.7,eRz:-.1,pRx:0,pRy:.018,pRz:.312,eye:.88,mc:.55,mo:.0,na:.03},
    walk:{v0:.50,f0:.66,stride:.27,duty:.70,lift:.045,sink:.006,bob:.012,sway:.028,roll:.055,twist:.06,arm:.0,armL:0,armR:0,lean:.05,narrow:.85,toe:.18,heel:.14,toeLen:.13},
    sit:{seat:.17,y:-.105,z:.0,fz:.225,fy:.085,toe:.35,lean:-.02,skirt:.34,spread:1.0},
    moods:{joy:{hop:.25,hLy:.06,hRy:.06,pRy:.06,mo:.7},surprise:{hLy:.04,hRy:.04,pRy:.04,hop:.1},anger:{brow:-.010},sad:{hLy:-.03,hRy:-.03,pRy:-.03},happy:{mo:.35},think:{hLx:-.030,hLy:.155,hLz:.012,hLa:-.55,hLc:-.30,oL:0,nb:.10}},
    // 目を細めて、茶わんの中をのぞく
    idle(o,t,{C,pulse}){const p=pulse(t%13,4,5,8,9.2),q=pulse(t%13,9.6,10.4,12,12.9);o[C.na]+=.16*p;o[C.gy]-=.6*p;o[C.eye]-=.16*p;o[C.arc]+=q;o[C.nc]+=.03*q*Math.sin(t*1.1);o[C.pRa]+=.03*Math.sin(t*.7);},
    walkPose(o,p,k,{C}){o[C.na]+=.05*k*Math.cos(2*p);o[C.pRa]+=.03*k*Math.sin(2*p);o[C.sa]+=.10*k*Math.sin(2*p);},
    // 片手は茶わんを支えたまま、もう片手をゆっくり返す
    talk(o,t,{C}){const k=.5+.5*Math.sin(t*.95),w=sm3(k);for(const [n,v] of [['hLx',.270],['hLy',.080],['hLz',.230],['hLa',-1.5],['hLb',.986],['hLc',-1.066]])o[C[n]]+=(v-o[C[n]])*w;o[C.mo]*=.75;o[C.na]+=.04*w;o[C.pRx]-=.016*w;o[C.pRc]-=.04*w;},
    // 職業: 茶わんを二度回し、ゆっくり飲んで、ほうっと息をつく
    work(o,t,{C,pulse}){const u=t%12,a=pulse(u,.4,1.2,3.4,4.0),b=pulse(u,4.0,5.3,7.6,8.8),c=pulse(u,8.6,9.2,11,11.8);
      o[C.pRb]=.7*(pulse(u,1.0,1.7,20,21)+pulse(u,2.1,2.8,20,21))*(1-pulse(u,8.8,9.8,20,21));o[C.hLz]+=.018*Math.sin(u*5.7)*a;o[C.na]+=.20*a;o[C.gy]-=.7*a;
      for(const n of ['hL','hR']){o[C[n+'y']]+=.262*b;o[C[n+'z']]-=.008*b;o[C[n+'a']]-=.75*b;}o[C.eLx]+=.1*b;o[C.eRx]-=.1*b;o[C.pRy]+=.272*b;o[C.pRz]+=.006*b;o[C.pRa]-=.42*b;o[C.na]+=.20*b;o[C.arc]+=b+c;o[C.sa]-=.9*b;o[C.ca]-=.03*b;
      o[C.na]-=.07*c;o[C.mo]=.38*pulse(u,8.9,9.3,10.2,10.9);o[C.mw]-=.35*c;o[C.hy]-=.006*c;o[C.ca]+=.02*c;},
  };
  return {spec,builder:B};
}
const sm3=(t)=>t*t*(3-2*t);

const PAINT={
  haori(g,w,h){const r=rng(7),o={fill:'#ecd6a0',edge:'#8a6434'};
    for(const s of [0,1]){const X=q=>s?w*(.5+q*.5):w*(.5-q*.5);stitch(g,[[X(.02),h*.955],[X(.98),h*.955]],{w:4,color:'#d8b67e',dash:[14,9]});
      // 裾から伸びる枝と、小さな花
      const br=(P,k)=>{g.strokeStyle='#5c3b28';g.lineWidth=k*1.5;curve(g,P.map(([a,b])=>[X(a),h*b]),1,2);g.strokeStyle='#e6cb92';g.lineWidth=k;curve(g,P.map(([a,b])=>[X(a),h*b]));};
      br([[.10,.93],[.16,.76],[.27,.66],[.34,.48]],8);br([[.165,.75],[.12,.62],[.14,.50]],5);br([[.27,.66],[.40,.64],[.50,.56]],5);
      const fl=(a,b,k,c)=>{const x=X(a),y=h*b;for(let i=0;i<5;i++){const t=i*PI*.4+a*9;g.fillStyle=c;g.beginPath();g.ellipse(x+Math.sin(t)*k*1.15,y-Math.cos(t)*k*.68,k*1.00,k*.56,0,0,7);g.fill();}g.fillStyle='#c98a34';g.beginPath();g.ellipse(x,y,k*.62,k*.36,0,0,7);g.fill();};
      for(const [a,b,k] of [[.34,.47,20],[.25,.60,17],[.14,.49,18],[.50,.55,19],[.40,.68,15],[.18,.80,15],[.105,.64,13]])fl(a,b,k,b<.6?'#fff6e6':'#f3dfc2');
      for(const [a,b,k] of [[.30,.42,8],[.45,.61,8],[.16,.43,7],[.54,.50,7]]){g.fillStyle='#f3d8b6';g.beginPath();g.ellipse(X(a),h*b,k*1.7,k,0,0,7);g.fill();}
      for(let i=0;i<220;i++){g.strokeStyle=r()<.5?'rgba(214,176,128,.10)':'rgba(50,28,18,.14)';g.lineWidth=2;const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x,y+14+r()*24);g.stroke();}}},
  robe(g,w,h){g.strokeStyle='rgba(140,150,100,.42)';g.lineWidth=4;for(let i=0;i<46;i++){const x=w*(i+.5)/46;g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}stitch(g,[[0,h*.95],[w,h*.95]],{w:3,color:'#a99a68'});},
  head(g,w,h){const P=(a,y)=>[(a/4.4+.5)*w,(1-(y-.84)/.36)*h],hx=(a,y,k,c,al)=>{const [x,q]=P(a,y);g.save();g.globalAlpha=al;g.strokeStyle=c;g.lineWidth=h*.012;g.beginPath();for(let i=0;i<7;i++){const t=i*PI/3+PI/6,X=x+Math.cos(t)*k*h*.95,Y=q+Math.sin(t)*k*h;i?g.lineTo(X,Y):g.moveTo(X,Y);}g.fillStyle='rgba(96,118,70,.32)';g.fill();g.stroke();g.restore();};
    for(const [a,y,k] of [[0,1.155,.075],[-.32,1.150,.062],[.32,1.150,.062],[0,1.095,.045]])hx(a,y,k,'#5c6e42',.75);for(const s of [1,-1])for(const [a,y,k] of [[1.12,1.02,.070],[1.36,.985,.055],[1.02,.950,.042],[1.44,1.055,.050]])hx(s*a,y,k,'#5c6e42',.65);},
  // 甲羅の年輪。座標は背面から見た平面
  shell(g,w,h){const S=(x,y)=>[(.5-x/(SR[0]*2.16))*w,(.5-y/(SR[1]*2.16))*h],hh=HX*Math.sqrt(3)/2;
    for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){const cx=i*HX+((j&1)?HX/2:0),cy=j*hh;if(Math.hypot(cx/SR[0],cy/SR[1])>.98)continue;for(const [k,c,l] of [[.42,'rgba(70,82,44,.55)',5],[.33,'rgba(244,214,140,.45)',4],[.25,'rgba(90,96,50,.40)',4],[.16,'rgba(250,222,150,.55)',4]]){g.beginPath();for(let q=0;q<7;q++){const t=q*PI/3+PI/6,[X,Y]=S(cx+Math.cos(t)*HX*k*1.12,cy+Math.sin(t)*HX*k*1.12);if(Math.hypot((cx+Math.cos(t)*HX*k*1.12)/SR[0],(cy+Math.sin(t)*HX*k*1.12)/SR[1])>RIM-.02){g.beginPath();break;}q?g.lineTo(X,Y):g.moveTo(X,Y);}g.strokeStyle=c;g.lineWidth=l;g.stroke();}}},
  // 茶わん: 緑の釉薬と、筆でさっと描いた草
  cup(g,w,h){g.fillStyle='#4f8a62';g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w,h*.36);const n=18,r=rng(4);for(let i=n;i>=0;i--){const x=w*i/n,y=h*(.30+.26*r()*(i%2)+.10*Math.sin(i*.9));g.quadraticCurveTo(x+w/n*.5,y+h*.10*(i%2?1:-1),x,y);}g.lineTo(0,0);g.fill();
    g.fillStyle='rgba(150,200,150,.35)';g.fillRect(0,h*.02,w,h*.07);g.strokeStyle='#6d4a30';g.lineWidth=6;for(const x of [.20,.50,.80]){curve(g,[[w*x,h*.94],[w*(x+.01),h*.72],[w*(x+.045),h*.55]]);curve(g,[[w*x,h*.94],[w*(x-.02),h*.76],[w*(x-.05),h*.66]]);curve(g,[[w*(x+.002),h*.90],[w*(x+.03),h*.78],[w*(x+.065),h*.74]]);}},
};
