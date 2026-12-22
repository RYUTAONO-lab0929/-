// リュミ: アンゴラうさぎの画家。乳白の長い毛、すみれ色の絵具に浸した耳、灯台の刺繍の青い服。
import {ell,cap,mir,makeField} from '../sdf.js';
import {Builder,MAT,hex,mix3,sstep,clamp,lerp,xf,onto,basis,norm,chain,V} from '../build.js';
import {eyes,mouth,snap} from '../face.js';
import {stitch,stroke,rng} from '../paint.js';

const PI=Math.PI,MILK='#fffaf2',MILKD='#f0dcc8',PINK='#f0a896',LAV='#b79be0',BLUE='#90a8c8',BLUED='#728cb0',CREAM='#f3e2c4',GOLD='#f3cc78',WOOD='#a3683f';
const headF=()=>makeField([
  ell([0,.925,-.01],[.232,.198,.225],'head',{k:0}),...mir([ell([.125,.845,.03],[.165,.132,.185],'head',{k:.08}),ell([.235,.805,.02],[.050,.036,.060],'head',{k:.05,rot:[0,0,.5]}),ell([.215,.775,.03],[.044,.034,.050],'head',{k:.04,rot:[0,0,.3]})]),
  ell([0,.862,.165],[.090,.062,.070],'head',{k:.06}),...mir([ell([.030,.868,.222],[.036,.028,.026],'head',{k:.016})]),ell([0,.825,.155],[.065,.045,.07],'head',{k:.035}),
]);
const EY=[.105,.948];
const faceFur=(x,y,z)=>z<0?.026:.0012+.022*sstep(.03,.075,Math.hypot(Math.abs(x)-EY[0],y-EY[1]))*sstep(.05,.13,Math.hypot(x,(y-.856)*1.2));
const torso=()=>makeField([ell([0,.60,0],[.150,.125,.130],'breath',{k:0}),ell([0,.45,0],[.165,.14,.150],'hips',{k:.09}),cap([0,.66,0],[0,.76,-.01],.085,.09,'chest',{k:.05})]);
// スカート: [高さ, 半径x, 半径z]
const SK=[[.150,.392,.360],[.22,.354,.325],[.32,.294,.270],[.42,.225,.208],[.495,.176,.162],[.520,.166,.152]];
const HEM=[[.105,.362,.334],[.17,.335,.306],[.24,.285,.260]];

