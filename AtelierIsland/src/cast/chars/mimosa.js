// ミモザ: 子ヤギの花屋。薄い黄の短毛、角の小花、緑のショール、両手で抱えたミモザの花束。
import {ell,cap,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,basis,norm,chain,V} from '../build.js';
import {eyes,mouth,snap} from '../face.js';
import {stitch,sprig,leaf,stroke,curve,at as along,rng} from '../paint.js';
import {basisAlong,cupEar,leaf3,flower,button,skirtBones,chainWeights} from '../parts.js';

const PI=Math.PI,FUR='#ffecb8',FURD='#f1d08e',TUFT='#ffe59f',PINK='#f0a294',HOOF='#b8968a',HORN='#cdb09a',HORND='#947565',CREAM='#fbf0da',GREEN='#80865e',GREEND='#5f6644',LEA='#7b4d36',GOLD='#f3cc78',YEL='#f9c433';
const headF=()=>makeField([
  ell([0,.950,-.015],[.236,.196,.222],'head',{k:0}),...mir([ell([.120,.872,.020],[.166,.132,.188],'head',{k:.08})]),
  ell([0,.915,.165],[.080,.075,.080],'head',{k:.08}),ell([0,.876,.190],[.086,.056,.066],'head',{k:.05}),...mir([ell([.029,.876,.243],[.034,.026,.024],'head',{k:.016})]),ell([0,.836,.170],[.060,.040,.062],'head',{k:.035}),
]);
const EY=[.112,.966];
const faceFur=(x,y,z)=>z<0?.020:.0012+.0165*sstep(.03,.075,Math.hypot(Math.abs(x)-EY[0],y-EY[1]))*sstep(.05,.13,Math.hypot(x,(y-.876)*1.2));
const torso=()=>makeField([ell([0,.60,0],[.150,.125,.130],'breath',{k:0}),ell([0,.45,0],[.165,.14,.150],'hips',{k:.09}),cap([0,.66,0],[0,.76,-.01],.085,.09,'chest',{k:.05})]);
// 服とレースの型紙: [高さ, 半径x, 半径z]
const SK=[[.182,.396,.364],[.245,.362,.334],[.33,.300,.276],[.43,.230,.213],[.500,.178,.164],[.525,.166,.152]];
const LC=[[.122,.386,.354],[.16,.374,.344],[.22,.342,.316]];
// ショール: 首から肩へ丸く落ち、背中は三角に長い
const shG=(v)=>lerp(.60,.36,v),shHem=(f)=>lerp(.560,.512,sstep(.9,1.7,f))-.100*sstep(2.2,PI,f);

