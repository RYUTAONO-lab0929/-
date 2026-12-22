// マリノ: ペンギンの郵便屋。紺と白の羽、黄色い眉の羽、水兵帽、赤いスカーフ、斜めがけの郵便かばん。
import {ell,cap,tor,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,lerp,xf,onto,norm,V} from '../build.js';
import {eyes,snap} from '../face.js';
import {stitch,leaf,line,rng} from '../paint.js';
import {comp,button} from '../parts.js';

const PI=Math.PI,NAVY=hex('#566f9f'),NAVYD=hex('#3a4d78'),WHITE=hex('#fffcf4'),SHADE=hex('#ecd9c0'),BEAK='#f5a640',BEAKD='#d97a2c',PLUME='#ffd34e',RED='#c94536',REDD='#93281f',LEA='#8a5636',LEAD='#693d26',GOLD='#f3cc78',BAND='#46587f';
const body=()=>makeField([
  ell([0,.385,.012],[.246,.268,.240],'breath',{k:0}),ell([0,.25,0],[.212,.165,.206],'hips',{k:.10}),ell([0,.590,-.002],[.200,.215,.186],'breath',{k:.13}),ell([0,.745,-.010],[.152,.120,.142],'chest',{k:.08}),
  ...mir([cap([.096,.21,.005],[.104,.115,.012],.098,.078,'legL',{k:.06})]),
]);
const headF=()=>makeField([
  ell([0,.985,-.015],[.256,.206,.240],'head',{k:0}),...mir([ell([.115,.905,.015],[.168,.146,.202],'head',{k:.09})]),ell([0,.930,.150],[.110,.075,.085],'head',{k:.07}),
]);
const EY=[.112,.992];
// 白い顔: 目のまわりの2つの丸と、あご
const mask=(x,y,z)=>{const a=Math.abs(x),d=Math.min(Math.hypot((a-.093)/.128,(y-.962)/.112),Math.hypot(a/.190,(y-.880)/.105));return sstep(1.10,.94,d)*sstep(-.02,.05,z);};
const belly=(x,y,z)=>{const f=Math.abs(Math.atan2(x,z)),w=lerp(.90,1.13,sstep(.75,.45,y))-.30*sstep(.22,.10,y);return sstep(w+.07,w-.07,f);};
const faceFur=(x,y,z)=>z<0?.012:.0010+.011*sstep(.03,.075,Math.hypot(Math.abs(x)-EY[0],y-EY[1]))*sstep(.05,.12,Math.hypot(x,(y-.935)*1.2));