export function build(){
  const H=headF(),T0=torso(),eL=snap(H,EY[0],EY[1]),eR=[-eL[0],eL[1],eL[2]],mz=snap(H,0,.835)[2];
  const J={hips:{pos:[0,.40,0]},chest:{pos:[0,.55,0],parent:'hips'},breath:{pos:[0,.58,0],parent:'chest'},head:{pos:[0,.735,-.01],parent:'chest'},mouth:{pos:[0,.846,mz],parent:'head'},propR:{pos:[0,0,0],parent:'chest'},propL:{pos:[0,0,0],parent:'chest'}};
  const g=(n,s,p,q)=>{J[n+s]={pos:[s==='L'?p[0]:-p[0],p[1],p[2]],parent:q};};
  for(const s of 'LR'){J['eye'+s]={pos:s==='L'?eL:eR,parent:'head'};J['arc'+s]={pos:s==='L'?eL:eR,parent:'head'};g('brow',s,[eL[0],eL[1]+.060,eL[2]],'head');
    g('arm',s,[.150,.655,0],'chest');g('fore',s,[.255,.550,.01],'arm'+s);g('hand',s,[.345,.450,.025],'fore'+s);g('leg',s,[.105,.36,0],'hips');g('shin',s,[.115,.22,.035],'leg'+s);g('foot',s,[.125,.075,.0],'shin'+s);}
  for(const [n,p] of [['skF',[0,.46,.10]],['skB',[0,.46,-.10]],['skL',[.13,.46,0]],['skR',[-.13,.46,0]]])J[n]={pos:p,parent:'hips'};
  // 耳の芯線。右耳は立ち、左耳は途中で折れて垂れる
  const upP=[[-.105,1.065,-.03],[-.150,1.18,-.045],[-.190,1.31,-.045],[-.205,1.425,-.02]],foP=[[.095,1.075,-.03],[.140,1.185,-.045],[.215,1.245,-.02],[.300,1.225,.025],[.350,1.145,.055],[.372,1.045,.065]];
  const uc=chain(upP),fc=chain(foP);[0,.38,.72].forEach((t,i)=>{J['earR'+i]={pos:uc(t),parent:i?'earR'+(i-1):'head'};});[0,.33,.62].forEach((t,i)=>{J['earL'+i]={pos:fc(t),parent:i?'earL'+(i-1):'head'};});
  J.tail0={pos:[0,.38,-.20],parent:'hips'};J.bowT={pos:[-.262,.935,-.085],parent:'head'};
  const B=new Builder(J);B.rects={skirt:[0,0,1,.36],head:[0,.38,.50,.26],earU:[.52,.38,.22,.40],earF:[.76,.38,.22,.40],pal:[0,.66,.30,.30],bow:[.32,.66,.18,.30]};

  // 頭
  B.sdf({name:'head',field:H,h:.0265,mat:MAT.fur,furAt:faceFur,bone:'head',rect:'head',color:(x,y,z,n)=>{const under=sstep(.86,.74,y)*.55+sstep(-.05,-.25,z)*.25;return mix3(mix3(hex(MILK),hex(MILKD),under),hex('#f6cdb8'),.45*Math.exp(-((Math.abs(x)-.135)**2+(y-.855)**2)/.0035)*sstep(0,.1,z));},uv:(x,y,z)=>{const a=Math.atan2(x,z+.02);return Math.abs(a)>1.9?null:[a/3.8+.5,(y-.74)/.40];}});
  // 前髪: 頭頂から流れる毛束
  {const L=(x0,x1,y1,z1,r,b=.0)=>{const a=[x0*.55,1.105-Math.abs(x0)*.25,.02],q=H.hit([0,.93,0],[x1,y1-.93,z1]).p,m=H.hit([0,.93,0],[(x0+x1)*.55,.17+b,.14]).p;return [cap(V.add(a,[0,.004,0]),V.add(m,[0,.010,.008]),r*.9,r,'head',{k:.010}),cap(V.add(m,[0,.010,.008]),V.add(q,norm(V.sub(q,[0,.93,0])),.004),r,r*.30,'head',{k:.010})];};
    B.sdf({name:'hair',h:.0165,prims:[...L(.02,-.13,1.035,.17,.026),...L(.0,-.085,1.030,.20,.024),...L(-.03,-.175,1.01,.13,.027),...L(-.05,-.20,.965,.08,.026),...L(.03,-.035,1.045,.21,.022),...L(.05,.035,1.055,.20,.021),...L(.07,.10,1.055,.17,.020),cap([0,1.10,.0],[-.035,1.155,.035],.016,.004,'head',{k:.012}),cap([.015,1.10,.0],[.022,1.150,.045],.014,.003,'head',{k:.012})],mat:MAT.fur,fur:.010,color:(x,y,z)=>mix3(hex('#fff8ee'),hex('#eed9c2'),.5*Math.pow(.5+.5*Math.sin(x*150+y*60),3))});}
  // 鼻・口・目
  const np=snap(H,0,.889);B.sdf({name:'nose',h:.0065,prims:[ell([0,np[1]+.004,np[2]+.003],[.0205,.011,.011],'head',{k:0}),ell([0,np[1]-.006,np[2]+.004],[.010,.009,.009],'head',{k:.010})],col:'#ee9f93',mat:[.45,0,.2,0]});
  const seam=(x,y,l)=>{const h=H.hit([x*.4,y,.03],norm([x*.6,0,.25]));return V.add(h.p,h.n,l);};
  B.tube({name:'mouth',path:[0,1,2,3].map(i=>seam(0,.880-i*.0065,.002)),r:.0023,seg:5,sides:5,color:'#b07f70',mat:MAT.fur,bone:'head'});
  for(const s of [1,-1]){const L=s>0?'L':'R',p=[];for(let i=0;i<=7;i++){const t=i/7;p.push(seam(s*.062*t,.8595-.017*Math.sin(PI*Math.min(1,t*1.08)*.86)+.011*t*t,.003));}J['mc'+L]={pos:p[7],parent:'head'};
    B.tube({name:'mouth',path:p,r:t=>.0030*(1-.5*t),seg:12,sides:5,color:'#a87264',mat:MAT.fur,bone:t=>[['mc'+L,t*t+.0001],['head',1-t*t]]});}
  mouth(B,H,{c:[0,.850,.2],w:.094,h:.082,origin:[0,.850,.05],lift:.008,tongue:'#f08f8c',inner:'#8a3038'});
  eyes(B,H,{pos:{L:eL,R:eR},r:[.0245,.0395,.015],browC:'#b8947c',browUp:.060,browOut:.014,browW:.05});

  // 耳: 断面が内側へくぼむ帯。先端だけ絵具に浸かる
  const ear=(path,N,wd,dp,rect,bones,ts,seg)=>{const fr=(t)=>{const e=.004,p=path(t),d=norm(V.sub(path(Math.min(1,t+e)),path(Math.max(0,t-e))));const n=N(t),x=norm(V.cross(d,n)),z=norm(V.cross(x,d));return {p,d,x,z};};
    B.grid({name:'ear',nu:20,nv:seg,closed:true,rect,flip:true,mat:MAT.fur,fur:.012,uv:(u,v)=>[u,v],fn:(u,v)=>{const t=clamp(v,.0,1),f=fr(t),a=u*2*PI,w=wd(t),c=Math.cos(a),s=Math.sin(a),k=s>0?s*(1-1.35*(1-Math.abs(c)**1.6)):s,D=dp*(.35+.65*Math.sqrt(Math.max(0,1-(2*t-1)**4)))*Math.min(1,w/.03);
        return [0,1,2].map(i=>f.p[i]+f.x[i]*c*w+f.z[i]*k*D);},
      color:(u,v)=>{const s=Math.sin(u*2*PI),c=Math.abs(Math.cos(u*2*PI));return mix3(hex(MILK),hex(PINK),s>0?sstep(.80,.45,c)*sstep(.02,.16,v)*sstep(.90,.66,v)*.85:0);},bone:(x,y,z,u,v)=>{let i=0;while(i<2&&v>ts[i+1])i++;if(i===2)return bones+'2';const k=sstep(.35,1,(v-ts[i])/(ts[i+1]-ts[i]));return [[bones+i,1-k+.0001],[bones+(i+1),k]];}});};
  const wp=(m,b)=>(t)=>Math.max(.0008,m*Math.pow(Math.sin(PI*clamp(.10+t*.90,0,1)),.62)*(b+(1-b)*sstep(0,.45,t))*(t>.999?0:1));
  ear(uc,()=>norm([.18,.05,1]),wp(.086,.55),.034,'earU','earR',[0,.38,.72],16);
  ear(fc,(t)=>{const a=lerp(0,1,sstep(.12,.55,t));return norm([lerp(-.10,.05,a),lerp(-.05,.62,a),lerp(1,.80,a)]);},wp(.088,.55),.034,'earF','earL',[0,.33,.62],20);
  const drop=(at,k,bone)=>B.lathe({name:'drip',at,smooth:true,seg:10,profile:[[0,-.042*k],[.0095*k,-.036*k],[.013*k,-.026*k],[.0095*k,-.010*k],[.005*k,.010*k],[.006*k,.03*k]],color:LAV,mat:MAT.paint,bone});
  {const e=fc(.99);drop(xf([e[0]+.002,e[1]-.022,e[2]]),1.15,'earL2');}
  // 格子のリボン
  {const c=J.bowT.pos,Bw=[.45,0,-.9],F=basis(c,norm([.55,.05,.80]),[-.06,1,0],norm([-.82,.05,.55])),P=(p)=>F(p);const cp=(a,b,ra,rb,o)=>cap(P(a),P(b),ra,rb,'bowT',{k:.012,...o});
    const F2=basis([c[0]-.025,c[1]+.01,c[2]+.03],norm([.75,0,.66]),[0,1,0],norm([-.66,0,.75])),q=(p)=>F2(p),cq=(a,b,ra,rb,o)=>cap(q(a),q(b),ra,rb,'bowT',{k:.012,...o});
    B.sdf({name:'bow',h:.0145,rect:'bow',prims:[cq([.025,0,0],[.105,.026,.0],.020,.058,{k:0}),cq([-.025,0,0],[-.105,.026,.0],.020,.058),cq([.115,-.04,0],[.125,.065,0],.028,.028),cq([-.115,-.04,0],[-.125,.065,0],.028,.028),ell(q([0,0,.014]),[.028,.034,.028],'bowT',{k:.008}),cq([.03,.01,.03],[.09,.03,.045],.004,.007,{sub:1}),cq([-.03,.01,.03],[-.09,.03,.045],.004,.007,{sub:1})],mat:MAT.felt,color:()=>hex('#8f86c2'),uv:(x,y,z)=>{const d=V.sub([x,y,z],q([0,0,0])),X=norm([.75,0,.66]);return [clamp(.5+V.dot(d,X)/.30,.02,.98),clamp(.75+d[1]/.40,.52,.98)];}});
    for(const [dx,l,sw] of [[-.05,.25,-.10],[.025,.20,.03]])B.grid({name:'bow',nu:4,nv:10,thick:.006,rect:'bow',fn:(u,v)=>{const w=.026+.022*v,x=(u-.5)*2*w+dx*(.2+v)+sw*v*v*.4,y=-.02-l*v+(v>.95?.022*(1-Math.abs(u-.5)*2):0);return q([x,y,.004-.045*v+.012*Math.sin(v*6)]);},flip:true,uv:(u,v)=>[.1+u*.35,.48-v*.46],color:'#8f86c2',mat:MAT.felt,bone:'bowT'});}

  // 体・足・しっぽ
  B.sdf({name:'body',field:makeField([...T0.prims,...mir([cap([.105,.36,0],[.115,.22,.03],.092,.080,'legL',{k:.05}),cap([.115,.22,.03],[.125,.075,.0],.080,.074,'shinL',{k:.04})])]),h:.028,mat:MAT.fur,col:MILK,hide:(x,y,z)=>y>.34});
  for(const s of [1,-1]){const L='foot'+(s>0?'L':'R'),x=s*.128;B.sdf({name:'foot',h:.0195,floor:.003,prims:[ell([x,.062,.055],[.088,.060,.130],L,{k:0}),ell([x,.085,-.0],[.076,.060,.075],L,{k:.03}),...[-1,0,1].map(i=>ell([x+i*.050+s*.006,.050,.150-Math.abs(i)*.014],[.034,.044,.050],L,{k:.010}))],mat:MAT.fur,furAt:(a,b,c)=>.012*sstep(.02,.06,b),color:(a,b,c)=>mix3(hex(MILK),hex('#dcbfa2'),sstep(.045,0,b)*.7)});}
  B.sdf({name:'tail',h:.026,prims:[ell([0,.40,-.275],[.098,.098,.088],'tail0',{k:0}),ell([0,.455,-.30],[.05,.05,.05],'tail0',{k:.04})],col:'#fff6ea',mat:MAT.fur,fur:.032});

  // 服
  const bw=(x,y)=>[['breath',sstep(.70,.62,y)*sstep(.50,.56,y)+.0001],['chest',sstep(.62,.70,y)],['hips',sstep(.56,.50,y)]];
  const surf=(f,y,l,F=T0)=>{const v=[Math.sin(f),0,Math.cos(f)],h=F.hit([0,y,0],v,.5);return [h.p[0]+v[0]*l,y,h.p[2]+v[2]*l];};
  B.grid({name:'blouse',nu:30,nv:9,closed:true,fn:(u,v)=>surf(u*2*PI,lerp(.51,.735,v),.012+.002*Math.cos(u*2*PI*20)),color:CREAM,mat:MAT.linen,bone:bw});
  for(const s of [1,-1])B.grid({name:'collar',nu:14,nv:4,thick:.007,fn:(u,v)=>{const f=s*(.06+u*1.7),r=lerp(.092,.150,v),sc=.006*Math.abs(Math.sin(u*PI*4))*v;return [Math.sin(f)*(r+sc),.728-.040*v-.010*v*v*(1-u),Math.cos(f)*(r+sc)*.98+.004];},flip:s>0,color:(u,v)=>mix3(hex('#fffdf6'),hex('#e8d2b0'),.8*sstep(.35,0,v)),edge:'#dcc096',mat:MAT.linen,bone:'chest'});
  for(const y of [.665,.628])B.ball({name:'button',p:surf(0,y,.018),r:[.0085,.0085,.006],seg:[8,6],color:'#f6e3c0',mat:MAT.pearl,bone:'chest'});
  // 胸当てと肩ひも、帯
  B.grid({name:'bib',nu:14,nv:5,thick:.010,fn:(u,v)=>surf((u-.5)*1.72*(1-.12*v),lerp(.50,.610,v),.024),color:(u,v)=>mix3(hex(BLUE),hex(BLUED),.3*v),edge:'#a9bbd3',mat:MAT.felt,bone:bw});
  for(const s of [1,-1])B.tube({name:'bib',path:[surf(s*.62,.585,.030),surf(s*.66,.650,.030),[s*.110,.722,.075],[s*.115,.742,0],[s*.10,.70,-.10],surf(PI-s*.5,.60,.028),surf(PI-s*.4,.52,.026)],r:.021,flat:[.36,1],up:[0,0,1],seg:20,sides:8,color:BLUE,mat:MAT.felt,bone:(t,p)=>bw(p[0],p[1])});
  B.grid({name:'bib',nu:30,nv:2,closed:true,thick:.009,full:false,fn:(u,v)=>surf(u*2*PI,lerp(.488,.522,v),.030),color:'#7e97ba',edge:'#a9bbd3',mat:MAT.felt,bone:bw});
  for(const [f,y,l] of [[.56,.590,.040],[-.56,.590,.040],[.62,.505,.044]]){const p=surf(f,y,l);B.lathe({name:'button',inv:true,at:onto(p,[Math.sin(f),0,Math.cos(f)]).then(xf([0,0,0],[PI/2,0,0])),profile:[[0,.006],[.008,.006],[.012,.003],[.011,-.004]],smooth:true,seg:10,color:GOLD,mat:MAT.gold,bone:'breath'});}
  const skb=(x,y,z)=>{const lo=sstep(.50,.24,y),a=Math.atan2(x,z+.0001),c=Math.cos(a),s=Math.sin(a);return [['hips',1-lo+.0001],[c>0?'skF':'skB',lo*c*c],[s>0?'skL':'skR',lo*s*s]];};
  const skirt=(tab,u,v,amp,n,ph)=>{const [y,rx,rz]=chain(tab)(v),th=u*2*PI,lo=1-v,w=amp*(.25+.75*lo)*(Math.sin(th*n+ph)+.35*Math.sin(th*(n*2-3)+1));return [Math.sin(th)*(rx+w),y+.010*lo*Math.sin(th*n+ph+1.2),Math.cos(th)*(rz+w)];};
  B.grid({name:'skirt',nu:84,nv:11,closed:true,thick:.009,fn:(u,v)=>skirt(SK,u,v,.013,11,.4),rect:'skirt',us:u=>u,uv:(u,v)=>[(u+.5)%1===0?.999:((u+.5)%1),v],color:(u,v)=>mix3(hex(BLUE),hex(BLUED),.45*Math.pow(.5+.5*Math.cos(u*2*PI*11+.4+PI),2)*(1-v*.3)+.25*v),edge:'#a3b6cf',lining:'#5f789c',mat:MAT.felt,bone:skb});
  B.grid({name:'lace',nu:84,nv:4,closed:true,thick:.006,fn:(u,v)=>{const p=skirt(HEM,u,v,.011,26,0),sc=(1-v)**3*.010*Math.abs(Math.sin(u*2*PI*26));return [p[0],p[1]+sc,p[2]];},color:(u,v)=>mix3(hex('#fdf1dd'),hex('#d9bd98'),.7*Math.pow(.5+.5*Math.cos(u*2*PI*26+PI),2)+.2*v),mat:MAT.linen,bone:skb});
  // ポケット、筆、すみれ色の布
  {const th=-.50,q=skirt(SK,((th/(2*PI))+1)%1,.46,.013,11,.4),n=norm([Math.sin(th),.46,Math.cos(th)]),T=onto(V.add(q,n,.010),n);
    B.grid({name:'pocket',at:T,nu:8,nv:6,thick:.010,fn:(u,v)=>{const x=(u-.5)*.135*(1-.10*(1-v)),y=-.060+v*.120+(.022*Math.pow(Math.abs(u-.5)*2,4))*(1-v);return [x,y,.016-.045*(u-.5)**2+.006*v];},color:(u,v)=>mix3(hex(BLUE),hex('#b9c8dc'),v>.9?.6:(Math.abs(u-.5)>.42||v<.1)?.35:0),edge:'#b9c8dc',mat:MAT.felt,bone:skb});
    [[-.030,.10,.06,'#c79be0'],[.004,.115,-.05,'#f0cf9a'],[.036,.108,-.28,'#eba6b8']].forEach(([x,h,r,c])=>{const S=T.then(xf([x,.045,.004],[0,0,r]));B.tube({name:'pocket',at:S,path:[[0,-.03,0],[0,h*.45,0]],r:.0068,seg:2,sides:7,color:WOOD,mat:MAT.wood,bone:skb0(skb,T)});B.tube({name:'pocket',at:S,path:[[0,h*.45,0],[0,h*.66,0]],r:.0082,seg:2,sides:7,color:'#d9d2c4',mat:MAT.gold,bone:skb0(skb,T)});B.tube({name:'pocket',at:S,path:[[0,h*.66,0],[0,h*.85,0],[0,h*1.05,0]],r:t=>.0085+.006*Math.sin(PI*Math.min(1,t*1.1)*.8)-.009*t*t,seg:5,sides:8,color:t=>t>.5?hex(c):hex('#eac98e'),mat:MAT.hair,bone:skb0(skb,T)});});
    B.grid({name:'cloth',at:T.then(xf([-.088,.040,.012],[0,-.25,.10])),nu:9,nv:10,thick:.007,fn:(u,v)=>{const w=.034+.026*v;return [(u-.5)*2*w-.020*v,.020*Math.sin(v*PI*.5)*(v<.1?v*10:1)-.150*v+(v>.92?.012*Math.sin(u*9):0),.018*Math.sin(Math.min(1,v*4)*PI*.5)+.010*Math.sin(u*11+v*2)*(.3+v)];},flip:true,color:(u,v)=>{const k=Math.sin(u*5+v*6)*Math.sin(v*8-u*3);return mix3(mix3(hex('#dcb2dc'),hex('#c08fcf'),sstep(.1,.6,k)),hex('#f3d9c0'),sstep(.45,.9,-k));},mat:MAT.linen,bone:skb});}

  // 腕: ふくらんだ袖、フリル、丸い手
  for(const s of [1,-1]){const L=s>0?'L':'R',m=(p)=>[s*p[0],p[1],p[2]],a=m([.150,.655,0]),b=m([.255,.550,.01]),c=m([.345,.450,.025]),d=norm(V.sub(c,b)),up='arm'+L,lo='fore'+L,ha='hand'+L,A=basisAlong(b,d);
    B.sdf({name:'sleeve',h:.0245,kappa:.035,prims:[ell(m([.140,.660,0]),[.078,.072,.076],[['chest',.45],[up,.55]],{k:0}),cap(a,b,.074,.090,up,{k:.04}),ell(V.add(b,d,.03),[.092,.088,.090],lo,{k:.05}),cap(V.add(b,d,.05),V.add(b,d,.085),.080,.056,lo,{k:.03})],mat:[.95,0,.6,.4],color:(x,y,z)=>{const q=(x*s-.15)*.7-(y-.655)*.7;return mix3(hex('#fdf3e2'),hex('#dcc09c'),.45*Math.pow(.5+.5*Math.sin(Math.atan2(z,(x*s-.25)+(y-.55))*9),4)*sstep(.10,.20,q));}});
    B.grid({name:'frill',at:A,closed:true,nu:27,nv:2,thick:.006,fn:(u,v)=>{const t=u*2*PI,r=.058+.034*v+.007*v*Math.sin(t*9);return [Math.sin(t)*r,.092+.036*v,Math.cos(t)*r];},color:(u,v)=>mix3(hex('#fff6e6'),hex('#dfc6a4'),.5*Math.pow(.5+.5*Math.cos(u*2*PI*9),2)),mat:MAT.linen,bone:lo});
    const hp=V.add(c,d,.030);B.sdf({name:'hand',h:.0185,prims:[cap(V.add(c,d,-.055),c,.046,.052,ha,{k:0}),ell(hp,[.058,.056,.058],ha,{k:.03}),...[-1,0,1].map(i=>ell(V.add(V.add(hp,d,.034),[0,0,i*.030]),[.026,.026,.023],ha,{k:.010})),ell(V.add(hp,[-s*.042,.0,.036]),[.022,.026,.022],ha,{k:.012})],col:'#fdf2e4',mat:MAT.fur,fur:.010});}

  // 筆（propR）: 原点は握り、+yへ穂先
  {const b='propR';B.lathe({name:'brush',smooth:true,seg:12,profile:[[0,-.135],[.007,-.13],[.0115,-.08],[.0135,0],[.011,.08],[.0125,.10]],color:t=>mix3(hex('#7d4630'),hex('#a8653f'),t),mat:[.4,0,.05,0],bone:b});B.lathe({name:'brush',smooth:true,seg:12,profile:[[.0135,.098],[.0165,.104],[.0150,.125],[.0168,.13],[.0168,.152],[.019,.160]],color:'#cfc6ba',mat:MAT.gold,bone:b});
    B.tube({name:'brush',path:[[0,.155,0],[-.002,.195,0],[-.010,.235,0],[-.034,.268,0]],r:t=>.017+.017*Math.sin(PI*Math.min(1,t*1.15))-.024*t*t*t,seg:12,sides:12,color:(t,a)=>t>.50+.07*Math.sin(a*2*PI*5)?mix3(hex(LAV),hex('#9d7fd0'),.4*Math.sin(a*40)**2):mix3(hex('#f1d49c'),hex('#c99f5e'),.5*Math.sin(a*2*PI*8)**2),mat:MAT.hair,bone:b});
    drop(xf([-.052,.215,0],[0,0,0]),1.0,b);}
  // パレット（propL）: 表が+z
  {const b='propL',R=(a)=>{const bite=Math.exp(-(((a+2.55+PI*3)%(2*PI)-PI)**2)/.050);return [.190*Math.cos(a)*(1-.10*Math.sin(a))*(1-.42*bite),.142*Math.sin(a)*(1-.42*bite)];};
    B.grid({name:'palette',nu:44,nv:3,closed:true,thick:.014,rect:'pal',fn:(u,v)=>{const [x,y]=R(u*2*PI),k=1-v*.999;return [x*k,y*k,.0];},flip:false,uv:(u,v,p)=>[p[0]/.42+.5,p[1]/.32+.5],color:WOOD,edge:'#7d4a2c',lining:'#8d5633',mat:MAT.wood,bone:b});
    for(const [x,y,r,c,c2] of [[-.070,.055,.036,'#f0a0bd','#dc7fa6'],[.030,.078,.042,'#a493ea','#7f6cd2'],[.090,.012,.038,'#93d3c4','#6db7a9'],[.030,-.066,.038,'#f8dc6c','#e6bd3e']])B.grid({name:'palette',nu:18,nv:5,closed:true,fn:(u,v)=>{const a=u*2*PI,q=r*(1+.07*Math.sin(a*5+x*90)+.09*Math.sin(a*3+y*70)+.05*Math.sin(a*8+x*30))*(1-v*.999);return [x+Math.cos(a)*q*1.1,y+Math.sin(a)*q*.88,.002+.016*Math.pow(Math.sin(v*PI*.5),.6)];},color:(u,v)=>mix3(hex(c),hex(c2),.45*sstep(.55,0,v)),mat:MAT.paint,bone:b});}
  B.bakeAO([H,makeField([ell([0,.42,0],[.22,.25,.2],'x'),ell([0,.62,0],[.15,.12,.13],'x')])],{strength:.7,tint:[.62,.46,.42]});

  const spec={id:'ryumi',height:1.42,seed:37,skeleton:J,atlas:[2048,2048],rects:B.rects,paint:PAINT,foot:J.footL.pos,cheek:[.150,.850,.16,.055],cheekCol:'#ff8f96',breath:3.0,furContrast:.8,breathAmp:.014,earLoose:1.35,earK:[.45,.5,.5],kneeOut:.3,skirtFollow:.55,tailSway:.12,
    base:{hRx:-.340,hRy:.235,hRz:.130,hRa:.2,hRb:-.2,hRc:-2.55,eRx:-.8,eRy:-.7,eRz:-.2, hLx:.290,hLy:.055,hLz:.185,hLa:-.2,hLb:.3,hLc:1.35,eLx:.8,eLy:-.7,eLz:-.3,
      pRx:-.360,pRy:.305,pRz:.150,pRa:.12,pRb:.10,pRc:.52, pLx:.430,pLy:.115,pLz:.205,pLa:-.22,pLb:.10,pLc:.24,mo:0.97,mc:.5,na:-.06,nc:.04},
    walk:{v0:1.15,f0:1.75,stride:.30,duty:.42,dutyFast:.06,lift:.075,sink:-.004,bob:.030,air:.012,sway:.012,roll:.045,twist:.09,arm:.035,armL:.6,armR:.6,lean:.03,narrow:.8,offset:.40,toe:.45,heel:.12},
    sit:{seat:.20,y:-.095,z:-.02,fz:.235,fy:.085,toe:.45,lean:-.05,skirt:.34,spread:1.0},
    moods:{joy:{hRy:.05,hLy:.05,mo:.4},anger:{earLa:.7,earRa:.9},sad:{hRy:-.12,hRx:.06,pRy:-.12,pRx:.06,hLy:-.05,pLy:-.05,earRa:.9,earRc:.35},think:{hRx:.13,hRy:-.05,hRz:.09,pRx:.13,pRy:-.05,pRz:.09,pRc:-.30},surprise:{earRa:-.3,earRc:-.12,hRy:.03}},
    idle(o,t,{C,pulse}){o[C.pRc]+=Math.sin(t*1.3)*.07;const y=Math.sin(t*1.3)*.012;o[C.hRy]+=y;o[C.pRy]+=y;const p=pulse(t%7,3,3.4,5,5.5);o[C.nc]+=.10*p;o[C.earLc]-=.12*p;o[C.earRa]-=.16*pulse(t%5.3,2,2.08,2.12,2.3);},
    walkPose(o,p,k,{C}){const b=Math.abs(Math.sin(p));o[C.earLa]+=.08*k;o[C.pRc]+=.12*k*Math.sin(p);o[C.hy]+=.012*k*b;},
    talk(o,t,{C}){const a=Math.sin(t*2.1);o[C.hRy]+=.04*a;o[C.pRy]+=.04*a;o[C.hRx]+=.05*Math.sin(t*1.3);o[C.pRx]+=.05*Math.sin(t*1.3);o[C.pRc]+=.20*a;o[C.hy]+=.008*Math.abs(a);},
    // 職業: 目の前の空気に絵を描き、ときどきパレットで絵具をつける
    work(o,t,{C,pulse}){const u=t%7,p=pulse(u,.2,.8,5.0,5.5),d=pulse(u,5.1,5.6,6.2,6.8),x=(.20+.085*Math.sin(u*3.6))*p+.60*d,y=(-.045+.075*Math.sin(u*5.3+.6))*p-.17*d,z=(.20+.03*Math.cos(u*3.6))*p+.17*d;for(const k of ['hR','pR']){o[C[k+'x']]+=x*(k==='hR'?1:.985);o[C[k+'y']]+=y;o[C[k+'z']]+=z;}
      o[C.pRa]+=.95*p+.45*d;o[C.pRc]+=(-.45+.28*Math.sin(u*3.6))*p-2.0*d;o[C.hRa]+=.5*p;o[C.pLx]-=.05;o[C.hLx]-=.05;o[C.nb]+=.16*Math.sin(u*3.6)*p+.40*d-.10*p;o[C.na]+=.06*p+.22*d;o[C.nc]+=.10*Math.sin(u*1.8)*p;o[C.mo]*=1-.65*p;o[C.hy]+=.010*Math.abs(Math.sin(u*3.6))*p;o[C.ca]+=.05*p;},
  };
  return {spec,builder:B};
}
const skb0=(f,T)=>{const p=T([0,-.02,0]),w=f(p[0],p[1],p[2]);return ()=>w;};
const basisAlong=(p,d)=>onto(p,d,[0,0,1]).then(xf([0,0,0],[PI/2,0,0]));

