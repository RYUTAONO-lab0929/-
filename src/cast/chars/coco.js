// ココ: レッサーパンダの子ども。見習いの探検家。白い顔の模様、しま模様の太い尾、黄色いレインコート、小さな長ぐつ。
import {ell,cap,tor,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,norm,chain,V} from '../build.js';
import {eyes,mouth,snap} from '../face.js';
import {stitch,rng} from '../paint.js';
import {basisAlong,cupEar,button,skirtBones,chainWeights} from '../parts.js';

const PI=Math.PI,FUR=hex('#d98452'),FURD=hex('#a9532f'),WHITE=hex('#fffaf0'),DARK=hex('#6d443a'),DARKD=hex('#4a2c28'),COAT='#ffd24a',COATD='#e2a52c',LINING='#f7e3b0',BOOT='#5f9c9a',BOOTD='#3b6f72',GOLD='#f3cc78';
const headF=()=>makeField([
  ell([0,.835,-.012],[.234,.184,.212],'head',{k:0}),...mir([ell([.122,.765,.018],[.158,.124,.176],'head',{k:.08})]),
  ell([0,.782,.155],[.080,.058,.070],'head',{k:.05}),...mir([ell([.027,.780,.204],[.032,.025,.024],'head',{k:.016})]),ell([0,.742,.140],[.060,.038,.060],'head',{k:.035}),
  // 頬の毛。横へふわっと張る
  ...mir([[.225,.800,-.005,.300,.775,-.020,.040],[.210,.750,.010,.272,.705,-.005,.040]].map(([x,y,z,X,Y,Z,r])=>cap([x,y,z],[X,Y,Z],r,.019,'head',{k:.035}))),
]);
const EY=[.102,.846];
const spot=(x,y,cx,cy,rx,ry,a=0)=>{const c=Math.cos(a),s=Math.sin(a),u=x-cx,v=y-cy;return Math.hypot((u*c+v*s)/rx,(v*c-u*s)/ry);};
// 白い模様: 口もと、眉の丸、頬
const white=(x,y,z)=>{const a=Math.abs(x),d=Math.min(spot(a,y,0,.772,.088,.058),spot(a,y,.098,.925,.044,.027,-.25),spot(a,y,.225,.782,.100,.056,-.30));return sstep(1.12,.90,d)*sstep(-.06,.02,z);};
const faceFur=(x,y,z)=>z<0?.020:.0012+.0165*sstep(.032,.075,Math.hypot(Math.abs(x)-EY[0],y-EY[1]))*sstep(.05,.13,Math.hypot(x,(y-.785)*1.2));
const torso=()=>makeField([ell([0,.515,0],[.132,.108,.116],'breath',{k:0}),ell([0,.385,0],[.145,.120,.132],'hips',{k:.09}),cap([0,.56,0],[0,.65,-.01],.078,.082,'chest',{k:.05})]);
// コートの型紙: [高さ, 半径x, 半径z]
const CT=[[.190,.304,.284],[.25,.284,.264],[.33,.248,.230],[.42,.206,.190],[.50,.176,.160],[.565,.158,.144],[.61,.136,.124],[.642,.102,.096]];
const ctAt=(y)=>{let a=0,b=1;const c=chain(CT);for(let i=0;i<22;i++){const m=(a+b)/2;c(m)[0]<y?a=m:b=m;}return c(a);};

