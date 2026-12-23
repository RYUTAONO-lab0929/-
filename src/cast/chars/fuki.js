// フキ: タヌキの紙と傘の職人。頭に大きなふきの葉、藍の作務衣に刺し子、しま模様の尾、たたんだ朱の和傘。
import {ell,cap,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,basis,norm,chain,V} from '../build.js';
import {eyes,mouth,snap} from '../face.js';
import {stitch,line,curve,rng} from '../paint.js';
import {basisAlong,comp} from '../parts.js';

const PI=Math.PI,FUR=hex('#b39678'),FURD=hex('#8a6d56'),PALE=hex('#f2e2c6'),MASK=hex('#6d5445'),PAW=hex('#6b5244'),PAWD=hex('#4d3a31'),EARIN=hex('#5c463b'),
  AI='#46608c',AID='#2f4469',AIL='#7f98bd',KINARI='#f4e8cf',SHU='#cf4f36',SHUD='#98301f',LEAF='#86a350',LEAFD='#5f7f3c';
const body=()=>makeField([
  ell([0,.455,.012],[.300,.250,.272],'breath',{k:0}),ell([0,.320,0],[.282,.170,.250],'hips',{k:.10}),ell([0,.655,-.005],[.245,.165,.200],'breath',{k:.12}),ell([0,.765,-.012],[.165,.085,.145],'chest',{k:.08}),
]);
// ほおの毛が横へ張った、ひらたい丸顔
const headF=()=>makeField([
  ell([0,.990,-.018],[.285,.205,.255],'head',{k:0}),...mir([ell([.152,.905,.015],[.198,.146,.208],'head',{k:.09})]),
  ell([0,.912,.175],[.128,.084,.112],'head',{k:.07}),ell([0,.862,.145],[.092,.050,.085],'head',{k:.04}),
  ...mir([[.295,.945,.0,.372,.925,-.025,.048],[.285,.880,.010,.366,.842,-.015,.048],[.245,.825,.020,.306,.775,.0,.042]].map(([x,y,z,X,Y,Z,r])=>cap([x,y,z],[X,Y,Z],r,.010,'head',{k:.026}))),
]);
const EY=[.122,1.004];
const faceFur=(x,y,z)=>z<0?.017:.0012+.0150*sstep(.03,.07,Math.hypot(Math.abs(x)-EY[0],y-EY[1]))*sstep(.06,.15,Math.hypot(x*.85,(y-.905)*1.15));
// 作務衣の襟ぐり（正面からの角度→高さ）と裾の広がり
const neckY=(f)=>f<.62?.550+.277*f:lerp(.722,.788,sstep(.55,1.05,f));
const HEMY=.315,JR=[[.300,.352,.322],[.36,.344,.314],[.44,.332,.304]];

