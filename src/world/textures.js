// 手触りの下地を、その場で描く。外部画像は使わない。明るい灰色で描いて頂点の色と掛け合わせる。
import * as THREE from 'three';
import {rng} from './terrain.js';
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g,w,h); return c; }
export function tex(c, {repeat=true, srgb=true, aniso=8} = {}) { const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
const gray = (v,a=1) => `rgba(${v|0},${v|0},${(v*.985)|0},${a})`;
// 端がつながるように、はみ出した分を反対側にも描く
function wrap(g,w,h,x,y,r,fn) { for (const ox of x<r?[0,w]:x>w-r?[0,-w]:[0]) for (const oy of y<r?[0,h]:y>h-r?[0,-h]:[0]) { g.save(); g.translate(x+ox,y+oy); fn(); g.restore(); } }
function blotch(g,w,h,r,n,lo,hi,a,size) { for (let i=0;i<n;i++) { const x=r()*w,y=r()*h,s=size*(.4+r()),v=lo+r()*(hi-lo); wrap(g,w,h,x,y,s,()=>{const q=g.createRadialGradient(0,0,0,0,0,s);q.addColorStop(0,gray(v,a));q.addColorStop(1,gray(v,0));g.fillStyle=q;g.fillRect(-s,-s,s*2,s*2);}); } }

export function makeTextures() {
  const S = 512, out = {};
  out.felt = tex(canvas(S,S,(g,w,h)=>{ const r=rng(1); g.fillStyle=gray(228);g.fillRect(0,0,w,h); blotch(g,w,h,r,90,205,250,.3,70);
    for(let i=0;i<9000;i++){const x=r()*w,y=r()*h,l=5+r()*13,a=r()*6.28,v=r()>.5?252:192;wrap(g,w,h,x,y,18,()=>{g.rotate(a);g.strokeStyle=gray(v,.2+r()*.16);g.lineWidth=.8+r()*.7;g.beginPath();g.moveTo(-l/2,0);g.quadraticCurveTo(0,(r()-.5)*8,l/2,0);g.stroke();});} }));
  out.cloth = tex(canvas(256,256,(g,w,h)=>{ const r=rng(2); g.fillStyle=gray(222);g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4){const o=((x+y)/4)%2;g.fillStyle=gray(o?250:204,.55+r()*.3);g.fillRect(x+.4,y+.4,o?3.4:3,o?2.4:3.4);} blotch(g,w,h,r,16,200,255,.2,60); }));
  out.plaster = tex(canvas(S,S,(g,w,h)=>{ const r=rng(3); g.fillStyle=gray(236);g.fillRect(0,0,w,h); blotch(g,w,h,r,60,196,255,.26,90); blotch(g,w,h,r,40,190,215,.16,26);
    for(let i=0;i<520;i++){const x=r()*w,y=r()*h,a=r()*6.28,l=20+r()*46;wrap(g,w,h,x,y,60,()=>{g.rotate(a);g.strokeStyle=gray(r()>.45?255:205,.15);g.lineWidth=5+r()*11;g.lineCap='round';g.beginPath();g.moveTo(-l/2,0);g.quadraticCurveTo(0,12*(r()-.5),l/2,0);g.stroke();});}
    for(let i=0;i<1800;i++){g.fillStyle=gray(r()>.5?255:180,.25);g.fillRect(r()*w,r()*h,1.5,1.5);} }));
  out.wood = tex(canvas(S,S,(g,w,h)=>{ const r=rng(4); g.fillStyle=gray(222);g.fillRect(0,0,w,h);
    for(let i=0;i<240;i++){const y=r()*h,v=r(),amp=1.5+r()*4;g.strokeStyle=gray(v>.5?250:158,.16+r()*.22);g.lineWidth=.8+r()*3.4;for(const oy of[-h,0,h]){g.beginPath();for(let x=0;x<=w;x+=16){const yy=y+oy+Math.sin(x/w*6.283+i)*amp+Math.sin(x/w*12.566+i*2)*amp*.4;x?g.lineTo(x,yy):g.moveTo(x,yy);}g.stroke();}}
    for(let i=0;i<7;i++){const x=40+r()*430,y=40+r()*430;for(let k=6;k>0;k--){g.strokeStyle=gray(140,.2);g.lineWidth=1.4;g.beginPath();g.ellipse(x,y,k*4.2,k*1.7,0,0,6.3);g.stroke();}} }));
  out.stone = tex(canvas(S,S,(g,w,h)=>{ const r=rng(5); g.fillStyle=gray(222);g.fillRect(0,0,w,h); blotch(g,w,h,r,130,165,255,.24,50);
    for(let i=0;i<5200;i++){const s=.6+r()*2;g.fillStyle=gray(r()>.5?255:140,.16+r()*.18);g.beginPath();g.arc(r()*w,r()*h,s,0,6.3);g.fill();} }));
  out.marble = tex(canvas(S,S,(g,w,h)=>{ const r=rng(6); g.fillStyle=gray(242);g.fillRect(0,0,w,h); blotch(g,w,h,r,40,205,255,.3,90);
    for(let i=0;i<15;i++){let x=r()*w,y=r()*h,a=.6+r()*.5;g.strokeStyle=gray(158+r()*40,.3);g.lineWidth=.7+r()*2;g.beginPath();g.moveTo(x,y);for(let k=0;k<22;k++){a+=(r()-.5)*.7;x+=Math.cos(a)*14;y+=Math.sin(a)*14;g.lineTo(x,y);}g.stroke();} }));
  // 地面の刺繍：短い糸目を少しずつ向きを変えて並べる
  out.stitch = tex(canvas(1024,1024,(g,w,h)=>{ const r=rng(7); g.fillStyle=gray(214);g.fillRect(0,0,w,h); blotch(g,w,h,r,120,190,240,.3,110);
    for(let i=0;i<26000;i++){const x=r()*w,y=r()*h,a=Math.sin(x/w*6.283)*.6+Math.cos(y/h*6.283)*.6+1.25+(r()-.5)*.5,l=7+r()*10,v=r();
      wrap(g,w,h,x,y,18,()=>{g.rotate(a);g.lineCap='round';g.strokeStyle=gray(v>.62?255:v>.3?224:170,.34);g.lineWidth=1.5+r()*1.3;g.beginPath();g.moveTo(-l/2,0);g.lineTo(l/2,0);g.stroke();});} }));
  return out;
}