export function build(){
  const H=headF(),T0=torso(),eL=snap(H,EY[0],EY[1]),eR=[-eL[0],eL[1],eL[2]],mz=snap(H,0,.752)[2];
  const J={hips:{pos:[0,.330,0]},chest:{pos:[0,.47,0],parent:'hips'},breath:{pos:[0,.50,0],parent:'chest'},head:{pos:[0,.650,-.01],parent:'chest'},mouth:{pos:[0,.762,mz],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[eL[0],eL[1]+.062,eL[2]],'head');
    g('arm',s,[.132,.560,0],'chest');g('fore',s,[.226,.468,.008],'arm'+s);g('hand',s,[.304,.382,.020],'fore'+s);g('leg',s,[.088,.300,0],'hips');g('shin',s,[.095,.190,.028],'leg'+s);g('foot',s,[.102,.066,.0],'shin'+s);}
  for(const [n,p] of [['skF',[0,.40,.09]],['skB',[0,.40,-.09]],['skL',[.115,.40,0]],['skR',[-.115,.40,0]]])J[n]={pos:p,parent:'hips'};
  const eP=(s)=>[[s*.150,.940,-.035],[s*.186,1.010,-.040],[s*.218,1.072,-.036],[s*.238,1.128,-.026]],ec={L:chain(eP(1)),R:chain(eP(-1))},ets=[0,.34,.68];
  for(const s of 'LR')ets.forEach((t,i)=>{J['ear'+s+i]={pos:ec[s](t),parent:i?'ear'+s+(i-1):'head'};});
  // 尾: 後ろから左へ回り、上へ立つ
  const tp=[[0,.300,-.120],[.070,.205,-.270],[.215,.180,-.355],[.355,.260,-.365],[.425,.420,-.330],[.420,.575,-.290]],tc=chain(tp),tts=[0,.22,.42,.62,.80];tts.forEach((t,i)=>{J['tail'+i]={pos:tc(t),parent:i?'tail'+(i-1):'hips'};});
  J.compass={pos:[0,.575,.150],parent:'chest'};
  const B=new Builder(J);B.rects={coat:[0,0,1,.32],head:[0,.33,.56,.30],earL:[.58,.33,.18,.26],earR:[.78,.33,.18,.26],pocket:[0,.65,.22,.16]};

  // 頭
  B.sdf({name:'head',field:H,h:.0248,mat:MAT.fur,furAt:faceFur,bone:'head',rect:'head',color:(x,y,z)=>{const a=Math.abs(x),b=mix3(mix3(FUR,FURD,sstep(.0,-.24,z)*.35+sstep(.75,.67,y)*.35),hex('#eda06a'),.45*sstep(.90,1.0,y)*sstep(-.1,.08,z)),t=mix3(b,FURD,.75*sstep(1.15,.75,spot(a,y,.128,.782,.030,.052,.35))*sstep(0,.05,z));return mix3(t,WHITE,white(x,y,z));},
    uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return Math.abs(a)>1.9?null:[a/3.8+.5,(y-.64)/.42];}});
  // 頭のてっぺんの、横へはねた前髪
  {const q=(x,y,z,l)=>{const h=H.hit([0,.835,0],[x,y-.835,z]);return V.add(h.p,h.n,l);},lk=(P,r)=>B.tube({name:'hair',path:P,r:t=>r*Math.pow(Math.sin(PI*(.20+.80*t)),.8)+.001,flat:[1,.72],up:[0,0,1],seg:14,sides:11,capk:.7,color:(t,u)=>mix3(mix3(FUR,hex('#f2b07c'),.6*t),FURD,.45*Math.pow(.5+.5*Math.sin(u*2*PI*4),2)),mat:MAT.fur,fur:.007,bone:'head'});
    lk([q(.050,1.0,-.03,.002),q(.030,1.0,.045,.030),q(-.028,.985,.085,.034),q(-.086,.962,.110,.018),q(-.112,.950,.118,.018)],.031);
    lk([q(.070,1.0,-.02,.002),q(.066,1.0,.050,.024),q(.030,.975,.115,.026),q(-.010,.950,.145,.010)],.026);
    lk([q(.030,1.0,-.05,.002),q(-.010,1.0,-.01,.030),q(-.070,1.0,.015,.036),q(-.122,.985,.020,.034)],.024);}
  // 鼻・口・目
  const np=snap(H,0,.812);B.sdf({name:'nose',h:.0075,prims:[ell([0,np[1]+.003,np[2]+.003],[.0235,.0135,.0125],'head',{k:0}),ell([0,np[1]-.007,np[2]+.004],[.012,.010,.010],'head',{k:.010})],col:'#4b302c',mat:[.34,0,.1,0]});
  const seam=(x,y,l)=>{const h=H.hit([x*.4,y,.03],norm([x*.6,0,.25]));return V.add(h.p,h.n,l);};
  B.tube({name:'mouth',path:[0,1,2,3].map(i=>seam(0,.800-i*.0065,.002)),r:.0025,seg:5,sides:5,color:'#7d4a3c',mat:MAT.fur,bone:'head'});
  for(const s of [1,-1]){const L=s>0?'L':'R',p=[];for(let i=0;i<=7;i++){const t=i/7;p.push(seam(s*.062*t,.779-.017*Math.sin(PI*Math.min(1,t*1.08)*.86)+.013*t*t,.003));}J['mc'+L]={pos:p[7],parent:'head'};
    B.tube({name:'mouth',path:p,r:t=>.0032*(1-.5*t),seg:12,sides:5,color:'#7d4a3c',mat:MAT.fur,bone:t=>[['mc'+L,t*t+.0001],['head',1-t*t]]});}
  mouth(B,H,{c:[0,.769,.2],w:.092,h:.078,origin:[0,.769,.05],lift:.008,tongue:'#f0918c',inner:'#8a3038'});
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0270,.0440,.016],browC:'#8a4128',browUp:.064,browOut:.013,browW:.048});
  // 耳: ふちと内側が白く、背は赤茶
  for(const [s,L] of [[1,'L'],[-1,'R']])cupEar(B,{path:ec[L],N:()=>norm([s*.22,.02,1]),wd:(t)=>Math.max(.0008,.100*Math.pow(Math.sin(PI*clamp(.30+t*.70)),.66)*(t>.999?0:1)),dp:.036,cup:1.45,rect:'ear'+L,bone:'ear'+L,ts:ets,seg:14,fur:.013,outer:'#fff6e8',inner:'#8a4a38',innerK:.95,rim:[.66,.42],fade:[.0,.12,.80,.62]});

  // 体と脚。長ぐつ
  B.sdf({name:'body',prims:[ell([0,.385,0],[.140,.110,.126],'hips',{k:0}),...mir([cap([.088,.300,0],[.095,.190,.024],.080,.064,'legL',{k:.05}),cap([.095,.190,.024],[.102,.110,.004],.058,.044,'shinL',{k:.03})])],h:.0265,mat:MAT.fur,color:(x,y)=>mix3(DARK,DARKD,sstep(.3,.15,y)*.5),hide:(x,y)=>y>.36});
  for(const s of [1,-1]){const F='foot'+(s>0?'L':'R'),x=s*.104;
    B.sdf({name:'boot',h:.0175,floor:.003,prims:[cap([x,.158,.002],[x,.075,.0],.0745,.066,F,{k:0}),ell([x+s*.004,.052,.052],[.077,.056,.098],F,{k:.035}),ell([x,.045,-.018],[.066,.046,.058],F,{k:.02})],mat:[.32,0,.0,0],color:(a,b,c)=>b<.026?hex('#f1e2c0'):mix3(hex(BOOT),hex(BOOTD),.45*sstep(.10,.02,b)+.35*sstep(.05,-.06,c)),hide:(a,b)=>b>.196});
    B.lathe({name:'boot',p:[x,.164,.002],smooth:true,seg:20,profile:[[.056,.022],[.074,.034],[.0835,.026],[.0845,.008],[.077,-.004],[.072,-.006]],color:'#86bdb4',mat:[.32,0,0,0],bone:F});
    B.box({name:'boot',at:xf([x+s*.077,.132,.004],[0,s*PI/2,0]),size:[.026,.050,.010],round:.004,color:'#86bdb4',mat:[.4,0,0,0],bone:F});}
  // しま模様の太い尾
  {const W=chainWeights('tail',tts),R=(t)=>lerp(.070,.128,sstep(0,.45,t))*(1-.34*sstep(.72,1,t)),n=6.2;
    B.tube({name:'tail',path:tp,r:t=>R(t)*(1+.030*Math.cos((t*n-.35)*2*PI)),seg:38,sides:16,capk:1.15,flat:[1,.96],color:t=>{const k=.5+.5*Math.cos((t*n-.35)*2*PI),a=mix3(FURD,hex('#f0b582'),sstep(.34,.62,k));return mix3(a,DARKD,sstep(.90,.99,t)*.85);},mat:MAT.fur,fur:.026,bone:t=>W(t)});}

  // レインコート
  const bw=(x,y)=>[['breath',sstep(.60,.53,y)*sstep(.42,.48,y)+.0001],['chest',sstep(.53,.60,y)],['hips',sstep(.48,.42,y)]],skb=skirtBones(.43,.22),cb=(x,y,z)=>y>.43?bw(x,y):skb(x,y,z);
  const CP=(th,y,l=0)=>{const [,rx,rz]=ctAt(y),lo=sstep(.46,.18,y),w=.011*lo*Math.sin(th*8+.6);return [Math.sin(th)*(rx+w+l),y,Math.cos(th)*(rz+w+l)];},hem=(th)=>.190+.004*Math.sin(th*8+1.4);
  const M=[.40,0,.06,.10];
  B.grid({name:'coat',nu:72,nv:14,closed:true,thick:.012,rect:'coat',fn:(u,v)=>{const th=(u-.5)*2*PI;return CP(th,lerp(hem(th),.642,v));},uv:(u,v)=>[u,v],color:(u,v)=>mix3(hex(COAT),hex(COATD),.42*Math.pow(.5+.5*Math.sin((u-.5)*2*PI*8+.6+PI),3)*sstep(.7,.0,v)+.18*sstep(.75,1,v)),edge:'#fff0c4',lining:'#d99f35',mat:M,bone:cb});
  // 前立てとボタン
  B.grid({name:'coat',nu:4,nv:14,thick:.009,fn:(u,v)=>{const y=lerp(.194,.618,v),[,rx]=ctAt(y);return CP((u-.5)*.074/rx+.0,y,.012);},color:(u,v)=>mix3(hex(COAT),hex(COATD),.12+.25*Math.abs(u-.5)),edge:'#ffe59a',mat:M,bone:cb});
  for(const y of [.555,.470,.385,.300]){const p=CP(0,y,.024),q=CP(0,y+.01,.024);button(B,onto(p,norm([0,(p[2]-q[2])*60,.6])),.0170,()=>cb(...p),{color:'#7fb9b2',name:'button'});}
  // ポケット
  for(const s of [1,-1]){const y=.335,th=s*.80,p=CP(th,y,.004),[,rx,rz]=ctAt(y),n=norm([Math.sin(th)/rx,.34*3.6,Math.cos(th)/rz]),T=onto(p,n),fn=(x,yy,l)=>{const q=T([x,yy,0]),a=Math.atan2(q[0]/rx,q[2]/rz);return CP(a,q[1],l);};
    B.grid({name:'pocket',nu:8,nv:6,thick:.008,rect:'pocket',fn:(u,v)=>{const x=(u-.5)*.112,k=1-v;return fn(x*(1-.10*Math.pow(k,3)),.030-.098*k,.010+.010*Math.sin(PI*v)*(1-Math.abs(u-.5)));},uv:(u,v)=>[u,v],color:mixed(COAT,COATD,.16),edge:'#ffe59a',mat:M,bone:cb});
    B.grid({name:'pocket',nu:8,nv:3,thick:.008,fn:(u,v)=>{const x=(u-.5)*.124,k=1-v;return fn(x,.046-.036*k-.010*k*Math.cos((u-.5)*PI),.022+.006*Math.sin(PI*v));},color:COAT,edge:'#ffe59a',mat:M,bone:cb});}
  // 下ろしたフード: 首のまわりの丸みと、背中のふくらみ
  B.sdf({name:'hood',h:.0195,kappa:.03,prims:[{...tor([0,.628,-.012],.112,.036,'chest',{k:0}),rot:[PI/2+.18,0,0]},ell([0,.600,-.165],[.150,.082,.072],'chest',{k:.045,rot:[.35,0,0]}),ell([0,.540,-.205],[.090,.070,.045],'chest',{k:.05,rot:[.25,0,0]}),ell([0,.672,-.158],[.112,.050,.050],'chest',{sub:1,k:.025})],mat:M,color:(x,y,z,n)=>mix3(mix3(hex(COAT),hex(COATD),.30*sstep(.62,.50,y)),hex(LINING),sstep(.55,.85,n[1])*sstep(-.09,-.12,z)*sstep(.150,.125,Math.abs(x)))});
  // 袖・折り返し・手
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=J['arm'+L].pos,b=J['fore'+L].pos,c=J['hand'+L].pos,d=norm(V.sub(c,b)),up='arm'+L,lo='fore'+L,ha='hand'+L,A=basisAlong(b,d);
    B.sdf({name:'sleeve',h:.0225,kappa:.032,prims:[ell(m([.118,.560,0]),[.066,.058,.066],[['chest',.45],[up,.55]],{k:0}),cap(a,b,.064,.070,up,{k:.04}),cap(b,V.add(b,d,.060),.070,.070,lo,{k:.04})],mat:M,color:(x,y,z)=>{const q=(x*s-.13)*.7-(y-.56)*.7;return mix3(hex(COAT),hex(COATD),.40*Math.pow(.5+.5*Math.sin(q*70+z*24),4)*sstep(.03,.10,q));}});
    B.lathe({name:'cuff',at:A,smooth:true,seg:22,profile:[[.060,.050],[.0765,.052],[.0805,.064],[.0800,.088],[.0745,.096],[.056,.090]],color:(t)=>mix3(hex('#ffe08a'),hex(COATD),t>.85?.6:0),mat:M,bone:lo});
    const hp=V.add(c,d,.022);B.sdf({name:'hand',h:.0195,prims:[cap(V.add(c,d,-.045),c,.044,.050,ha,{k:0}),ell(hp,[.054,.052,.054],ha,{k:.03}),...[-1,0,1].map(i=>ell(V.add(V.add(hp,d,.032),[0,0,i*.028]),[.024,.024,.021],ha,{k:.010})),ell(V.add(hp,[-s*.038,.004,.034]),[.021,.025,.021],ha,{k:.012})],mat:MAT.fur,fur:.008,color:(x,y,z)=>mix3(DARK,DARKD,.35)});}

  B.bakeAO([H,makeField([ell([0,.36,0],[.17,.20,.16],'x'),ell([0,.53,0],[.13,.11,.11],'x')])],{strength:.68,tint:[.60,.42,.32]});
  // 首から下げた、小さな真ちゅうの方位磁石
  {const c=[0,.500,CP(0,.500,.048)[2]],T=onto(c,norm([0,.12,1]));
    B.lathe({name:'compass',at:T.then(xf([0,0,0],[PI/2,0,0])),inv:true,smooth:true,seg:20,profile:[[0,.006],[.021,.006],[.025,.012],[.031,.011],[.033,.002],[.031,-.008],[0,-.010]],color:(t)=>t<.2?hex('#fff6e2'):hex(GOLD),mat:MAT.gold,bone:'compass'});
    B.ball({name:'compass',at:T.then(xf([0,0,.0065])),r:[.021,.021,.003],seg:[14,6],color:'#fff6e2',mat:[.3,0,0,0],bone:'compass'});
    for(const [k,cc] of [[1,'#d2503c'],[-1,'#4d6a8c']])B.ball({name:'compass',at:T.then(xf([-k*.0055,k*.0075,.0098],[0,0,.62])),r:[.0036,.0105,.0016],seg:[6,5],color:cc,mat:[.4,0,0,0],bone:'compass'});
    B.ring({name:'compass',at:T.then(xf([0,.036,0])),R:.008,r:.0026,seg:10,sides:5,color:GOLD,mat:MAT.gold,bone:'compass'});
    for(const s of [1,-1])B.tube({name:'compass',path:[[c[0]+s*.004,c[1]+.042,c[2]-.002],CP(s*.24,.575,.022),[s*.092,.640,.078],[s*.116,.655,-.010]],r:.0052,seg:9,sides:5,caps:false,color:'#7b4d36',mat:MAT.leather,bone:(t)=>[['compass',1-sstep(.1,.6,t)+.0001],['chest',sstep(.1,.6,t)]]});}

  const spec={id:'coco',height:1.13,seed:131,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.165,.765,.150,.052],cheekCol:'#ff8f7a',breath:2.8,furContrast:1.0,breathAmp:.015,earLoose:1.1,earK:[.5,.35,.3],kneeOut:.2,skirtFollow:.6,tailK:[.35,.3,.3,.3,.3],tailSway:.20,
    sway:[{bone:'compass',a:.35,c:.8}],
    base:{hLx:.290,hLy:.140,hLz:.120,hLa:-1.783,hLb:-.868,hLc:-.050,eLx:.7,eLy:-.9,eLz:-.2, hRx:-.285,hRy:-.050,hRz:.075,hRa:-.592,hRb:.436,hRc:.248,eRx:-.7,eRy:-.3,eRz:-.5,mo:.8,mc:.7,na:-.09,nc:.06},
    walk:{v0:1.00,f0:2.35,stride:.22,duty:.46,dutyFast:.05,lift:.070,sink:0,bob:.026,air:.016,sway:.020,roll:.075,twist:.13,arm:.060,armL:1,armR:1,lean:.05,narrow:.80,toe:.38,heel:.20,toeLen:.13},
    sit:{seat:.17,y:-.085,z:-.02,fz:.195,fy:.078,toe:.45,lean:-.05,skirt:.36,spread:1.0},
    sitPose(o,t,{C}){o[C.ta]+=.75;o[C.hLy]-=.10;o[C.hLx]-=.02;o[C.hLa]+=.7;},
    thinkHand:[.085,.150,.200,-1.615,.560,-1.628,.9,-.7,-.2],
    moods:{joy:{hop:1.25,hLy:.06,hRy:.23,hRz:-.01,hRa:-1.25,hRb:.65,hRc:-.27,mo:.75},surprise:{hLy:.03,hRy:.17,hRz:.03,hRa:-1.0,hRb:.4},anger:{hLy:-.15,hLx:-.02,hLa:.9,hRx:.02},sad:{hLy:-.18,hLx:-.05,hLa:1.1,hLb:.4,hRx:.05,earLc:-.35,earRc:.35},happy:{hRy:.05,hRa:-.2},think:{mo:-1}},
    idle(o,t,{C,pulse}){o[C.hLx]+=.018*Math.sin(t*3.1);o[C.hLc]-=.16*Math.sin(t*3.1);const f=pulse(t%5.3,2,2.07,2.12,2.3),q=pulse(t%7.1,4,4.07,4.12,4.3);o[C.earLc]-=.30*f;o[C.earRc]+=.30*q;
      // きょろきょろと見まわす
      const p=pulse(t%9,4,4.4,5.4,5.8),r=pulse(t%9,5.8,6.2,7.2,7.6);o[C.nb]+=.42*p-.40*r;o[C.nc]+=.07*p-.07*r;o[C.gx]+=.5*p-.5*r;o[C.ca]+=.03*(p+r);},
    walkPose(o,p,k,{C}){const m=Math.min(1,k);o[C.hLy]-=.12*m;o[C.hLx]-=.02*m;o[C.hLa]+=.75*m;o[C.ta]+=.12*k;o[C.tb]+=.26*k*Math.sin(p);o[C.nc]+=.03*k*Math.sin(p);},
    talk(o,t,{C}){const a=Math.sin(t*2.3),k=.5+.5*a;o[C.hLy]+=.045*k;o[C.hLz]+=.02*a;o[C.hRy]+=.06+.12*k;o[C.hRz]+=.05*k;o[C.hRa]-=.35+.75*k;o[C.hRb]+=.30*k;o[C.nc]+=.05*a;o[C.earLc]-=.08*k;},
    // 職業: 方位磁石をたしかめ、行き先を指さし、しゃがんで足もとを調べる
    work(o,t,{C,pulse}){const u=t%10,a=pulse(u,.2,.8,2.7,3.3),b=pulse(u,3.3,3.8,5.2,5.8),c=pulse(u,5.8,6.4,8.7,9.4),to=(n,v,k)=>{o[C[n]]+=(v-o[C[n]])*k;};
      for(const [n,v] of [['hLx',.062],['hLy',.0],['hLz',.198],['hLa',-1.058],['hLb',.310],['hLc',-1.474],['eLx',.9],['eLy',-.5],['eLz',-.3]])to(n,v,a);o[C.na]+=.30*a;o[C.nb]+=.06*a;o[C.gy]-=.7*a;o[C.mo]*=1-.9*a;
      for(const [n,v] of [['hRx',-.135],['hRy',.110],['hRz',.232],['hRa',-2.181],['hRb',1.060],['hRc',1.081],['eRx',-.8],['eRy',-.8],['eRz',-.2]])to(n,v,b);o[C.nb]-=.22*b;o[C.na]-=.06*b;o[C.gx]-=.4*b;o[C.hLy]-=.12*b;o[C.hLa]+=.75*b;o[C.hb]-=.10*b;
      o[C.hy]-=.060*c;o[C.hz]-=.015*c;o[C.ca]+=.26*c;o[C.na]+=.10*c;o[C.nb]+=.24*Math.sin((u-6)*1.9)*c;o[C.gy]-=.6*c;o[C.ta]+=.75*c;o[C.tb]+=.35*Math.sin(u*7)*c;to('hLx',.215,c);to('hLy',-.045,c);to('hLz',.150,c);to('hLa',-.9,c);to('hLb',-.1,c);to('hLc',-.45,c);o[C.hRx]+=.06*c;o[C.hRz]+=.07*c;o[C.mo]*=1-.75*c;},
  };
  return {spec,builder:B};
}
const mixed=(a,b,k)=>{const f=(v)=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)).toString(16).padStart(2,'0');return '#'+mix3(hex(a),hex(b),k).map(f).join('');};

