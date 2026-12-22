// 港の手作り部分：商船、セピオの店、街灯、旗、ベンチ、郵便受け、看板、花。
import * as THREE from 'three';
import {Kit, mat4, rbox, cyl, ball, lathe, tube, extrude, lumpy, col} from './kit.js';
import {canvas, tex, stitchBorder, sprig, signTexture, FONT} from './textures.js';
import {felt} from './shading.js';
import {rng} from './terrain.js';

export const P = {cream:'#f5e8cf',plaster:'#fbecd3',wine:'#7c2f48',wineLight:'#96405a',gold:'#dcae50',forest:'#41604a',sage:'#9fb58d',coral:'#e58f7b',terra:'#d1866a',mint:'#aad3c2',sky:'#9fc4dc',lilac:'#a99ccd',blue:'#7f9dbd',wood:'#b08660',dark:'#76523c',light:'#d2ad83',stone:'#cfc1aa',iron:'#55695f',rope:'#dcc79c'};
export const Y = .9;
const TAU = Math.PI*2;

/** 店先に置く小さな風景。名画の代わりではなく、額縁の見本として描いた仮の絵 */
export function sampleLandscape(seed, w=256, h=192) { return canvas(w,h,g=>{ const r=rng(seed), sky=[['#bfe0e4','#fbe7c8'],['#f6cfae','#f9e9cf'],['#a9c4e2','#e9dff0']][seed%3], q=g.createLinearGradient(0,0,0,h); q.addColorStop(0,sky[0]);q.addColorStop(.6,sky[1]);g.fillStyle=q;g.fillRect(0,0,w,h);
  const sea=h*(.52+r()*.1); g.fillStyle=['#7fb6b9','#88a9c4','#7d9cba'][seed%3];g.fillRect(0,sea,w,h); for(let i=0;i<70;i++){g.fillStyle=`rgba(255,248,230,${.15+r()*.4})`;g.fillRect(r()*w,sea+r()*(h-sea),6+r()*22,1.6);}
  for(let i=0;i<9;i++){g.fillStyle='rgba(255,250,238,.6)';g.beginPath();g.ellipse(w*.15+r()*w*.7,h*.1+r()*h*.22,14+r()*26,5+r()*7,0,0,TAU);g.fill();}
  const hx=w*(.45+r()*.3); g.fillStyle='#7f9a6b';g.beginPath();g.moveTo(hx-w*.3,h*.8);g.quadraticCurveTo(hx-w*.1,h*.36,hx+w*.1,h*.44);g.quadraticCurveTo(hx+w*.35,h*.5,w,h*.72);g.lineTo(w,h);g.lineTo(0,h);g.quadraticCurveTo(w*.1,h*.86,hx-w*.3,h*.8);g.fill();
  for(let i=0;i<5;i++){const x=hx-10+i*15,y=h*.5+r()*12;g.fillStyle='#f6ead2';g.fillRect(x,y,12,13);g.fillStyle='#d2775c';g.beginPath();g.moveTo(x-2,y);g.lineTo(x+6,y-8);g.lineTo(x+14,y);g.fill();} for(let i=0;i<240;i++){g.fillStyle=['#5f7f52','#a9b36d','#e9c46e','#d98b77'][r()*4|0]+'99';g.fillRect(r()*w,h*.78+r()*h*.22,5,2);} }); }

/** 額縁。w,hは絵の見える大きさ。style: gold|walnut|white */
export function addFrame(kit, w, h, m, {bar=.13, depth=.1, style='gold', ornate=true}={}) {
  const c = {gold:'#dfb053',walnut:'#6d4632',white:'#efe5d2'}[style]||'#dfb053', mt = style==='gold'?'metal':'wood';
  const prof = [[0,0],[0,.45],[.1,.62],[.2,.55],[.3,.72],[.52,1],[.72,.92],[.84,.7],[.92,.74],[1,.5],[1,0]]; // 内→外, 高さ
  for (let s=0;s<4;s++) { const L = s%2?h:w, pos=[], idx=[]; for (const [u,v] of prof) { const e=L/2+u*bar, y=(s%2?w:h)/2+u*bar; for (const x of [-e,e]) pos.push(x,y,v*depth); }
    for (let i=0;i<prof.length-1;i++) idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2); const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); const f=g.toNonIndexed(); f.computeVertexNormals(); const n=f.attributes.normal; f.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(n.count*2),2));
    const mm=new THREE.Matrix4().multiplyMatrices(m,new THREE.Matrix4().makeRotationZ(-s*Math.PI/2)); kit.add(f,mt,c,mm,{ao:0,vary:.05}); }
  if (ornate) { const gold='#ecc168', A=(g,x,y,z,r=0,s=1,sy=s,sz=s)=>kit.add(g,'metal',gold,new THREE.Matrix4().multiplyMatrices(m,mat4(x,y,z,0,0,r,s,sy,sz)),{ao:.1});
    const bead=ball(.5,1), leaf=new THREE.SphereGeometry(.5,8,6), curl=new THREE.TorusGeometry(.5,.17,6,14,4.6);
    for (const [sx,sy] of [[1,1],[-1,1],[1,-1],[-1,-1]]) { const x=sx*(w/2+bar*.55), y=sy*(h/2+bar*.55), a=Math.atan2(sy,sx); A(bead,x,y,depth*.95,0,bar*.62); for (const d of [-.75,0,.75]) A(leaf,x+Math.cos(a+d)*bar*.55,y+Math.sin(a+d)*bar*.55,depth*.75,a+d,bar*.95,bar*.42,bar*.4); for (const d of [-1,1]) { const ax=d>0?1:0; A(curl,x-(ax?sx*bar*1.15:0),y-(ax?0:sy*bar*1.15),depth*.98,a+d*1.3,bar*.5); A(leaf,x-(ax?sx*bar*1.95:0),y-(ax?0:sy*bar*1.95),depth*.9,ax?0:1.57,bar*1.1,bar*.34,bar*.36); } }
    // 上の貝がら飾り
    for (let i=-2;i<=2;i++) A(leaf,Math.sin(i*.42)*bar*.75,h/2+bar*.75+Math.cos(i*.42)*bar*.5,depth*.9,Math.PI/2-i*.42,bar*1.15,bar*.42,bar*.5); A(bead,0,h/2+bar*.62,depth*1.1,0,bar*.55); for (const d of [-1,1]) { A(curl,d*bar*1.5,h/2+bar*.72,depth,d>0?.4:2.4,bar*.62); A(leaf,d*bar*2.5,h/2+bar*.6,depth*.95,d*-.12,bar*1.5,bar*.36,bar*.4); }
    for (const [L,vert] of [[w,0],[h,1]]) { const n=Math.floor(L/(bar*.42)); for (let i=0;i<n;i++) for (const s of [-1,1]) { const u=-L/2+(i+.5)*L/n; A(bead,vert?s*(w/2+bar*.12):u,vert?u:s*(h/2+bar*.12),depth*.6,0,bar*.2); } } }
}

