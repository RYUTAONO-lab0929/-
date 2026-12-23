// 絵画世界「神奈川沖浪裏の岸」。原画をもとに想像で組み立てた、歩ける岸。Room の契約どおりの入口。
import * as THREE from 'three';
import {SIZE, VIEW, POINTS, SPOTS, SOLIDS, NOTICE, GATE, collide, heightAt, surfaceAt} from './plan.js';
import {paperTexture, printMaterial, Block, NOISE, SKY_LOW, INK, rgb, curve} from './print.js';
import {carveSea} from './wave.js';
import {ground, sea, props, gate, M4} from './shore.js';

const SEALS={viewpoint:'眺',boat:'舟',foam:'泡','fuji':'富','shell-cave':'貝'};
const POSTS={viewpoint:[25.7,30.3],boat:[35.6,22.6],foam:[11.75,11.75],fuji:[27.1,20.1],'shell-cave':[6.9,14.3]};
const canvas=(w,h,draw)=>{ if (typeof document==='undefined') return null; const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t; };
const MIN='"Hiragino Mincho ProN","Yu Mincho",serif';
function slip(g,x,seal) { // 短冊。未発見は切れた輪と点、発見すると四角い朱の印
  g.fillStyle='#f4ead2'; g.fillRect(x,0,128,256); g.strokeStyle='#22365a'; g.lineWidth=5; g.strokeRect(x+7,7,114,242); g.lineWidth=2; g.strokeRect(x+14,14,100,228);
  if (!seal) { g.lineWidth=9; g.lineCap='round'; g.beginPath(); g.arc(x+64,112,30,-.6,4.4); g.stroke(); for (let i=0;i<3;i++) { g.beginPath(); g.arc(x+64,178+i*18,4.5,0,7); g.fillStyle='#22365a'; g.fill(); } return; }
  g.fillStyle='#b8392b'; g.beginPath(); g.roundRect(x+22,58,84,84,7); g.fill(); g.strokeStyle='#f4ead2'; g.lineWidth=3; g.strokeRect(x+29,65,70,70); g.fillStyle='#f4ead2'; g.font=`700 56px ${MIN}`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(seal,x+64,102); g.strokeStyle='#22365a'; g.lineWidth=7; g.beginPath(); g.moveTo(x+40,186); g.lineTo(x+58,206); g.lineTo(x+92,166); g.stroke();
}
function plane(w,h,m,u0=0,u1=1) { const g=new THREE.PlaneGeometry(w,h), n=g.attributes.position.count; for (let i=0;i<n;i++) g.attributes.uv.setX(i,g.attributes.uv.getX(i)?u1:u0); g.setAttribute('ink',new THREE.BufferAttribute(new Float32Array(n*3).fill(1),3)); g.setAttribute('aw',new THREE.BufferAttribute(new Float32Array(n*2),2)); g.applyMatrix4(m); return g; }
function enso() { // 筆で描いた、閉じきらない輪
  const B=new Block(), c=rgb(INK), n=34; for (let i=0;i<=n;i++) { const t=i/n, a=-.9+t*5.3, w=.05*(1-t*.75)+.008, r=.27; for (const s of [-1,1]) B.v(Math.cos(a)*(r+s*w*.5),Math.sin(a)*(r+s*w*.5),0,c); if (i) { const k=i*2; B.i.push(k-2,k-1,k,k-1,k+1,k); } }
  for (let j=0;j<3;j++) { const o=B.n, s=.03-.006*j; for (let i=0;i<8;i++) B.v(Math.cos(i*.785)*s,-.4-j*.1+Math.sin(i*.785)*s,0,c); for (let i=1;i<7;i++) B.i.push(o,o+i,o+i+1); } return B; }