export function build(){
  const H=headF(),B0=body(),eL=snap(H,EY[0],EY[1]),eR=[-eL[0],eL[1],eL[2]],bz=snap(H,0,.938)[2];
  const J={hips:{pos:[0,.31,0]},chest:{pos:[0,.53,0],parent:'hips'},breath:{pos:[0,.47,.01],parent:'chest'},head:{pos:[0,.785,-.015],parent:'chest'},mouth:{pos:[0,.932,bz-.004],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[eL[0],eL[1]+.058,eL[2]],'head');g('plume',s,[.105,1.075,.165],'head');
    g('arm',s,[.182,.715,0],'chest');g('fore',s,[.267,.565,.004],'arm'+s);g('hand',s,[.347,.420,.010],'fore'+s);g('leg',s,[.097,.225,0],'hips');g('shin',s,[.102,.135,.030],'leg'+s);g('foot',s,[.108,.052,.010],'shin'+s);}
  J.tail0={pos:[0,.22,-.18],parent:'hips'};J.bag={pos:[-.215,.440,.130],parent:'hips'};J.ribbon={pos:[0,1.115,-.205],parent:'head'};J.knot={pos:[0,.745,.175],parent:'chest'};
  const B=new Builder(J);B.rects={head:[0,0,.50,.26],body:[0,.27,.62,.34],band:[.52,0,.48,.07],flap:[.52,.08,.30,.18],letter:[.64,.27,.34,.24],scarf:[.64,.52,.36,.24],crown:[0,.62,.30,.30]};

  // 頭: 紺の頭巾のような羽と、白い顔
  B.sdf({name:'head',field:H,h:.0250,mat:MAT.fur,furAt:faceFur,bone:'head',rect:'head',color:(x,y,z)=>{const m=mask(x,y,z),n=mix3(NAVY,NAVYD,sstep(.0,-.24,z)*.35+sstep(.90,.78,y)*.35),w=mix3(mix3(WHITE,SHADE,sstep(.88,.78,y)*.6),hex('#ffd2b4'),.40*Math.exp(-((Math.abs(x)-.165)**2+(y-.912)**2)/.0030));return mix3(n,w,m);},
    uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return Math.abs(a)>1.9?null:[a/3.8+.5,(y-.74)/.46];}});
  // くちばし。下のくちばしは口の骨で開く
  B.sdf({name:'beak',h:.0095,prims:[ell([0,.948,bz+.012],[.058,.030,.050],'head',{k:0}),ell([0,.944,bz+.050],[.034,.022,.034],'head',{k:.022}),ell([0,.935,bz+.076],[.016,.014,.014],'head',{k:.016}),ell([0,.962,bz+.0],[.028,.024,.030],'head',{k:.018})],mat:[.42,0,.08,0],color:(x,y,z)=>mix3(hex(BEAK),hex(BEAKD),.7*sstep(.940,.922,y)+.45*sstep(bz+.055,bz+.09,z))});
  B.ball({name:'beak',p:[0,.929,bz+.012],r:[.044,.012,.038],seg:[14,8],color:BEAKD,mat:[.45,0,.08,0],bone:'head'});
  for(const s of [1,-1])B.ball({name:'beak',p:[s*.015,.966,bz+.040],r:[.0036,.0052,.004],seg:[6,4],color:'#8f4a20',mat:MAT.wet,bone:'head'});
  B.sdf({name:'mouth',h:.0060,prims:[ell([0,.893,bz+.006],[.038,.031,.034],'mouth',{k:0}),ell([0,.888,bz+.030],[.024,.022,.021],'mouth',{k:.018}),ell([0,.926,bz+.020],[.070,.028,.080],'mouth',{sub:1,k:.003})],mat:[.45,0,.08,0],color:(x,y,z,n)=>n[1]>.45?hex('#b8502c'):mix3(hex(BEAK),hex(BEAKD),.35+.4*sstep(.90,.88,y))});
  B.ball({name:'mouth',p:[0,.911,bz+.008],r:[.034,.017,.036],seg:[14,8],color:'#6e2430',mat:MAT.wet,bone:'mouth'});
  B.ball({name:'mouth',at:xf([0,.901,bz+.026],[.10,0,0]),r:[.021,.0085,.023],seg:[10,6],color:'#ef8f86',mat:MAT.wet,bone:'mouth'});
  const seam=(x,y,l)=>{const h=H.hit([x*.3,y,.02],norm([x*.8,0,.25]));return V.add(h.p,h.n,l);};
  for(const s of [1,-1]){const L=s>0?'L':'R',p=[];for(let i=0;i<=7;i++){const t=i/7;p.push(seam(s*(.046+.046*t),.934-.010*Math.sin(PI*Math.min(1,t*1.1)*.9)+.014*t*t,.003));}J['mc'+L]={pos:p[7],parent:'head'};
    B.tube({name:'mouth',path:p,r:t=>.0036*(1-.5*t),seg:9,sides:5,color:'#8a5a40',mat:MAT.fur,bone:t=>[['mc'+L,t*t+.0001],['head',1-t*t]]});}
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0245,.0405,.015],browC:'#3a4a70',browUp:.060,browOut:.012,browW:.05});
  // 眉の羽: 目の上から外へ流れて、頭の横へはねる
  for(const s of [1,-1]){const L=s>0?'L':'R',q=(x,y,z,l)=>{const h=H.hit([0,.985,0],[x,y-.985,z]);return V.add(h.p,h.n,l);};
    for(const [x0,y0,mx,my,ex,ey,ez,r] of [[.060,1.078,.150,1.116,.368,1.112,-.060,.0215],[.070,1.064,.165,1.090,.388,1.030,-.055,.0215],[.088,1.056,.182,1.064,.356,.958,-.060,.0180]]){
      const a=q(s*x0,y0,.20,.006),b=q(s*mx,my,.115,.016),e=[s*ex,ey,ez],c=[lerp(b[0],e[0],.58),lerp(b[1],e[1],.42)+.018,lerp(b[2],e[2],.55)];
      B.tube({name:'plume',path:[a,b,c,e],r:t=>r*Math.pow(Math.sin(PI*(.05+.95*Math.pow(t,.85))),.70)+.001,flat:[1,.72],up:[0,1,0],seg:15,sides:9,capk:.8,color:(t,u)=>mix3(hex(PLUME),hex('#e8932a'),.55*sstep(.55,1,t)+.35*Math.pow(.5+.5*Math.sin(u*2*PI*5),2)),mat:MAT.hair,bone:t=>[['head',1.0001-sstep(.35,.9,t)],['plume'+L,sstep(.35,.9,t)]]});}}

  // 体・足・尾
  B.sdf({name:'body',field:B0,h:.0300,mat:MAT.fur,furAt:(x,y,z)=>y>.70||(z<-.02&&y>.56)?0:.010,kappa:.045,rect:'body',hide:(x,y,z)=>y>.80,
    color:(x,y,z)=>mix3(mix3(NAVY,NAVYD,sstep(.40,.12,y)*.45+sstep(0,-.25,z)*.2),mix3(WHITE,SHADE,sstep(.36,.10,y)*.40),belly(x,y,z)),uv:(x,y,z)=>{const a=Math.atan2(x,z);return Math.abs(a)>1.6?null:[a/3.2+.5,(y-.06)/.76];}});
  for(const s of [1,-1]){const F='foot'+(s>0?'L':'R'),x=s*.110,t=(dx,z,r)=>[cap([x+s*dx*.3,.040,.02],[x+s*dx,.030,z],.034,r,F,{k:.018}),ell([x+s*dx*1.04,.031,z+.008],[r*1.12,.029,r*1.25],F,{k:.012})];
    B.sdf({name:'foot',h:.0165,floor:.003,prims:[ell([x,.050,-.004],[.050,.046,.056],F,{k:0}),cap([x,.095,.004],[x,.05,.01],.044,.046,F,{k:.02}),ell([x+s*.008,.026,.085],[.074,.020,.072],F,{k:.02}),...t(-.050,.142,.025),...t(.008,.165,.027),...t(.066,.138,.025)],mat:MAT.skin,color:(a,b,c)=>mix3(hex(BEAK),hex('#c8692a'),sstep(.035,.0,b)*.6+.2*sstep(.02,-.05,c))});}
  B.sdf({name:'tail',h:.0230,prims:[cap([0,.215,-.18],[0,.150,-.315],.080,.034,'tail0',{k:0}),...mir([cap([.02,.205,-.19],[.045,.140,-.300],.055,.022,'tail0',{k:.02})])],mat:MAT.fur,fur:.010,color:(x,y,z)=>mix3(NAVY,NAVYD,.4+.4*sstep(-.2,-.32,z)),hide:(x,y,z)=>B0.d(x,y,z)<-.04});

  // 羽の腕: 平たく、外が紺、内が白
  for(const s of [1,-1]){const L=s>0?'L':'R',a=J['arm'+L].pos,b=J['fore'+L].pos,c=J['hand'+L].pos,d=norm(V.sub(c,a)),th=Math.atan2(d[0],-d[1]),up='arm'+L,lo='fore'+L,ha='hand'+L,R=[0,0,th],P=(t,z=0)=>[a[0]+d[0]*t,a[1]+d[1]*t,a[2]+d[2]*t+z],inn=[-Math.cos(th),-Math.sin(th),0];
    B.sdf({name:'wing',h:.0240,kappa:.032,prims:[ell(P(.0),[.056,.080,.074],[['chest',.35],[up,.65]],{k:0,rot:R}),ell(P(.095),[.040,.105,.084],up,{k:.045,rot:R}),ell(P(.205),[.035,.105,.086],lo,{k:.045,rot:R}),ell(P(.330,.004),[.031,.090,.070],ha,{k:.045,rot:R}),ell(P(.405,.010),[.026,.052,.044],ha,{k:.035,rot:R}),
      ell(V.add(P(.325,.072),inn,.014),[.022,.040,.022],ha,{k:.018,rot:[-.45,0,th]})],mat:MAT.fur,fur:.009,
      color:(x,y,z,n)=>{const k=n[0]*inn[0]+n[1]*inn[1];return mix3(mix3(NAVY,NAVYD,.35*sstep(.60,.40,y)),mix3(WHITE,SHADE,.35),sstep(.45,.80,k)*sstep(.72,.62,y));},hide:(x,y,z)=>B0.d(x,y,z)<-.045});}

  // 水兵帽: 紺の帯、白い丸い天、後ろのリボン
  {const T=xf([.004,1.112,-.022],[-.13,0,-.085]),rb=.203;
    B.grid({name:'hat',at:T,nu:44,nv:4,closed:true,rect:'band',thick:.008,full:false,fn:(u,v)=>{const a=(u-.5)*2*PI,r=rb+.004*Math.sin(v*PI);return [Math.sin(a)*r,-.022+.066*v,Math.cos(a)*r*.98];},color:BAND,edge:'#5c70a0',mat:MAT.felt,bone:'head'});
    B.lathe({name:'hat',at:T,smooth:true,seg:44,profile:[[.197,.036],[.220,.046],[.256,.060],[.282,.082],[.288,.102],[.278,.122],[.248,.138],[.196,.150],[.120,.157],[.05,.160],[0,.161]],color:(t,a)=>mix3(hex('#fffaf0'),hex('#dcc9ac'),.65*sstep(.35,.0,t)+.22*Math.pow(.5+.5*Math.cos(a*8),8)*sstep(1,.6,t)),mat:MAT.linen,bone:'head'});
    B.tube({name:'hat',at:T,path:t=>{const a=t*2*PI;return [Math.sin(a)*.287,.102,Math.cos(a)*.287];},r:.0055,seg:44,sides:5,caps:false,color:'#b9c4da',mat:MAT.felt,bone:'head'});
    B.ball({name:'pompon',at:T.then(xf([0,.180,0])),r:[.040,.036,.040],seg:[12,9],color:RED,mat:MAT.fur,fur:.012,bone:'head'});
    for(const s of [1,-1])B.grid({name:'ribbon',nu:4,nv:9,thick:.005,fn:(u,v)=>{const q=1-v,w=.020+.007*q,x=s*(.016+.050*q)+(u-.5)*2*w,y=1.108-.235*q+(q>.99?.018*(1-Math.abs(u-.5)*2):0);return [x,y,-.226-.090*Math.pow(q,.6)+.012*Math.sin(q*6+s)];},color:(u,v)=>mix3(hex(BAND),hex('#33436a'),.5+.5*Math.sin(v*8)),edge:'#e9c878',mat:MAT.velvet,bone:(x,y)=>[['ribbon',1-sstep(1.05,1.11,y)+.0001],['head',sstep(1.05,1.11,y)]]});}

  // 体の表面に沿わせる道具
  const surf=(f,y,l)=>{const v=[Math.sin(f),0,Math.cos(f)],h=B0.hit([0,y,0],v,.6);return [h.p[0]+v[0]*l,y,h.p[2]+v[2]*l];};
  const bw=(x,y)=>[['breath',sstep(.76,.62,y)*sstep(.22,.38,y)+.001],['chest',sstep(.62,.76,y)],['hips',sstep(.38,.22,y)]];
  // かばんのひも: 左肩から右の腰へ
  B.tube({name:'strap',path:[[-.150,.440,.220],surf(-.42,.535,.020),surf(.10,.628,.020),surf(.72,.715,.014),[.150,.768,.0],surf(PI-.75,.715,.006),surf(PI+.05,.60,.006),surf(PI+.62,.50,.014),surf(PI+1.18,.440,.022),[-.275,.418,.075]],r:.0190,flat:[.30,1],up:[0,.3,1],seg:46,sides:8,caps:false,color:(t,u)=>mix3(hex(LEA),hex(LEAD),.55*Math.pow(Math.abs(Math.sin(u*2*PI)),6)),mat:MAT.leather,bone:(t,p)=>bw(p[0],p[1])});
  {const p=surf(-.19,.580,.029);B.box({name:'strap',at:onto(p,norm([.05,.18,1])).then(xf([0,0,0],[0,0,.52])),size:[.046,.056,.010],round:.004,color:GOLD,mat:MAT.gold,bone:'breath'});}
  // 郵便かばん。ふたの下から手紙がのぞく
  {const th=-.92,n=norm([Math.sin(th),.10,Math.cos(th)]),T=onto([-.238,.332,.205],n);
    B.box({name:'bag',at:T,size:[.250,.170,.090],round:.026,color:LEAD,mat:MAT.leather,bone:'bag'});
    for(const [x,y,z,r,c] of [[-.050,.092,-.014,.10,'#fff6e2'],[.034,.098,.004,-.08,'#dfe8ee'],[.066,.086,-.024,.16,'#f6dcc0']])B.box({name:'bag',at:T.then(xf([x,y,z],[0,0,r])),size:[.115,.075,.006],round:.002,color:c,mat:MAT.paper,bone:'bag'});
    B.grid({name:'bag',at:T,nu:12,nv:10,thick:.010,rect:'flap',fn:(u,v)=>{const x=(u-.5)*.262,q=1-v;if(q<.30){const k=q/.30*PI/2;return [x,.066+.028*Math.sin(k),-.040+.066*(1-Math.cos(k))];}const k=(q-.30)/.70,b=.022*Math.cos((u-.5)*PI);return [x*(1-.04*k*k),.094-.012*Math.min(1,k*4)-k*(.098+b),.026+.030*Math.sin(Math.min(1,k*3.2)*PI/2)];},color:LEA,edge:'#b98255',mat:MAT.leather,bone:'bag'});
    B.box({name:'bag',at:T.then(xf([0,-.046,.058])),size:[.034,.052,.010],round:.004,color:LEAD,mat:MAT.leather,bone:'bag'});button(B,comp(T,xf([0,-.056,.064])),.0135,'bag');
    for(const s of [1,-1]){B.ring({name:'bag',at:T.then(xf([s*.126,.070,.004],[0,PI/2,0])),R:.019,r:.0048,seg:14,sides:5,color:GOLD,mat:MAT.gold,bone:'bag'});B.tube({name:'strap',at:T,path:[[s*.126,.050,.002],[s*.122,.085,-.004],[s*.106,.125,-.024]],r:.0165,flat:[.34,1],up:[0,0,1],seg:4,sides:7,color:LEA,mat:MAT.leather,bone:'bag'});}}

  // 赤いスカーフ: 首の輪、背中の三角、前の結び目
  B.sdf({name:'scarf',h:.0220,prims:[{...tor([0,.762,-.006],.163,.036,'chest',{k:0}),rot:[PI/2+.09,0,0]}],mat:MAT.felt,color:(x,y,z)=>mix3(hex(RED),hex(REDD),.55*Math.pow(.5+.5*Math.sin(Math.atan2(x,z)*11+y*60),3)+.3*sstep(.75,.72,y))});
  B.grid({name:'scarf',nu:36,nv:7,thick:.010,rect:'scarf',fn:(u,v)=>{const gg=.62,th=gg+u*(2*PI-2*gg),f=Math.min(th,2*PI-th),hem=lerp(.715,.500,Math.pow(sstep(.7,PI,f),1.25)),y=lerp(hem,.775,v);return surf(th,Math.min(y,.79),.019+.010*(1-v)+.004*Math.sin(th*7)*(1-v));},uv:(u,v)=>[u,v],color:(u,v)=>mix3(hex(RED),hex(REDD),.35*Math.pow(.5+.5*Math.sin(u*40+v*4),3)+.25*sstep(.75,1,v)),edge:'#dd6a54',lining:REDD,mat:MAT.felt,bone:(x,y)=>bw(x,y)});
  {const z=.186,y=.728;B.sdf({name:'scarf',h:.0130,prims:[ell([0,y,z],[.030,.030,.026],'chest',{k:0}),...[[-.066,-.125,.030],[.052,-.140,.036]].map(([x,q,w])=>cap([x*.15,y-.012,z-.004],[x,y+q,z+w],.018,.040,'knot',{k:.012})),ell([-.074,y-.146,z+.030],[.044,.022,.017],'knot',{k:.014}),ell([.060,y-.160,z+.036],[.042,.022,.017],'knot',{k:.014}),
      cap([-.010,y-.03,z+.026],[-.064,y-.125,z+.068],.004,.008,'knot',{sub:1,k:.012}),cap([.010,y-.03,z+.026],[.052,y-.140,z+.074],.004,.008,'knot',{sub:1,k:.012})],mat:MAT.felt,color:(x,q,w)=>mix3(mix3(hex(RED),hex(REDD),.5*sstep(z+.05,z-.01,w)),hex('#fff0dc'),sstep(.010,.004,Math.abs(q-(y-.128+x*-.12))))});}

  B.bakeAO([H,B0],{strength:.62,tint:[.46,.38,.36]});
  // 手紙（propLの原点が中心）。赤い封ろうを正面に見せる
  B.box({name:'letter',size:[.200,.134,.012],round:.004,color:'#fff4de',mat:MAT.paper,bone:'propL',rect:'letter'});
  B.lathe({name:'letter',at:xf([0,-.012,.006],[PI/2,0,0]),inv:true,smooth:true,seg:14,profile:[[0,.0075],[.010,.0065],[.013,.009],[.019,.008],[.022,.003],[.020,-.002]],color:'#c23a32',mat:MAT.wet,bone:'propL'});

  const spec={id:'marino',height:1.32,seed:97,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.170,.912,.150,.058],cheekCol:'#f58f82',breath:3.2,furContrast:.95,breathAmp:.013,kneeOut:.45,tailK:[.9],tailSway:.16,
    sway:[{bone:'plumeL',a:.35,c:.40,flap:.5},{bone:'plumeR',a:.35,c:.40,flap:-.5},{bone:'ribbon',a:-.9,c:.9},{bone:'bag',a:.6,c:.8},{bone:'knot',a:.5,c:.5}],
    base:{hLx:.235,hLy:.005,hLz:.215,hLa:-.602,hLb:1.062,hLc:-1.178,eLx:.9,eLy:-.6,eLz:-.3, hRx:-.425,hRy:.075,hRz:.020,hRa:-.877,hRb:.308,hRc:-.347,eRx:-.4,eRy:-.3,eRz:-.7,
      pLx:.186,pLy:.040,pLz:.338,pLa:-.12,pLb:.06,pLc:.10,mo:.75,mc:.6,na:-.04,nc:.03},
    // よちよちと左右に大きく揺れる、せわしない小股
    walk:{v0:.80,f0:1.62,stride:.19,duty:.58,lift:.050,sink:.002,bob:.010,sway:.036,roll:.150,twist:.15,arm:.020,armL:.3,armR:1,lean:.02,narrow:.86,toe:.20,heel:.16,toeLen:.15},
    sit:{seat:.10,y:-.055,z:-.02,fz:.185,fy:.075,toe:.75,spread:1.05,lean:-.05},
    moods:{joy:{hLy:.07,pLy:.07,hRy:.15,hRx:.02,hRa:-.7,hRb:.4},surprise:{hRy:.12,hRa:-.6,hLy:.05,pLy:.05},anger:{hRx:.06,hRy:-.05,hRz:-.02},sad:{hLy:-.06,pLy:-.05,pLa:.35,hRx:.09,hRy:-.07},happy:{hRy:.04},think:{hRx:.210,hRy:.085,hRz:.225,hRa:-.75,hRb:-.75,hRc:1.50,eRx:-.6,eRy:-.4,eRz:.5}},
    // 気をつけの小さなうなずきと、ときどきの敬礼
    idle(o,t,{C,pulse}){const p=pulse(t%12,7,7.4,9.2,9.7);salute(o,C,p);const q=pulse(t%7.3,3,3.4,4.6,5.2);o[C.nb]+=.22*q;o[C.na]+=.10*q;o[C.gy]-=.4*q;o[C.pLc]+=.05*Math.sin(t*.9);o[C.tb]+=.25*Math.sin(t*9)*pulse(t%6.1,1,1.1,1.5,1.7);},
    walkPose(o,p,k,{C}){const f=Math.sin(p*2);o[C.hRy]+=.035*k*f+.03*k;o[C.hRx]-=.015*k;o[C.hLy]+=.012*k*f;o[C.pLy]+=.012*k*f;o[C.pLc]+=.08*k*Math.sin(p);o[C.tb]+=.35*k*Math.sin(p);},
    talk(o,t,{C}){const a=Math.sin(t*1.9),k=.5+.5*a;o[C.hRx]+=.03+.04*k;o[C.hRy]+=.07+.13*k;o[C.hRz]+=.10+.05*k;o[C.hRa]-=.65+.65*k;o[C.hRb]-=.1*k;o[C.hRc]+=.35+.25*k;o[C.pLc]+=.06*a;o[C.hLy]+=.015*a;o[C.pLy]+=.015*a;},
    // 職業: あて名をたしかめ、手紙を差し出して敬礼する
    work(o,t,{C,pulse}){const u=t%8,a=pulse(u,.2,.9,3.3,3.9),b=pulse(u,4.0,4.6,6.9,7.7),r=Math.sin(u*3.6);
      for(const [h,y,z] of [['hL',.075,-.005],['pL',.105,-.015]]){o[C[h+'y']]+=y*a+.035*b;o[C[h+'z']]+=z*a+.055*b;}o[C.hLx]-=.045*b;o[C.pLx]-=.055*b;o[C.pLa]-=.42*a-.05*b;o[C.pLb]-=.22*a;
      o[C.na]+=.13*a-.05*b;o[C.nb]+=(.26+.10*r)*a;o[C.gx]+=.45*r*a;o[C.gy]-=.45*a;o[C.nc]+=.05*a;o[C.mo]*=1-.9*a;o[C.ca]+=.05*b;o[C.hRx]+=.05*a;o[C.hRy]-=.04*a;salute(o,C,b);const h=Math.max(0,Math.sin((u-4)*PI*2))*pulse(u,4,4.05,4.45,4.5);o[C.hy]+=.02*h;},
  };
  return {spec,builder:B};
}
// 右の羽を帽子のわきへ上げる
const salute=(o,C,k)=>{for(const [n,v] of [['hRx',-.335],['hRy',.430],['hRz',.100],['hRa',-2.266],['hRb',1.355],['hRc',-.038],['eRx',-1],['eRy',-.6],['eRz',-.1]])o[C[n]]+=(v-o[C[n]])*k;};