const PAINT={
  skirt(g,w,h){ // u=.5が正面。右寄りに灯台の景色
    const r=rng(8);g.strokeStyle='rgba(235,242,250,.20)';g.lineWidth=2;for(let i=0;i<900;i++){const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*5,y+8+r()*16);g.stroke();}
    stitch(g,[[0,h*.935],[w,h*.935]],{w:5,color:'#e8d3a0',dash:[17,10]});stitch(g,[[0,h*.895],[w,h*.895]],{w:3,color:'#c9d6e6',dash:[12,9]});stitch(g,[[0,h*.06],[w,h*.06]],{w:4,color:'#e8d3a0',dash:[13,9]});
    lightScene(g,w*.515,h*.16,w*.215,h*.74);
    const bl=(x,y,s,col)=>{g.fillStyle=col;for(let i=0;i<5;i++){g.beginPath();g.ellipse(x+(r()-.5)*s*2,y+(r()-.5)*s*2,s*(.3+r()*.7),s*(.3+r()*.5),r()*3,0,7);g.fill();}};for(const [x,y,s,c2] of [[.30,.5,9,'#e9c8dd'],[.86,.6,8,'#f3df9d'],[.10,.4,9,'#b9dfd3'],[.20,.72,7,'#cdb6ea']])bl(w*x,h*y,s,c2);},
  head(g,w,h){const P=(a,y)=>[(a/3.8+.5)*w,(1-(y-.74)/.40)*h];for(const s of [1,-1]){const q=(a,y)=>P(s*a,y);for(const [x0,y0,x1,y1,k,c] of [[.68,.850,.86,.888,1.1,LAV],[.72,.836,.98,.866,1.1,'#a98ad8'],[.78,.822,1.00,.836,.85,LAV],[.74,.842,.80,.815,.6,'#e6b4d6']])stroke(g,[q(x0,y0),q((x0+x1)/2-.03,(y0+y1)/2+.008),q(x1,y1)],h*.050*k,c,.95,(x1*90)|0);}},
  earU(g,w,h){dip(g,w,h,.31,3);},earF(g,w,h){dip(g,w,h,.27,9);},
  pal(g,w,h){const r=rng(2);for(let i=0;i<60;i++){const y=r()*h;g.strokeStyle=r()<.5?'rgba(94,52,28,.16)':'rgba(214,150,100,.18)';g.lineWidth=2+r()*6;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(w*.3,y+(r()-.5)*40,w*.7,y+(r()-.5)*40,w,y+(r()-.5)*30);g.stroke();}
    for(let i=0;i<16;i++){g.fillStyle=['#f0a0bd','#a493ea','#93d3c4','#f8dc6c'][i%4];g.globalAlpha=.7;g.beginPath();g.ellipse(w*(.2+r()*.6),h*(.2+r()*.6),4+r()*9,3+r()*6,r()*3,0,7);g.fill();}},
  bow(g,w,h){for(let i=0;i<9;i++){const x=(i+.5)*w/9;g.fillStyle='rgba(98,92,164,.55)';g.fillRect(x-w*.028,0,w*.056,h);g.fillStyle='rgba(240,205,214,.8)';g.fillRect(x+w*.034,0,w*.009,h);}for(let i=0;i<14;i++){const y=(i+.5)*h/14;g.fillStyle='rgba(98,92,164,.5)';g.fillRect(0,y-h*.018,w,h*.036);g.fillStyle='rgba(240,205,214,.8)';g.fillRect(0,y+h*.022,w,h*.006);}},
};
function dip(g,w,h,d,seed){const r=rng(seed);g.beginPath();g.moveTo(-9,-9);g.lineTo(-9,h*d);const n=12;for(let i=0;i<=n;i++){const x=w*i/n,y=h*(d+(i%2?.10+r()*.07:-.03-r()*.05)*(i===0||i===n?0:1));g.quadraticCurveTo(x-w/n*.55,y,x,y);}g.lineTo(w+9,-9);g.closePath();g.fillStyle='#b596e0';g.fill();g.save();g.clip();for(let i=0;i<150;i++){g.strokeStyle=r()<.5?'rgba(206,180,240,.6)':'rgba(140,108,200,.45)';g.lineWidth=2+r()*3;const x=r()*w,y=r()*h*.45;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*12,y+20+r()*40);g.stroke();}g.restore();
  for(let i=0;i<9;i++){g.fillStyle='rgba(181,150,224,.8)';g.beginPath();g.ellipse(r()*w,h*(d+.16+r()*.08),4+r()*6,8+r()*10,0,0,7);g.fill();}}