export function createPaintingWorld({renderer}={}) {
  const group=new THREE.Group(); group.name='painting'; const paper=paperTexture(), U={uT:{value:0},uA:{value:1},uPaper:{value:paper}}, own=[paper];
  const M=o=>printMaterial(U,o), plain=M(), rim=M({side:THREE.BackSide}), put=(m,parent=group)=>{ parent.add(m); return m; };
  put(ground().build(M({mode:'ground'}),'ground')); put(sea().build(M({mode:'sea'}),'sea')); put(carveSea().build(plain,'waves'));
  const P=props();
  for (const [id,[x,z]] of Object.entries(POSTS)) { const y=heightAt(x,z); P.box(.09,1.25,.09,M4(x,y+.5,z),'#8f6a49',{ink:.014}); P.box(.5,.07,.12,M4(x,y+1.17,z),'#6b5140',{ink:.014}); }
  for (const p of POINTS) if (p.kind==='find') for (let k=0;k<6;k++) { const a=[]; for (let i=0;i<=5;i++) { const t=(k+i/5*.62)/6*6.283, x=p.x+Math.cos(t)*.62, z=p.z+Math.sin(t)*.62; a.push([x,heightAt(x,z)+.015,z]); } P.ink(a,.017,INK,10); }  // 足もとの切れた輪
  put(P.face.build(plain,'props')); put(P.rim.build(rim,'props-ink'));
  const G=gate(), gm=M(), gr=M({side:THREE.BackSide}), gateGroup=put(new THREE.Group()); put(G.face.build(gm,'gate'),gateGroup); put(G.rim.build(gr,'gate-ink'),gateGroup);

  // 空
  const sky=put(new THREE.Mesh(new THREE.SphereGeometry(225,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,toneMapped:false,uniforms:{uPaper:U.uPaper,uLow:{value:new THREE.Color(SKY_LOW)}},
    vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D uPaper;uniform vec3 uLow;varying vec3 vD;${NOISE}
void main(){float s=vD.y/length(vD.xz),a=atan(vD.x,-vD.z);float n=vn(vec2(a*9.,s*14.)),fib=vn(vec2(a*60.-s*90.,s*620.))*.5+vn(vec2(a*190.+s*260.,s*900.))*.5;
vec3 c=uLow;c=mix(c,vec3(.83,.675,.43),smoothstep(.262,.288,s+(n-.5)*.09)*(.80+.2*smoothstep(.3,.6,s)));
float g=smoothstep(.175,.045,s+(fib-.5)*.022);c=mix(c,vec3(.178,.166,.157),g*.97);c*=.97+.06*fib;
vec2 w=texture2D(uPaper,vec2(a,s)*vec2(6.)).rg*.5+texture2D(uPaper,vec2(a,s)*12.).rg*.5;gl_FragColor=vec4(press(c,w),1.);
#include <colorspace_fragment>
}`}))); sky.name='sky'; sky.renderOrder=-10; sky.frustumCulled=false;

  // 看板と短冊
  const signTex=canvas(640,360,(g,w,h)=>{ g.fillStyle='#f3e7cb'; g.fillRect(0,0,w,h); g.strokeStyle=INK; g.lineWidth=8; g.strokeRect(14,14,w-28,h-28); g.lineWidth=3; g.strokeRect(28,28,w-56,h-56); g.fillStyle=INK; g.textAlign='center'; g.textBaseline='middle'; g.font=`700 54px ${MIN}`; g.fillText(NOTICE.title,w/2,88); g.font=`600 36px ${MIN}`; ['北斎の「浪裏」をもとに','想像で組み立てた岸です','本物の絵とは違います'].forEach((s,i)=>g.fillText(s,w/2,164+i*58)); });
  const slipTex=canvas(768,256,g=>{ slip(g,0,null); Object.values(SEALS).forEach((s,i)=>slip(g,128*(i+1),s)); }); own.push(signTex,slipTex);
  const sy=heightAt(20.6,33.6); const board=put(new THREE.Mesh(plane(1.32,.74,M4(20.6,sy+1.02,33.6+.085)),M({map:signTex}))); board.name='sign';
  const slipMat=M({map:slipTex}), ringMat=plain, ringGeo=enso().build(ringMat).geometry, marks={};
  Object.keys(SEALS).forEach((id,i)=>{ const [x,z]=POSTS[id], y=heightAt(x,z), m=M4(x,y+.78,z+.055), k=(i+1)/6; const blank=put(new THREE.Mesh(plane(.36,.7,m,0,1/6),slipMat)), seal=put(new THREE.Mesh(plane(.42,.8,m,k,k+1/6),slipMat)), ring=put(new THREE.Mesh(ringGeo,ringMat)); seal.visible=false; ring.position.set(x,y+(id==='fuji'?1.62:1.85),z+.06); marks[id]={blank,seal,ring,y:ring.position.y,pop:1,phase:i*1.3}; seal.position.y=0; });
  // 足もとの墨のかげ
  const blob=put(new THREE.Mesh(new THREE.CircleGeometry(.42,24).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vP;void main(){gl_FragColor=vec4(.05,.09,.18,.42*smoothstep(.42,.26,length(vP)));}'}))); blob.name='shadow'; blob.scale.z=.8; blob.renderOrder=2; blob.visible=false;
  // 人物のための光。版の面は光を受けない
  const key=new THREE.DirectionalLight('#fff1d8',2.1), hemi=new THREE.HemisphereLight('#f6eddc','#7f97a8',1.75); key.position.set(34,26,46); key.target.position.set(24,0,24); group.add(key,key.target,hemi);

  let time=0, calm=1, dead=false; const found=new Set();
  const room={
    group, size:{...SIZE}, spots:structuredClone(SPOTS), interactables:POINTS.map(p=>({...p})), solids:SOLIDS.map(s=>({...s})), collide, heightAt, surfaceAt,
    viewCamera:{position:[...VIEW.position],target:[...VIEW.target],fov:VIEW.fov}, notice:NOTICE,
    camera:{offset:[0,4.4,10.6],look:[0,3.6,-3.2],fov:44}, background:new THREE.Color(SKY_LOW), fog:null,
    /** 見つけた点の一覧。短冊が、切れた輪から四角い朱の印に変わる */
    setFound(ids=[]) { const s=new Set(ids); for (const [id,m] of Object.entries(marks)) { const on=s.has(id); if (on&&!found.has(id)&&time>0) m.pop=0; m.seal.visible=on; m.blank.visible=m.ring.visible=!on; if (on) found.add(id); else found.delete(id); } },
    setTime() {},                                                                   // 絵の中の光は、いつも同じ
    update(dt,{focus=null,camera=null,reducedMotion=false}={}) { if (dead) return; dt=Math.min(.1,Math.max(0,dt||0)); calm+=((reducedMotion?.3:1)-calm)*(time?1-Math.exp(-dt*2):1); time+=dt; U.uT.value+=dt*(.35+.65*calm); U.uA.value=calm;
      if (camera) sky.position.copy(camera.position); else sky.position.set(24,4,30);
      const atView=camera&&Math.hypot(camera.position.x-VIEW.position[0],camera.position.y-VIEW.position[1],camera.position.z-VIEW.position[2])<1; // 原画の視点では目印を隠す
      for (const id in marks) { const m=marks[id]; m.ring.visible=!found.has(id)&&!atView; if (m.ring.visible) { m.ring.position.y=m.y+(reducedMotion?0:Math.sin(time*1.6+m.phase)*.07); m.ring.rotation.y=reducedMotion?0:Math.sin(time*.8+m.phase)*.5; } if (m.pop<1) { m.pop=reducedMotion?1:Math.min(1,m.pop+dt*2.2); m.seal.position.z=(1-m.pop)*(1-m.pop)*.5; } }
      if (focus) { blob.visible=true; blob.position.set(focus.x,heightAt(focus.x,focus.z)+.03,focus.z); const want=focus.z<GATE.z&&focus.z>GATE.z-9&&Math.abs(focus.x-GATE.x)<2.6&&(!camera||camera.position.z>GATE.z)?.22:1; const f=gm.uniforms.uFade.value; gm.uniforms.uFade.value=gr.uniforms.uFade.value=f+(want-f)*Math.min(1,dt*5); } },
    dispose() { if (dead) return; dead=true; group.removeFromParent(); const seen=new Set(); group.traverse(o=>{ o.geometry?.dispose(); if (o.material) seen.add(o.material); o.dispose?.(); }); seen.forEach(m=>m.dispose()); own.forEach(t=>t?.dispose()); group.clear(); },
  };
  return room;
}
export {VIEW, POINTS, SPOTS, FIND, NOTICE} from './plan.js';
