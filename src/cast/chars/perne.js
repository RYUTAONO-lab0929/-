// ペルネ: ラッコの館長。ミルクティー色の丸い体、貝の片眼鏡、深緑のベスト、腹に抱えた画集。
import {ell,cap,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,xf,onto,norm,chain,V} from '../build.js';
import {eyes,mouth,snap} from '../face.js';
import {stitch,sprig,leaf,stroke,curve,at} from '../paint.js';

const FUR=hex('#bf9677'),FURD=hex('#a37a60'),CREAM=hex('#f6e4c6'),EARIN=hex('#7d5747'),PAW='#80645a',DARK=hex('#5f463d'),SHIRT='#f6ead6',GOLD='#f3cc78';
// ベストの裁ち線（正面からの角度φ→高さ）。立体と刺繍の両方が同じ線を使う
const PI=Math.PI,V0=.27,V1=.83;
const hem=(f)=>f<.36?.392-.075*(f/.36):f<1.15?.317+.075*sstep(.36,1.15,f):.392;
const neck=(f)=>f<.62?.575+.215*Math.pow(f/.62,.85):.79;
const body=()=>makeField([
  ell([0,.40,.015],[.342,.262,.302],'breath',{k:0}),ell([0,.27,0],[.30,.19,.265],'hips',{k:.1}),ell([0,.62,-.005],[.268,.20,.225],'breath',{k:.13}),ell([0,.74,-.01],[.17,.10,.15],'chest',{k:.08}),
  ...mir([cap([.165,.25,.01],[.178,.09,.035],.135,.112,'legL',{k:.07}),cap([.178,.13,.03],[.178,.06,.045],.112,.095,'shinL',{k:.05})]),
],{floor:.02});
const headF=()=>makeField([
  ell([0,1.025,-.02],[.312,.222,.285],'head',{k:0}),...mir([ell([.155,.935,.02],[.205,.172,.232],'head',{k:.09})]),
  ell([0,.955,.20],[.155,.098,.115],'head',{k:.07}),ell([0,.885,.17],[.12,.07,.11],'head',{k:.05}),
  ...mir([ell([.056,.957,.292],[.066,.047,.045],'head',{k:.022})]),
]);