export function flowerPot(kit, fl, x, y, z, colors, s=1, r=kit.r, body=P.terra) { kit.add(lathe([[0,0],[.15,0],[.17,.03],[.21,.25],[.24,.25],[.245,.31],[.2,.31],[.18,.27],[0,.27]],14),'plaster',body,mat4(x,y,z,0,r()*6,0,s)); kit.add(lumpy(ball(.2,2),.09,6,3),'leaf','#6f9258',mat4(x,y+.34*s,z,0,r()*6,0,s,s*.7,s),{top:'#a5ba70',sway:.3}); for (let i=0;i<9;i++) { const a=r()*TAU,q=r()*.19*s; fl.push({x:x+Math.cos(a)*q,y:y+(.24+r()*.12)*s,z:z+Math.sin(a)*q,color:colors[r()*colors.length|0],s:s*(.85+r()*.35)}); } }

export function lamp(kit, x, y, z, arm=0) {
  kit.add(lathe([[0,0],[.15,0],[.155,.06],[.1,.12],[.075,.3],[.05,.36],[.045,1.9],[.07,1.94],[.07,2],[.035,2.04],[0,2.04]],10),'metal',P.iron,mat4(x,y,z),{ao:.35}); kit.add(new THREE.TorusGeometry(.055,.02,6,12),'metal',P.gold,mat4(x,y+.4,z,1.57)); kit.add(new THREE.TorusGeometry(.062,.018,6,12),'metal',P.gold,mat4(x,y+1.86,z,1.57));
  const lx=x+Math.cos(arm)*.34, lz=z+Math.sin(arm)*.34; kit.add(tube([[x,y+1.98,z],[x+(lx-x)*.3,y+2.34,z+(lz-z)*.3],[x+(lx-x)*.85,y+2.4,z+(lz-z)*.85],[lx,y+2.24,lz]],.022,14,6),'metal',P.iron); kit.add(new THREE.TorusGeometry(.07,.015,5,14,4.8),'metal',P.gold,mat4(x+(lx-x)*.45,y+2.2,z+(lz-z)*.45,0,-arm));
  kit.add(lathe([[0,.13],[.05,.12],[.15,.02],[.165,0],[0,0]],8),'metal',P.iron,mat4(lx,y+2.1,lz)); kit.add(lathe([[0,0],[.075,0],[.12,.12],[.115,.24],[0,.24]],8),'glow','#ffd08a',mat4(lx,y+1.87,lz),{ao:0}); kit.add(lathe([[0,-.05],[.03,-.04],[.085,0],[.09,.02],[0,.02]],8),'metal',P.gold,mat4(lx,y+1.86,lz)); for(let i=0;i<4;i++) kit.add(cyl(.009,.009,.26,4),'metal',P.iron,mat4(lx+Math.cos(i*1.571+.4)*.115,y+1.99,lz+Math.sin(i*1.571+.4)*.115,0,0,0));
  return {x:lx,y:y+1.98,z:lz};
}