export function build(){
  const H=headF(),B0=body(),eL=snap(H,EY[0],EY[1]),eR=[-eL[0],eL[1],eL[2]],mz=snap(H,0,.875)[2];
  const J={hips:{pos:[0,.36,0]},chest:{pos:[0,.58,0],parent:'hips'},breath:{pos:[0,.50,.02],parent:'chest'},head:{pos:[0,.795,-.015],parent:'chest'},mouth:{pos:[0,.888,mz],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[EY[0]-.006,EY[1]+.086,snap(H,EY[0]-.006,EY[1]+.086)[2]],'head');g('ear',s+'0',[0,0,0],'head');J['ear'+s+'0'].pos=[s==='L'?.232:-.232,1.095,-.045];
    g('arm',s,[.242,.700,0],'chest');g('fore',s,[.362,.560,.015],'arm'+s);g('hand',s,[.460,.425,.035],'fore'+s);g('leg',s,[.142,.300,0],'hips');g('shin',s,[.156,.180,.030],'leg'+s);g('foot',s,[.166,.078,.015],'shin'+s);}
  for(const [n,p] of [['skF',[0,.46,.20]],['skB',[0,.46,-.18]],['skL',[.26,.46,0]],['skR',[-.26,.46,0]]])J[n]={pos:p,parent:'hips'};
  const tp=[[.02,.330,-.200],[.115,.235,-.365],[.270,.235,-.445],[.405,.350,-.450],[.448,.520,-.410],[.400,.690,-.375]],tc=chain(tp),tb=[0,.22,.46,.70];tb.forEach((t,i)=>{J['tail'+i]={pos:tc(t),parent:i?'tail'+(i-1):'hips'};});
  J.leaf={pos:[0,1.205,-.04],parent:'head'};J.towel={pos:[.275,.455,.165],parent:'hips'};
  const B=new Builder(J);B.rects={coat:[0,0,1,.34],head:[0,.35,.50,.30],leaf:[.52,.35,.46,.46],kasa:[0,.67,.50,.20],towel:[0,.88,.20,.12]};

  // 頭: 目のまわりの模様は絵で描く
  B.sdf({name:'head',field:H,h:.0275,mat:MAT.fur,furAt:faceFur,bone:'head',rect:'head',color:(x,y,z)=>{const a=Math.abs(x),b=mix3(FUR,FURD,sstep(.0,-.22,z)*.4+sstep(1.08,1.20,y)*.35),low=sstep(.935,.875,y+.10*sstep(.12,.34,a)-.03*sstep(.05,-.05,z)),mu=sstep(.155,.105,Math.hypot(a,(y-.900)*1.35))*sstep(.05,.14,z),ch=sstep(.17,.30,a)*sstep(1.04,.96,y)*sstep(-.12,.02,z);return mix3(b,PALE,Math.max(low*.75,mu,ch*.85));},
    uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return Math.abs(a)>1.9?null:[a/3.8+.5,(y-.78)/.44];}});
  for(const s of [1,-1]){const b='ear'+(s>0?'L':'R')+'0';B.sdf({name:'ear',h:.0165,prims:[ell([s*.280,1.108,-.040],[.066,.060,.038],b,{k:0,rot:[0,s*.45,-s*.75]}),ell([s*.292,1.108,-.001],[.038,.038,.024],b,{sub:1,k:.02,rot:[0,s*.45,-s*.60]}),ell([s*.236,1.070,-.05],[.055,.050,.042],'head',{k:.03})],mat:MAT.fur,fur:.010,hide:(x,y,z)=>H.d(x,y,z)<-.02,
      color:(x,y,z)=>mix3(mix3(EARIN,FUR,sstep(1.10,1.06,y)*.8),hex('#c79a86'),.75*sstep(.046,.026,Math.hypot(x-s*.294,y-1.110))*sstep(-.038,-.014,z))});}
  // 鼻と、のんびりした口
  const np=snap(H,0,.945);B.sdf({name:'nose',h:.0085,prims:[ell([0,np[1]+.004,np[2]+.002],[.040,.025,.024],'head',{k:0}),ell([0,np[1]-.010,np[2]+.006],[.020,.018,.018],'head',{k:.016})],col:'#3c2c29',mat:[.34,0,.1,0]});
  B.ball({name:'nose',p:[-.012,np[1]+.016,np[2]+.020],r:[.010,.005,.004],seg:[7,4],color:'#d8c8c0',mat:MAT.wet,bone:'head'});
  const seam=(x,y,l=.002)=>{const h=H.hit([x*.4,y,.05],norm([x*.6,0,.3]));return V.add(h.p,h.n,l);};
  B.tube({name:'mouth',path:[0,1,2,3].map(i=>seam(0,.926-i*.0085,.001)),r:.0030,seg:5,sides:5,color:'#6b4a3a',mat:MAT.fur,bone:'head'});
  for(const s of [1,-1]){const L=s>0?'L':'R',p=[];for(let i=0;i<=9;i++){const t=i/9;p.push(seam(s*.108*t,.900-.024*Math.sin(PI*Math.min(1,t*1.08)*.88)+.014*t*t,.003));}J['mc'+L]={pos:p[9],parent:'head'};
    B.tube({name:'mouth',path:p,r:t=>.0042*(1-.5*t),seg:14,sides:5,color:'#6b4a3a',mat:MAT.fur,bone:t=>[['mc'+L,t*t+.0001],['head',1-t*t]]});}
  mouth(B,H,{c:[0,.893,.2],w:.128,h:.080,round:.55,origin:[0,.893,.05],lift:.008,tongue:'#ea8f86'});
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0245,.0385,.0150],browC:'#f3e6cc',browUp:.086,browOut:-.013,browW:.030});
  // 気持ちで動く、まるいまろまゆ
  for(const s of [1,-1]){const L=s>0?'L':'R',h=H.hit([s*(EY[0]-.006),EY[1]+.086,0],[0,0,1]);B.ball({name:'eye',at:comp(onto(h.p,h.n),xf([0,0,.001],[0,0,-s*.18])),r:[.0290,.0135,.0085],seg:[12,7],color:'#f3e6cc',mat:MAT.fur,bone:'brow'+L});}

  // ふきの葉: 後ろに切れこみのある丸い葉を、ふんわりかぶる
  {const T=comp(xf([0,1.258,-.035],[-.015,.10,-.07]),xf([0,0,0])),VX=[0,.012,-.120],R=(a)=>{const d=Math.abs(((a+3*PI)%(2*PI))-PI),q=PI-d;return .418*(1-.62*Math.exp(-((q/.17)**2)))*(1+.030*Math.sin(a*9+.6)+.020*Math.sin(a*14))*(1-.12*Math.cos(a));}; // a=0が前、πが切れこみ
    B.grid({name:'leaf',at:T,nu:60,nv:9,closed:true,thick:.007,rect:'leaf',fn:(u,v)=>{const a=u*2*PI,k=1-v*.999,r=R(a)*k,x=Math.sin(a)*r,z=VX[2]*(1-k)+Math.cos(a)*r,q=Math.hypot(x,z);return [x,.012-.95*q*q+.55*q*q*q+.020*k*k*Math.sin(a*9+.6)+.006*k*Math.cos(a*16),z];},uv:(u,v,p)=>[p[0]/.94+.5,.5-p[2]/.94],
      color:(u,v)=>mix3(hex(LEAF),hex(LEAFD),.30*Math.pow(.5+.5*Math.cos(u*2*PI*9),2)*(1-v)),edge:'#a9bf6c',lining:'#a8bb7c',mat:[.70,0,.28,.10],bone:'leaf'});
    B.tube({name:'leaf',at:T,path:[[0,-.005,-.120],[0,.055,-.135],[.012,.115,-.165],[.040,.150,-.215]],r:t=>.0150-.0035*Math.sin(PI*t)+.002*t,seg:12,sides:9,capk:.35,color:t=>mix3(hex('#9fb765'),hex('#c08a72'),.75*sstep(.35,1,t)),mat:[.6,0,.3,0],bone:'leaf'});
    for(const [x,z,r] of [[.150,.165,.0135],[.205,.085,.0095],[-.190,.130,.0115],[-.060,.245,.0085]]){const q=Math.hypot(x,z);B.ball({name:'leaf',at:T.then(xf([x,.014-.95*q*q+.55*q*q*q+r*.35,z])),r:[r,r*.72,r],seg:[9,6],color:'#dcecee',mat:MAT.gloss,bone:'leaf'});}}

  // 作務衣
  const surf=(f,y,l)=>{const v=[Math.sin(f),0,Math.cos(f)],h=B0.hit([0,y,0],v,.6);let r=h.t+l;if(y<.50){const [,rx,rz]=chain(JR)(clamp((y-.300)/.14)),q=1/Math.hypot(v[0]/rx,v[2]/rz);r=lerp(r,q+l-.022,sstep(.50,.40,y));}return [v[0]*r,y,v[2]*r];};
  const wrapF=(a)=>Math.abs(((a+PI)%(2*PI)+2*PI)%(2*PI)-PI),bw=(x,y,z)=>{const up=sstep(.60,.74,y),lo=sstep(.46,.32,y),a=Math.atan2(x,z+.0001),c=Math.cos(a),s=Math.sin(a),m=Math.max(0,1-up-lo);return [['chest',up],['breath',m*.75+.0001],['hips',m*.25+lo*.45],[c>0?'skF':'skB',lo*c*c*.55],[s>0?'skL':'skR',lo*s*s*.55]].filter(q=>q[1]>0);};
  B.grid({name:'under',nu:16,nv:7,fn:(u,v)=>surf((u-.5)*1.7,lerp(.560,.828,v),.012),color:(u,v)=>mix3(hex(KINARI),hex('#d8c4a0'),.35*Math.abs(u-.5)),mat:MAT.linen,bone:bw});
  B.ball({name:'neck',p:[0,.800,-.012],r:[.138,.095,.125],seg:[18,8],color:()=>mix3(PALE,FUR,.25),mat:MAT.fur,bone:'chest'});
  B.grid({name:'coat',nu:66,nv:12,closed:true,thick:.013,rect:'coat',fn:(u,v)=>{const th=(u+.5)*2*PI,y=lerp(HEMY,neckY(wrapF(th)),v),lo=sstep(.46,.32,y);return surf(th,y,.022+.007*lo*Math.sin(th*7+.8));},uv:(u,v,p)=>[u,(p[1]-.30)/.51],color:(u,v)=>mix3(hex(AI),hex(AID),.35*(.5+.5*Math.sin(u*44))*(1-v)+.10*v),edge:'#6f89b2',lining:'#2c3f60',mat:MAT.felt,bone:bw});
  // 襟: 右前を先に、左前を上に重ねる
  const band=(P,l,r,col,nm='collar',cv=0)=>{const c=chain(P);B.tube({name:nm,path:t=>{const [f,y]=c(t);return surf(f,y,l);},r,flat:[.26,1],up:[0,.2,1],seg:26,sides:8,capk:.4,color:(t,a)=>mix3(hex(col),hex(nm==='collar'?AID:'#cdb68e'),.35*Math.pow(.5+.5*Math.sin(a*2*PI),2)),mat:MAT.felt,bone:(t,p)=>bw(p[0],p[1],p[2])});};
  band([[-PI-.35,.802],[-1.9,.806],[-.95,.800],[-.52,.738],[-.18,.655],[.10,.590]],.024,.024,'#f7edd8','under');band([[PI+.35,.802],[1.9,.806],[.95,.800],[.52,.738],[.18,.655],[-.12,.585]],.029,.024,'#f7edd8','under');
  band([[-PI-.35,.788],[-1.9,.794],[-1.00,.786],[-.62,.722],[-.30,.640],[.02,.560],[.16,.520]],.034,.031,'#3a527c');
  band([[PI+.35,.788],[1.9,.794],[1.00,.786],[.62,.722],[.30,.640],[-.04,.555],[-.30,.450],[-.42,.335]],.043,.031,'#3a527c');
  // わきの結びひも
  {const p=surf(-.72,.500,.050),n=norm([Math.sin(-.72),.05,Math.cos(-.72)]),F=onto(p,n),q=(x,y,z)=>F([x,y,z]),b=[['breath',.8],['hips',.2]];
    B.sdf({name:'tie',h:.0115,prims:[ell(q(0,0,.004),[.017,.018,.015],b,{k:0}),...[1,-1].map(s=>ell(q(s*.040,.010,.004),[.032,.019,.012],b,{k:.010,rot:[0,-.72,s*.30]})),cap(q(.006,-.010,.004),q(.030,-.105,.004),.0085,.0095,b,{k:.008}),cap(q(-.006,-.010,.004),q(-.022,-.120,.006),.0085,.0095,b,{k:.008})],mat:MAT.linen,color:()=>hex(AIL)});
    B.tube({name:'tie',path:[surf(-.30,.505,.052),surf(-.52,.503,.050),p],r:.0095,flat:[.5,1],seg:6,sides:6,color:AIL,mat:MAT.linen,bone:(t,w)=>bw(w[0],w[1],w[2])});}
  // 腰の手ぬぐい
  B.grid({name:'towel',nu:8,nv:10,thick:.008,rect:'towel',fn:(u,v)=>{const q=1-v,f=.98+(u-.5)*(.30+.10*q),p=surf(f,.470,.040+.022*Math.sin(Math.min(1,q*5)*PI*.5));return [p[0]+Math.sin(f)*(.030*q+.008*Math.sin(u*11+q*3)*(.3+q)),.478-.215*q+(q<.1?-.014*(1-q*10):0),p[2]+Math.cos(f)*(.030*q+.008*Math.sin(u*11+q*3)*(.3+q))];},color:'#f7efdf',edge:'#dccdb0',mat:MAT.linen,bone:'towel'});

  // ゆったりした筒の下ばき、足、草履
  B.sdf({name:'pants',h:.0265,kappa:.035,prims:[ell([0,.335,0],[.285,.150,.250],'hips',{k:0}),...mir([cap([.142,.300,0],[.158,.185,.026],.136,.112,'legL',{k:.05}),cap([.158,.185,.026],[.164,.128,.022],.112,.094,'shinL',{k:.04})])],mat:MAT.felt,color:(x,y,z)=>mix3(hex(AID),hex('#22314e'),.4*Math.pow(.5+.5*Math.sin(Math.atan2(z,Math.abs(x)-.15)*7),3)*sstep(.28,.14,y)),hide:(x,y,z)=>y>.40||y<.075});
  for(const s of [1,-1]){const L=s>0?'L':'R',F='foot'+L,x=s*.170,z=.022;
    B.ring({name:'pants',p:[s*.164,.120,.022],rot:[PI/2,0,0],R:.082,r:.017,seg:22,sides:6,color:AIL,mat:MAT.felt,bone:'shin'+L});
    const toes=[-1,0,1].map(i=>ell([x+i*.052+s*.006,.036+z,.146-Math.abs(i)*.014],[.034,.034,.046],F,{k:.010}));
    B.sdf({name:'foot',h:.0205,prims:[cap([s*.166,.135,.018],[x,.070+z,.016],.066,.070,F,{k:0}),ell([x,.046+z,.052],[.092,.044,.106],F,{k:.03}),...toes],mat:MAT.fur,color:(a,b,c)=>mix3(PAW,PAWD,sstep(.055,.025,b)*.6)});
    B.lathe({name:'zori',at:xf([x+s*.002,0,.050],[0,s*.06,0]),sx:.80,sz:1.12,seg:26,profile:[[0,.026],[.112,.026],[.121,.022],[.124,.013],[.119,.003],[0,.003]],color:(t,a,p)=>mix3(hex('#dcbd7f'),hex('#a9803f'),.55*Math.pow(.5+.5*Math.sin(p[2]*330),2)),mat:[.9,0,.2,.6],bone:F});
    for(const q of [1,-1])B.tube({name:'zori',path:[[x+s*.002,.066+z,.158],[x+q*.044,.088+z,.105],[x+q*.090,.040+z,.040]],r:.0110,flat:[.7,1],seg:8,sides:6,color:SHU,mat:MAT.felt,bone:F});}

  // しま模様の太い尾
  B.tube({name:'tail',path:tp,r:t=>(.066+.070*Math.sin(PI*.5*Math.min(1,t/.58)))*Math.sqrt(Math.max(.02,1-Math.pow(Math.max(0,(t-.66)/.342),2.3))),flat:[1,.94],seg:52,sides:15,capk:.2,color:(t,a)=>{const k=Math.sin((t*5.1+.30)*2*PI);return mix3(hex('#c9ad8b'),hex('#5d463a'),t>.90?1:sstep(.16,.24,t)*sstep(-.15,.25,k));},mat:MAT.fur,fur:.016,bone:t=>{let i=0;while(i<3&&t>tb[i+1])i++;if(i===3)return 'tail3';const k=sstep(.2,1,(t-tb[i])/(tb[i+1]-tb[i]));return [['tail'+i,1-k+.0001],['tail'+(i+1),k]];}});

  B.bakeAO([H,B0],{strength:.85,tint:[.46,.38,.36]});const nA=B.count;
  // 腕: まっすぐな広袖と、丸い手
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=J['arm'+L].pos,b=J['fore'+L].pos,c=J['hand'+L].pos,d=norm(V.sub(c,b)),up='arm'+L,lo='fore'+L,ha='hand'+L,A=basisAlong(b,d);
    B.sdf({name:'sleeve',h:.0265,kappa:.035,prims:[ell(m([.215,.700,0]),[.096,.092,.096],[['chest',.5],[up,.5]],{k:0}),cap(a,b,.094,.096,up,{k:.04}),cap(b,V.add(b,d,.010),.096,.092,lo,{k:.04})],mat:MAT.felt,hide:(x,y,z)=>B0.d(x,y,z)<-.035,color:(x,y,z)=>{const q=(x*s-.24)*.66-(y-.70)*.75;return mix3(hex(AI),hex(AID),.55*Math.pow(.5+.5*Math.sin(q*66+Math.sin(z*30)*1.2),3)*sstep(.03,.12,q));}});
    B.grid({name:'cuff',at:A,closed:true,nu:22,nv:3,thick:.012,fn:(u,v)=>{const t=u*2*PI,r=.096+.002*v;return [Math.sin(t)*r,.034+.078*v,Math.cos(t)*r];},color:(u,v)=>mix3(hex('#3a527c'),hex(AID),.3*Math.sin(u*40)**2),edge:AIL,lining:'#d9c9a8',mat:MAT.felt,bone:lo});
    B.sdf({name:'arm',h:.0235,prims:[cap(V.add(b,d,.05),V.add(c,d,-.01),.076,.063,lo,{k:0}),cap(V.add(c,d,-.02),c,.060,.062,ha,{k:.02})],mat:MAT.fur,fur:.011,color:(x,y,z)=>mix3(PAW,FURD,.35)});
    const hp=V.add(c,d,.038);B.sdf({name:'hand',h:.0195,prims:[cap(V.add(c,d,-.02),V.add(c,d,.020),.060,.064,ha,{k:0}),ell(hp,[.065,.064,.064],ha,{k:.03}),...[-1,0,1].map(i=>cap(V.add(V.add(hp,d,.012),[0,0,i*.038]),V.add(V.add(hp,d,.054-Math.abs(i)*.008),[0,0,i*.034]),.028,.024,ha,{k:.007})),cap(V.add(hp,[-s*.040,.010,.030]),V.add(hp,[-s*.062,-.012,.044]),.024,.021,ha,{k:.014})],mat:MAT.fur,color:(x,y,z)=>mix3(PAW,PAWD,.5*sstep(.03,.09,V.dot(V.sub([x,y,z],hp),d)))});}
  B.bakeAO([H],{strength:.85,tint:[.46,.38,.36],from:nA});

  // たたんだ和傘（propR）: 原点は握り、+yが頭
  {const b='propR',n=18,C0=[[.045,.031],[.060,.040],[.12,.0435],[.30,.0405],[.48,.0345],[.585,.0270],[.600,.0230]],rr=chain(C0.map(([y,r])=>[y,r,0]));
    B.tube({name:'kasa',path:[[0,-.250,0],[0,-.10,0],[0,.06,0]],r:.0118,seg:8,sides:9,capk:.4,color:(t)=>mix3(hex('#d8b06a'),hex('#8d6430'),(Math.abs(t-.28)<.03||Math.abs(t-.62)<.03)?.8:.15),mat:MAT.wood,bone:b});
    B.tube({name:'kasa',path:[[0,-.075,0],[0,.030,0]],r:t=>.0158+.0009*Math.sin(t*88),seg:22,sides:9,capk:.3,color:t=>mix3(hex('#3b2a28'),hex('#6e4b3a'),.5+.5*Math.sin(t*88)),mat:MAT.leather,bone:b});
    B.grid({name:'kasa',closed:true,nu:n*4,nv:12,rect:'kasa',fn:(u,v)=>{const [y,r]=rr(v),a=u*2*PI,q=r*(1+.115*Math.cos(a*n)*(1-.4*v));return [Math.sin(a)*q,y,Math.cos(a)*q];},uv:(u,v)=>[u,v],color:(u,v)=>mix3(hex(SHU),hex(SHUD),.55*Math.pow(.5-.5*Math.cos(u*2*PI*n),2)),mat:[.55,0,.18,.18],bone:b});
    B.lathe({name:'kasa',seg:18,profile:[[.012,.052],[.034,.047]],inv:true,color:'#6d2418',mat:MAT.paper,bone:b});
    B.lathe({name:'kasa',seg:18,smooth:true,profile:[[.0262,.578],[.0300,.590],[.0290,.618],[.0215,.640],[.0120,.650],[.0095,.672],[0,.678]],color:t=>mix3(hex('#2c2a35'),hex('#4a4658'),t<.2?1:0),mat:[.35,0,.1,0],bone:b});
    B.ring({name:'kasa',p:[0,.594,0],rot:[PI/2,0,0],R:.0290,r:.0042,seg:18,sides:5,color:'#f3cc78',mat:MAT.gold,bone:b});
    // 開かないように巻いたひも
    B.ring({name:'kasa',p:[0,.150,0],rot:[PI/2-.10,0,0],R:.0450,r:.0048,seg:22,sides:5,color:KINARI,mat:MAT.linen,bone:b});B.ball({name:'kasa',p:[0,.153,.047],r:[.0095,.0085,.008],seg:[7,5],color:KINARI,mat:MAT.linen,bone:b});for(const s of [1,-1])B.tube({name:'kasa',path:[[0,.150,.050],[s*.012,.122,.056],[s*.017,.090,.055]],r:.0042,seg:5,sides:5,color:KINARI,mat:MAT.linen,bone:b});}
  // 仕事のときだけ持つ平刷毛（propL、-yが毛先）
  {const b='propL';B.box({name:'hake',p:[0,.045,0],size:[.030,.115,.013],round:.005,color:'#c99a5e',mat:MAT.wood,bone:b});B.box({name:'hake',p:[0,-.022,0],size:[.066,.034,.018],round:.004,color:'#a87642',mat:MAT.wood,bone:b});for(const y of [-.012,-.030])B.box({name:'hake',p:[0,y,0],size:[.068,.005,.020],round:.002,color:KINARI,mat:MAT.linen,bone:b});
    B.grid({name:'hake',closed:true,nu:26,nv:3,fn:(u,v)=>{const a=u*2*PI,q=1-v;return [Math.sin(a)*(.031+.003*q),-.038-.050*q-.003*Math.sin(u*70)*q,Math.cos(a)*lerp(.008,.0025,q)];},color:(u,v)=>mix3(hex('#4d3a36'),hex(SHU),sstep(.55,.30,v)),mat:MAT.hair,bone:b});}

  const spec={id:'fuki',height:1.40,seed:97,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.215,.905,.165,.070],cheekCol:'#ef9480',breath:5.2,furContrast:1.3,breathAmp:.020,earLoose:.35,earK:[.5],browAlways:true,kneeOut:.5,mcAmp:.022,skirtFollow:.35,tailK:[.45,.35,.30,.25],tailSway:.13,
    sway:[{bone:'leaf',a:.32,c:.40},{bone:'towel',a:-.9,c:.9}],
    base:{hRx:-.450,hRy:-.010,hRz:.170,hRa:-.97,hRb:.66,hRc:.03,eRx:-.8,eRy:-.7,eRz:-.35,hLx:.215,hLy:-.050,hLz:.275,hLa:-1.25,hLb:-.25,hLc:-1.05,eLx:.9,eLy:-.5,eLz:-.3,pRx:-.470,pRy:.010,pRz:.215,pRa:.03,pRb:.2,pRc:.13,pLx:.2,pLy:.1,pLz:.35,pLs:0,eye:.90,mo:.42,mc:.45,na:-.03,nc:-.05},
    // 大きなお腹と尾を左右にゆらす、のそのそ歩き
    walk:{v0:.62,f0:.74,stride:.25,duty:.68,lift:.045,sink:.010,bob:.014,sway:.042,roll:.082,twist:.11,arm:.03,armL:.25,armR:.25,lean:-.02,narrow:.95,toe:.24,heel:.18},
    sit:{seat:.12,y:-.075,z:-.02,fz:.25,fy:.115,toe:.70,lean:-.08,skirt:.30,spread:1.12},
    thinkHand:[.110,.190,.290,-1.91,.03,-1.39,.9,-.5,0],
    moods:{joy:{hLy:.05,hLz:.02,mo:.5,hop:.7},happy:{mo:.15},anger:{hLx:.02,hLy:-.03,mc:-1.6},sad:{hRy:-.05,pRy:-.05,pRc:.10,hLy:-.05,hLz:-.02},surprise:{hLy:.16,hLx:.10,hLz:-.02,mo:.75,eye:.28},think:{pRc:.05}},
    // 雨のにおいをかぐように空を見上げ、お腹をぽんとたたく
    idle(o,t,{C,pulse}){const u=t%11,s=pulse(u,3,4,6.2,7.2),b=pulse(u,8,8.3,9.8,10.2),k=Math.pow(Math.max(0,Math.sin(t*5.2)),2)*b,e=pulse(t%5.9,2,2.07,2.12,2.3);o[C.na]-=.20*s;o[C.nb]+=.18*s;o[C.gy]+=.5*s;o[C.mo]*=1-.8*s;o[C.hLz]+=.045*k;o[C.hLx]+=.02*k;o[C.breath]+=.8*k;o[C.arc]+=b*.95;o[C.pRc]+=.03*Math.sin(t*.8);o[C.earLa]-=.35*e;o[C.earLc]+=.2*e;},
    walkPose(o,p,k,{C}){o[C.pRc]+=.05*k*Math.sin(p);o[C.tb]+=.18*k*Math.sin(p);o[C.hLx]+=.09*k;o[C.hLy]-=.03*k;o[C.hLz]-=.08*k;},
    talk(o,t,{C}){const a=Math.sin(t*1.1),q=.5+.5*a;o[C.hLx]+=.04+.13*q;o[C.hLy]+=.06+.11*q;o[C.hLz]-=.02+.05*q;o[C.hLa]-=.75*q;o[C.hLb]-=.40*q;o[C.hLc]+=.25*q;o[C.pRc]+=.05*Math.sin(t*.9);o[C.nc]+=.05*Math.sin(t*.8);o[C.mo]*=.85;},
    // 職業: 傘を横にかかえ、平刷毛で紙に油をひいて、かたむけて具合を見る
    work(o,t,{C,pulse}){const u=t%8,w=pulse(t%16,.1,.9,15,15.8),l=pulse(u,5.2,5.9,7.0,7.7),m=1-l,s=Math.sin(t*2.4)*m,to=(k,v)=>{o[C[k]]+=(v-o[C[k]])*w;};
      to('hRx',-.235);to('hRy',-.010+.03*l);to('hRz',.325);to('hRa',-1.30);to('hRb',.42);to('hRc',.77);to('eRy',-.7);
      to('pRx',-.222);to('pRy',-.015+.03*l);to('pRz',.378);to('pRa',.05+.12*l);to('pRb',.10*l);to('pRc',-1.40+.16*l);
      const x=.115+.085*s+.05*l,y=.192+.03*l+.020*s;to('hLx',x+.030);to('hLy',y-.010);to('hLz',.305);to('hLa',-1.91);to('hLb',-.05);to('hLc',-1.32);to('eLy',-.45);to('eLz',-.1);
      to('pLx',x);to('pLy',y-.052);to('pLz',.372);to('pLc',.28*Math.cos(t*2.4)*m);to('pLa',-.10);o[C.pLs]=w;
      o[C.na]+=(.13-.05*l)*w;o[C.nb]+=(.10+.10*s-.10*l)*w;o[C.nc]+=.12*l*w;o[C.gy]-=.6*w;o[C.ca]+=.03*w;o[C.mo]*=1-.8*w;o[C.eye]-=.12*l*w;},
  };
  return {spec,builder:B};
}

