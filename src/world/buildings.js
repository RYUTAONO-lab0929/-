// 美術館の外観と、わが家。手塗りの漆喰、丸い瓦、つた。
import * as THREE from 'three';
import {Kit, mat4, rbox, cyl, ball, lathe, tube, extrude, lumpy} from './kit.js';
import {P, Y, flowerPot, signPlate, signAtlas} from './harbour.js';
import {felt} from './shading.js';
const mul=(a,b)=>new THREE.Matrix4().multiplyMatrices(a,b);
export function archShape(w,h) { const s=new THREE.Shape(), r=w/2; s.moveTo(-r,0);s.lineTo(-r,h-r);s.absarc(0,h-r,r,Math.PI,0,true);s.lineTo(r,0);s.closePath(); return s; }
// 下が開いたコの字。内側と外側の弧を続けて1本の輪郭にする
export function archRing(w,h,t) { const s=new THREE.Shape(), r=w/2, R=r+t, y=h-r; s.moveTo(-R,0);s.lineTo(-R,y);s.absarc(0,y,R,Math.PI,0,true);s.lineTo(R,0);s.lineTo(r,0);s.lineTo(r,y);s.absarc(0,y,r,0,Math.PI,false);s.lineTo(-r,0);s.closePath(); return s; }
/** 丸い瓦を1枚ずつ葺く。斜面は z0(軒)→z1(棟) */
export function roofSlope(k, tk, base, W, run, rise, color, r, {th=.36, tw=.34}={}) { const L=Math.hypot(run,rise), a=Math.atan2(rise,run), rows=Math.round(L/th), cols=Math.round(W/tw), s=new THREE.Shape(), w=W/cols; s.moveTo(-w*.48,0);s.lineTo(-w*.48,-th*.84);s.absarc(0,-th*.84,w*.48,Math.PI,Math.PI*2,false);s.lineTo(w*.48,0); const g=new THREE.ExtrudeGeometry(s,{depth:.05,bevelEnabled:true,bevelThickness:.014,bevelSize:.014,bevelOffset:-.014,bevelSegments:1,curveSegments:3}); g.rotateX(-Math.PI/2);
  k.add(rbox(W+.1,.12,L+.06,.04),'wood','#8a6048',mul(base,mat4(0,rise/2-.05,-run/2,a)));
  for(let j=0;j<rows;j++) for(let i=0;i<cols+(j%2);i++){ const x=-W/2+w*(i+(j%2?0:.5)); if(Math.abs(x)>W/2+.02) continue; const u=(j+1)/rows*L, tint=new THREE.Color(color).offsetHSL((r()-.5)*.025,(r()-.5)*.08,(r()-.5)*.09); tk.add(g,'plaster',tint,mul(base,mat4(x,Math.sin(a)*u+.03,-Math.cos(a)*u,a+.05,0,(r()-.5)*.03)),{vary:.04,ao:0}); } }
export function windowAt(k, m, w, h, {shutter=null, box=null, frame=P.cream, lit=1, fl=null, colors=null}={}) { k.add(new THREE.ShapeGeometry(archShape(w,h),10),'glass',lit?'#a9c6c8':'#8fb0b4',mul(m,mat4(0,0,.03)),{ao:.1}); k.add(extrude(archRing(w,h,.09),.14,.025,10),'plaster',frame,mul(m,mat4(0,0,.06))); k.add(rbox(.045,h-.06,.06,.012),'wood',frame,mul(m,mat4(0,h/2,.05))); for(const y of [.33,.66]) k.add(rbox(w,.04,.05,.012),'wood',frame,mul(m,mat4(0,h*y,.05))); k.add(rbox(w+.34,.1,.26,.03),'stone',P.stone,mul(m,mat4(0,-.05,.1)));
  if(shutter) for(const s of [-1,1]) { k.add(rbox(w*.48,h*.93,.06,.02),'wood',shutter,mul(m,mat4(s*(w*.76+.1),h*.47,.05,0,s*-.12))); for(let i=0;i<7;i++) k.add(rbox(w*.36,.05,.05,.01),'wood',shutter,mul(m,mat4(s*(w*.76+.1),h*(.12+i*.115),.075,.5,s*-.12)),{vary:.12}); }
  if(box) { k.add(rbox(w+.2,.2,.24,.04),'wood',P.wood,mul(m,mat4(0,-.17,.24))); k.add(lumpy(new THREE.SphereGeometry(.5,14,8),.12,5,2),'leaf','#6b8f57',mul(m,mat4(0,-.05,.26,0,0,0,w*1.12,.28,.3)),{top:'#a7bb72',sway:.3}); const e=m.elements; for(let i=0;i<16;i++) fl.push({x:e[12]+(k.r()-.5)*w*1.1,y:e[13]-.17+k.r()*.06,z:e[14]+.2+k.r()*.14,color:colors[k.r()*colors.length|0],s:.72+k.r()*.35}); } }
