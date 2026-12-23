// 刺繍・筆の模様・小さな風景をキャンバスに描く道具。キャンバスがない環境では何もしない。
export const defaultCanvas=()=>{if(typeof document==='undefined'||!document.createElement)return null;try{return document.createElement('canvas');}catch{return null;}};
export function makeAtlas(spec,make=defaultCanvas){
  if(!spec.paint)return null;const c=make?.();const g=c?.getContext?.('2d');if(!g)return null;
  c.width=spec.atlas[0];c.height=spec.atlas[1];
  for(const n in spec.paint){const r=spec.rects[n],x=r[0]*c.width,y=r[1]*c.height,w=r[2]*c.width,h=r[3]*c.height;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);g.lineCap='round';g.lineJoin='round';spec.paint[n](g,w,h);g.restore();}
  return c;
}
export const rng=(s)=>()=>((s=Math.imul(s^(s>>>15),2246822519)+0x9e3779b9|0)>>>0)/4294967296;
// 縫い目: 点列に沿った破線
export function stitch(g,pts,{color='#c9a14a',w=4,dash=[13,9]}={}){g.save();g.setLineDash(dash);g.strokeStyle='rgba(20,12,10,.35)';g.lineWidth=w*1.5;line(g,pts,1.5,2);g.strokeStyle=color;g.lineWidth=w;line(g,pts);g.restore();}
export function line(g,pts,dx=0,dy=0){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x+dx,y+dy):g.moveTo(x+dx,y+dy));g.stroke();}
export function leaf(g,x,y,a,l,wd=.36,{fill='#d6a94e',edge='#8a5a20'}={}){g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.45,-l*wd,l,0);g.quadraticCurveTo(l*.45,l*wd,0,0);g.fillStyle=fill;g.fill();g.strokeStyle=edge;g.lineWidth=Math.max(1,l*.05);g.stroke();
  g.strokeStyle='rgba(255,226,150,.8)';g.lineWidth=Math.max(1,l*.045);for(let i=1;i<5;i++){g.beginPath();g.moveTo(l*i*.18,0);g.lineTo(l*(i*.18+.1),-l*wd*.42);g.stroke();}g.beginPath();g.moveTo(0,0);g.lineTo(l*.95,0);g.strokeStyle=edge;g.stroke();g.restore();}
// 茎に葉が互い違いにつく枝
export function sprig(g,pts,{l=30,n=8,w=4,fill='#d6a94e',edge='#8a5a20',tip=true,grow=.35}={}){g.strokeStyle=edge;g.lineWidth=w*1.5;curve(g,pts,1,2);g.strokeStyle=fill;g.lineWidth=w;curve(g,pts);
  for(let i=1;i<=n;i++){const t=i/(n+.6),[x,y,a]=at(pts,t),s=i%2?1:-1,k=l*(1-grow*t);leaf(g,x,y,a+s*.85,k,.36,{fill,edge});}
  if(tip){const [x,y,a]=at(pts,1);leaf(g,x,y,a,l*(1-grow*.6),.32,{fill,edge});}}