const PAINT={
  // 刺し子: 細い雨、裾の青海波、背中に開いた傘。u=.5が正面
  coat(g,w,h){const Y=(y)=>(1-(y-.30)/.51)*h,r=rng(12),c='#d7e0ec';
    g.strokeStyle='rgba(210,222,240,.13)';g.lineWidth=2;for(let i=0;i<700;i++){const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*4,y+10+r()*20);g.stroke();}
    g.save();g.setLineDash([20,15]);g.lineWidth=4;for(let i=0;i<64;i++){const x=w*(i+.5)/64;g.strokeStyle='rgba(206,220,238,.62)';g.lineDashOffset=(i*17)%35;g.beginPath();g.moveTo(x,Y(.79));g.lineTo(x-w*.004,Y(.475));g.stroke();}g.restore();
    stitch(g,[[0,Y(.462)],[w,Y(.462)]],{w:4,color:c,dash:[15,9]});stitch(g,[[0,Y(.335)],[w,Y(.335)]],{w:4,color:c,dash:[15,9]});
    const n=30,R=w/n*.5;for(let j=2;j>=0;j--)for(let i=-1;i<=n;i++){const x=w*(i+(j%2)*.5+.5)/n,y=Y(.352+j*.030);for(const k of [1,.66,.32]){g.strokeStyle='rgba(222,232,244,.85)';g.lineWidth=3.5;g.setLineDash([9,5]);g.beginPath();g.arc(x,y,R*k,PI,2*PI);g.stroke();}g.setLineDash([]);}
    // 背中の傘。布の端（u=0と1）をまたいで半分ずつ描く
    for(const cx of [0,w]){g.save();g.translate(cx,Y(.635));const m=w/(2*PI*.27);g.scale(m,m);g.fillStyle='#46608c';g.beginPath();g.arc(0,0,.098,0,7);g.fill();for(const [a,b,f] of [[.090,.066,'#e9dfc8'],[.066,.040,'#cf4f36'],[.040,0,'#e9dfc8']]){g.fillStyle=f;g.beginPath();g.arc(0,0,a,0,7);g.fill();}
      g.strokeStyle='rgba(70,40,34,.75)';g.lineWidth=.0022;for(let i=0;i<20;i++){const a=i/20*2*PI;g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*.090,Math.sin(a)*.090);g.stroke();}g.lineWidth=.004;g.beginPath();g.arc(0,0,.090,0,7);g.stroke();g.fillStyle='#2c2a35';g.beginPath();g.arc(0,0,.010,0,7);g.fill();g.restore();}},
  // 目のまわりの模様
  head(g,w,h){const P=(a,y)=>[(a/3.8+.5)*w,(1-(y-.78)/.44)*h],r=rng(21);for(const s of [1,-1]){const q=(a,y)=>P(s*a,y),bez=(v)=>{g.beginPath();g.moveTo(...q(...v[0]));for(let i=1;i<v.length;i+=3)g.bezierCurveTo(...q(...v[i]),...q(...v[i+1]),...q(...v[i+2]));g.closePath();};
      bez([[.20,1.022],[.28,1.058],[.52,1.060],[.68,1.026],[.86,.992],[1.06,.950],[1.12,.900],[.98,.898],[.78,.912],[.62,.926],[.46,.938],[.24,.965],[.20,1.022]]);g.fillStyle='#735848';g.fill();g.save();g.clip();
      for(let i=0;i<260;i++){const a=.15+r()*1.0,y=.89+r()*.17,[x,z]=q(a,y);g.strokeStyle=r()<.5?'rgba(60,42,34,.35)':'rgba(150,120,98,.30)';g.lineWidth=2+r()*2;g.beginPath();g.moveTo(x,z);g.lineTo(x+s*(8+r()*16),z+6+r()*16);g.stroke();}g.restore();
      // ふちの毛並み
      for(let i=0;i<46;i++){const t=i/45,a=lerp(.62,1.12,t),y=lerp(.926,.898,t),[x,z]=q(a+(r()-.5)*.03,y);g.strokeStyle='#735848';g.lineWidth=4;g.beginPath();g.moveTo(x,z-4);g.lineTo(x+s*(6+r()*8),z+8+r()*16);g.stroke();}}},
  // 葉脈: 切れこみの付け根から放射状に
  leaf(g,w,h){const r=rng(4),cx=w*.5,cy=h*(.5-.120/.94);
    for(let i=0;i<260;i++){g.fillStyle=r()<.5?'rgba(170,194,104,.16)':'rgba(70,104,48,.13)';g.beginPath();g.ellipse(r()*w,r()*h,14+r()*40,10+r()*24,r()*3,0,7);g.fill();}
    for(let i=0;i<11;i++){const a=PI*.5+(i-5)*.50,l=h*(.60-.034*Math.abs(i-5)),x=cx+Math.cos(a)*l,y=cy+Math.sin(a)*l,mx=cx+Math.cos(a)*l*.5+Math.sin(a)*12,my=cy+Math.sin(a)*l*.5;g.strokeStyle='rgba(66,96,44,.45)';g.lineWidth=13;g.beginPath();g.moveTo(cx,cy);g.quadraticCurveTo(mx+3,my+4,x,y);g.stroke();g.strokeStyle='#c6d694';g.lineWidth=8;g.beginPath();g.moveTo(cx,cy);g.quadraticCurveTo(mx,my,x,y);g.stroke();
      g.lineWidth=3.5;g.strokeStyle='rgba(198,214,148,.8)';for(let k=0;k<4;k++)for(const s of [1,-1]){const t=.38+k*.15,X=cx+Math.cos(a)*l*t,Y=cy+Math.sin(a)*l*t,L=l*.26*(1-.10*k);g.beginPath();g.moveTo(X,Y);g.quadraticCurveTo(X+Math.cos(a+s*.5)*L*.6,Y+Math.sin(a+s*.5)*L*.6,X+Math.cos(a+s*.72)*L,Y+Math.sin(a+s*.72)*L);g.stroke();}}},
  // 白い輪のはいった朱の紙
  kasa(g,w,h){g.fillStyle='#f1e4c8';g.fillRect(0,h*.36,w,h*.20);g.fillStyle='#2f4469';g.fillRect(0,h*.33,w,h*.03);g.fillRect(0,h*.56,w,h*.03);const r=rng(8);for(let i=0;i<500;i++){g.strokeStyle=r()<.5?'rgba(255,240,214,.16)':'rgba(90,30,20,.12)';g.lineWidth=2;const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*30,y+(r()-.5)*16);g.stroke();}g.fillStyle='rgba(60,24,20,.30)';for(let i=0;i<18;i++)g.fillRect(w*(i+.5)/18-2,0,4,h);},
  towel(g,w,h){g.fillStyle='#46608c';for(const y of [.10,.16,.84])g.fillRect(0,h*y,w,h*.035);for(let j=0;j<3;j++)for(let i=0;i<4;i++){g.beginPath();g.ellipse(w*(i+.5+(j%2)*.5)/4.2,h*(.32+j*.18),w*.090,h*.050,0,0,7);g.fill();}},
};