const EYE=[.148,1.052];
const faceFur=(x,y,z)=>z<0?.017:.0012+.0158*sstep(.02,.06,Math.hypot(Math.abs(x)-EYE[0],y-EYE[1]))*sstep(.06,.15,Math.hypot(x*.85,(y-.945)*1.25));
export function build(){
  const H=headF(),B0=body(),e=(x,y)=>snap(H,x,y),eL=e(.148,1.052),eR=[-eL[0],eL[1],eL[2]],mo=e(0,.915);
  const J={hips:{pos:[0,.36,0]},chest:{pos:[0,.56,0],parent:'hips'},breath:{pos:[0,.5,.02],parent:'chest'},head:{pos:[0,.79,-.02],parent:'chest'},
    mouth:{pos:[0,.926,mo[2]],parent:'head'},lens:{pos:[eL[0]+.01,eL[1]+.005,eL[2]+.04],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  J.bookCover={pos:[-.15,0,.036],parent:'propR'};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){g('ear',s+'0',[0,0,0],'head');J['ear'+s+'0'].pos=[s==='L'?.275:-.275,1.12,-.05];
    J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};J['brow'+s]={pos:[s==='L'?eL[0]:-eL[0],eL[1]+.058,eL[2]],parent:'head'};
    g('arm',s,[.262,.70,.0],'chest');g('fore',s,[.385,.545,.02],'arm'+s);g('hand',s,[.475,.385,.045],'fore'+s);
    g('leg',s,[.165,.25,.01],'hips');g('shin',s,[.172,.15,.045],'leg'+s);g('foot',s,[.178,.065,.03],'shin'+s);}
  const tp=[[0,.27,-.20],[-.10,.20,-.36],[-.23,.21,-.455],[-.335,.32,-.48],[-.385,.45,-.46]];tp.slice(0,4).forEach((p,i)=>{J['tail'+i]={pos:p,parent:i?'tail'+(i-1):'hips'};});
  const B=new Builder(J);B.rects={vest:[0,0,1,.25],head:[0,.27,.62,.34],book:[.64,.27,.34,.44],leg:[0,.63,.3,.3]};

  // 頭
  const cream=(x,y,z,n)=>{const a=Math.abs(x),yb=1.000-.085*sstep(.10,.36,a)-.30*sstep(.04,-.16,z)+.018*Math.sin(a*26)*sstep(.1,.2,a);return sstep(.020,-.022,y-yb);};
  B.sdf({name:'head',field:H,h:.0265,mat:MAT.fur,furAt:faceFur,bone:'head',rect:'head',
    color:(x,y,z,n)=>{const c=cream(x,y,z,n),b=mix3(FUR,FURD,sstep(.0,-.25,z)*.5+sstep(1.0,.85,y)*.25);const lip=sstep(.022,0,Math.hypot(x*.35,Math.max(0,y-.945)*.4,z-.335));return mix3(mix3(b,CREAM,c),hex('#d9b48d'),lip*.35);},
    uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return Math.abs(a)>1.9?null:[a/3.8+.5,(y-.78)/.48];}});
  for(const s of [1,-1]){const b='ear'+(s>0?'L':'R')+'0';B.sdf({name:'ear',h:.0165,prims:[ell([s*.312,1.125,-.045],[.062,.064,.038],b,{k:0,rot:[0,s*.45,0]}),ell([s*.325,1.122,-.008],[.034,.036,.022],b,{sub:1,k:.02,rot:[0,s*.45,0]}),ell([s*.27,1.10,-.05],[.05,.05,.04],'head',{k:.03})],mat:MAT.fur,fur:.009,hide:(x,y,z)=>H.d(x,y,z)<-.02,
      color:(x,y,z)=>mix3(FURD,EARIN,sstep(.045,.02,Math.hypot(x-s*.325,y-1.122))*sstep(-.045,-.02,z))});}
  // 鼻と口もと
  const np=H.hit([0,1.004,0],[0,0,1]).p;
  B.sdf({name:'nose',h:.009,prims:[ell([0,np[1]+.006,np[2]+.006],[.052,.028,.028],'head',{k:0}),ell([0,np[1]-.012,np[2]+.012],[.028,.022,.022],'head',{k:.018}),...mir([ell([.024,np[1]-.004,np[2]+.032],[.010,.007,.012],'head',{sub:1,k:.006})])],col:'#4a332c',mat:[.38,0,.12,0]});
  const seam=(x,y,l=.002)=>{const h=H.hit([x*.4,y,.05],norm([x*.6,0,.3]));return V.add(h.p,h.n,l);};
  const mid=[];for(let i=0;i<=4;i++)mid.push(seam(0,.985-i*.0105,.001));
  B.tube({name:'mouth',path:mid,r:.0032,seg:6,sides:5,color:'#6b4636',mat:MAT.fur,bone:'head'});
  for(const s of [1,-1]){const p=[];for(let i=0;i<=8;i++){const t=i/8,x=s*.108*t;p.push(seam(x,.940-.030*Math.sin(Math.PI*Math.min(1,t*1.08)*.86)+.018*t*t,.003));}
    J['mc'+(s>0?'L':'R')]??={pos:p[8],parent:'head'};B.tube({name:'mouth',path:p,r:t=>.0042*(1-.55*t),seg:14,sides:5,color:'#6b4636',mat:MAT.fur,bone:t=>[['mc'+(s>0?'L':'R'),t*t],['head',1.0001-t*t]]});}
  mouth(B,H,{c:[0,.934,.3],w:.150,h:.108,round:.62,origin:[0,.925,.08],lift:.009,tongue:'#ea8f86'});
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0225,.036,.014],browC:'#6b4634',browUp:.058,browOut:.012});
  // ひげ
  for(const s of [1,-1])for(let i=0;i<4;i++){const y=.955-i*.022,h=H.hit([s*.05,y,.0],norm([s*(.62+i*.05),-.02,.60])),d=norm([s*.86,.10-i*.17,.18-.02*i]);
    B.tube({name:'whisker',path:[h.p,V.add(h.p,norm([d[0],d[1]+.12,d[2]+.35]),.06),V.add(V.add(h.p,d,.145),[0,-.022,-.012])],r:t=>.0040*(1-t)+.0008,seg:5,sides:4,color:(t)=>mix3(hex('#fff6e2'),hex('#d9c2a4'),t),mat:MAT.hair,bone:'head'});}

  // 体と足
  B.sdf({name:'body',field:B0,h:.0285,mat:MAT.fur,fur:.015,kappa:.04,hide:(x,y,z)=>y>.435||(y>.41&&z>0),
    color:(x,y,z,n)=>mix3(mix3(FUR,FURD,sstep(.33,.08,y)*.6+sstep(0,-.3,z)*.25),hex('#b98a66'),sstep(.15,.3,z)*sstep(.5,.2,y)*.5)});
  for(const s of [1,-1]){const L=s>0?'L':'R',x=s*.178,toes=[-1.5,-.5,.5,1.5].map(i=>ell([x+i*.043+s*.006,.040,.150-Math.abs(i)*.013],[.028,.036,.050],'foot'+L,{k:.010}));
    B.sdf({name:'foot',h:.0185,floor:.003,prims:[ell([x,.052,.055],[.098,.052,.105],'foot'+L,{k:0}),ell([x,.075,.02],[.085,.055,.075],'foot'+L,{k:.03}),...toes],col:PAW,mat:MAT.fur,color:(a,b,c,n,q)=>mix3(q,DARK,sstep(.035,.0,b)*.6)});}
  const tc=chain(tp);B.tube({name:'tail',path:tp,r:t=>.112+.014*Math.sin(t*PI)-.022*t*t,flat:[1,.92],seg:18,sides:16,capk:.95,color:t=>mix3(FURD,hex('#7a5442'),sstep(.3,1,t)*.7),mat:MAT.fur,fur:.015,bone:t=>{const f=t*4,i=Math.min(3,f|0),k=f-i;return [['tail'+Math.min(3,i),1-k*.5],['tail'+Math.min(3,i+1),k*.5+.0001]];}});

  // シャツ・ベスト
  const surf=(f,y,l)=>{const v=[Math.sin(f),0,Math.cos(f)],h=B0.hit([0,y,0],v,.6);return [h.p[0]+v[0]*l,y,h.p[2]+v[2]*l];};
  const wrap=(a)=>{const f=Math.abs(a>PI?a-2*PI:a);return f;},bw=(x,y)=>[['breath',sstep(.76,.62,y)*sstep(.24,.4,y)+.001],['chest',sstep(.62,.76,y)],['hips',sstep(.4,.24,y)]];
  B.grid({name:'shirt',nu:26,nv:9,fn:(u,v)=>{const f=(u-.5)*1.7,y=.555+(.83-.555)*v;return surf(f,Math.min(y,.80),.010)},color:(u)=>mix3(hex(SHIRT),hex('#d8c19c'),.6*Math.pow(.5+.5*Math.cos((u-.5)*70),6)),mat:MAT.linen,bone:(x,y)=>bw(x,y)});
  const vestP=(th,y,l)=>surf(th,y,l);
  B.grid({name:'vest',nu:80,nv:9,us:u=>u,fn:(u,v)=>{const th=-.055+u*(2*PI+.055),f=wrap(th),b=hem(f),t=Math.max(neck(f),b+.05),y=b+(t-b)*v;return vestP(th,y,.026+(u<.5?.012*sstep(.5,.1,f)*(u<.1?1:0):0)+.006*sstep(.45,.36,y));},
    uv:(u,v,p)=>{let a=Math.atan2(p[0],p[2]);if(u>.5&&a<.3)a+=2*PI;return [clamp((a+.1)/(2*PI+.2)),(p[1]-V0)/(V1-V0)];},rect:'vest',color:'#5b6351',edge:'#454c3c',mat:MAT.felt,thick:.017,full:false,bone:(x,y)=>bw(x,y)});
  // えり
  for(const s of [1,-1])B.grid({name:'collar',nu:8,nv:3,fn:(u,v)=>{const f=s*(.10+u*.62),p=surf(f,.775-.055*v*(1-u*.4)-(.02*(1-u))*v,.030+.022*v);return p;},flip:s>0,color:SHIRT,mat:MAT.linen,thick:.008,bone:'chest'});
  // 蝶ネクタイ
  const bz=surf(0,.735,0)[2]+.055,by=.742;
  B.sdf({name:'bow',h:.0125,prims:[...mir([cap([.026,by,bz],[.092,by+.006,bz+.004],.020,.047,'chest',{k:.012}),ell([.098,by+.03,bz],[.026,.026,.026],'chest',{k:.02}),ell([.098,by-.024,bz],[.026,.026,.026],'chest',{k:.02}),cap([.03,by+.012,bz+.026],[.085,by+.024,bz+.042],.004,.006,'chest',{sub:1,k:.012}),cap([.03,by-.010,bz+.026],[.085,by-.016,bz+.042],.004,.006,'chest',{sub:1,k:.012})]),ell([0,by,bz+.01],[.022,.028,.024],'chest',{k:.006})],mat:MAT.velvet,
    color:(x,y,z)=>mix3(hex('#8e2740'),hex('#5e1527'),sstep(bz+.035,bz-.01,z)*.8)});
  // ボタン
  const button=(f,y,r,l,bone='breath')=>{const p=surf(f,y,l),n=B0.hit([0,y,0],[Math.sin(f),0,Math.cos(f)],.6).n,T=onto(p,n).then(xf([0,0,0],[PI/2,0,0]));
    B.lathe({name:'button',inv:true,at:T,profile:[[0,.010],[r*.45,.010],[r*.55,.006],[r*.72,.007],[r*.95,.009],[r,.003],[r*.9,-.004]],smooth:true,seg:14,color:(t,a)=>mix3(hex(GOLD),hex('#a8701f'),Math.abs(t-.33)<.09?.7:0),mat:MAT.gold,bone});};
  button(.10,.530,.024,.050);button(.10,.440,.024,.052);button(0,.668,.013,.018);
  // 胸ポケットの金の鉛筆
  {const p=surf(.62,.665,.034),h=B0.hit([0,.665,0],[Math.sin(.62),0,Math.cos(.62)],.6),T=onto(p,h.n);B.box({name:'pocket',at:T.then(xf([0,0,.006])),size:[.082,.026,.012],round:.005,color:'#4d5544',mat:MAT.felt,bone:'chest'});
    B.tube({name:'pocket',at:T,path:[[0,-.01,.006],[-.012,.068,.012]],r:t=>.0088*(1-.12*t),seg:4,sides:8,color:GOLD,mat:MAT.gold,bone:'chest'});}

  // 腕。袖はふくらみ、手首で締まる
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=m([.262,.70,0]),b=m([.385,.545,.02]),c=m([.475,.385,.045]),d=norm(V.sub(c,b)),up='arm'+L,lo='fore'+L,ha='hand'+L;
    B.sdf({name:'sleeve',h:.026,kappa:.035,prims:[ell(m([.235,.70,0]),[.09,.092,.09],[['chest',.5],[up,.5]],{k:0}),cap(a,b,.092,.105,up,{k:.04}),cap(b,V.add(b,V.sub(c,b),.68),.107,.088,lo,{k:.05})],mat:[.95,0,.7,.35],hide:(x,y,z)=>B0.d(x,y,z)<-.035,
      color:(x,y,z)=>{const q=(x*s-.262)*.62-(y-.70)*.78;return mix3(hex(SHIRT),hex('#cbb08c'),.42*Math.pow(.5+.5*Math.sin(q*74+Math.sin(z*30)*1.3),3)*sstep(.03,.12,q));}});
    const at=basisAlong(V.add(b,V.sub(c,b),.60),d);
    B.lathe({name:'cuff',at,smooth:true,seg:20,profile:[[.082,-.006],[.0985,.002],[.102,.03],[.099,.056],[.090,.060],[.078,.052]],color:(t)=>mix3(hex(SHIRT),hex('#c9ad86'),t<.2||t>.75?.4:0),mat:MAT.linen,bone:lo});
    B.lathe({name:'button',inv:true,at:at.then(onto([s*.02,.03,.099],[s*.2,0,1])).then(xf([0,0,0],[PI/2,0,0])),profile:[[0,.006],[.010,.006],[.014,.003],[.013,-.002]],smooth:true,seg:10,color:GOLD,mat:MAT.gold,bone:lo});
    const hp=V.add(c,d,.040);
    B.sdf({name:'hand',h:.0185,prims:[cap(V.add(c,d,-.03),V.add(c,d,.030),.070,.074,ha,{k:0}),ell(hp,[.070,.070,.066],ha,{k:.03}),...[-1,0,1].map(i=>cap(V.add(V.add(hp,d,.01),[0,0,i*.041]),V.add(V.add(hp,d,.066-Math.abs(i)*.010),[0,0,i*.037]),.030,.025,ha,{k:.007})),cap(V.add(hp,[-s*.045,.012,.03]),V.add(hp,[-s*.07,-.015,.045]),.026,.022,ha,{k:.015})],col:PAW,mat:MAT.fur});
  }

  // 画集（propRの原点が本の中心。表紙は左の背で開く）
  {const w=.30,h=.385,t=.066,lea='#84324a',b='propR',cov='bookCover',mat=[.62,0,.25,.45];
    B.box({name:'book',p:[0,0,-t/2+.005],size:[w,h,.012],round:.005,color:lea,mat,bone:b});
    B.box({name:'book',p:[.006,0,0],size:[w-.022,h-.022,t-.016],round:.004,color:'#f1e2c2',mat:MAT.paper,bone:b});
    B.box({name:'book',p:[0,0,t/2+.002],size:[w,h,.012],round:.005,color:lea,mat,bone:cov,rect:'book'});
    B.tube({name:'book',path:[[-w/2,-h/2+.005,0],[-w/2,h/2-.005,0]],r:t/2+.004,flat:[.98,.42],up:[0,0,1],seg:8,sides:12,color:lea,mat,bone:b});
    for(const y of [-.12,-.06,.06,.12])B.tube({name:'book',path:[[-w/2-.001,y-.006,0],[-w/2-.001,y+.006,0]],r:t/2+.007,flat:[1,.46],seg:2,sides:12,color:'#651c30',mat,bone:b});
    for(const [sx,sy] of [[1,1],[1,-1],[-1,1],[-1,-1]])for(const [z,bb] of [[t/2+.0035,cov],[-t/2+.0035,b]]){const X=sx*(w/2-.017),Y=sy*(h/2-.017);
      const M=[[-1,1],[1,1],[1,-1]].map(([p,q])=>[X+sx*p*.020,Y+sy*q*.020]);
      B.grid({name:'book',nu:4,nv:1,thick:.017,fn:(u,v)=>{const k=u*2,i=Math.min(1,k|0),f=k-i,A=[M[i][0]+(M[i+1][0]-M[i][0])*f,M[i][1]+(M[i+1][1]-M[i][1])*f],q=[X-sx*.020,Y-sy*.020];const o=.55*v;return [A[0]+(q[0]-A[0])*o*(1-Math.abs(u-.5)*.2),A[1]+(q[1]-A[1])*o*(1-Math.abs(u-.5)*.2),z+.0075];},flip:sx*sy>0?true:false,color:GOLD,mat:MAT.gold,bone:bb});}
    // 開いた時に見える図版
    B.grid({name:'book',nu:1,nv:1,fn:(u,v)=>[-.09+u*.2,-.09+v*.18,t/2-.0065],color:'#8fb4c4',mat:MAT.paper,bone:b});B.grid({name:'book',nu:1,nv:1,fn:(u,v)=>[-.09+u*.2,-.09+v*.07,t/2-.006],color:'#5b8f8c',mat:MAT.paper,bone:b});
  }

  // 貝の片眼鏡と金の鎖
  {const p=J.lens.pos,n=norm([.34,.05,1]),T=onto(p,n);
    B.ring({name:'lens',at:T,R:.060,sy:1.02,r:.0085,seg:28,sides:7,color:GOLD,mat:MAT.gold,bone:'lens'});B.ring({name:'lens',at:T.then(xf([0,0,.004])),R:.050,r:.0035,seg:24,sides:5,color:'#fff0c0',mat:MAT.gold,bone:'lens'});
    B.grid({name:'shell',nu:45,nv:5,at:T.then(xf([.004,.012,-.014],[-.16,.10,-.36])),thick:.008,fn:(u,v)=>{const a=(u-.5)*3.5,rib=Math.abs(Math.sin((u*9)*PI)),r=.048+v*(.090+.013*Math.pow(rib,.6))*(1-.16*Math.pow(Math.abs(u-.5)*2,3));return [Math.sin(a)*r,Math.cos(a)*r,.016*Math.pow(rib,.7)*(.35+v)+.028*Math.sin(v*2.4)-.022*v*v];},flip:true,
      color:(u,v)=>{const rib=Math.pow(1-Math.abs(Math.sin(u*9*PI)),2.5);return mix3(mix3(hex('#fff3e6'),hex('#f1cdbd'),.55*rib+.25*Math.sin(v*7)*.5),hex('#cfd3ea'),.35*sstep(.55,1,v)*(.5+.5*Math.sin(u*23)));},mat:MAT.pearl,bone:'lens'});
    const a=T([.066,-.030,.004]),z=surf(.80,.735,.05);B.ball({name:'lens',p:T([.064,-.022,.004]),r:.010,seg:[8,6],color:GOLD,mat:MAT.gold,bone:'lens'});
    B.links({name:'chain',n:30,r:.0082,color:GOLD,path:[a,[a[0]+.022,a[1]-.09,a[2]+.012],[a[0]+.018,a[1]-.19,a[2]+.002],[z[0]+.03,z[1]-.012,z[2]+.03],[z[0]+.035,z[1]+.0,z[2]-.005]],bone:t=>[['head',1.0001-sstep(.45,.95,t)],['chest',sstep(.45,.95,t)]]});}
  const occl=[H,B0,makeField([cap([-.27,.66,.2],[-.05,.40,.3],.05,.05,'x')])];B.bakeAO([H,B0],{strength:.95});

  const handOnBook=[-.165,-.015,.385];
  const spec={id:'perne',height:1.25,seed:11,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,
    foot:J.footL.pos,cheek:[.23,.92,.2,.09],cheekCol:'#f0908a',breath:4.2,furContrast:1.7,breathAmp:.014,earLoose:.35,kneeOut:.5,tailK:[.5,.4,.35,.3],tailSway:.10,
    base:{hLx:.315,hLy:-.115,hLz:.045,hLa:-.4,hLb:-.9,hLc:-.7,eLx:.7,eLy:-.2,eLz:-.7, hRx:handOnBook[0]-.03,hRy:handOnBook[1]-.012,hRz:handOnBook[2]+.012,hRa:-1.1,hRb:.55,hRc:1.02,eRx:-.8,eRy:-.5,eRz:.1,
      pRx:-.135,pRy:-.045,pRz:.355,pRa:-.10,pRb:-.20,pRc:-.42,mc:.35,mo:0.90,nc:.05},
    walk:{v0:.75,f0:1.15,stride:.24,duty:.62,lift:.055,sink:.004,bob:.012,sway:.030,roll:.085,twist:.10,arm:.05,armL:1.1,armR:.05,lean:.03,narrow:.92,toe:.22,heel:.16},
    sit:{seat:.10,y:-.02,z:-.02,fz:.24,fy:.10,toe:.75,spread:1.05,lean:-.05},
    thinkHand:[.12,.20,.355,-2.2,.3,.5,.8,-.6,.2],
    moods:{joy:{hLx:.10,hLy:.20,hLz:.05,hLa:-.4,hLc:1.9},surprise:{hLx:.02,hLy:.16,hLz:.16,hLa:-.6,hLc:1.6},anger:{hLx:.02,hLy:.02}},
    idle(o,t,{C,pulse}){o[C.nc]+=.02;o[C.nb]-=.05;const u=t%11;const p=pulse(u,6,6.5,8.6,9.2);o[C.na]+=p*.16;o[C.nb]-=p*.22;o[C.pRa]-=p*.18;o[C.mo]*=1-p*.6;},
    talk(o,t,{C}){const a=Math.sin(t*1.35),k=.5+.5*a;o[C.hLx]+=.03*k;o[C.hLy]+=.10+.16*k;o[C.hLz]+=.16+.06*Math.sin(t*2.7);o[C.hLa]=-.9;o[C.hLb]=-.2;o[C.hLc]=.9+.5*k;o[C.eLx]=.9;o[C.eLy]=-.8;o[C.eLz]=-.1;},
    // 職業: 本を開き、片眼鏡に手を添えてじっくり見る
    work(o,t,{C,pulse}){const u=t%9,op=pulse(u,.3,1.2,7.6,8.6),ln=pulse(u,2.2,2.9,6.4,7.1);o[C.book]=op*.92;o[C.pRx]+=op*.06;o[C.pRy]+=op*.02;o[C.pRz]+=op*.075;o[C.pRa]+=op*-.72;o[C.pRb]+=op*.18;o[C.pRc]+=op*.36;
      o[C.hRx]+=op*-.045;o[C.hRy]+=op*-.09;o[C.hRz]+=op*.03;o[C.hRc]+=op*.25;o[C.na]+=op*.27+ln*.06;o[C.nb]-=op*.10;o[C.nb]+=Math.sin(u*1.4)*.12*op;o[C.lens]=ln;o[C.mo]*=1-op*.85;o[C.gy]-=op*.8;o[C.ca]+=op*.05;
      const h=[.225,.345,.335,-2.5,0,.6];o[C.hLx]+=(h[0]-o[C.hLx])*ln;o[C.hLy]+=(h[1]-o[C.hLy])*ln;o[C.hLz]+=(h[2]-o[C.hLz])*ln;o[C.hLa]+=(h[3]-o[C.hLa])*ln;o[C.hLb]+=(h[4]-o[C.hLb])*ln;o[C.hLc]+=(h[5]-o[C.hLc])*ln;o[C.eLy]-=ln*.6;o[C.eLz]+=ln*.7;},
  };
  return {spec,builder:B};
}
const basisAlong=(p,d)=>onto(p,d,[0,0,1]).then(xf([0,0,0],[PI/2,0,0]));

