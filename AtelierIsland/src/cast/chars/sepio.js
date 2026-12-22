// セピオ: 旅商いのカメレオン。オリーブ色に金のまだら、渦巻く尾、葡萄色の外套、掲げた額。
import {ell,cap,tor,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,basis,norm,chain,V} from '../build.js';
import {snap} from '../face.js';
import {stitch,sprig,leaf,stroke,curve,seascape,rng} from '../paint.js';

const PI=Math.PI,OL='#b9b765',OLD='#7f8a55',PALE='#cfc878',GOLD='#f3cc78',WINE='#6e2540',WINED='#4a1529',CREAM='#f4e6ce',LINE='#4a4022';
const headF=()=>makeField([
  ell([0,1.105,-.035],[.180,.142,.205],'head',{k:0,col:OL}),ell([0,1.06,.14],[.138,.082,.135],'head',{k:.09,col:PALE}),ell([0,1.005,.06],[.148,.074,.175],'head',{k:.06,col:PALE}),
  ...mir([ell([.125,1.03,-.01],[.075,.075,.11],'head',{k:.06,col:OL}),ell([.140,1.138,.085],[.084,.086,.074],'head',{k:.045,col:OL}),ell([.150,1.195,.08],[.066,.030,.052],'head',{k:.03,col:OLD,rot:[.2,0,-.22]})]),
  ell([0,1.195,-.120],[.118,.150,.170],'head',{k:.07,rot:[-.45,0,0],col:OLD}),ell([0,1.280,-.190],[.094,.118,.130],'head',{k:.07,rot:[-.45,0,0],col:OLD}),
]);
const EYE=[.158,1.140,.098],DIR=norm([.42,-.02,1]),AX=norm([1,0,-.42]);
const torso=()=>makeField([ell([0,.76,0],[.122,.155,.098],'breath',{k:0}),ell([0,.55,0],[.108,.11,.094],'hips',{k:.08}),cap([0,.86,0],[0,.97,-.01],.062,.066,'chest',{k:.05})]);
// 外套の型紙: 高さごとの横幅と奥行き
const COAT=[[.105,.350,.290],[.18,.325,.265],[.32,.262,.215],[.46,.205,.168],[.58,.168,.140],[.68,.168,.140],[.78,.178,.140],[.845,.166,.128],[.885,.120,.098],[.905,.080,.074]];
const cy=(v)=>chain(COAT)(v),gap=(y)=>lerp(.60,.46,sstep(.1,.5,y))-.05*sstep(.55,.72,y)+.12*sstep(.74,.86,y);