// 裾の刺繍: 雲、山、岩の島、灯台、波。布の青を空として残す
function lightScene(g,x0,y0,W,H){const r=rng(15),pick=a=>a[r()*a.length|0],b=(x,y,rx,ry,c,a=0,al=1)=>{g.globalAlpha=al;g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,a,0,7);g.fill();g.globalAlpha=1;};g.save();g.translate(x0,y0);
  for(const [cx,cy,k] of [[.24,.42,1],[.50,.26,.85],[.80,.44,.75]]){for(const [dx,dy,q] of [[-.10,.03,.055],[-.045,-.02,.075],[.02,-.045,.085],[.08,-.005,.065],[.13,.03,.045]])b(W*(cx+dx*k),H*(cy+dy*k),W*q*k,H*q*.95*k,'#f7ecdf');for(let i=0;i<34;i++)b(W*(cx+(r()-.5)*.24*k),H*(cy+(r()-.45)*.09*k),W*.026*k,H*.013*k,pick(['#fffdf6','#f3dfd4','#e3d3d6','#fff4e2']),-.15,.75);}
  for(let i=0;i<230;i++){const t=r(),x=t*1.0,m=Math.sin(PI*t);b(W*x,H*(.775+(r()-.45)*.13*m),W*.035,H*.0085,pick(['#4f8fb4','#6cb0c6','#3c78a4','#a5d5da','#e4f3ee','#5b9fc0']),(r()-.5)*.1,.9);}
  for(const [mx,mh,mw,c] of [[.44,.25,.10,'#5f8a6c'],[.54,.20,.09,'#7aa06c'],[.86,.15,.08,'#6d9668']]){g.fillStyle=c;g.beginPath();g.moveTo(W*(mx-mw),H*.70);g.quadraticCurveTo(W*(mx-mw*.3),H*(.70-mh),W*mx,H*(.70-mh));g.quadraticCurveTo(W*(mx+mw*.4),H*(.70-mh*.8),W*(mx+mw),H*.70);g.fill();}
  for(let i=0;i<260;i++){const t=r(),x=.30+t*.66,top=.13*Math.sin(PI*t)**.7,y=.745-r()*top;b(W*x,H*y,W*.020,H*.013,y>.70?pick(['#c98d66','#e2b58c','#a8704e','#d59f78']):pick(['#7fa35a','#a7bd66','#5d874c','#c4b45c','#e2955a']),r()*3,.95);}
  const x=W*.70,y=H*.13,T=H*.52,p=(v,d)=>{g.fillStyle=d;g.beginPath();v.forEach(([a,c],i)=>i?g.lineTo(x+W*a,y+T*c):g.moveTo(x+W*a,y+T*c));g.fill();};p([[-.030,.14],[.030,.14],[.047,1],[-.047,1]],'#fdf6ea');p([[.006,.14],[.030,.14],[.047,1],[.012,1]],'#e3cfc0');p([[-.034,.34],[.034,.34],[.037,.43],[-.037,.43]],'#e0644c');p([[-.041,.66],[.041,.66],[.043,.74],[-.043,.74]],'#e0644c');p([[-.040,.12],[.040,.12],[.040,.155],[-.040,.155]],'#8d5a48');p([[-.022,.03],[.022,.03],[.022,.12],[-.022,.12]],'#ffe08a');p([[-.034,.035],[0,-.06],[.034,.035]],'#e0644c');
  for(let i=0;i<46;i++)b(W*(.28+r()*.70),H*(.755+r()*.02),W*.018,H*.005,'#fffaf0',0,.9);
  g.globalAlpha=.35;g.strokeStyle='#fff6e2';g.lineWidth=1.5;for(let i=0;i<160;i++){const a=W*r(),c=H*(.60+r()*.25);g.beginPath();g.moveTo(a,c);g.lineTo(a+5,c+(r()-.5)*4);g.stroke();}g.restore();}