const PAINT={
  vest(g,w,h){const X=(a)=>(a+.1)/(2*PI+.2)*w,Y=(y)=>(1-(y-V0)/(V1-V0))*h,wr=(a)=>{const q=a>PI?2*PI-a:Math.abs(a);return q;};
    const run=(f,o)=>{const p=[];for(let i=0;i<=160;i++){const a=-.03+(2*PI+.01)*i/160;p.push([X(a),Y(f(wr(a))+o)]);}return p;};
    stitch(g,run(hem,.014),{w:4});stitch(g,run(neck,-.014),{w:4});stitch(g,[[X(-.028),Y(.40)],[X(-.028),Y(.57)]],{w:4});stitch(g,[[X(2*PI-.10),Y(.40)],[X(2*PI-.10),Y(.57)]],{w:4});
    // 館章: 神殿と月桂樹（左胸の下）
    const cx=X(.60),cy=Y(.505),m=w/(2*PI*.325+.06)*.92,go='#e2b257',ed='#8a5e22';g.save();g.translate(cx,cy);g.scale(m,m);g.lineWidth=.0035;g.strokeStyle=ed;g.fillStyle=go;
    const R=(x,y,a,b)=>{g.fillRect(x,y,a,b);g.strokeRect(x,y,a,b);};g.beginPath();g.moveTo(-.052,-.042);g.lineTo(0,-.075);g.lineTo(.052,-.042);g.closePath();g.fill();g.stroke();R(-.047,-.040,.094,.009);for(let i=0;i<4;i++)R(-.041+i*.0235,-.029,.0115,.046);R(-.047,.018,.094,.008);R(-.053,.027,.106,.009);g.restore();
    g.save();g.translate(cx,cy);for(const s of [1,-1])sprig(g,[[0,m*.082],[s*m*.045,m*.068],[s*m*.074,m*.034],[s*m*.080,-m*.004]],{l:m*.025,n:8,w:3,fill:go,edge:ed,grow:.15});g.restore();
    // 背中の小さな額縁の刺繍
    g.save();g.translate(X(PI),Y(.60));g.scale(m,m);g.strokeStyle=go;g.lineWidth=.006;g.strokeRect(-.05,-.04,.10,.08);g.lineWidth=.003;g.strokeRect(-.038,-.028,.076,.056);g.restore();g.save();g.translate(X(PI),Y(.60));for(const s of [1,-1])sprig(g,[[s*m*.01,m*.075],[s*m*.07,m*.062],[s*m*.095,m*.01],[s*m*.085,-m*.045]],{l:m*.028,n:8,w:3,fill:go,edge:ed,grow:.1});g.restore();},
  head(g,w,h){const P=(a,y)=>[(a/3.8+.5)*w,(1-(y-.78)/.48)*h];
    for(const s of [1,-1]){const q=(a,y)=>P(s*a,y),c='#7fb3bd',c2='#a9cdd0';
      stroke(g,[q(1.20,.955),q(1.06,.975),q(.86,.985)],h*.055,c2,.75,4);stroke(g,[q(1.18,.915),q(1.02,.940),q(.84,.950)],h*.05,c,.6,8);
      const sp=[];for(let i=0;i<=30;i++){const t=i/30,a=-2.4+t*8.2,r=.135*(1-t*.86);sp.push(q(.70+Math.cos(a)*r*.95,.872+Math.sin(a)*r*.36));}
      for(let k=0;k<3;k++){g.strokeStyle=['#8fc0c9','#b7d8da','#74adb9'][k];g.globalAlpha=.92;g.lineWidth=h*[.024,.008,.005][k];g.beginPath();sp.forEach(([x,y],i)=>i?g.lineTo(x+k*2-2,y-k*3+3):g.moveTo(x+k*2-2,y-k*3+3));g.stroke();}g.globalAlpha=1;}},
  book(g,w,h){g.fillStyle='rgba(70,14,30,.12)';for(let i=0;i<70;i++){g.beginPath();g.ellipse((i*97%101)/101*w,(i*53%97)/97*h,w*.04,h*.02,i,0,7);g.fill();}
    const m=w*.055;stitch(g,[[m,m],[w-m,m],[w-m,h-m],[m,h-m],[m,m]],{w:5,dash:[16,11]});g.strokeStyle='rgba(220,170,80,.65)';g.lineWidth=2;g.strokeRect(m*1.7,m*1.7,w-m*3.4,h-m*3.4);
    const o={fill:'#e3b04f',edge:'#94601f'};sprig(g,[[w*.30,h*.90],[w*.44,h*.70],[w*.50,h*.48],[w*.60,h*.15]],{l:w*.21,n:9,w:7,...o});sprig(g,[[w*.47,h*.63],[w*.62,h*.55],[w*.74,h*.46]],{l:w*.17,n:3,w:4,...o});sprig(g,[[w*.40,h*.75],[w*.30,h*.62],[w*.24,h*.52]],{l:w*.16,n:3,w:4,...o});},
};