function hull(kit) {
  const L=5.4,N=26,M=11,B=1.12, st=(i)=>{const t=i/N*2-1,b=B*Math.pow(1-Math.pow(Math.abs(t),t>0?2.3:3.4),.72)+(t<0?.0:.0),sh=.62+.36*t*t+(t>0?.16*t*t*t:0);return{x:t*L/2,b:Math.max(.03,b),sh,k:-.52+.42*Math.pow(Math.abs(t),3.2)};};
  const bands=['#7c2f48','#7c2f48','#dcae50','#b98d63','#ad815a','#bb9067','#a67b55','#b58a61','#8a6046','#7d563f','#71503c'];
  for (let j=0;j<M;j++) for (const s of [-1,1]) { const pos=[],idx=[]; for(let i=0;i<=N;i++){const q=st(i); for(const v of [j/M,(j+1)/M]){const a=v*Math.PI/2; pos.push(q.x+(q.x>0?-.32*v*v:.1*v)*Math.abs(q.x)/2.7,q.sh+(q.k-q.sh)*Math.pow(Math.sin(a),1.15)+(v===j/M&&j?.012:0),s*(q.b*Math.pow(Math.cos(a),.62)+(v===j/M?.018:0)));} if(i)idx.push(...(s>0?[(i-1)*2,(i-1)*2+1,i*2,(i-1)*2+1,i*2+1,i*2]:[(i-1)*2,i*2,(i-1)*2+1,(i-1)*2+1,i*2,i*2+1]));}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(idx);g.computeVertexNormals();kit.add(g,'wood',bands[j],null,{vary:.08,ao:0}); }
  // 甲板・縁・内側
  const dk=[],di=[]; for(let i=0;i<=N;i++){const q=st(i);dk.push(q.x,.36+.12*(q.x/2.7)**2,-q.b*.94,q.x,.36+.12*(q.x/2.7)**2,q.b*.94);if(i)di.push((i-1)*2,(i-1)*2+1,i*2,(i-1)*2+1,i*2+1,i*2);} const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.Float32BufferAttribute(dk,3));dg.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(dk.length/3*2),2));dg.setIndex(di);dg.computeVertexNormals();kit.add(dg,'wood',P.light,null,{ao:0});
  for(const s of [-1,1]){const rail=[];for(let i=0;i<=N;i+=1){const q=st(i);rail.push([q.x,q.sh+.03,s*q.b]);}kit.add(tube(rail,.055,44,7),'wood',P.dark); kit.add(tube(rail.map(p=>[p[0],p[1]-.115,p[2]*1.02]),.02,44,5),'metal',P.gold);
    for(let i=4;i<N-3;i+=5){const q=st(i);kit.add(new THREE.TorusGeometry(.15,.055,7,14),'cloth',i%2?P.cream:P.coral,mat4(q.x,q.sh-.32,s*(q.b+.05)));} }
  // 船首の渦巻き飾り
  kit.add(tube([[2.62,1.02,0],[2.86,1.28,0],[2.98,1.62,0],[2.86,1.86,0],[2.68,1.8,0],[2.7,1.64,0],[2.8,1.66,0]],.055,26,8),'metal',P.gold); kit.add(tube([[-2.6,.98,0],[-2.8,1.2,0],[-2.8,1.42,0],[-2.66,1.44,0]],.05,16,7),'metal',P.gold);
  kit.add(rbox(.07,1.0,.36,.03),'wood',P.dark,mat4(-2.78,.25,0));
}

function sailTexture() { return tex(canvas(1024,1024,(g,w,h)=>{ const r=rng(12); g.fillStyle='#83324c';g.fillRect(0,0,w,h);
  for(let i=0;i<8;i++){g.fillStyle=i%2?'rgba(255,190,190,.05)':'rgba(30,0,20,.07)';g.fillRect(i*w/8,0,w/8,h);g.strokeStyle='rgba(240,200,140,.35)';g.lineWidth=2;g.setLineDash([9,8]);g.beginPath();g.moveTo(i*w/8,0);g.lineTo(i*w/8,h);g.stroke();} g.setLineDash([]);
  for(let i=0;i<5000;i++){g.strokeStyle=r()>.5?'rgba(255,205,205,.06)':'rgba(40,0,22,.09)';g.beginPath();const x=r()*w,y=r()*h;g.moveTo(x,y);g.lineTo(x+8*(r()-.5),y+12*r());g.stroke();}
  const gold='#e3b85e'; g.strokeStyle=gold;g.lineWidth=20;g.strokeRect(12,12,w-24,h-24); stitchBorder(g,w,h,52,gold,6);
  // 中央の紋：巻いた尾と額縁
  g.save();g.translate(w/2,h*.5);g.strokeStyle=g.fillStyle=gold;g.lineCap='round';g.lineWidth=20;g.beginPath();for(let a=0;a<TAU*2.35;a+=.08){const R=12+a*9.6;a?g.lineTo(Math.cos(a)*R,Math.sin(a)*R):g.moveTo(R,0);}g.stroke(); g.lineWidth=5;g.setLineDash([12,9]);g.beginPath();g.arc(0,0,200,0,TAU);g.stroke();g.setLineDash([]);
  for(let i=0;i<12;i++){g.save();g.rotate(i/12*TAU);g.translate(0,-232);g.beginPath();g.ellipse(0,0,11,25,0,0,TAU);g.fill();g.restore();} g.restore();
  for(const [x,y,a] of [[130,890,-.75],[894,890,-2.4],[130,134,.75],[894,134,2.4]]) sprig(g,x,y,220,a,gold,6); }),{repeat:false}); }