export function build(){
  const H=headF(),T0=torso(),eL=snap(H,EY[0],EY[1]),eR=[-eL[0],eL[1],eL[2]],mz=snap(H,0,.850)[2];
  const J={hips:{pos:[0,.40,0]},chest:{pos:[0,.55,0],parent:'hips'},breath:{pos:[0,.58,0],parent:'chest'},head:{pos:[0,.745,-.01],parent:'chest'},mouth:{pos:[0,.858,mz],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[eL[0],eL[1]+.060,eL[2]],'head');
    g('arm',s,[.150,.655,0],'chest');g('fore',s,[.255,.550,.01],'arm'+s);g('hand',s,[.340,.455,.025],'fore'+s);g('leg',s,[.100,.36,0],'hips');g('shin',s,[.108,.22,.035],'leg'+s);g('foot',s,[.116,.075,.0],'shin'+s);g('shawl',s,[.150,.66,0],'chest');}
  for(const [n,p] of [['skF',[0,.46,.10]],['skB',[0,.46,-.10]],['skL',[.13,.46,0]],['skR',[-.13,.46,0]]])J[n]={pos:p,parent:'hips'};
  J.shawlB={pos:[0,.66,-.12],parent:'chest'};
  // 耳は横へ出て、先が少し垂れる
  const eP=(s)=>[[s*.180,.975,-.035],[s*.285,.972,-.024],[s*.380,.910,.006],[s*.448,.815,.030]],ec={L:chain(eP(1)),R:chain(eP(-1))},ets=[0,.40,.72];
  for(const s of 'LR')ets.forEach((t,i)=>{J['ear'+s+i]={pos:ec[s](t),parent:i?'ear'+s+(i-1):'head'};});
  const tp=[[0,.38,-.17],[0,.385,-.295],[0,.425,-.385],[0,.500,-.440]],tc=chain(tp);[0,.36,.7].forEach((t,i)=>{J['tail'+i]={pos:tc(t),parent:i?'tail'+(i-1):'hips'};});
  J.bag={pos:[-.215,.455,.140],parent:'hips'};
  const B=new Builder(J);B.rects={skirt:[0,0,1,.34],lace:[0,.35,1,.09],shawl:[0,.45,.62,.22],head:[0,.68,.50,.24],earL:[.64,.45,.16,.26],bag:[.52,.73,.26,.20]};

  // 頭。頬に向かって明るい
  B.sdf({name:'head',field:H,h:.0295,mat:MAT.fur,furAt:faceFur,bone:'head',rect:'head',color:(x,y,z)=>{const under=sstep(.85,.76,y)*.5+sstep(-.05,-.25,z)*.25+sstep(1.03,1.14,y)*.25;return mix3(mix3(mix3(hex(FUR),hex(FURD),under),hex('#fff0cf'),.55*Math.exp(-(x*x+(y-.876)**2)/.012)*sstep(.1,.2,z)),hex('#fbbf96'),.42*Math.exp(-((Math.abs(x)-.150)**2+(y-.872)**2)/.0032)*sstep(0,.1,z));},uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return Math.abs(a)>1.9?null:[a/3.8+.5,(y-.74)/.40];}});
  // 角のあいだから流れる前髪
  {const L=(x0,x1,y1,r)=>{const a=[x0,1.136-Math.abs(x0)*.4,-.03],q=H.hit([0,.95,0],[x1,y1-.95,.17]).p,m=H.hit([0,.95,0],[(x0+x1)*.5,.165,.09]).p;return [cap(a,V.add(m,[0,.010,.004]),r*.9,r,'head',{k:.012}),cap(V.add(m,[0,.010,.004]),V.add(q,norm(V.sub(q,[0,.95,0])),.002),r,r*.12,'head',{k:.012})];};
B.sdf({name:'hair',h:.0195,prims:[...L(-.085,-.080,1.082,.030),...L(-.065,-.026,1.052,.034),...L(-.040,.030,1.034,.036),...L(-.010,.085,1.048,.033),...L(.025,.128,1.085,.027),cap([.0,1.13,-.02],[.055,1.168,.03],.024,.006,'head',{k:.018})].map(q=>({...q,k:Math.max(q.k,.017)})),mat:MAT.fur,fur:.013,color:(x,y,z)=>mix3(hex(TUFT),hex('#f0c97c'),.45*Math.pow(.5+.5*Math.sin((x-(1.13-y)*.25)*120),3))});}
  // 角: 外へ弧を描いて後ろへ巻く。年輪の段をつける
  const hornP=(s)=>[[s*.092,1.095,-.045],[s*.135,1.185,-.060],[s*.215,1.225,-.085],[s*.290,1.190,-.100],[s*.327,1.110,-.085],[s*.330,1.040,-.050]];
  for(const s of [1,-1]){const c=chain(hornP(s));B.tube({name:'horn',path:c,r:t=>lerp(.061,.012,Math.pow(t,1.25))*(1+.055*Math.sin(t*46)),seg:34,sides:10,capk:.9,color:t=>mix3(mix3(hex(HORN),hex(HORND),.75*Math.pow(.5-.5*Math.sin(t*46),2)),hex('#7a5d4e'),t*.5),mat:[.75,0,.12,.1],bone:'head'});
    // 小花: 根元に2輪、弧の中ほど、先端。先端には葉と黄の粒
    const P=(t,d,l=.0)=>{const p=c(t),r=lerp(.061,.012,Math.pow(t,1.25));return V.add(p,norm(d),r+l);},F=(t,d,r)=>flower(B,onto(P(t,d,.004),d),r,'head');
    F(.06,[s*-.10,.25,1],.042);if(s<0)F(.10,[s*.85,.42,.75],.037);F(.42,[s*.12,.35,1],.041);F(.90,[s*.25,-.05,1],.040);
    const lf=(t,d,dir,l,w)=>leaf3(B,basisLeaf(P(t,d),dir,d),l,w,'head','#93a067');
    lf(.08,[s*.2,.1,1],[s*.75,-.75,.25],.082,.022);lf(.02,[s*.2,0,1],[s*-.35,-.9,.35],.066,.019);lf(.45,[s*.3,.3,1],[s*.9,.1,.3],.062,.017);
    lf(.92,[s*.6,0,.8],[s*.85,-.55,.1],.085,.020);lf(.95,[0,0,1],[s*.15,-1,.15],.080,.020);lf(.86,[s*.9,0,.4],[s*.9,.5,.0],.074,.018);
    for(const [t,x,y,z,r] of [[.40,-.02,.066,.02,.0150],[.46,.034,.056,.02,.0135],[.93,.070,.045,.02,.0150],[.95,.082,-.005,.03,.0145],[.90,.045,.075,.0,.012]]){const p=c(t),q=[p[0]+s*x,p[1]+y,p[2]+z];B.ball({name:'berry',p:q,r,seg:[7,5],color:YEL,mat:[.95,0,.9,0],bone:'head'});B.tube({name:'berry',path:[p,q],r:.0028,seg:2,sides:4,caps:false,color:'#93a067',mat:MAT.felt,bone:'head'});}
  }
  // 鼻・口・目
  const np=snap(H,0,.910);B.sdf({name:'nose',h:.0065,prims:[...mir([ell([.0105,np[1]+.002,np[2]+.001],[.0135,.0095,.010],'head',{k:.008})]),ell([0,np[1]-.007,np[2]+.003],[.010,.010,.009],'head',{k:.010})],col:'#ee9488',mat:[.45,0,.2,0]});
  const seam=(x,y,l)=>{const h=H.hit([x*.4,y,.03],norm([x*.6,0,.25]));return V.add(h.p,h.n,l);};
  B.tube({name:'mouth',path:[0,1,2,3].map(i=>seam(0,.900-i*.0075,.002)),r:.0024,seg:5,sides:5,color:'#a86a56',mat:MAT.fur,bone:'head'});
  for(const s of [1,-1]){const L=s>0?'L':'R',p=[];for(let i=0;i<=7;i++){const t=i/7;p.push(seam(s*.058*t,.876-.016*Math.sin(PI*Math.min(1,t*1.08)*.86)+.012*t*t,.003));}J['mc'+L]={pos:p[7],parent:'head'};
    B.tube({name:'mouth',path:p,r:t=>.0031*(1-.5*t),seg:12,sides:5,color:'#9c604d',mat:MAT.fur,bone:t=>[['mc'+L,t*t+.0001],['head',1-t*t]]});}
  mouth(B,H,{c:[0,.866,.2],w:.078,h:.064,origin:[0,.866,.05],lift:.008,tongue:'#f08f8c',inner:'#8a3038'});
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0245,.0405,.015],browC:'#c79a58',browUp:.062,browOut:.014,browW:.05});
  for(const [s,L] of [[1,'L'],[-1,'R']])cupEar(B,{path:ec[L],N:(t)=>norm([s*.10,lerp(-.12,.20,t),1]),wd:(t)=>Math.max(.0008,.078*Math.pow(Math.sin(PI*clamp(.13+t*.87)),.66)*(t>.999?0:1)),dp:.034,rect:'earL',bone:'ear'+L,ts:ets,fur:.013,outer:FUR,inner:PINK,innerK:.95,rim:[.86,.60],fade:[.10,.30,.97,.84]});

  // 体・ひづめ・ふさふさの短い尾
  B.sdf({name:'body',field:makeField([...T0.prims,...mir([cap([.100,.36,0],[.108,.22,.03],.090,.080,'legL',{k:.05}),cap([.108,.22,.03],[.116,.085,.005],.080,.074,'shinL',{k:.04})])]),h:.028,mat:MAT.fur,col:FUR,furAt:(x,y)=>y<.21?.014:0,hide:(x,y,z)=>y>.30});
  for(const s of [1,-1]){const F='foot'+(s>0?'L':'R'),x=s*.118;
    B.sdf({name:'foot',h:.0185,prims:[ell([x,.100,.010],[.080,.052,.082],F,{k:0}),ell([x,.085,.045],[.072,.040,.070],F,{k:.03})],mat:MAT.fur,fur:.012,col:FUR,color:(a,b)=>mix3(hex(FUR),hex(FURD),sstep(.10,.06,b)*.6)});
    B.sdf({name:'hoof',h:.0185,floor:.003,prims:mir([cap([.036,.034,-.010],[.034,.032,.082],.044,.040,F,{k:.006}),cap([.036,.062,.0],[.034,.054,.070],.034,.026,F,{k:.02})]).map(q=>({...q,bone:F,a:[q.a[0]+x,q.a[1],q.a[2]],b:[q.b[0]+x,q.b[1],q.b[2]]})),mat:[.5,0,.12,0],color:(a,b)=>mix3(hex(HOOF),hex('#5e463b'),sstep(.045,.0,b)*.6)});}
  {const W=chainWeights('tail',[0,.36,.7]);B.tube({name:'tail',path:tp,r:t=>.058+.022*Math.sin(PI*Math.min(1,t*1.15))-.048*t**3,flat:[1.1,.95],seg:12,sides:12,capk:1.2,color:t=>mix3(hex(FUR),hex('#e6b45c'),sstep(.3,1,t)*.75),mat:MAT.fur,fur:.026,bone:t=>W(t)});}

  // 服: 花柄のワンピース
  const bw=(x,y)=>[['breath',sstep(.70,.62,y)*sstep(.50,.56,y)+.0001],['chest',sstep(.62,.70,y)],['hips',sstep(.56,.50,y)]],skb=skirtBones(.50,.24);
  const surf=(f,y,l)=>{const v=[Math.sin(f),0,Math.cos(f)],h=T0.hit([0,y,0],v,.5);return [h.p[0]+v[0]*l,y,h.p[2]+v[2]*l];};
  B.grid({name:'bodice',nu:36,nv:9,closed:true,fn:(u,v)=>surf(u*2*PI,lerp(.505,.735,v),.013+.0022*Math.cos(u*2*PI*18)),color:(u,v)=>mix3(hex(CREAM),hex('#dcc09a'),.45*Math.pow(.5+.5*Math.cos(u*2*PI*18+PI),3)),mat:MAT.linen,bone:bw});
  for(const s of [1,-1])B.grid({name:'collar',nu:12,nv:3,thick:.007,fn:(u,v)=>{const f=s*(.07+u*1.5),r=lerp(.090,.142,v),sc=.006*Math.abs(Math.sin(u*PI*4))*v;return [Math.sin(f)*(r+sc),.736-.040*v-.010*v*v*(1-u),Math.cos(f)*(r+sc)+.004];},flip:s>0,color:(u,v)=>mix3(hex('#fffaf0'),hex('#e8d2b0'),.8*sstep(.35,0,v)),edge:'#dcc096',mat:MAT.linen,bone:'chest'});
  for(const y of [.670,.632])B.ball({name:'button',p:surf(0,y,.019),r:[.009,.009,.006],seg:[8,5],color:'#e8a03c',mat:MAT.wet,bone:'chest'});
  const skirt=(tab,u,v,amp,n,ph)=>{const [y,rx,rz]=chain(tab)(v),th=u*2*PI,lo=1-v,w=amp*(.25+.75*lo)*(Math.sin(th*n+ph)+.35*Math.sin(th*(n*2-3)+1));return [Math.sin(th)*(rx+w),y+.009*lo*Math.sin(th*n+ph+1.2),Math.cos(th)*(rz+w)];},front=(u,v)=>[(u+.5)%1===0?.999:((u+.5)%1),v];
  B.grid({name:'skirt',nu:72,nv:9,closed:true,thick:.009,fn:(u,v)=>skirt(SK,u,v,.012,12,.7),rect:'skirt',uv:front,color:(u,v)=>mix3(hex(CREAM),hex('#dabd93'),.50*Math.pow(.5+.5*Math.cos(u*2*PI*12+.7+PI*.5),3)*(1-v*.2)+.10*v),edge:'#f3dfbd',lining:'#d3b78e',mat:MAT.linen,bone:skb});
  B.grid({name:'waist',nu:28,nv:2,closed:true,thick:.007,full:false,fn:(u,v)=>surf(u*2*PI,lerp(.492,.520,v),.027),color:'#ecd9b4',edge:'#d6bb8c',mat:MAT.linen,bone:bw});
  B.grid({name:'lace',nu:90,nv:2,closed:true,thick:.005,fn:(u,v)=>{const p=skirt(LC,u,v,.010,18,0),sc=(1-v)**2*.020*(1-Math.pow(Math.abs(Math.sin(u*PI*30)),.7));return [p[0],p[1]+sc,p[2]];},rect:'lace',uv:front,color:'#f6e6cb',edge:'#fbf0dc',mat:MAT.linen,bone:skb});

  // ショール: 首もとから肩へ。前は開き、背中は三角。腕を上げると一緒に持ち上がる
  const SH=(u,v,l=0)=>{const gg=shG(v),th=gg+u*(2*PI-2*gg),f=Math.min(th,2*PI-th),q=1-v,hem=shHem(f),y=lerp(.752,hem,Math.pow(q,1.12))+.034*Math.sin(PI*Math.pow(q,.70)),r=lerp(.094,.322,Math.pow(Math.sin(q*PI/2),.72)),w=.007*q*Math.sin(th*9+1),z=Math.cos(th);return [Math.sin(th)*(r*1.02+w+l),y,z*(r*(z>0?.90:.74)+w+l)];};
  const shb=(x,y,z)=>{const a=Math.atan2(x,z),s=Math.sin(a),c=Math.cos(a),k=sstep(.72,.58,y),S=s>0?'L':'R',q=s*s*k,b=Math.max(0,-c)**2*k;return [['chest',1-.80*q-.8*b+.0001],['arm'+S,q*.40],['shawl'+S,q*.40],['shawlB',b*.8]];};
  B.grid({name:'shawl',nu:42,nv:8,thick:.013,rect:'shawl',fn:(u,v)=>SH(u,v),uv:(u,v)=>[u,v],color:(u,v)=>mix3(hex(GREEN),hex(GREEND),.45*Math.pow(.5+.5*Math.sin(u*48+v*3),2)*(1-v)+.35*sstep(.75,1,v)),edge:'#8b9b5e',lining:GREEND,mat:MAT.felt,bone:shb});
  B.grid({name:'fringe',nu:92,nv:1,thick:.005,full:false,fn:(u,v)=>{const p=SH(u,.02,.004);return [p[0],p[1]-.020+.026*v+(1-v)*.007*Math.cos(u*PI*46),p[2]];},color:'#f3e4c6',edge:'#dcc6a0',mat:MAT.linen,bone:shb});
  {const r=rng(6);for(let i=0;i<=46;i++){const u=i/46,p=SH(u,.02,.006),q=SH(u,.02,.034),l=.050+r()*.014,dx=(r()-.5)*.016;B.tube({name:'fringe',path:[[p[0],p[1]-.012,p[2]],[lerp(p[0],q[0],.55)+dx*.4,p[1]-.012-l*.5,lerp(p[2],q[2],.55)],[lerp(p[0],q[0],.8)+dx,p[1]-.012-l,lerp(p[2],q[2],.8)]],r:t=>.0078-.0030*Math.sin(PI*Math.min(1,t*1.5))+.0012*t,seg:2,sides:3,caps:false,color:t=>mix3(hex('#fbeed4'),hex('#d9bf97'),t*.6),mat:MAT.linen,bone:()=>shb(...p)});}}

  // かばんと斜めの革ひも
  const strapB=(t,p)=>bw(p[0],p[1]);
  B.tube({name:'strap',path:[[-.194,.455,.246],[-.155,.510,.205],surf(-.42,.545,.036),surf(-.12,.590,.030),surf(.55,.670,.024),[.13,.735,.02],surf(PI-.5,.68,.024),surf(PI+.45,.58,.028),[-.235,.500,.030],[-.290,.450,.100]],r:.0135,flat:[.35,1],up:[0,.3,1],seg:34,sides:6,caps:false,color:LEA,mat:MAT.leather,bone:strapB});
  {const th=-.93,T=basis([-.240,.372,.180],norm([Math.cos(th),0,-Math.sin(th)]),norm([-.18,1,-.14]),norm([Math.sin(th),.22,Math.cos(th)]));
    B.box({name:'bag',at:T,size:[.182,.122,.074],round:.028,color:'#6d432f',mat:MAT.leather,bone:'bag'});
    B.grid({name:'bag',at:T,nu:12,nv:9,thick:.009,rect:'bag',fn:(u,v)=>{const x=(u-.5)*.192,q=1-v,b=.014*Math.cos((u-.5)*PI);if(q<.30){const k=q/.30*PI/2;return [x,.040+.030*Math.sin(k*1)+.0*k,-.030+.0*k+.055*(1-Math.cos(k))];}const k=(q-.30)/.70;return [x*(1-.02*k),.070-.010*Math.min(1,k*4)-k*(.092+b),.025+.022*Math.sin(Math.min(1,k*3.5)*PI/2)];},flip:false,color:LEA,edge:'#b98255',mat:MAT.leather,bone:'bag'});
    for(const s of [1,-1]){B.ring({name:'bag',at:T.then(xf([s*.092,.052,.006],[0,PI/2,0])),R:.016,r:.0045,seg:12,sides:5,color:GOLD,mat:MAT.gold,bone:'bag'});B.tube({name:'strap',at:T,path:[[s*.092,.056,.006],[s*.080,.095,-.012]],r:.0125,flat:[.4,1],seg:2,sides:6,color:LEA,mat:MAT.leather,bone:'bag'});}}

  // 腕: ふくらんだ袖、レースの口、丸い手
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=J['arm'+L].pos,b=J['fore'+L].pos,c=J['hand'+L].pos,d=norm(V.sub(c,b)),up='arm'+L,lo='fore'+L,ha='hand'+L,A=basisAlong(b,d);
    B.sdf({name:'sleeve',h:.0245,kappa:.035,prims:[ell(m([.140,.655,0]),[.072,.064,.070],[['chest',.45],[up,.55]],{k:0}),cap(a,b,.066,.086,up,{k:.04}),ell(V.add(b,d,.026),[.090,.086,.088],lo,{k:.05}),cap(V.add(b,d,.05),V.add(b,d,.078),.078,.056,lo,{k:.03})],mat:[.95,0,.6,.4],color:(x,y,z)=>{const q=(x*s-.15)*.7-(y-.655)*.7;return mix3(hex('#fdf2de'),hex('#d9bb94'),.45*Math.pow(.5+.5*Math.sin(Math.atan2(z,(x*s-.25)+(y-.55))*9),4)*sstep(.10,.20,q));}});
    B.grid({name:'frill',at:A,closed:true,nu:27,nv:2,thick:.006,fn:(u,v)=>{const t=u*2*PI,r=.057+.032*v+.007*v*Math.sin(t*9);return [Math.sin(t)*r,.084+.032*v+.006*v*Math.cos(t*9),Math.cos(t)*r];},color:(u,v)=>mix3(hex('#fffaf0'),hex('#dfc6a4'),.5*Math.pow(.5+.5*Math.cos(u*2*PI*9),2)),mat:MAT.linen,bone:lo});
    const hp=V.add(c,d,.030);B.sdf({name:'hand',h:.022,prims:[cap(V.add(c,d,-.055),c,.045,.052,ha,{k:0}),ell(hp,[.058,.056,.058],ha,{k:.03}),...[-1,0,1].map(i=>ell(V.add(V.add(hp,d,.034),[0,0,i*.030]),[.026,.026,.023],ha,{k:.012})),ell(V.add(hp,[-s*.042,.0,.036]),[.022,.026,.022],ha,{k:.012})],mat:MAT.fur,fur:.011,col:FUR});}

  // 花束は原点に置いてあるので、陰を焼いたあとで足す
  B.bakeAO([H,makeField([ell([0,.42,0],[.22,.25,.2],'x'),ell([0,.62,0],[.15,.12,.13],'x')])],{strength:.7,tint:[.64,.46,.36]});
  // 花束（propRの原点は握り。+yへ花、下へ茎とリボン）
  {const b='propR',r=rng(12),br=[[-.150,.215,.02,.8],[-.075,.285,.05,1],[.010,.335,.03,1.1],[.095,.300,-.01,1],[.160,.225,.03,.85],[.03,.215,.085,.8],[-.02,.250,-.045,.7]];
    for(const [x,y,z,k] of br){const c=chain([[0,-.02,0],[x*.25,y*.38,z*.4],[x,y,z]]);B.tube({name:'stem',path:c,r:t=>.0055*(1-.6*t),seg:7,sides:5,color:'#7f8f4d',mat:MAT.felt,bone:b});
      const n=Math.round(11*k);for(let i=0;i<n;i++){const t=.44+.56*i/(n-1),p=c(t),a=i*2.4+x*20,w=.036*(1.25-t)*1.1,q=[p[0]+Math.cos(a)*w,p[1]+.010+Math.sin(a)*w*.5,p[2]+Math.sin(a)*w+.006],R=lerp(.0260,.0150,sstep(.45,1,t))*(.92+r()*.16);
        B.ball({name:'bloom',p:q,r:R,seg:[7,5],color:(P,N)=>mix3(hex(YEL),hex('#e59a1c'),.65*sstep(.1,-.9,N[1])+.18*Math.sin(N[0]*19+a)*Math.sin(N[1]*17)),mat:[.95,0,1,0],bone:b});}}
    for(const [x,y,z,dx,dy,l,w] of [[-.06,.10,.03,-.9,.55,.115,.020],[-.075,.150,.0,-.95,.8,.10,.018],[.07,.10,.04,1,.35,.125,.021],[.10,.17,.0,1,.55,.105,.018],[.13,.12,.02,.9,-.25,.10,.018],[-.04,.06,.055,-.5,.35,.09,.019],[.045,.06,.06,.65,.2,.09,.019],[.145,.285,-.01,.8,.6,.075,.013],[.13,.315,-.01,.3,1,.07,.013],[-.03,.12,.07,-.25,.9,.10,.020]])leaf3(B,basisLeaf([x*.7,y,z],[dx,dy,.12],[0,.15,1]),l,w,b,'#92a065','bouquet');
    for(let i=0;i<6;i++){const a=(i-2.5)*.16;B.tube({name:'stem',path:[[0,-.02,.0],[Math.sin(a)*.07,-.075,.008*(i%2)],[Math.sin(a)*.15,-.125-.012*(i%3),.012*(i%2)]],r:.0068,seg:3,sides:5,color:i%2?'#8a9a55':'#6d7f42',mat:MAT.felt,bone:b});}
    const RB='#5f7a52';B.lathe({name:'ribbon',p:[0,-.032,0],smooth:true,seg:10,profile:[[.017,-.014],[.0215,-.010],[.0225,0],[.0215,.010],[.017,.014]],color:RB,mat:MAT.velvet,bone:b});
    for(const s of [1,-1]){B.ball({name:'ribbon',at:xf([s*.030,-.026,.030],[0,s*.35,s*.42]),r:[.030,.015,.010],seg:[8,6],color:(p)=>mix3(hex('#7a9466'),hex('#4a6141'),sstep(.012,.0,Math.abs(p[1]))*.5),mat:MAT.velvet,bone:b});
      B.grid({name:'ribbon',nu:3,nv:7,thick:.0045,fn:(u,v)=>{const q=1-v,w=.014+.008*q;return [s*(.008+.040*q)+(u-.5)*2*w,-.032-.150*q+(q>.97?.014*(1-Math.abs(u-.5)*2):0),.030+.014*Math.sin(q*5+s)];},color:(u,v)=>mix3(hex('#6f8a5c'),hex('#4d6644'),.5+.5*Math.sin(v*7)),edge:'#8fa77a',mat:MAT.velvet,bone:b});}
    B.ball({name:'ribbon',p:[0,-.030,.032],r:[.013,.013,.010],seg:[8,5],color:RB,mat:MAT.velvet,bone:b});}

  const spec={id:'mimosa',height:1.25,seed:41,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.160,.870,.16,.055],cheekCol:'#ff9a80',breath:3.3,furContrast:.9,breathAmp:.014,earLoose:1.15,earK:[.6,.4,.35],kneeOut:.2,skirtFollow:.55,tailK:[.7,.4,.3],tailSway:.24,
    sway:[{bone:'shawlL',a:.4,c:.35,flap:-.35},{bone:'shawlR',a:.4,c:.35,flap:.35},{bone:'shawlB',a:-.55,c:.25},{bone:'bag',a:.8,c:1}],
    base:{hLx:.106,hLy:.028,hLz:.262,hLa:-.35,hLb:-.35,hLc:-2.05,eLx:.75,eLy:-.75,eLz:.05, hRx:-.066,hRy:.000,hRz:.272,hRa:-.35,hRb:.35,hRc:2.05,eRx:-.75,eRy:-.75,eRz:.05,
      pRx:.030,pRy:.026,pRz:.292,pRa:.24,pRb:.12,pRc:-.84,mo:-.6,mc:.75,na:-.05,nc:.05},
    // 小走りの跳ね歩き: 歩幅が短く、ひざを高く上げる
    walk:{v0:1.05,f0:2.10,stride:.26,duty:.44,dutyFast:.05,lift:.085,sink:.0,bob:.022,air:.012,sway:.010,roll:.030,twist:.06,arm:.012,armL:.6,armR:.6,lean:.02,narrow:.62,toe:.35,heel:.05,toeLen:.10},
    sit:{seat:.20,y:-.095,z:-.02,fz:.225,fy:.085,toe:.30,lean:-.05,skirt:.34,spread:1.0},
    moods:{joy:{hop:1.15,mo:1.45,hLy:.07,hRy:.07,pRy:.07,earLc:.42,earRc:-.42,earLa:-.05,earRa:-.05},anger:{earLc:-.18,earRc:.18,earLa:.3,earRa:.3},sad:{hLy:-.05,hRy:-.05,pRy:-.05,pRa:.35,earLc:-.62,earRc:.62,earLa:.1,earRa:.1},happy:{mo:1.25,earLc:.18,earRc:-.18},surprise:{mo:1.55,earLc:.5,earRc:-.5,hLy:.03,hRy:.03,pRy:.03},think:{earLc:.25,earRc:.25,pRc:-.12}},
    idle(o,t,{C,pulse}){const y=Math.sin(t*1.1)*.006;o[C.hLy]+=y;o[C.hRy]+=y;o[C.pRy]+=y;o[C.pRc]+=Math.sin(t*.8)*.04;const f=pulse(t%6.3,2,2.07,2.12,2.3),q=pulse(t%8.1,5,5.07,5.12,5.3);o[C.earLc]+=.30*f;o[C.earRc]-=.30*q;const p=pulse(t%10,6.5,7.2,8.6,9.3);o[C.na]+=.12*p;o[C.nc]-=.12*p;o[C.gy]-=.5*p;},
    walkPose(o,p,k,{C}){const b=Math.cos(2*p);o[C.earLc]+=.16*k*b;o[C.earRc]-=.16*k*b;o[C.ta]+=.18*k;o[C.tb]+=.14*k*Math.sin(p*2);o[C.nc]+=.05*k*Math.sin(p);o[C.pRc]+=.06*k*Math.sin(p);},
    talk(o,t,{C}){const a=Math.sin(t*1.7),k=.5+.5*a;o[C.hLx]+=.10*k+.02;o[C.hLy]+=.075*k;o[C.hLz]+=.02;o[C.hLc]+=1.05*k;o[C.hLa]-=.2*k;o[C.nc]+=.05*a;o[C.pRc]+=.05*a;o[C.earLc]+=.10*k;},
    // 職業: 花を1本ずつ整え、花束に顔をうずめて香りを確かめる
    work(o,t,{C,pulse}){const u=t%9,a=pulse(u,.3,.9,4.3,4.9),s=pulse(u,5.0,5.9,7.6,8.5),q=u*2.1;
      const x=.215+.026*Math.sin(q),y=.105+.055*Math.sin(q*1.7+.5),z=.270+.02*Math.cos(q);o[C.hLx]+=(x-o[C.hLx])*a;o[C.hLy]+=(y-o[C.hLy])*a;o[C.hLz]+=(z-o[C.hLz])*a;o[C.hLc]+=(.75+.25*Math.sin(q*2))*a;o[C.hLa]-=.5*a;
      o[C.pRc]+=(.40+.10*Math.sin(q*.5))*a+.40*s;o[C.pRb]+=.22*Math.sin(q*.5)*a;o[C.na]+=.20*a+.30*s;o[C.nb]+=.16*a+.04*s;o[C.nc]-=.08*Math.sin(q*.5)*a;o[C.gy]-=.6*a;o[C.pRy]-=.035*a;o[C.hRy]-=.035*a;
      for(const k of ['hLy','hRy','pRy'])o[C[k]]+=.040*s;for(const k of ['hLz','hRz','pRz'])o[C[k]]+=.060*s;o[C.pRa]+=-.12*s;o[C.hy]+=.008*s*Math.sin(t*2.4);o[C.ca]+=.07*s-.02*s*Math.sin(t*2.4);o[C.arc]+=s;o[C.blush]+=.6*s;o[C.earLc]-=.14*s;o[C.earRc]+=.14*s;},
  };
  return {spec,builder:B};
}
// 葉の置き場所: yが葉先の向き、zがおよその表
const basisLeaf=(p,dir,n)=>{const Y=norm(dir),X=norm(V.cross(Y,n));return basis(p,X,Y,V.cross(X,Y));};