const cr=(p,t)=>{const n=p.length-1,f=Math.min(t,.9999)*n,i=f|0,u=f-i,a=p[Math.max(i-1,0)],b=p[i],c=p[i+1],d=p[Math.min(i+2,n)];return [0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*u+(2*a[j]-5*b[j]+4*c[j]-d[j])*u*u+(3*b[j]-a[j]-3*c[j]+d[j])*u*u*u));};
export const at=(p,t)=>{const a=cr(p,Math.max(0,t-.01)),b=cr(p,Math.min(1,t+.01)),c=cr(p,t);return [c[0],c[1],Math.atan2(b[1]-a[1],b[0]-a[0])];};
export function curve(g,p,dx=0,dy=0){g.beginPath();for(let i=0;i<=40;i++){const [x,y]=cr(p,i/40);i?g.lineTo(x+dx,y+dy):g.moveTo(x+dx,y+dy);}g.stroke();}
// 毛足のある筆あと
export function stroke(g,pts,w,color,a=.9,seed=3){const r=rng(seed),n=Math.max(6,w/1.6|0);g.save();g.strokeStyle=color;for(let k=0;k<n;k++){const o=(k/(n-1)-.5)*w;g.globalAlpha=a*(.55+r()*.45);g.lineWidth=w/n*2.1;const s=r()*.07,e=1-r()*.12;g.beginPath();for(let i=0;i<=24;i++){const t=s+(e-s)*i/24,[x,y,an]=at(pts,t),q=o*Math.max(0,Math.sin(Math.PI*(.12+t*.8)))**.5;const X=x-Math.sin(an)*q,Y=y+Math.cos(an)*q;i?g.lineTo(X,Y):g.moveTo(X,Y);}g.stroke();}g.restore();}
// オリジナルの海辺の小景（特定の作品の写しではない）
export function seascape(g,w,h,{lighthouse=false,seed=5,sky=['#7fb0d6','#cfe2ea','#f3e6cf']}={}){
  const r=rng(seed),b=(x,y,l,ww,c,a=0,al=.75)=>{g.save();g.globalAlpha=al;g.translate(x,y);g.rotate(a);g.fillStyle=c;g.beginPath();g.ellipse(0,0,l,ww,0,0,7);g.fill();g.restore();},pick=(a)=>a[r()*a.length|0];
  const s=g.createLinearGradient(0,0,0,h*.62);s.addColorStop(0,sky[0]);s.addColorStop(.6,sky[1]);s.addColorStop(1,sky[2]);g.fillStyle=s;g.fillRect(0,0,w,h);
  for(let i=0;i<260;i++)b(r()*w,r()*h*.55,w*.03,h*.008,pick(['#8fbcdc','#a9cde2','#79a9cf','#dbe9ec']),-.1,.3);
  for(const [cx,cy,k] of [[.24,.24,1],[.5,.15,.7],[.16,.40,.6],[.72,.3,.55]])for(let i=0;i<46;i++){const a=r()*7,q=r();b(w*(cx+Math.cos(a)*.13*k*q),h*(cy+Math.sin(a)*.07*k*q-(1-q)*.03),w*.032*k,h*.03*k,pick(['#fffaf0','#fdf1e0','#f4e3d2','#e8d5d0']),0,.5);}
  const sea=h*.6;g.fillStyle='#3f86ad';g.fillRect(0,sea,w,h-sea);for(let i=0;i<520;i++){const t=r();b(r()*w,sea+t*(h-sea),w*(.012+.03*t),h*.007,pick(['#2f6f9c','#4e9cbc','#76bcca','#bfe0de','#2a5f8a','#5fa9c4']),0,.6);}
  const land=(x0,x1,top)=>{for(let i=0;i<420;i++){const t=r(),x=x0+(x1-x0)*t,m=Math.sin(Math.PI*Math.min(1,t*1.15))**.7,y=h*.76-r()*h*top*m;b(x,y,w*.022,h*.022,y>h*.66?pick(['#c98f66','#b5754f','#dcae84','#9a6448']):pick(['#6f9350','#8fae5c','#587a45','#a9bb6a']),r()*3,.85);}for(let i=0;i<60;i++)b(x0+(x1-x0)*r(),h*(.755+r()*.02),w*.02,h*.006,'#f7f4ea',0,.7);};
  land(w*.36,w*1.02,.3);
  if(lighthouse){const x=w*.72,y=h*.16,H=h*.42;g.fillStyle='#fbf3e6';g.beginPath();g.moveTo(x-w*.026,y+h*.06);g.lineTo(x+w*.026,y+h*.06);g.lineTo(x+w*.042,y+H);g.lineTo(x-w*.042,y+H);g.fill();g.fillStyle='rgba(150,120,110,.3)';g.fillRect(x+w*.006,y+h*.07,w*.022,H-h*.07);g.fillStyle='#d5533f';g.fillRect(x-w*.034,y+h*.045,w*.068,h*.025);g.fillRect(x-w*.03,y+h*.17,w*.06,h*.03);g.beginPath();g.moveTo(x-w*.032,y+h*.004);g.lineTo(x,y-h*.05);g.lineTo(x+w*.032,y+h*.004);g.fill();g.fillStyle='#ffe28a';g.fillRect(x-w*.02,y+h*.005,w*.04,h*.04);}
  else{for(const [x,y,k] of [[.62,.44,1],[.76,.36,1.15],[.7,.5,.8],[.86,.47,.9]]){const W=w*.1*k,H=h*.1*k;g.fillStyle='#fbeedd';g.fillRect(w*x,h*y,W,H);g.fillStyle='#e8cdb4';g.fillRect(w*x+W*.6,h*y,W*.4,H);g.fillStyle='#d9714b';g.beginPath();g.moveTo(w*x-W*.12,h*y);g.lineTo(w*x+W*.5,h*y-H*.42);g.lineTo(w*x+W*1.12,h*y);g.fill();g.fillStyle='#7a5a50';for(let i=0;i<3;i++)g.fillRect(w*x+W*(.12+i*.28),h*y+H*.35,W*.11,H*.3);}
    for(const [x,y,k] of [[.58,.42,1],[.74,.33,1.2],[.87,.36,1.25],[.92,.42,1]]){g.fillStyle='#3f6340';g.beginPath();g.ellipse(w*x,h*y,w*.014*k,h*.12*k,0,0,7);g.fill();g.fillStyle='rgba(130,160,90,.6)';g.beginPath();g.ellipse(w*x-w*.004,h*y,w*.005*k,h*.1*k,0,0,7);g.fill();}}
  g.fillStyle='#fffaf0';g.beginPath();g.moveTo(w*.2,h*.57);g.lineTo(w*.2,h*.64);g.lineTo(w*.235,h*.64);g.fill();
  for(let i=0;i<300;i++)b(r()*w,r()*h,w*.018,h*.004,'#fff3da',-.2,.10);
}