export function createBoat(T, mats, lampOut) {
  const g=new THREE.Group(), k=new Kit(21); hull(k);
  k.add(cyl(.06,.095,5,10),'wood',P.wood,mat4(.25,2.7,0)); k.add(ball(.11,2),'metal',P.gold,mat4(.25,5.25,0)); k.add(cyl(.045,.045,3.5,8),'wood',P.dark,mat4(.25,4.72,.1,0,0,1.571)); k.add(cyl(.05,.05,3.7,8),'wood',P.dark,mat4(.25,1.62,.12,0,0,1.571));
  for (let i=0;i<9;i++) k.add(new THREE.TorusGeometry(.055,.014,5,10),'cloth',P.rope,mat4(-1.4+i*.41,4.72,.1,0,1.571));
  for (const [a,b] of [[[.25,5,0],[2.7,1.1,0]],[[.25,5,0],[-2.6,1.05,0]],[[.25,4.6,0],[.6,.66,1.05]],[[.25,4.6,0],[.6,.66,-1.05]],[[1.95,1.62,.12],[2.2,.8,.4]]]) k.add(tube([a,[(a[0]+b[0])/2,(a[1]+b[1])/2-.05,(a[2]+b[2])/2],b],.014,8,5),'cloth',P.rope);
  // 小さな船室
  k.add(rbox(1.15,.72,1.15,.07,2),'wood',P.cream,mat4(-1.55,.8,0)); for(let i=0;i<7;i++) k.add(extrude([[-.1,0],[.1,0],[.1,.03],[-.1,.03]],1.34,.008),'cloth',i%2?P.cream:P.wineLight,mat4(-2.13+i*.193,1.17+.16*Math.cos((i-3)*.42),0,0,0,-(i-3)*.12,1.02,1,1)); k.add(rbox(.4,.34,.05,.03),'glass','#e9cf97',mat4(-1.55,.86,.585)); k.add(rbox(.52,.46,.05,.04),'wood',P.dark,mat4(-1.55,.86,.57)); k.add(rbox(.5,.05,.12,.02),'wood',P.gold,mat4(-1.55,.62,.62));
  // 荷物と額
  k.add(rbox(.5,.42,.44,.04),'wood',P.light,mat4(1.15,.62,.3,0,.2)); k.add(rbox(.4,.34,.38,.04),'wood',P.wood,mat4(1.62,.58,-.2,0,-.3)); k.add(cyl(.05,.05,.8,7),'cloth',P.cream,mat4(1.1,.88,.25,1.57,1.1)); k.add(cyl(.05,.05,.7,7),'cloth',P.mint,mat4(1.2,.88,.36,1.57,1.3));
  addFrame(k,.5,.38,mat4(.72,.74,.52,-.25,.15),{bar:.07,depth:.05,ornate:false}); k.add(rbox(.5,.38,.02,.004),'felt',P.sky,mat4(.72,.74,.53,-.25,.15));
  k.add(lathe([[0,0],[.07,0],[.1,.1],[.09,.2],[0,.2]],8),'glow','#ffd08a',mat4(-2.35,1.42,.25),{ao:0}); k.add(lathe([[0,.1],[.12,0],[0,0]],8),'metal',P.gold,mat4(-2.35,1.62,.25)); k.add(tube([[-2.3,1.0,.25],[-2.5,1.5,.25],[-2.35,1.78,.25]],.018,8,5),'metal',P.iron);
  g.add(k.build(mats));
  const sg=new THREE.PlaneGeometry(3.3,3.0,18,14), p=sg.attributes.position; for(let i=0;i<p.count;i++){const u=p.getX(i)/1.65,v=(p.getY(i)+1.5)/3,b=(1-u*u)*Math.sin(Math.PI*Math.min(1,v*.92+.08));p.setX(i,p.getX(i)*(1-.07*Math.sin(v*Math.PI)));p.setZ(i,b*.52);p.setY(i,p.getY(i)-(1-v)*.12*(1-u*u)*-1);} sg.computeVertexNormals(); sg.setAttribute('sway',new THREE.Float32BufferAttribute(Array.from({length:p.count},(_,i)=>{const u=p.getX(i)/1.65,v=(p.getY(i)+1.5)/3;return Math.max(0,(1-u*u))*Math.sin(Math.PI*Math.min(1,Math.max(0,v)))*.9;}),1));
  const sail=new THREE.Mesh(sg,felt(new THREE.MeshStandardMaterial({map:sailTexture(),bumpMap:T.cloth,bumpScale:.8,roughness:.95,side:THREE.DoubleSide}),{wind:'cloth',fade:true,fuzz:.55,key:'sail'})); sail.position.set(.25,3.17,.12); sail.castShadow=sail.receiveShadow=true; g.add(sail);
  const fk=new Kit(3); fk.add(new THREE.PlaneGeometry(.9,.3,8,1).translate(.45,0,0),'cloth',P.gold,mat4(.25,5.12,0),{sway:(x)=>Math.max(0,x)*2.2}); g.add(fk.build(mats));
  g.position.set(50.45,.02,85.1); g.rotation.y=.1;
  const base=g.position.clone(); g.userData.update=(t,m)=>{g.position.y=base.y+Math.sin(t*.9)*.045*m;g.rotation.z=Math.sin(t*.75+.6)*.018*m;g.rotation.x=Math.sin(t*.62)*.022*m;};
  lampOut.push({x:48.1,y:1.9,z:85.6,small:1}); return g;
}