const PAINT={
  coat(g,w,h){const r=rng(5);stitch(g,[[0,h*.955],[w,h*.955]],{w:4,color:'#fff3cf',dash:[14,9]});stitch(g,[[0,h*.925],[w,h*.925]],{w:3,color:'#c98a25',dash:[12,10]});
    // 背中の小さな足あとと、葉っぱのししゅう
    for(const [x,y,a,k] of [[.965,.60,-.3,1],[.035,.50,.25,1],[.975,.40,-.2,1]]){g.save();g.translate(w*x,h*y);g.rotate(a);g.fillStyle='#b8762a';g.beginPath();g.ellipse(0,h*.018,h*.026,h*.022,0,0,7);g.fill();for(const [i,q] of [[-1.5,.0],[-.5,-.018],[.5,-.018],[1.5,.0]]){g.beginPath();g.ellipse(i*h*.018,h*(-.016+q*.8),h*.009,h*.012,0,0,7);g.fill();}g.restore();}},
  head(g,w,h){const P=(a,y)=>[(a/3.8+.5)*w,(1-(y-.64)/.42)*h],r=rng(12);
    // 模様のふちの毛先。白い毛を外へ少しはみ出させる
    const rim=(s,ca,cy,ra,ry,rot,n,c='rgba(255,249,238,.85)')=>{for(let i=0;i<n;i++){const t=i/n*2*PI,ux=Math.cos(t)*ra,uy=Math.sin(t)*ry,a=ca+ux*Math.cos(rot)-uy*Math.sin(rot),y=cy+ux*Math.sin(rot)+uy*Math.cos(rot),[X,Y]=P(s*a,y),[X2,Y2]=P(s*(ca+(a-ca)*1.22+(r()-.5)*.02),cy+(y-cy)*1.22-.006*r());g.strokeStyle=c;g.lineWidth=3+r()*3;g.beginPath();g.moveTo(X,Y);g.lineTo(X2,Y2);g.stroke();}};
    for(const s of [1,-1]){rim(s,.52,.925,.21,.024,-.02,34);rim(s,1.08,.784,.38,.050,-.03,54);}},
  earL(g,w,h){earPaint(g,w,h,4);},earR(g,w,h){earPaint(g,w,h,9);},
  pocket(g,w,h){const m=w*.09;stitch(g,[[m,h*.2],[m,h*.86],[w*.2,h*.92],[w*.8,h*.92],[w-m,h*.86],[w-m,h*.2]],{w:5,color:'#c98a25'});},
};
// 耳の裏は赤茶。表は白い毛のすじ
function earPaint(g,w,h,seed){const r=rng(seed);g.fillStyle='#c46f42';g.beginPath();g.moveTo(w*.58,h);g.lineTo(w*.60,h*.35);g.quadraticCurveTo(w*.75,h*.02,w*.90,h*.35);g.lineTo(w*.92,h);g.fill();
  for(let i=0;i<70;i++){g.strokeStyle=r()<.5?'rgba(236,160,110,.6)':'rgba(150,72,44,.5)';g.lineWidth=2+r()*4;const x=w*(.60+r()*.30),y=h*(.2+r()*.8);g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*10,y-20-r()*30);g.stroke();}
  for(let i=0;i<44;i++){const s=i%2,x=w*(s?.03+r()*.10:.37+r()*.10),y=h*(.35+r()*.65);g.strokeStyle='rgba(255,250,240,.85)';g.lineWidth=2+r()*4;g.beginPath();g.moveTo(x,y);g.lineTo(x+(s?1:-1)*w*(.03+r()*.07),y-h*(.05+r()*.07));g.stroke();}}