// ミモザの枝の刺繍
function bloom(g,x,y,s,h,seed){const r=rng(seed),p=[[x,y],[x+s*h*.05,y-h*.5],[x+s*h*.02,y-h]];g.strokeStyle='#7d8b4c';g.lineWidth=h*.022;curve(g,p);
  for(let i=0;i<6;i++){const [a,b,c]=along(p,.08+i*.085);leaf(g,a,b,c+(i%2?1:-1)*.95,h*.17,.34,{fill:'#8b9d5c',edge:'#66763c'});}
  for(let i=0;i<13;i++){const t=.46+.54*i/12,[a,b]=along(p,t),w=h*.105*(1.35-t);g.fillStyle=['#f2ac2c','#f7c545','#ee9a34'][i%3];g.beginPath();g.ellipse(a+Math.sin(i*2.3)*w,b+(r()-.5)*h*.03,h*.034*(1.35-t*.45),h*.030*(1.35-t*.45),r()*3,0,7);g.fill();g.fillStyle='rgba(255,232,150,.7)';g.beginPath();g.arc(a+Math.sin(i*2.3)*w-h*.008,b-h*.01,h*.010,0,7);g.fill();}}
const PAINT={
  skirt(g,w,h){stitch(g,[[0,h*.945],[w,h*.945]],{w:4,color:'#d3aa62',dash:[14,9]});stitch(g,[[0,h*.05],[w,h*.05]],{w:3,color:'#d3aa62',dash:[12,9]});g.strokeStyle='rgba(160,120,70,.25)';g.lineWidth=5;g.beginPath();g.moveTo(0,h*.905);g.lineTo(w,h*.905);g.stroke();
    const n=11;for(let i=0;i<n;i++){const x=w*(i+.5)/n;bloom(g,x,h*.86,i%2?1:-1,h*.52,i+3);bloom(g,x-w*.022,h*.875,-1,h*.27,i+20);bloom(g,x+w*.024,h*.875,1,h*.31,i+40);}
    const r=rng(5);for(let i=0;i<60;i++){g.fillStyle=['#f2b13a','#f0a868','#a9b57a'][i%3];g.globalAlpha=.75;g.beginPath();g.ellipse(r()*w,h*(.12+r()*.68),4,3,r()*3,0,7);g.fill();}g.globalAlpha=1;},
  // レース: 花の輪と穴
  lace(g,w,h){const n=30;g.fillStyle='#f8ead2';g.fillRect(0,0,w,h);g.fillStyle='#b18d67';for(let i=0;i<n;i++){const x=w*(i+.5)/n,W=w/n;for(let k=0;k<7;k++){const a=k/7*2*PI;g.beginPath();g.ellipse(x+Math.cos(a)*W*.27,h*.60+Math.sin(a)*h*.19,W*.085,h*.075,a,0,7);g.fill();}g.beginPath();g.arc(x,h*.60,W*.07,0,7);g.fill();for(const s of [-.25,.25]){g.beginPath();g.ellipse(x+s*W,h*.24,W*.12,h*.085,s*2,0,7);g.fill();}g.beginPath();g.ellipse(x+W*.5,h*.80,W*.06,h*.10,0,0,7);g.fill();}
    g.strokeStyle='#fffaf0';g.lineWidth=5;g.beginPath();g.moveTo(0,h*.10);g.lineTo(w,h*.10);g.stroke();},
  shawl(g,w,h){const o={fill:'#ead9a6',edge:'#a08d55'};stitch(g,[[0,h*.93],[w,h*.93]],{w:4,color:'#c8c78a',dash:[13,9]});
    for(const s of [0,1]){const X=q=>s?w-q:q;stitch(g,[[X(w*.018),h*.06],[X(w*.018),h*.93]],{w:4,color:'#c8c78a',dash:[13,9]});sprig(g,[[X(w*.07),h*.80],[X(w*.14),h*.60],[X(w*.22),h*.58],[X(w*.30),h*.38]],{l:w*.036,n:11,w:4,...o});sprig(g,[[X(w*.05),h*.84],[X(w*.16),h*.80],[X(w*.27),h*.80]],{l:w*.028,n:7,w:3,...o});}
    sprig(g,[[w*.5,h*.88],[w*.5,h*.60],[w*.5,h*.34]],{l:w*.036,n:9,w:4,...o});for(const s of [1,-1])sprig(g,[[w*(.5+s*.02),h*.86],[w*(.5+s*.07),h*.80],[w*(.5+s*.15),h*.82]],{l:w*.030,n:6,w:3,...o});},
  head(g,w,h){const P=(a,y)=>[(a/3.8+.5)*w,(1-(y-.74)/.40)*h];for(const s of [1,-1]){const q=(a,y)=>P(s*a,y),k=h*.05;
      for(const [x0,y0,x1,y1,m,c] of [[.86,.884,.99,.915,1.0,'#f2a53c'],[.92,.876,1.05,.882,.9,'#f6bb4a'],[.70,.878,.84,.892,.85,'#a3b765'],[.77,.850,.88,.868,.8,'#8fa655']])stroke(g,[q(x0,y0),q((x0+x1)/2,(y0+y1)/2+.004),q(x1,y1)],k*m,c,.95,(x1*90)|0);
      for(const [a,y,c] of [[.92,.846,'#f2a53c'],[1.00,.858,'#f0983a'],[1.06,.844,'#f6bb4a'],[.99,.836,'#f2a53c']]){const [x,z]=q(a,y);g.fillStyle=c;g.beginPath();g.ellipse(x,z,h*.022,h*.024,a,0,7);g.fill();}}},
  earL(g,w,h){const r=rng(3);for(let i=0;i<90;i++){g.strokeStyle=r()<.5?'rgba(255,214,200,.35)':'rgba(206,110,100,.22)';g.lineWidth=2+r()*3;const x=w*(.10+r()*.30),y=h*r();g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*14,y+20+r()*40);g.stroke();}},
  bag(g,w,h){const m=w*.06;stitch(g,[[m,h*.25],[m,h-m],[w-m,h-m],[w-m,h*.25]],{w:5,color:'#e0b983'});const o={fill:'#e6cf94',edge:'#8f7440'};sprig(g,[[w*.40,h*.86],[w*.55,h*.66],[w*.78,h*.56]],{l:w*.13,n:6,w:5,...o});sprig(g,[[w*.42,h*.86],[w*.30,h*.70],[w*.26,h*.50]],{l:w*.13,n:4,w:5,...o});},
};