/** 看板はまとめて1枚の絵に描いて、板だけ切り出す */
const SIGNS=[['セピオの がくぶち屋',0,0,768,192,64],['小さな美術館',0,200,768,192,84],['美術館',0,400,380,120,54],['わが家',388,400,380,120,54],['ひろば',0,528,380,120,54],['みなと',388,528,380,120,54],['ゆうびん',0,656,380,110,46],['本日 寄港中',388,656,380,150,50]];
let atlas=null;
export function signAtlas() { if(atlas) return atlas; const c=canvas(768,820,g=>{ const r=rng(8); for(const [s,x,y,w,h,f] of SIGNS){ const dark=s.startsWith('セピオ'), gal=s==='小さな美術館'; g.save();g.translate(x,y);g.fillStyle=dark?'#7a2e47':gal?'#3f5d49':s==='本日 寄港中'?'#445248':'#f1dfbd';g.fillRect(0,0,w,h);for(let i=0;i<40;i++){g.strokeStyle=`rgba(${dark||gal?'255,230,200':'110,70,30'},${.03+r()*.05})`;g.lineWidth=1+r()*4;const yy=r()*h;g.beginPath();g.moveTo(0,yy);g.lineTo(w,yy+6*(r()-.5));g.stroke();} const ink=dark||gal||s==='本日 寄港中'?'#f6dc9c':'#513a2b'; stitchBorder(g,w,h,12,dark||gal?'#dcae50':'#b98a4a',4); g.fillStyle=ink;g.font=`700 ${f}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(s,w/2,h/2+3); if(w>600){sprig(g,30,h/2,70,0,'#dcae50',3);sprig(g,w-30,h/2,70,Math.PI,'#dcae50',3);} g.restore(); } }); return atlas=tex(c,{repeat:false}); }
export const forgetAtlas=()=>{atlas?.dispose();atlas=null;};
export function signPlate(i,w,h) { const [,x,y,sw,sh]=SIGNS[i], g=new THREE.PlaneGeometry(w,h), u=g.attributes.uv; for(let k=0;k<4;k++) u.setXY(k,(x+u.getX(k)*sw)/768,1-(y+(1-u.getY(k))*sh)/820); return g; }

export function createHarbour(T, mats, fadeMats, island) {
  const group=new THREE.Group(), k=new Kit(5), f=new Kit(6), signs=new Kit(7), flowers=[], bushes=[], trees=[], lamps=[], r=k.r;
  const sign=(i,w,h,m)=>signs.add(signPlate(i,w,h),'sign','#ffffff',m,{keepUV:true,vary:0,ao:0});
  // --- セピオの店 ---
  const S=mat4(61.7,Y,82.25), at=(...a)=>new THREE.Matrix4().multiplyMatrices(S,mat4(...a));
  k.add(rbox(3.3,.1,1.3,.04,2),'wood',P.light,at(0,.96,.02)); k.add(rbox(3.1,.86,1.05,.04),'wood',P.wood,at(0,.47,0)); for(let i=0;i<9;i++) k.add(rbox(.33,.78,.05,.02),'wood',i%2?'#b98f68':'#a97f59',at(-1.4+i*.35,.46,.55));
  // 前掛けの布と金の縁
  { const n=33,pos=[],idx=[]; for(let i=0;i<n;i++){const u=i/(n-1)*2-1,z=.665+.022*Math.sin(i*1.35);const drop=.43+.055*Math.abs(Math.sin(i*Math.PI/8));pos.push(u*1.62,1.02,.67,u*1.62,1.02-drop*.5,z,u*1.62,1.02-drop,z+.02);if(i)for(let q=0;q<2;q++){const o=(i-1)*3+q;idx.push(o,o+1,o+3,o+1,o+4,o+3);}} const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(idx);g.computeVertexNormals();k.add(g,'cloth',P.wine,S,{ao:.15});
    k.add(tube(Array.from({length:n},(_,i)=>[(i/(n-1)*2-1)*1.62,1.02-(.43+.055*Math.abs(Math.sin(i*Math.PI/8))),.69+.022*Math.sin(i*1.35)]),.02,64,5),'metal',P.gold,S); for(let i=0;i<5;i++) k.add(ball(.045,1),'metal',P.gold,at(-1.62+i*.81,.6,.71)); }
  for(const x of [-1.6,1.6]) for(const z of [-.62,.72]) { f.add(cyl(.05,.06,2.5+(z<0?.45:0),9),'wood',P.dark,at(x,1.25+(z<0?.22:0),z)); f.add(ball(.08,2),'metal',P.gold,at(x,2.53+(z<0?.45:0),z)); }
  // 縞の日よけ：波形の縁
  const stripes=11; for(let i=0;i<stripes;i++){const w=3.7/stripes,x=-1.85+w*(i+.5),c=i%2?P.cream:P.wineLight; const pos=[],idx=[],Q=8; for(let q=0;q<=Q;q++){const v=q/Q,z=-.72+v*1.75,y=2.98-v*.62-Math.sin(v*Math.PI)*.1;for(const e of [-1,1])pos.push(x+e*w/2,y,z);if(q)idx.push((q-1)*2,q*2,(q-1)*2+1,(q-1)*2+1,q*2,q*2+1);} const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(idx);g.computeVertexNormals();f.add(g,'cloth',c,S,{ao:0,vary:.05,sway:.12});
    const sc=new THREE.Shape();sc.moveTo(-w/2,0);sc.lineTo(-w/2,-.13);sc.absarc(0,-.13,w/2,Math.PI,TAU,false);sc.lineTo(w/2,0); f.add(extrude(sc,.025,.006,8),'cloth',c,at(x,2.37,1.04),{ao:0,sway:.25}); f.add(new THREE.TorusGeometry(w/2-.02,.011,4,10,Math.PI),'metal',P.gold,at(x,2.24,1.06,0,0,Math.PI)); }
  f.add(cyl(.035,.035,3.75,8),'wood',P.dark,at(0,2.38,1.0,0,0,1.571));
  // 看板
  k.add(rbox(2.1,.5,.07,.05,2),'wood',P.dark,at(0,1.9,.76)); sign(0,1.96,.43,at(0,1.9,.803)); for(const x of [-.85,.85]) k.add(cyl(.012,.012,.32,5),'cloth',P.rope,at(x,2.28,.78));
  // 後ろの板に小さな額をならべる
  k.add(rbox(3.2,1.35,.06,.03),'wood','#8d6549',at(0,1.72,-.6)); const pics=[]; const pic=(m,w,h,i,o={})=>{ addFrame(k,w,h,m,{bar:.065,depth:.05,ornate:false,...o}); pics.push([new THREE.PlaneGeometry(w,h),new THREE.Matrix4().multiplyMatrices(m,mat4(0,0,.012)),i]); };
  pic(at(-1.12,1.62,-.53),.52,.4,0); pic(at(-.38,1.72,-.53),.42,.54,1,{style:'walnut'}); pic(at(.42,1.6,-.53),.6,.42,2); pic(at(1.18,1.7,-.53),.4,.5,3,{style:'white'}); pic(at(-.95,1.21,.2,-.3,.18),.44,.34,1); pic(at(1.0,1.2,.22,-.3,-.2),.34,.4,2,{style:'walnut'});
  k.add(rbox(.34,.05,.26,.02),'felt',P.forest,at(.1,1.04,.25,0,.2)); k.add(rbox(.32,.05,.25,.02),'felt',P.wineLight,at(.11,1.09,.25,0,-.1)); k.add(lathe([[0,0],[.06,0],[.02,.03],[.02,.1],[.07,.13],[.07,.15],[0,.15]],10),'metal',P.gold,at(-.35,1.01,.3)); k.add(cyl(.022,.022,.14,7),'felt',P.cream,at(-.35,1.2,.3)); flowerPot(k,flowers,62.32,Y+1.01,82.5,['coral','cream','yellow'],.62,r,P.mint);
  k.add(lathe([[0,0],[.07,0],[.11,.1],[.1,.2],[0,.2]],8),'glow','#ffd08a',at(1.25,1.98,.86),{ao:0}); k.add(lathe([[0,.1],[.13,0],[0,0]],8),'metal',P.gold,at(1.25,2.18,.86)); k.add(lathe([[0,0],[.07,0],[.11,.1],[.1,.2],[0,.2]],8),'glow','#ffd08a',at(-1.25,1.98,.86),{ao:0}); k.add(lathe([[0,.1],[.13,0],[0,0]],8),'metal',P.gold,at(-1.25,2.18,.86)); lamps.push({x:61.7,y:Y+1.95,z:83.2});
  // 画架
  { const E=mat4(57.5,Y,82.5,0,.12), e=(...a)=>new THREE.Matrix4().multiplyMatrices(E,mat4(...a)); for(const s of [-1,1]) k.add(cyl(.026,.032,1.75,7),'wood',P.wood,e(s*.24,.85,.04,-.13,0,s*-.13)); k.add(cyl(.026,.03,1.75,7),'wood',P.dark,e(0,.82,-.28,.2)); k.add(rbox(.82,.05,.11,.02),'wood',P.dark,e(0,.66,.17)); k.add(ball(.05,1),'metal',P.gold,e(0,1.72,-.06)); pic(e(0,1.12,.15,-.13),.62,.72,4,{bar:.095,depth:.07,ornate:true}); k.add(extrude([[0,0],[.3,.02],[.33,.5],[.04,.42]],.03,.01),'cloth',P.lilac,e(-.5,.28,.2,0,0,.05)); }
  // 立て看板
  k.add(rbox(.66,.62,.05,.03),'wood',P.dark,mat4(59.75,Y+.42,84.35,-.16,.25)); sign(7,.58,.24,mat4(59.755,Y+.55,84.405,-.16,.25));
  // 木箱・樽・巻いた画布
  const crate=(x,y,z,s,a,c=P.light)=>{ k.add(rbox(s,s*.86,s,.03),'wood',c,mat4(x,y+s*.43,z,0,a)); for(const d of [-1,1]) for(const e of [0,1]) k.add(rbox(s*1.05,.07,.06,.015),'wood',P.wood,mat4(x+Math.sin(a)*d*s*.5,y+(e?s*.8:.05),z+Math.cos(a)*d*s*.5,0,a)); for(const d of [-1,1]) for(const e of [-1,1]) k.add(rbox(.07,s*.88,.07,.015),'wood',P.wood,mat4(x+(Math.cos(a)*d+Math.sin(a)*e)*s*.49,y+s*.43,z+(-Math.sin(a)*d+Math.cos(a)*e)*s*.49,0,a)); };
  crate(64.05,Y,82.4,.62,.1); crate(64.65,Y,82.75,.5,-.3,'#c39a70'); crate(64.15,Y+.55,82.4,.42,.45,'#caa47c'); for(let i=0;i<5;i++) k.add(cyl(.045,.045,.85+r()*.2,8),'cloth',[P.cream,P.mint,P.coral,P.sky,P.cream][i],mat4(64.6+(i%3)*.09-.1,Y+.72,82.7+(i%2)*.1,.12*(i-2),0,.1*(i-2))); addFrame(k,.7,.5,mat4(63.62,Y+.36,83.0,-.3,.12),{bar:.08,depth:.05,ornate:false});
  const barrel=(x,z,s=1)=>{ k.add(lathe([[0,0],[.26,0],[.33,.18],[.35,.36],[.33,.54],[.27,.72],[.24,.72],[.23,.68],[0,.68]],14),'wood',P.wood,mat4(x,Y,z,0,0,0,s)); for(const y of [.14,.36,.58]) k.add(new THREE.TorusGeometry(y===.36?.352:.325,.018,5,18),'metal','#8c7a55',mat4(x,Y+y*s,z,1.571,0,0,s)); };
  barrel(60.2,86.1); flowerPot(k,flowers,60.2,Y+.66,86.1,['lilac','cream','sky'],1.05); crate(57.5,Y+.02,89.3,.55,.35); k.add(new THREE.TorusGeometry(.2,.05,7,18),'cloth',P.rope,mat4(57.5,Y+.52,89.3,1.571)); k.add(new THREE.TorusGeometry(.19,.05,7,18),'cloth',P.rope,mat4(57.52,Y+.6,89.28,1.571)); for(let i=0;i<4;i++) k.add(new THREE.TorusGeometry(.24-i*.012,.045,6,18),'cloth',P.rope,mat4(55.7,Y+.07+i*.08,87.9,1.571));
  // もやい杭と渡し板
  for(const [x,z] of [[54.5,83.2],[54.5,86.9]]) k.add(lathe([[0,0],[.13,0],[.1,.1],[.09,.3],[.15,.36],[.14,.44],[0,.46]],12),'metal',P.iron,mat4(x,Y,z)); k.add(tube([[54.5,Y+.3,83.2],[54,.95,83.7],[53,.98,84.6]],.024,12,5),'cloth',P.rope);
  k.add(rbox(1.7,.06,.62,.02),'wood',P.light,mat4(53.75,Y+.04,85.35,0,.03,-.03)); for(let i=0;i<5;i++) k.add(rbox(.05,.03,.6,.01),'wood',P.dark,mat4(53.1+i*.3,Y+.09,85.35,0,.03));
  // ベンチ
  { const B=mat4(63.7,Y,84.52), b=(...a)=>new THREE.Matrix4().multiplyMatrices(B,mat4(...a)); for(let i=0;i<3;i++) k.add(rbox(1.6,.055,.125,.02,2),'wood',i%2?'#c69d73':'#b98f66',b(0,.42,-.12+i*.14)); for(let i=0;i<2;i++) k.add(rbox(1.6,.13,.045,.02,2),'wood',P.wood,b(0,.66+i*.17,-.235-i*.03,-.16)); for(const x of [-.68,.68]) { k.add(tube([[x,0,.2],[x,.3,.13],[x,.39,.1],[x,.39,-.18],[x,.6,-.25],[x,.96,-.31]],.03,18,6),'metal',P.forest); k.add(tube([[x,0,-.3],[x,.2,-.2],[x,.38,-.17]],.03,8,6),'metal',P.forest); k.add(tube([[x,.42,.16],[x,.62,.2],[x,.64,.05],[x,.62,-.24]],.026,12,6),'metal',P.forest); k.add(ball(.04,1),'metal',P.gold,b(x,.98,-.31)); } k.add(rbox(.36,.3,.12,.055,3),'cloth',P.coral,b(-.5,.6,-.13,-.2,.1)); k.add(rbox(.32,.28,.11,.05,3),'cloth',P.lilac,b(.52,.59,-.12,-.2,-.15)); }
  // 郵便受け
  k.add(cyl(.05,.06,.85,8),'wood',P.dark,mat4(57.4,Y+.42,76.6)); { const s=new THREE.Shape(); s.moveTo(-.19,0);s.lineTo(-.19,.2);s.absarc(0,.2,.19,Math.PI,0,true);s.lineTo(.19,0); k.add(extrude(s,.5,.02,10),'felt',P.coral,mat4(57.4,Y+.84,76.62)); k.add(rbox(.22,.025,.02,.008),'metal',P.iron,mat4(57.4,Y+1.12,76.88)); k.add(rbox(.02,.2,.09,.008),'metal',P.gold,mat4(57.6,Y+1.12,76.6)); sign(6,.3,.09,mat4(57.4,Y+.99,76.883)); } flowerPot(k,flowers,57.02,Y,76.35,['yellow','cream'],.85); 
  // 道しるべ
  k.add(cyl(.05,.065,1.9,8),'wood',P.dark,mat4(54.9,Y+.95,79)); k.add(ball(.08,2),'metal',P.gold,mat4(54.9,Y+1.95,79)); for(const [i,y,d] of [[2,1.66,1],[3,1.36,-1],[4,1.06,-1]]) { const w=.82,s=d>0?[[-.36,-.12],[.34,-.12],[.48,0],[.34,.12],[-.36,.12]]:[[.36,-.12],[-.34,-.12],[-.48,0],[-.34,.12],[.36,.12]].reverse(); k.add(extrude(s,.05,.012),'wood','#f0deba',mat4(54.9+d*.2,Y+y,79.07,0,d*-.1)); sign(i,.62,.195,mat4(54.9+d*.17,Y+y,79.1,0,d*-.1)); }
  // 街灯
  island.lamps.forEach((l,i)=>lamps.push(lamp(k,l.x,Y,l.z,[0,Math.PI,Math.PI*.8,Math.PI,Math.PI,0,0,.4][i])));
  // 旗のひも
  const string=(a,b,sag,n,seed)=>{ const m=[(a[0]+b[0])/2,(a[1]+b[1])/2-sag*2,(a[2]+b[2])/2], q=new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a),new THREE.Vector3(...m),new THREE.Vector3(...b)); f.add(new THREE.TubeGeometry(q,24,.012,4),'cloth',P.rope); const cs=[P.coral,P.cream,P.mint,P.lilac,P.gold,P.sky]; for(let i=0;i<n;i++){ const p=q.getPoint((i+.5)/n), t=q.getTangent((i+.5)/n), g=extrude([[-.15,0],[.15,0],[0,-.3]],.012,.003); f.add(g,'cloth',cs[(i+seed)%6],mat4(p.x,p.y,p.z,0,-Math.atan2(t.z,t.x),Math.asin(t.y)),{ao:0,sway:(x,y)=>-y*3}); } };
  for(const [x,z] of [[54.45,81.1],[65.6,80.4]]) { f.add(cyl(.05,.065,3.7,8),'wood',P.cream,mat4(x,Y+1.85,z)); f.add(ball(.09,2),'metal',P.gold,mat4(x,Y+3.76,z)); for(let i=0;i<4;i++) f.add(new THREE.TorusGeometry(.062,.02,5,10),'cloth',P.wineLight,mat4(x,Y+.7+i*.75,z,1.571)); }
  string([54.45,Y+3.65,81.1],[60.1,Y+3.0,81.65],.34,14,0); string([63.3,Y+3.0,81.65],[65.6,Y+3.65,80.4],.2,6,3); string([54.45,Y+3.65,81.1],[56.2,Y+3.75,75.2],.3,13,2); string([65.6,Y+3.65,80.4],[63.8,Y+3.75,75.2],.3,11,1);
  // 柵と花壇（岸壁の北側）
  for(let x=47.4;x<53.9;x+=.98){ k.add(rbox(.1,.72,.1,.03),'wood',P.cream,mat4(x,Y+.34,81.85)); k.add(ball(.065,1),'wood',P.cream,mat4(x,Y+.74,81.85)); if(x<53) for(const y of [.28,.54]) k.add(rbox(.98,.07,.05,.02),'wood',P.cream,mat4(x+.49,Y+y,81.85)); }
  for(let i=0;i<54;i++) flowers.push({x:47.5+r()*6.2,z:81.0+r()*.6,y:Y-.03,color:['coral','cream','lilac','yellow'][r()*4|0],s:1+r()*.5}); for(let i=0;i<5;i++) bushes.push({x:47.7+i*1.45+r()*.3,z:81.35,y:Y-.08,s:.55+r()*.25,r:r()*6});
  for(const [x,z,c,s] of [[55.0,80.2,['coral','cream'],1.15],[59.7,81.2,['lilac','sky'],1],[65.5,83.4,['yellow','coral'],1.1],[65.2,79.2,['cream','lilac','coral'],1.25],[58.5,75.7,['coral','cream'],1.2],[61.5,75.7,['coral','cream'],1.2],[55.35,87.2,['coral','yellow'],.95],[57.7,87.2,['lilac','cream'],.95],[62.6,84.5,['cream','sky'],.9]]) flowerPot(k,flowers,x,Y+.03,z,c,s);
  // 手置きの木。カメラの通り道(人の南側)には背の高い物を置かない
  trees.push({kind:'blossom',x:65.4,z:85.7,s:.98,r:.6},{kind:'round',x:53.1,z:73.6,s:1.05,r:1},{kind:'olive',x:67.2,z:78.6,s:1.1,r:2},{kind:'blossom',x:50.6,z:74.4,s:.9,r:3},{kind:'round',x:67.8,z:73.6,s:1.25,r:4},{kind:'pine',x:67.6,z:69,s:1.3,r:1},{kind:'pine',x:52.2,z:67.3,s:1.2,r:2},{kind:'round',x:56.8,z:65.4,s:1.2,r:0},{kind:'olive',x:62.4,z:65.2,s:1.3,r:2},{kind:'round',x:65.6,z:66,s:1.2,r:5},{kind:'fruit',x:41.4,z:72.4,s:1,r:1},{kind:'fruit',x:40.8,z:68.6,s:1.05,r:3},{kind:'round',x:44.4,z:67.2,s:1.2,r:2},{kind:'blossom',x:48.7,z:67.8,s:1.1,r:4},{kind:'olive',x:43.8,z:81.6,s:.95,r:1},{kind:'pine',x:43.7,z:86.2,s:.9,r:1},{kind:'round',x:69.4,z:82.4,s:1.1,r:1},{kind:'olive',x:69.3,z:88.3,s:1,r:5},{kind:'pine',x:70.3,z:76.2,s:1.2,r:5});
  for(const [x,z,s] of [[66.7,80.8,.9],[66.6,83.2,1.05],[66.8,76.9,.95],[67.1,87.3,.8],[53.3,75.6,.75],[54.2,73.2,1.1],[54.2,70.8,1.2],[65.9,74.2,1],[66,71.6,1.2],[49.6,75.4,.7],[42.1,75.4,.8],[45.6,80.6,1.0],[44.3,84.2,.8],[43.4,79.2,.9]]) bushes.push({x,z,s,r:r()*6});
  // 浜の石・流木・小舟の浮き玉
  for(const [x,z,s] of [[61.6,88.6,.4],[62.3,88.9,.26],[67.4,90.2,.5],[45.9,88.4,.5],[45,89.4,.34],[46.4,84.6,.42],[46.2,86.6,.3],[43,89.5,.46],[64.8,90.2,.24],[70.2,90.4,.38]]) k.add(lumpy(ball(1,2),.35,1.4,x|0),'stone',r()>.5?'#c2b29b':'#a99b8b',mat4(x,.12+s*.1,z,0,r()*6,0,s,s*.66,s*.85),{ao:.3}); k.add(tube([[62.6,.62,88.1],[63.4,.68,87.9],[64.3,.6,88.25]],.07,10,7),'wood','#c4ad90'); for(const [x,z,c] of [[59.3,88.6,P.coral],[59.7,89.2,P.cream],[48.2,90.4,P.coral]]) { k.add(ball(.17,2),'felt',c,mat4(x,.06,z)); k.add(cyl(.02,.02,.22,5),'wood',P.dark,mat4(x,.26,z)); }
  group.add(k.build(mats)); group.add(f.build(fadeMats)); const sm=felt(new THREE.MeshStandardMaterial({map:signAtlas(),roughness:.85,vertexColors:true}),{fuzz:.15,key:'sign'}); group.add(signs.build({sign:sm},{cast:false}));
  // 額縁見本の絵を1枚にまとめて貼る
  { const c=canvas(640,256,g=>{for(let i=0;i<5;i++) g.drawImage(sampleLandscape(i+3,128,256>>1),i*128,0,128,128);}), pk=new Kit(1); for(const [g,m,i] of pics){const u=g.attributes.uv;for(let q=0;q<4;q++)u.setXY(q,(i+u.getX(q)*.96+.02)/5,.5+u.getY(q)*.5);pk.add(g,'pic','#ffffff',m,{keepUV:true,vary:0,ao:0});} group.add(pk.build({pic:felt(new THREE.MeshStandardMaterial({map:tex(c,{repeat:false}),roughness:.7,vertexColors:true}),{fuzz:0,key:'sign'})},{cast:false})); }
  return {group, flowers, bushes, trees, lamps, sign};
}