const PAINT={
  head(g,w,h){const P=(a,y)=>[(a/3.8+.5)*w,(1-(y-.74)/.46)*h],r=rng(8);
    // 白い顔のふちの羽先
    for(const s of [1,-1])for(let i=0;i<12;i++){const t=i/45,a=.02+t*1.02,y=1.040+.040*Math.sin(Math.min(1,t*1.5)*PI)-.16*Math.max(0,t-.45)**1.3*2.2;const [x,q]=P(s*a,y);g.strokeStyle='rgba(74,96,142,.75)';g.lineWidth=3+r()*2;g.beginPath();g.moveTo(x,q-h*.018);g.lineTo(x+s*(r()-.3)*w*.008,q+h*(.006+r()*.020));g.stroke();}},
  body(g,w,h){const r=rng(3);for(let i=0;i<420;i++){const x=w*(.24+r()*.52),y=h*(.12+r()*.80);g.strokeStyle=r()<.5?'rgba(214,190,160,.28)':'rgba(255,255,255,.35)';g.lineWidth=2+r()*2;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*8,y+12+r()*18);g.stroke();}},
  band(g,w,h){g.fillStyle='#e6bd66';g.fillRect(0,h*.10,w,h*.07);g.fillRect(0,h*.83,w,h*.07);
    // 封筒に羽のついた、郵便屋の印
    const cx=w*.5,cy=h*.5,k=h*.24;g.lineWidth=h*.045;g.strokeStyle='#e9c374';g.fillStyle='#e9c374';g.strokeRect(cx-k*1.2,cy-k*.8,k*2.4,k*1.6);line(g,[[cx-k*1.2,cy-k*.8],[cx,cy+k*.15],[cx+k*1.2,cy-k*.8]]);for(const s of [1,-1])for(let i=0;i<3;i++)leaf(g,cx+s*k*1.5,cy+k*(.4-i*.45),s>0?-.25-i*.12:PI+.25+i*.12,k*(1.7-i*.35),.22,{fill:'#e9c374',edge:'#a77a34'});},
  flap(g,w,h){const m=w*.045;stitch(g,[[m,h*.26],[m,h*.86],[w*.28,h*.93],[w*.5,h*.965],[w*.72,h*.93],[w-m,h*.86],[w-m,h*.26]],{w:5,color:'#e3bd84'});
    g.strokeStyle='#e8c98c';g.fillStyle='#e8c98c';g.lineWidth=6;const cx=w*.5,cy=h*.48,k=h*.12;g.strokeRect(cx-k*1.4,cy-k,k*2.8,k*2);line(g,[[cx-k*1.4,cy-k],[cx,cy+k*.2],[cx+k*1.4,cy-k]]);for(const s of [1,-1])for(let i=0;i<3;i++)leaf(g,cx+s*k*1.7,cy+k*(.6-i*.6),s>0?-.2-i*.14:PI+.2+i*.14,k*(2.4-i*.5),.24,{fill:'#e8c98c',edge:'#9a7038'});},
  letter(g,w,h){const n=22;for(let i=0;i<n;i++){g.fillStyle=i%2?'#cf5a4c':'#6d8fb8';const x=w*i/n;for(const y of [0,h*.93]){g.beginPath();g.moveTo(x+w*.012,y);g.lineTo(x+w*.036,y);g.lineTo(x+w*.024,y+h*.07);g.lineTo(x,y+h*.07);g.fill();}}
    g.strokeStyle='rgba(150,116,80,.75)';g.lineWidth=w*.010;line(g,[[w*.02,h*.09],[w*.5,h*.60],[w*.98,h*.09]]);g.lineWidth=w*.006;g.strokeStyle='rgba(150,116,80,.45)';line(g,[[w*.02,h*.91],[w*.38,h*.48]]);line(g,[[w*.98,h*.91],[w*.62,h*.48]]);},
  scarf(g,w,h){for(const [o,k] of [[.90,6],[.80,3]])stitch(g,[[w*.02,h*o],[w*.98,h*o]],{w:k,color:'#fff0dc',dash:[400,1]});},
};