export function ivy(k, pts, n, seed, fl) { const r=k.r, s=new THREE.Shape(); s.moveTo(0,-.09);s.quadraticCurveTo(.12,-.02,.07,.07);s.lineTo(0,.12);s.lineTo(-.07,.07);s.quadraticCurveTo(-.12,-.02,0,-.09); const g=new THREE.ShapeGeometry(s,3); for(const [x,y,z,rx,ry] of pts){ for(let i=0;i<n;i++){const a=r()*6.283,q=Math.sqrt(r()); k.add(g,'leaf',['#5f8551','#7c9f5e','#97b06c','#4f744a'][r()*4|0],mat4(x+Math.cos(a)*q*rx,y+Math.sin(a)*q*ry,z+.03+r()*.09,-.35+r()*.5,(r()-.5)*.9,(r()-.5)*2.2,.8+r()*.75),{ao:0,sway:.12,vary:.12}); if(fl&&i%16===0) k.add(lumpy(ball(.062,1),.03,9,i),'felt',i%32?'#ec9a88':'#fbe3cd',mat4(x+Math.cos(a)*q*rx,y+Math.sin(a)*q*ry,z+.14)); } } }

export function createBuildings(mats, flowers, lamps) {
  const g=new THREE.Group(), signs=new Kit(4), tk=new Kit(44);
  { // ---- 小さな美術館 ---- 幅10 奥行7.4
    const k=new Kit(41), r=k.r, x=60, zf=75, w=10, d=7.4, h=3.7;
    k.add(rbox(w-.1,h,d-.1,.12,3),'plaster',P.plaster,mat4(x,Y+h/2,zf-d/2),{ao:.26,vary:.05}); k.add(rbox(w+.16,.5,d+.16,.07,2),'stone','#c9b99f',mat4(x,Y+.2,zf-d/2)); 
    for(const s of [-1,1]) for(let i=0;i<8;i++) k.add(rbox(i%2?.34:.5,.36,.2,.05),'stone','#dccdb2',mat4(x+s*(w/2-(i%2?.12:.2)),Y+.62+i*.4,zf-.02),{vary:.1});
    k.add(rbox(w+.36,.2,.34,.06,2),'plaster',P.cream,mat4(x,Y+h-.02,zf)); k.add(rbox(w+.2,.09,.2,.03),'wood',P.gold,mat4(x,Y+h-.2,zf)); for(let i=0;i<27;i++) if(Math.abs(-4.9+i*.377)>1.95) k.add(rbox(.13,.16,.2,.03),'plaster',P.cream,mat4(x-4.9+i*.377,Y+h-.34,zf));
    roofSlope(k,tk,mat4(x,Y+h+.05,zf+.38),w+.7,d/2+.38,2.25,P.terra,r); roofSlope(k,tk,mat4(x,Y+h+.05,zf-d-.38,0,Math.PI),w+.7,d/2+.38,2.25,P.terra,r); k.add(cyl(.13,.13,w+.8,10),'plaster','#b96f57',mat4(x,Y+h+2.38,zf-d/2,0,0,1.571));
    for(const s of [-1,1]) k.add(extrude([[-d/2,0],[d/2,0],[0,2.15]],.3,.03),'plaster',P.plaster,mat4(x+s*(w/2-.18),Y+h-.02,zf-d/2,0,1.571));
    // 中央の張り出しと三角屋根
    k.add(rbox(3.5,h+.3,.5,.08,2),'plaster','#f6e9d1',mat4(x,Y+(h+.3)/2,zf-.02),{ao:.2}); k.add(extrude([[-1.95,0],[1.95,0],[0,1.35]],2.2,.05),'plaster','#f6e9d1',mat4(x,Y+h+.24,zf-.9)); for(const s of [-1,1]) k.add(rbox(2.55,.16,2.6,.05,2),'plaster','#c47860',mat4(x+s*1.02,Y+h+1.02,zf-.86,0,0,s*-.6055)); k.add(tube([[-2.05,.18,0],[0,1.6,0],[2.05,.18,0]].map(p=>[x+p[0],Y+h+.18+p[1],zf+.44]),.001,4,3),'plaster',P.cream); k.add(rbox(3.95,.17,.42,.05,2),'plaster',P.cream,mat4(x,Y+h+.24,zf+.12));
    k.add(new THREE.TorusGeometry(.3,.07,8,24),'metal',P.gold,mat4(x,Y+h+.76,zf+.22)); k.add(new THREE.CircleGeometry(.29,20),'glass','#a9c6c8',mat4(x,Y+h+.76,zf+.215)); for(let i=0;i<2;i++) k.add(rbox(.56,.035,.04,.01),'wood',P.cream,mat4(x,Y+h+.76,zf+.23,0,0,i*1.571));
    // 扉
    const D=mat4(x,Y+.12,zf+.24); k.add(extrude(archRing(1.36,2.35,.2),.26,.05,12),'stone','#dfd0b5',mul(D,mat4(0,0,.03))); k.add(extrude(archShape(1.34,2.33),.08,.02,12),'wood',P.forest,mul(D,mat4(0,0,-.02))); for(const s of [-1,1]) { k.add(rbox(.5,.75,.05,.03,2),'wood','#4f7059',mul(D,mat4(s*.33,.5,.03))); k.add(rbox(.4,.66,.03,.02),'glass','#b7cfc9',mul(D,mat4(s*.33,1.32,.03))); for(const e of [-1,1]) k.add(rbox(.035,.7,.05,.01),'metal',P.gold,mul(D,mat4(s*.33+e*.2,1.32,.04))); for(const y of [.98,1.66]) k.add(rbox(.44,.035,.05,.01),'metal',P.gold,mul(D,mat4(s*.33,y,.04))); k.add(ball(.05,2),'metal',P.gold,mul(D,mat4(s*.09,1.02,.07))); } k.add(rbox(.03,2.3,.06,.01),'wood',P.forest,mul(D,mat4(0,1.1,.03)));
    k.add(rbox(2.3,.12,1.0,.05,2),'stone',P.stone,mat4(x,Y+.02,zf+.62)); k.add(rbox(1.2,.035,.6,.015),'cloth',P.wine,mat4(x,Y+.1,zf+.72)); k.add(rbox(1.06,.037,.46,.015),'cloth','#a65b68',mat4(x,Y+.102,zf+.72));
    // 看板
    k.add(rbox(2.7,.62,.1,.06,2),'wood',P.dark,mat4(x,Y+3.12,zf+.3)); signs.add(signPlate(1,2.54,.52),'sign','#ffffff',mat4(x,Y+3.12,zf+.355),{keepUV:true,vary:0,ao:0});
    // 窓・花箱
    for(const s of [-1,1]) { windowAt(k,mat4(x+s*3.35,Y+1.05,zf-.03),1.15,1.85,{shutter:P.sage,box:1,fl:flowers,colors:s>0?['lilac','cream','sky']:['coral','cream','yellow']}); }
    // 壁灯
    for(const s of [-1,1]) { k.add(tube([[x+s*1.3,Y+2.1,zf+.25],[x+s*1.3,Y+2.28,zf+.42],[x+s*1.3,Y+2.18,zf+.52]],.02,8,5),'metal',P.iron); k.add(lathe([[0,0],[.06,0],[.095,.09],[.09,.2],[0,.2]],8),'glow','#ffd08a',mat4(x+s*1.3,Y+1.92,zf+.52),{ao:0}); k.add(lathe([[0,.1],[.12,0],[0,0]],8),'metal',P.gold,mat4(x+s*1.3,Y+2.12,zf+.52)); } lamps.push({x,y:Y+2.05,z:zf+1.0});
    ivy(k,[[x-4.7,Y+1.0,zf,.42,1.0],[x-4.75,Y+2.3,zf,.36,.9],[x-4.3,Y+3.25,zf+.05,.85,.4],[x-3.0,Y+3.4,zf+.1,.8,.22],[x+4.75,Y+.8,zf,.35,.75],[x+4.85,Y+1.8,zf,.22,.6],[x+1.9,Y+3.5,zf+.1,.5,.2]],90,3,1);
    // 屋根の明かりとり
    k.add(rbox(1.5,.8,1.5,.06),'plaster',P.cream,mat4(x,Y+h+2.4,zf-d/2)); for(let i=0;i<4;i++) k.add(rbox(1.1,.5,.05,.02),'glass','#a9c6c8',mul(mat4(x,Y+h+2.5,zf-d/2,0,i*1.571),mat4(0,0,.76))); k.add(new THREE.ConeGeometry(1.25,.75,4,1),'plaster',P.sage,mat4(x,Y+h+3.18,zf-d/2,0,.785)); k.add(ball(.12,2),'metal',P.gold,mat4(x,Y+h+3.62,zf-d/2)); k.add(rbox(.6,1.5,.6,.06),'stone','#c9b094',mat4(x+3.6,Y+h+1.7,zf-5)); k.add(rbox(.74,.16,.74,.05),'stone','#b99f83',mat4(x+3.6,Y+h+2.45,zf-5));
    g.add(k.build(mats)); }
  { // ---- わが家 ---- 幅6 奥行5
    const k=new Kit(43), r=k.r, x=45.5, zf=74.6, w=6, d=5, h=2.5;
    k.add(rbox(w-.1,h,d-.1,.14,3),'plaster','#f4e6d0',mat4(x,Y+h/2,zf-d/2)); k.add(rbox(w+.12,.42,d+.12,.07,2),'stone','#c4b59f',mat4(x,Y+.14,zf-d/2)); for(const s of [-1,1]) k.add(rbox(.18,h,.16,.04),'wood',P.wood,mat4(x+s*(w/2-.09),Y+h/2,zf)); k.add(rbox(w,.17,.16,.04),'wood',P.wood,mat4(x,Y+h-.06,zf));
    roofSlope(k,tk,mat4(x,Y+h-.02,zf+.42),w+.8,d/2+.42,2.35,'#8f9fc0',r); roofSlope(k,tk,mat4(x,Y+h-.02,zf-d-.42,0,Math.PI),w+.8,d/2+.42,2.35,'#8f9fc0',r); k.add(cyl(.12,.12,w+.9,10),'plaster','#7c8bae',mat4(x,Y+h+2.36,zf-d/2,0,0,1.571)); for(const s of [-1,1]) k.add(extrude([[-d/2,0],[d/2,0],[0,2.2]],.26,.03),'plaster','#f4e6d0',mat4(x+s*(w/2-.16),Y+h-.04,zf-d/2,0,1.571));
    const D=mat4(x,Y+.1,zf+.02); k.add(extrude(archRing(.95,1.92,.12),.16,.03,10),'wood',P.dark,mul(D,mat4(0,0,.03))); k.add(extrude(archShape(.94,1.9),.08,.02,10),'wood',P.coral,D); k.add(new THREE.CircleGeometry(.17,16),'glass','#b7cfc9',mul(D,mat4(0,1.35,.05))); k.add(new THREE.TorusGeometry(.18,.028,6,18),'metal',P.gold,mul(D,mat4(0,1.35,.05))); k.add(ball(.045,2),'metal',P.gold,mul(D,mat4(.32,.9,.07))); k.add(rbox(1.5,.1,.8,.04),'stone',P.stone,mat4(x,Y,zf+.45));
    for(const s of [-1,1]) windowAt(k,mat4(x+s*1.85,Y+.85,zf-.02),.8,1.1,{shutter:P.blue,box:1,fl:flowers,colors:['yellow','cream','coral']}); k.add(rbox(.62,1.7,.62,.07),'stone','#c9b094',mat4(x+1.8,Y+h+1.75,zf-3.2)); k.add(cyl(.14,.17,.34,10),'plaster',P.terra,mat4(x+1.8,Y+h+2.75,zf-3.2));
    ivy(k,[[x+2.7,Y+.8,zf,.3,.8],[x+2.5,Y+1.9,zf,.45,.5],[x,Y+2.3,zf+.04,.9,.16]],70,3,1); flowerPot(k,flowers,x-.85,Y+.02,zf+.42,['lilac','sky'],1.1); flowerPot(k,flowers,x+.85,Y+.02,zf+.42,['coral','cream'],1.1);
    g.add(k.build(mats)); }
  g.add(tk.build(mats,{cast:false}));
  g.add(signs.build({sign:felt(new THREE.MeshStandardMaterial({map:signAtlas(),roughness:.85,vertexColors:true}),{fuzz:.15,key:'sign'})},{cast:false})); return g;
}