export function build(){
  const H=headF(),T0=torso();
  const J={hips:{pos:[0,.53,0]},chest:{pos:[0,.68,0],parent:'hips'},breath:{pos:[0,.74,0],parent:'chest'},head:{pos:[0,.955,-.02],parent:'chest'},mouth:{pos:[0,1.012,snap(H,0,1.0)[2]],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){g('eye',s,EYE,'head');g('lid',s,EYE,'head');g('brow',s,[EYE[0]-.005,EYE[1]+.088,EYE[2]+.045],'head');
    g('arm',s,[.150,.815,0],'chest');g('fore',s,[.252,.685,0],'arm'+s);g('hand',s,[.352,.565,.015],'fore'+s);g('leg',s,[.072,.50,0],'hips');g('shin',s,[.082,.29,.03],'leg'+s);g('foot',s,[.092,.075,.0],'shin'+s);}
  for(const [n,p] of [['skF',[0,.52,.10]],['skB',[0,.52,-.10]],['skL',[.13,.52,0]],['skR',[-.13,.52,0]]])J[n]={pos:p,parent:'hips'};
  // 尾: 下から外へ回り込み、1周ごとに細くなる渦
  const cx=.485,cyy=.345,cz=-.235,R0=.196,bq=.172,TURN=3.3*2*PI,sp=(a)=>{const r=R0*Math.exp(-bq*a),t=-PI*.62+a;return [cx+Math.cos(t)*r,cyy+Math.sin(t)*r,cz+.02*Math.sin(a*.3)+a*.0035];};
  const lead=[[0,.50,-.09],[.05,.36,-.20],[.19,.215,-.245]],L1=.16,tail=(t)=>{if(t<L1){const s=sp(0);return chain([...lead,s,sp(.55)])(t/L1*.75);}return sp((t-L1)/(1-L1)*TURN);},tr=(t)=>t<L1?lerp(.085,.101,t/L1):Math.max(.017,.101*Math.exp(-bq*(t-L1)/(1-L1)*TURN*.98));
  const tb=[0,.09,.17,.235,.30,.38];tb.forEach((t,i)=>{J['tail'+i]={pos:i?tail(t):[0,.48,-.08],parent:i?'tail'+(i-1):'hips'};});
  const B=new Builder(J);B.rects={coat:[0,0,1,.40],head:[0,.42,.55,.26],pic:[.58,.42,.40,.30],waist:[0,.70,.3,.28],cuff:[.32,.74,.66,.12]};

  // 頭とかぶと状の突起
  const stripe=(x,y,z)=>sstep(1.17,1.25,y+Math.max(0,-z-.05)*.55);
  B.sdf({name:'head',field:H,h:.0205,kappa:.028,mat:MAT.scale,bone:'head',rect:'head',hide:(x,y,z)=>false,
    color:(x,y,z,n,b)=>mix3(mix3(b,hex(OLD),stripe(x,y,z)*.65),hex('#94a45c'),sstep(.0,-.2,z)*.4),
    uv:(x,y,z)=>{const a=Math.atan2(x,z+.05);return Math.abs(a)>2.2?null:[a/4.4+.5,(y-.92)/.32];},furAt:()=>0,matAt:(x,y,z)=>MAT.scale});
  // 金のまだらは後頭部と突起だけに
  for(let i=0;i<B.count;i++){const x=B.pos[i*3],y=B.pos[i*3+1],z=B.pos[i*3+2];B.ex[i*4+1]=Math.max(stripe(x,y,z),sstep(-.06,-.16,z));B.ex[i*4+3]=0;}
  // 背びれの金の粒
  {const pr=[],N=15;for(let i=0;i<N;i++){const t=i/(N-1),a=lerp(.98,-1.12,t)+PI*.0,dir=[0,Math.cos(PI/2-a*1.0-.32),0];const th=lerp(.52,2.62,t),v=[0,Math.sin(th),Math.cos(th)],h=H.hit([0,1.10,-.06],v,.6),r=lerp(.012,.026,sstep(0,.45,t))*(1-.35*sstep(.85,1,t));
      pr.push(ell(h.p,[r*.78,r*.72,r*1.18],'head',{k:.004,rot:[-(th-PI/2)*-1*-1,0,0]}));}
    B.sdf({name:'crest',h:.0105,prims:pr,mat:[.6,.15,.3,0],color:(x,y,z)=>mix3(hex('#d6ab5c'),hex('#f0d08a'),sstep(.0,.02,Math.abs(Math.sin(y*160))))});}
  // 目: 厚いまぶたの奥の瞳
  for(const s of [1,-1]){const L=s>0?'L':'R',c=[s*EYE[0],EYE[1],EYE[2]],d=[s*DIR[0],DIR[1],DIR[2]],T=onto(c,d);
    B.ball({name:'eye',at:T,r:.071,seg:[16,12],color:'#fbf1dc',mat:[.25,0,0,0],bone:'eye'+L});
    B.ball({name:'eye',at:T.then(xf([-s*.012,-.006,.0225])),r:[.036,.038,.053],seg:[14,10],color:(p,n)=>{const r=Math.hypot(n[0],n[1]);return r>.62?hex('#4f3218'):hex('#170d0a');},mat:MAT.gloss,bone:'eye'+L});
    B.ball({name:'eye',at:T.then(xf([-s*.012-.012,.004,.0725])),r:[.0085,.0095,.004],seg:[8,6],color:'#ffffff',mat:MAT.wet,bone:'eye'+L});
    // まぶた: 半球の殻。軸のまわりに回して開け閉めする
    const lid=(n,r,a0,a1,bone,col,nv)=>B.grid({name:'lid',nu:16,nv,at:T,thick:.006,fn:(u,v)=>{const a=(u-.5)*PI*.98,b=lerp(a0,a1,v);const x=Math.sin(a),k=Math.cos(a);return [r*x,r*k*Math.sin(b),r*k*Math.cos(b)];},color:(u,v)=>mix3(hex(col),hex('#8a8a48'),.55*sstep(.88,1,v)+.25*(1-v)*0),edge:'#8d8a4a',mat:MAT.scale,bone});
    lid('up',.0785,2.5,.24,'lid'+L,'#c6c06e',8);lid('lo',.0765,-1.9,-.66,'head','#bdb867',5);
    // 片方だけ高い眉
    const e=(u)=>{const a=(u-.5)*2.7,q=norm([Math.sin(a),Math.cos(a)*1.12,.62]);return T([q[0]*.0835,q[1]*.0835+.004,q[2]*.0835]);};
    B.tube({name:'brow',path:[e(0),e(.25),e(.5),e(.75),e(1)],r:t=>.0045+.0070*Math.sin(PI*t),seg:12,sides:6,color:'#98984f',mat:MAT.scale,bone:'brow'+L,mosaic:.0});}
  // 横に長い、余裕のある口
  {const O=[0,1.02,0],pt=(a,y,l)=>{const h=H.hit([0,y,.0],[Math.sin(a),0,Math.cos(a)],.6);return V.add(h.p,h.n,l);};
    const P=[];for(let i=0;i<=20;i++){const u=i/10-1,a=u*1.12;P.push(pt(a,1.022-.012*Math.cos(u*PI)*.6+.022*Math.pow(Math.abs(u),3)*(u>0?1.35:.8)+.004*u,.0));}
    J.mcL={pos:P[20],parent:'head'};J.mcR={pos:P[0],parent:'head'};
    B.tube({name:'mouth',path:P,r:t=>.0042+.0018*Math.sin(PI*t),seg:34,sides:5,color:LINE,mat:MAT.scale,bone:t=>{const u=t*2-1,k=Math.abs(u)**1.7;return [[u>0?'mcL':'mcR',k+.0001],['head',1-k]];}});
    B.tube({name:'mouth',path:[[P[20][0]-.004,P[20][1]+.014,P[20][2]],P[20],[P[20][0]+.002,P[20][1]-.012,P[20][2]-.002]],r:t=>.0045*Math.sin(PI*(.15+t*.7)),seg:6,sides:5,color:LINE,mat:MAT.scale,bone:'mcL'});
    // 開いた口: 線の下に開く唇の内側
    const N=14,fn=(l)=>{const G=[];for(let j=0;j<=5;j++)for(let i=0;i<=N;i++){const u=i/N*2-1,w=Math.sqrt(Math.max(0,1-u*u*.98)),y=1.012-.005*Math.abs(u)-.044*w*(j/5);G.push(pt(u*.62,y,l));}return (u,v)=>{const a=Math.min(N-1e-6,u*N),b=Math.min(5-1e-6,v*5),i=a|0,j=b|0,s=a-i,t=b-j,q=(m,n)=>G[n*(N+1)+m];return [0,1,2].map(k=>(q(i,j)[k]*(1-s)+q(i+1,j)[k]*s)*(1-t)+(q(i,j+1)[k]*(1-s)+q(i+1,j+1)[k]*s)*t);};};
    const f1=fn(.004),f2=fn(.0062);B.grid({name:'mouth',nu:14,nv:5,fn:f1,flip:true,color:(u,v)=>mix3(hex('#3c1014'),hex('#7c2c34'),v),mat:MAT.wet,bone:'mouth'});B.grid({name:'mouth',nu:10,nv:2,fn:(u,v)=>f2(.2+u*.6,.55+v*.42),flip:true,color:'#e08a84',mat:MAT.wet,bone:'mouth'});
    for(const s of [1,-1]){const h=H.hit([s*.032,1.072,0],[0,.12,1]);B.ball({name:'nose',at:onto(h.p,h.n,[0,1,0],-.001),r:[.0075,.0045,.003],seg:[8,5],color:'#5a5226',mat:MAT.scale,bone:'head'});}}

  // 脚と長い足
  const legs=mir([cap([.066,.52,0],[.082,.29,.03],.066,.046,'legL',{k:.03}),cap([.082,.29,.03],[.092,.075,.0],.046,.036,'shinL',{k:.03})]);
  B.sdf({name:'legs',h:.0185,prims:[ell([0,.545,0],[.112,.10,.096],'hips',{k:.05}),...legs],mat:[.9,0,.4,.5],color:(x,y,z)=>mix3(hex('#a8a65c'),hex('#59563a'),sstep(.24,.34,y+.012*Math.sin(x*180))),hide:(x,y,z)=>y>.62});
  for(const s of [1,-1]){const L=s>0?'L':'R',f='foot'+L,x=s*.092,t=(dx,z,r)=>cap([x+s*dx*.35,.040,.03],[x+s*dx,.030,z],.034,r,f,{k:.016});
    B.sdf({name:'foot',h:.0135,floor:.003,prims:[ell([x,.055,-.005],[.046,.052,.058],f,{k:0}),cap([x,.075,0],[x,.05,.03],.036,.038,f,{k:.02}),t(-.030,.165,.026),t(.016,.178,.027),t(.062,.135,.024),ell([x-s*.032,.036,.178],[.030,.030,.034],f,{k:.012}),ell([x+s*.017,.036,.192],[.031,.031,.034],f,{k:.012}),ell([x+s*.066,.034,.146],[.027,.028,.031],f,{k:.012})],col:'#b7b362',mat:MAT.scale,color:(a,b,c,n,q)=>mix3(q,hex('#7d7c44'),sstep(.04,.0,b)*.5)});}
  B.tube({name:'tail',path:tail,r:tr,seg:96,sides:13,capk:.6,up:[0,0,1],color:(t)=>mix3(hex('#7f8b57'),hex('#a9a862'),sstep(.35,1,t)),mat:MAT.scale,mosaic:.95,bone:t=>{let i=0;while(i<5&&t>tb[i+1])i++;if(i>=5)return 'tail5';const k=(t-tb[i])/(tb[i+1]-tb[i]);return [['tail'+i,1-k+.0001],['tail'+(i+1),k+.0001]];}});

  // 胴着（織り柄）と時計の鎖
  const tw=(f,y,l)=>{const v=[Math.sin(f),0,Math.cos(f)],h=T0.hit([0,y,0],v,.5);return [h.p[0]+v[0]*l,y,h.p[2]+v[2]*l];};
  const wb=(x,y)=>[['breath',sstep(.60,.68,y)+.0001],['hips',1-sstep(.60,.68,y)]];
  B.grid({name:'waist',nu:26,nv:10,thick:.008,full:false,rect:'waist',fn:(u,v)=>{const f=(u-.5)*2.5,a=Math.abs(f),b=a<.42?.545-.055*(a/.42)+.0:lerp(.49,.55,sstep(.42,1.2,a)),y=lerp(b,.90,v);return tw(f,y,.012+.010*sstep(.60,.54,y));},uv:(u,v,p)=>[u,(p[1]-.48)/.42],color:'#efd9bf',mat:[.8,0,.2,.5],bone:wb});
  for(const y of [.60,.665,.73]){const p=tw(.0,y,.020);B.ball({name:'button',at:onto(p,[0,0,1]),r:[.0125,.0125,.007],seg:[10,6],color:'#c9974a',mat:MAT.gold,bone:'breath'});}
  {const a=tw(-.62,.60,.03),b=tw(.62,.585,.03);B.links({name:'chain',n:20,r:.0072,color:GOLD,path:[a,[a[0]*.62,a[1]-.055,a[2]+.045],[0,a[1]-.082,a[2]+.055],[b[0]*.62,b[1]-.045,b[2]+.045],b],bone:'hips'});}
  // 白い襟と葡萄色のスカーフ、赤い石のブローチ
  B.lathe({name:'collar',p:[0,.885,-.005],rot:[.10,0,0],smooth:true,seg:22,profile:[[.080,-.02],[.090,.02],[.098,.052],[.094,.058],[.082,.05]],color:CREAM,mat:MAT.linen,bone:'chest'});
  const kz=.128;
  B.sdf({name:'cravat',h:.0125,prims:[{...tor([0,.893,.0],.088,.021,'chest',{k:.0}),rot:[PI/2+.10,0,0]},ell([0,.868,kz-.012],[.034,.030,.026],'chest',{k:.02}),...[[-.048,-.115,.0],[.042,-.10,.012]].map(([x,y,z])=>cap([x*.2,.86,kz-.015],[x,.86+y,kz-.012+z*.3],.020,.036,'chest',{k:.012})),ell([-.052,.735,kz-.005],[.036,.022,.014],'chest',{k:.012}),ell([.046,.752,kz-.002],[.034,.022,.014],'chest',{k:.012}),cap([-.010,.84,kz+.016],[-.05,.745,kz+.022],.003,.006,'chest',{sub:1,k:.012}),cap([.012,.84,kz+.018],[.044,.76,kz+.024],.003,.006,'chest',{sub:1,k:.012})],mat:[.7,0,.6,.2],color:(x,y,z)=>mix3(hex('#7a62a4'),hex('#4b3872'),clamp(.5+.5*Math.sin(x*150+y*60))*.4+sstep(kz+.01,kz-.05,z)*.4)});
  {const T=onto([0,.868,kz+.020],[0,.05,1]);B.ring({name:'brooch',at:T,R:.0265,sy:1.25,r:.0062,seg:22,sides:6,color:GOLD,mat:MAT.gold,bone:'chest'});B.ball({name:'brooch',at:T,r:[.0235,.030,.013],seg:[14,8],color:'#a5203a',mat:MAT.gloss,bone:'chest'});B.ball({name:'brooch',at:T.then(xf([-.008,.012,.0105])),r:[.0055,.007,.003],seg:[7,5],color:'#ffd9d4',mat:MAT.wet,bone:'chest'});}

  // 外套。前が開き、裾に向かって広がる
  const coat=(th,y,rx,rz,l=0)=>{const lo=sstep(.62,.12,y),w=.020*lo*Math.sin(th*5+.6)+.010*lo*Math.sin(th*9+2),x=Math.sin(th)*(rx+w+l),z=Math.cos(th)*(rz+w+l);return [x,y+.012*lo*Math.cos(th*5+.6),z];};
  const cb=(x,y,z)=>{const up=sstep(.60,.72,y),lo=sstep(.50,.26,y),h=Math.max(0,1-up-lo),a=Math.atan2(x,z+.0001),c=Math.cos(a),s=Math.sin(a),f=Math.max(0,c)**2,b=Math.max(0,-c)**2,l=Math.max(0,s)**2,r=Math.max(0,-s)**2;
    if(lo>0&&c>0){return s>0?[['skL',lo*(l+.35*f)],['skF',lo*f*.65],['hips',h+.0001],['chest',up]]:[['skR',lo*(r+.35*f)],['skF',lo*f*.65],['hips',h+.0001],['chest',up]];}
    return [['skB',lo*b],[s>0?'skL':'skR',lo*(s>0?l:r)],['hips',h+.0001],['chest',up]];};
  const CP=(u,v,l=0)=>{const [y,rx,rz]=cy(v),g=gap(y),th=g+u*(2*PI-2*g);return coat(th,y,rx,rz,l);};
  B.grid({name:'coat',nu:64,nv:22,fn:(u,v)=>CP(u,v),flip:false,rect:'coat',uv:(u,v)=>[u,v],color:(u,v)=>mix3(hex(WINE),hex(WINED),.35*(.5+.5*Math.sin(u*31))*sstep(.6,0,v)),lining:'#4a1a2b',edge:'#8e3450',mat:MAT.velvet,thick:.014,bone:cb});
  // 大きな襟と折り返し
  B.grid({name:'collar',nu:38,nv:6,thick:.011,fn:(u,v)=>{const g=.30,th=g+u*(2*PI-2*g),f=Math.min(th,2*PI-th),fr=sstep(1.25,.3,f),r=lerp(.092,.178+.035*sstep(.5,1.2,f)*sstep(2.6,1.5,f),v),y=lerp(.898,.962,Math.sin(v*PI*.62))-.055*v*v-(.105*fr)*v+.012*(1-fr);const x=Math.sin(th)*r,z=Math.cos(th)*r*.86+.018*fr*v;return [x,y,z];},color:(u,v)=>mix3(hex(WINE),hex('#8f3752'),v*.5),edge:'#99405a',lining:WINED,mat:MAT.velvet,bone:'chest'});
  for(const s of [1,-1]){ // ボタン・ポケット・飾り布
    const at=(y,o,l)=>{let v=0;for(let i=0;i<=80;i++)if(cy(i/80)[0]<=y)v=i/80;const [,rx,rz]=cy(v),th=gap(y)+o,p=coat(th,y,rx,rz,l),q=coat(th+.02,y,rx,rz,l),n=norm([p[2]===q[2]?0:-(q[2]-p[2])*-1*-1,0,0]);const nn=norm([Math.sin(th)/rx,0,Math.cos(th)/rz]);return onto([s*p[0],p[1],p[2]],[s*nn[0],.05,nn[2]]);};
    for(const y of [.655,.555])B.lathe({name:'button',inv:true,at:at(y,.17,.004).then(xf([0,0,0],[PI/2,0,0])),profile:[[0,.013],[.012,.012],[.014,.008],[.019,.009],[.025,.011],[.027,.004],[.024,-.004]],smooth:true,seg:14,color:GOLD,mat:MAT.gold,bone:y>.6?'chest':'hips'});
    const P=at(.44,.62,.003);B.grid({name:'pocket',at:P.then(xf([0,0,0],[0,0,s*-.10])),nu:8,nv:3,thick:.010,fn:(u,v)=>{const x=(u-.5)*.125;return [x,-.052*v*(1+.28*(1-Math.abs(u-.5)*2)),.010+.006*Math.sin(v*PI)-.02*(u-.5)**2];},flip:true,color:WINE,edge:'#99405a',mat:MAT.velvet,bone:(x,y,z)=>cb(x,y,z)});
    if(s>0){const Q=at(.765,.42,.002);B.box({name:'pocket',at:Q.then(xf([0,-.012,.006],[0,0,-.08])),size:[.082,.020,.012],round:.005,color:'#8a3350',mat:MAT.velvet,bone:'chest'});
      for(const [x,h,r] of [[-.022,.040,.30],[0,.052,.02],[.022,.042,-.28]])B.ball({name:'pocket',at:Q.then(xf([x,h*.42,.006],[0,0,r])),r:[.015,h*.62,.008],seg:[8,7],color:'#fdf4e6',mat:MAT.linen,bone:'chest'});}}

  // 腕: 広い折り返し袖と、三本指の手
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=m([.150,.815,0]),b=m([.252,.685,0]),c=m([.352,.565,.015]),d=norm(V.sub(c,b)),up='arm'+L,lo='fore'+L,ha='hand'+L,A=basisAlong(b,d);
    B.sdf({name:'sleeve',h:.0195,kappa:.03,prims:[ell(m([.128,.820,0]),[.066,.062,.066],[['chest',.5],[up,.5]],{k:0}),cap(a,b,.064,.060,up,{k:.03}),cap(b,V.add(b,d,.09),.060,.066,lo,{k:.03})],mat:MAT.velvet,color:(x,y,z)=>mix3(hex(WINE),hex(WINED),.6*Math.pow(.5+.5*Math.sin((x*s*.62-y*.78)*95+z*25),3))});
    B.grid({name:'cuff',at:A,closed:true,nu:22,nv:6,rect:'cuff',thick:.010,fn:(u,v)=>{const t=u*2*PI,r=lerp(.068,.090,Math.pow(v,.8))+.004*Math.sin(v*PI);return [Math.sin(t)*r,.055+v*.082,Math.cos(t)*r];},color:WINE,edge:'#99405a',lining:WINED,mat:MAT.velvet,bone:lo});
    B.lathe({name:'cuff',at:A,smooth:true,seg:18,profile:[[.050,.10],[.056,.135],[.060,.160],[.056,.166],[.046,.158]],color:CREAM,mat:MAT.linen,bone:lo});
    B.lathe({name:'button',inv:true,at:A.then(onto([s*.05,.105,.072],[s*.6,0,.8])).then(xf([0,0,0],[PI/2,0,0])),profile:[[0,.007],[.010,.007],[.014,.004],[.013,-.003]],smooth:true,seg:10,color:GOLD,mat:MAT.gold,bone:lo});
    // 手: 手のひらは-x方向(内)、指は腕の先へ
    const hp=V.add(c,d,.035),X=norm([s*d[1]*-1*s,s*d[0]*s,0]),z=(k)=>[0,0,k];
    const fg=(dz,l,sp,r)=>{const q=V.add(V.add(hp,d,.028),z(dz)),e=V.add(V.add(q,d,l),z(dz*sp));return [cap(q,e,r,r*.86,ha,{k:.010}),ell(V.add(e,d,.004),r*1.02,ha,{k:.008})];};
    B.sdf({name:'hand',h:.0125,prims:[cap(V.add(c,d,-.045),c,.030,.036,ha,{k:0}),ell(hp,[.040,.042,.042],ha,{k:.02}),...fg(-.027,.062,.9,.0165),...fg(.004,.074,.6,.0175),...fg(.032,.056,.9,.0165),cap(V.add(hp,[-s*.022,-.012,.02]),V.add(hp,[-s*.066,-.004,.045]),.018,.0155,ha,{k:.012})],col:'#bcb866',mat:MAT.scale});
  }

  // 金の額（propR原点が額の中心）
  {const b='propR',W=.300,HH=.225,G='#f3cf84',Gd='#cf9a48';
    B.box({name:'frame',p:[0,0,-.014],size:[W+.05,HH+.05,.018],round:.006,color:'#7a5128',mat:MAT.wood,bone:b});
    B.grid({name:'frame',nu:1,nv:1,rect:'pic',fn:(u,v)=>[(u-.5)*W,(v-.5)*HH,.002],color:'#9cc3d6',mat:[.7,0,0,0],bone:b});
    const prof=[[-.006,.004],[0,.014],[.008,.012],[.014,.022],[.028,.030],[.040,.020],[.046,.004],[.044,-.018]];
    for(const [sx,L,o,r] of [[0,W,HH/2,0],[0,W,HH/2,PI],[0,HH,W/2,PI/2],[0,HH,W/2,-PI/2]]){const T=xf([0,0,0],[0,0,r]);
      B.grid({name:'frame',nu:12,nv:7,at:T,fn:(u,v)=>{const k=v*7,i=Math.min(6,k|0),f=k-i,p=prof[i][0]+(prof[i+1][0]-prof[i][0])*f,z=prof[i][1]+(prof[i+1][1]-prof[i][1])*f;return [(u*2-1)*(L/2+p),o+p,z];},color:(u,v)=>mix3(hex(G),hex(Gd),v<.2?.5:v>.8?.7:.0),mat:MAT.gold,bone:b});}
    // 渦巻き飾り
    const scroll=(x,y,r,a0,dir,turn=1.35,w=.0095)=>B.tube({name:'frame',path:(t)=>{const q=r*(1-t*.80),a=a0+dir*t*turn*2*PI;return [x+Math.cos(a)*q,y+Math.sin(a)*q,.020+.012*t];},r:t=>w*(1-.35*t),seg:14,sides:6,color:G,mat:MAT.gold,bone:b});
    const wave=(p,w=.0085)=>B.tube({name:'frame',path:p.map(q=>[q[0],q[1],q[2]??.026]),r:t=>w*(.55+.6*Math.sin(PI*t)),seg:9,sides:6,color:G,mat:MAT.gold,bone:b});
    const X=W/2+.034,Y=HH/2+.034;for(const sx of [1,-1])for(const sy of [1,-1]){scroll(sx*(X+.006),sy*(Y+.006),.026,sy>0?-PI/2:PI/2,sx*sy,1.3,.011);scroll(sx*(X-.042),sy*(Y+.006),.017,sy>0?-PI/2:PI/2,-sx*sy,1.1,.0085);scroll(sx*(X+.006),sy*(Y-.044),.017,sx>0?PI:0,sx*sy,1.1,.0085);
      wave([[sx*(X-.056),sy*(Y+.010)],[sx*(X-.085),sy*(Y+.018)],[sx*(X-.125),sy*(Y+.004)]]);wave([[sx*(X+.010),sy*(Y-.058)],[sx*(X+.014),sy*(Y-.085)],[sx*(X+.002),sy*(Y-.115)]]);}
    for(const sy of [1,-1]){for(let i=-2;i<=2;i++)B.ball({name:'frame',at:xf([Math.sin(i*.5)*.030,sy*(Y+.012+Math.cos(i*.5)*.024*(sy>0?1.25:.7)),.026],[0,0,-i*.5*sy]),r:[.0095,.022,.010],seg:[7,6],color:G,mat:MAT.gold,bone:b});B.ball({name:'frame',p:[0,sy*(Y+.004),.032],r:[.015,.012,.010],seg:[8,6],color:'#fae0a0',mat:MAT.gold,bone:b});}
  }
  B.bakeAO([H,makeField([ell([0,.5,-.02],[.20,.36,.15],'x')])],{strength:.85});

  const spec={id:'sepio',height:1.46,seed:23,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.155,1.045,.045,.075],cheekCol:'#ff6f8e',mosaic:['#c09a4c','#e3c274'],
    eyeball:true,headScale:1.10,lidClose:.85,lidAxis:AX,browAlways:true,breath:4.6,breathAmp:.014,kneeOut:.45,mcAmp:.052,mcIn:.016,skirtFollow:.75,tailK:[.35,.3,.25,.12,.1,.1],tailSway:.07,curlSign:1,tailSpin:.8,
    base:{lidL:-.02,lidR:.13,browL:-.12,browR:.05,hRx:-.392,hRy:.030,hRz:.215,hRa:.10,hRb:-.15,hRc:-2.62,eRx:-.5,eRy:-1,eRz:-.35, hLx:.335,hLy:.04,hLz:.135,hLa:.35,hLb:-.55,hLc:-4.05+2*PI-.9,eLx:.5,eLy:-1,eLz:-.4,
      pRx:-.420,pRy:.275,pRz:.200,pRa:-.06,pRb:.22,pRc:.06,na:-.08,nb:.06,nc:-.03,mc:.42,skS:0},
    walk:{v0:.7,f0:.80,stride:.34,duty:.60,lift:.085,sink:.012,bob:.028,sway:.022,roll:.06,twist:.13,arm:.045,armL:1,armR:.15,lean:-.03,narrow:.55,toe:.55,heel:-.25,toeLen:.185},
    sit:{seat:.33,y:-.115,z:-.03,fz:.20,fy:.078,toe:.12,lean:-.04,skirt:.85,spread:1.25},
    sitPose(o,t,{C}){o[C.curl]+=.5;o[C.pRy]-=.03;o[C.hRy]-=.03;},
    thinkHand:[.10,.215,.185,.2,.4,2.5,.7,-.8,.2],
    moods:{joy:{arc:0,mc:.75,lidL:.62,lidR:.52,mo:.7,hLx:.03,hLy:.12},happy:{lidL:.12,lidR:.12,mo:-1,mc:.32},anger:{lidL:.32,lidR:.38,browL:.22,browR:.26,brow:-.018,mo:-1,mc:-1.7},sad:{lidL:.22,lidR:.22,browL:-.38,browR:-.42,brow:.0,mo:-1,mc:-1.9},surprise:{lidL:-.55,lidR:-.62,brow:.030,mo:.95,mw:-.35,mc:-.2,hLy:.10},think:{lidL:-.06,lidR:.20,browL:-.18,browR:.18,mo:-1,mc:-.25,gy:.25}},
    idle(o,t,{C,pulse}){const u=t%9,p=pulse(u,4,4.5,6.8,7.4);o[C.brow]+=p*.012;o[C.lidL]-=p*.20;o[C.pRb]+=Math.sin(t*.7)*.05;o[C.nb]-=p*.20;o[C.gx]-=p*.5;o[C.hLy]+=Math.sin(t*.9)*.012;o[C.curl]+=Math.sin(t*.5)*.10;},
    walkPose(o,p,k,{C}){o[C.pRx]+=.07*k;o[C.pRy]-=.05*k;o[C.hRx]+=.07*k;o[C.hRy]-=.05*k;o[C.nc]-=.03*k*Math.sin(p);o[C.curl]+=.10*k*Math.sin(p*2);o[C.fLp]+=.26*k;o[C.fRp]+=.26*k;},
    talk(o,t,{C}){const a=Math.sin(t*1.5);o[C.hLy]+=.09*a+.05;o[C.hLx]+=.05*Math.sin(t*1.1);o[C.hLb]+=.4*a;o[C.pRb]+=.10*Math.sin(t*.9);o[C.brow]+=.010*Math.max(0,a);o[C.mo]*=.8;},
    // 職業: 額を胸の前へ運び、恭しく見せてから斜めに確かめる
    work(o,t,{C,pulse}){const u=t%8,p=pulse(u,.2,1.3,5.6,6.8),b=pulse(u,1.6,2.3,3.4,4.2),x=.27*p,z=.20*p,y=-.115*p;o[C.pRx]+=x;o[C.pRy]+=y;o[C.pRz]+=z+.035*p;o[C.pRb]-=.20*p;o[C.pRa]+=-.10*p;o[C.pRc]-=.05*p;o[C.hRx]+=x*.86;o[C.hRy]+=y;o[C.hRz]+=z;o[C.ca]+=b*.20+.03*p;o[C.na]+=b*.12;
      o[C.hLx]+=(.20-o[C.hLx])*p*.7;o[C.hLy]+=(.02+.10*b-o[C.hLy])*p*.7;o[C.hLz]+=(.33-o[C.hLz])*p*.7;o[C.mo]=.25*pulse(u,2.6,3,4.6,5)*Math.abs(Math.sin(t*9));o[C.brow]+=.016*pulse(u,3.8,4.2,5.4,5.9);o[C.lidL]-=.25*pulse(u,3.8,4.2,5.4,5.9);},
  };
  return {spec,builder:B};
}
const basisAlong=(p,d)=>onto(p,d,[0,0,1]).then(xf([0,0,0],[PI/2,0,0]));