export const FONT = '"Hiragino Maru Gothic ProN","Hiragino Maru Gothic Pro","Yu Gothic","Meiryo",sans-serif';
/** 刺繍の飾り枠。糸目の点線と葉っぱ */
export function stitchBorder(g,w,h,m,color,lw=3) { g.save(); g.strokeStyle=color; g.lineWidth=lw; g.setLineDash([lw*3.2,lw*2]); g.lineCap='round'; g.beginPath(); g.roundRect(m,m,w-2*m,h-2*m,m*.9); g.stroke(); g.restore(); }
export function sprig(g,x,y,s,a,color,leaves=5) { g.save(); g.translate(x,y); g.rotate(a); g.strokeStyle=g.fillStyle=color; g.lineWidth=Math.max(1.4,s*.045); g.lineCap='round'; g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(s*.5,-s*.14,s,0); g.stroke();
  for (let i=1;i<=leaves;i++) { const t=i/(leaves+.4),px=t*s,py=-s*.28*t*(1-t); for (const d of [-1,1]) { g.save(); g.translate(px,py); g.rotate(d*.85); g.beginPath(); g.ellipse(s*.12,0,s*.12*(1.15-t*.45),s*.048,0,0,6.3); g.fill(); g.restore(); } }
  g.beginPath(); g.arc(s*1.03,0,s*.05,0,6.3); g.fill(); g.restore(); }
export function signTexture(lines, {w=512,h=192,bg='#f3e6cb',ink='#4b3527',edge='#b8893b',font=64,sub=null}={}) {
  return tex(canvas(w,h,(g)=>{ const r=rng(lines.length*31+w); g.fillStyle=bg;g.fillRect(0,0,w,h); for(let i=0;i<60;i++){g.strokeStyle=`rgba(120,80,40,${.03+r()*.05})`;g.lineWidth=1+r()*3;const y=r()*h;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(w*.3,y+6*(r()-.5),w*.6,y+8*(r()-.5),w,y);g.stroke();}
    stitchBorder(g,w,h,16,edge,4); g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'; const L=lines.length;
    lines.forEach((s,i)=>{let f=font;g.font=`600 ${f}px ${FONT}`;while(g.measureText(s).width>w-84&&f>16){f-=2;g.font=`600 ${f}px ${FONT}`;}g.fillText(s,w/2,h/2+(i-(L-1)/2)*font*1.2-(sub?font*.28:0));});
    if(sub){g.font=`500 ${font*.42}px ${FONT}`;g.fillStyle=edge;g.fillText(sub,w/2,h/2+font*.62);} }), {repeat:false});
}