const PAINT={
  coat(g,w,h){const o={fill:'#e2b355',edge:'#8a5520'},r=rng(4);
    // 前立てと裾の二重線。u=0,1が前の合わせ、下が裾
    for(const s of [0,1]){const X=(q)=>s?w-q:q,L=(pts)=>pts.map(([a,b])=>[X(a),b]);
      g.strokeStyle='#8a5520';g.lineWidth=7;g.beginPath();g.moveTo(X(w*.012),h*.10);g.lineTo(X(w*.012),h*.94);g.stroke();stitch(g,L([[w*.012,h*.10],[w*.012,h*.94]]),{w:5,color:'#e6bb62',dash:[24,7]});
      sprig(g,L([[w*.028,h*.88],[w*.036,h*.74],[w*.028,h*.60],[w*.036,h*.44]]),{l:w*.024,n:7,w:4,...o});
      sprig(g,L([[w*.03,h*.90],[w*.065,h*.86],[w*.10,h*.885],[w*.150,h*.88]]),{l:w*.024,n:6,w:4,...o});sprig(g,L([[w*.055,h*.88],[w*.080,h*.76],[w*.078,h*.64]]),{l:w*.032,n:4,w:4,...o});}
    stitch(g,[[w*.012,h*.945],[w*.988,h*.945]],{w:5,color:'#e6bb62',dash:[24,7]});
    for(let i=1;i<8;i++){const x=w*(.17+i*.0835);sprig(g,[[x-w*.034,h*.90],[x,h*.86],[x+w*.034,h*.90]],{l:w*.018,n:5,w:3,...o});}
    sprig(g,[[w*.5,h*.90],[w*.5,h*.70],[w*.5,h*.52]],{l:w*.028,n:9,w:4,...o});},
  head(g,w,h){const P=(a,y)=>[(a/4.4+.5)*w,(1-(y-.92)/.32)*h];for(const s of [1,-1]){const q=(a,y)=>P(s*a,y),c='#e8909a';
      for(const [x0,y0,x1,y1,k] of [[.86,1.030,1.18,1.062,1],[.86,1.030,1.00,1.082,1],[.88,1.022,1.22,1.028,.9],[.90,1.010,1.10,.990,.8],[.86,1.036,.84,1.070,.7]])stroke(g,[q(x0,y0),q((x0+x1)/2+.03,(y0+y1)/2+.004),q(x1,y1)],h*.066*k,c,.95,(x1*100)|0);}},
  pic(g,w,h){seascape(g,w,h,{});},
  waist(g,w,h){g.strokeStyle='rgba(176,118,84,.75)';g.lineWidth=w*.008;for(let j=0;j<7;j++)for(let i=0;i<7;i++){const x=(i+.5+(j%2)*.5)*w/7,y=(j+.5)*h/7;for(const s of [1,-1]){g.beginPath();for(let k=0;k<=20;k++){const t=k/20,a=t*5.5,r=w*.052*(1-t*.8);const X=x+s*(w*.02+Math.cos(a)*r),Y=y+Math.sin(a)*r;k?g.lineTo(X,Y):g.moveTo(X,Y);}g.stroke();}leaf(g,x,y+h*.05,-PI/2,w*.05,.4,{fill:'rgba(214,140,104,.8)',edge:'rgba(150,90,60,.7)'});}
    stitch(g,[[w*.5,h*.1],[w*.5,h*.98]],{w:3,color:'#c79a58'});},
  cuff(g,w,h){stitch(g,[[0,h*.14],[w,h*.14]],{w:6,color:'#e6bb62',dash:[24,7]});stitch(g,[[0,h*.86],[w,h*.86]],{w:4,color:'#e6bb62',dash:[24,7]});for(let i=0;i<8;i++){const x=w*(i+.5)/8;sprig(g,[[x-w*.045,h*.62],[x,h*.42],[x+w*.045,h*.62]],{l:w*.026,n:4,w:4,fill:'#e2b355',edge:'#8a5520'});}},
};
