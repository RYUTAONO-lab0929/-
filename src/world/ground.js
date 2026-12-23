// 地面・敷石・海・川。地面は区画ごとの網、色は重み地図と刺繍の下地で決める。
import * as THREE from 'three';
import {WIDTH, HEIGHT, HARBOUR, LAKE, lakeDist, roadDist, groundHeight, inRect, noise, rng, smooth} from './terrain.js';
import {felt, U, RIPPLE} from './shading.js';
import {Kit, rbox, mat4, cyl} from './kit.js';

function weightMap(t) {
  const R = 4, w = WIDTH*R, h = HEIGHT*R, d = new Uint8Array(w*h*4);
  for (let k=0;k<h;k++) for (let i=0;i<w;i++) {
    const x = (i+.5)/R, z = (k+.5)/R, o = (k*w+i)*4, s = t.land[Math.round(z*2)*t.nx+Math.round(x*2)];
    let rd = roadDist(x,z); if (x>53.2&&x<66.8&&z>77.4&&z<88) rd = Math.min(rd, Math.max(54-x,x-66,78-z,z-87));
    d[o] = 255*smooth(.45,-.35,rd+noise(x*.8,z*.8,5)*.28);
    d[o+1] = 255*smooth(5.4,3.6,s+noise(x*.5,z*.5,8)*.9);
    d[o+2] = 127+120*noise(x*.13,z*.13,14);
    d[o+3] = 255*smooth(.1,.55,noise(x*.42,z*.42,77)+.18);
  }
  const tx = new THREE.DataTexture(d,w,h); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true; return tx;
}
export function heightTexture(t) {
  const d = new Uint16Array(t.nx*t.nz*4); for (let i=0;i<t.nx*t.nz;i++) { d[i*4] = THREE.DataUtils.toHalfFloat(t.heights[i]); d[i*4+3] = THREE.DataUtils.toHalfFloat(1); }
  const tx = new THREE.DataTexture(d,t.nx,t.nz,THREE.RGBAFormat,THREE.HalfFloatType); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true; return tx;
}
const c3 = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };

export function createGround(t, T) {
  const group = new THREE.Group(), wt = weightMap(t);
  const mat = new THREE.MeshStandardMaterial({roughness:.97, map:T.stitch, bumpMap:T.stitch, bumpScale:2.4});
  mat.userData.uniforms = {uW:{value:wt}, uStone:{value:T.stone}};
  felt(mat, {fuzz:.3, key:'ground', extra:{
    pars:'uniform sampler2D uW,uStone;float gPud;',
    color:`{vec4 w=texture2D(uW,vWPos.xz/vec2(${WIDTH}.,${HEIGHT}.));float sl=smoothstep(.93,.8,vWNor.y);float st=mix(diffuseColor.g,texture2D(uStone,vec2(vWPos.x+vWPos.z,vWPos.y)*.45).g*.92,sl);float st2=texture2D(map,vWPos.zx*.093+.37).g;
float big=vnoise(vWPos.xz*.37)*.6+vnoise(vWPos.xz*1.3)*.4;
vec3 grass=mix(${c3('#7d9f63')},${c3('#a9ba72')},clamp(w.b*1.1-.1+(big-.5)*.7,0.,1.));grass=mix(grass,${c3('#c9c383')},smoothstep(.62,.95,big+st2*.18-.05)*.55);
vec3 path=mix(${c3('#c9ab84')},${c3('#e2cda6')},big);vec3 sand=mix(${c3('#e3c99c')},${c3('#f3e2bd')},big);
sand=mix(sand,${c3('#bd9f77')},smoothstep(.42,.05,vWPos.y));sand=mix(sand,${c3('#6ea79b')},smoothstep(-.1,-1.6,vWPos.y));
float edge=(st-.68)*1.5+(st2-.68)*1.2;
vec3 c=mix(grass,sand,smoothstep(.35,.65,w.g+edge));c=mix(c,path,smoothstep(.38,.62,w.r+edge*.8));
float steep=smoothstep(.86,.6,vWNor.y+edge*.12);float band=vnoise(vec2(vWPos.y*3.2+vnoise(vWPos.xz*.7)*1.4,3.));
vec3 rock=mix(${c3('#a08673')},${c3('#d3bd9f')},band*.75+.25*vnoise(vWPos.xz*2.+vWPos.y));rock*=.8+.35*texture2D(uStone,vec2(vWPos.x+vWPos.z,vWPos.y)*.5).g;
rock=mix(rock,grass*.85,smoothstep(.55,.95,vWNor.y+vnoise(vWPos.xz*1.7)*.35-.05));
c=mix(c,rock,steep);diffuseColor.rgb=c*(.5+st*.74);
gPud=uWet*smoothstep(.45,.75,w.a)*smoothstep(.985,.999,vWNor.y)*smoothstep(.25,.9,w.r+.22)*step(.3,vWPos.y);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.55,gPud);roughnessFactor=mix(roughnessFactor,.08,gPud);}`,
    normal:'{vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 r=rainRings(vWPos.xz,uTime)*uRain;normal=normalize(mix(normal,normalize(up+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz*.5),gPud));}',
    out:'{float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);outgoingLight=mix(outgoingLight,uSky*(.55+.45*fr),gPud*(.28+.5*fr));}',
  }});
  const S = 16;
  for (let cz=0;cz<HEIGHT;cz+=S) for (let cx=0;cx<WIDTH;cx+=S) {
    const n = S*2+1, pos = new Float32Array(n*n*3), nor = new Float32Array(n*n*3), uv = new Float32Array(n*n*2), idx = [];
    const H = (i,k) => t.heights[Math.max(0,Math.min(t.nz-1,k))*t.nx+Math.max(0,Math.min(t.nx-1,i))];
    for (let k=0;k<n;k++) for (let i=0;i<n;i++) { const gi=cx*2+i, gk=cz*2+k, o=k*n+i, dx=H(gi+1,gk)-H(gi-1,gk), dz=H(gi,gk+1)-H(gi,gk-1), l=Math.hypot(dx,1,dz);
      pos.set([gi/2,H(gi,gk),gk/2],o*3); nor.set([-dx/l,1/l,-dz/l],o*3); uv.set([gi/2*.21,gk/2*.21],o*2);
      if (i<n-1&&k<n-1) idx.push(o,o+n,o+1,o+1,o+n,o+n+1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.BufferAttribute(nor,3)); g.setAttribute('uv',new THREE.BufferAttribute(uv,2)); g.setIndex(idx);
    const m = new THREE.Mesh(g,mat); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; group.add(m);
  }
  return group;
}

/** 敷石：港の広場は大きな板石、道は丸石 */
export function createPaving(t, mats) {
  const r = rng(77), items = [], col = ['#eadcc2','#ddcdb3','#f1e3c8','#d6cabd','#e8cfb4','#dcd6c4'];
  const {quay:q} = HARBOUR;
  let row = 0; for (let z=q.z0+.3; z<q.z1-.35; row++) { const h = .5+r()*.2; for (let x=q.x0+.55+(row%2)*.35; x<q.x1-.2;) { const w = Math.min(.46+r()*.5, q.x1-x); if (w>.3) items.push({x:x+w/2,z:z+h/2,y:.875,sx:w*.94,sz:h*.92,ry:(r()-.5)*.05,box:1}); x += w; } z += h; }
  for (let z=62;z<79;z+=.46) for (let x=41;x<66;x+=.46) { const px=x+(r()-.5)*.24, pz=z+(r()-.5)*.24, d=roadDist(px,pz); if (d>-.12||r()<.12+.35*smooth(-.8,0,d)||inRect(px,pz,q,.1)||inRect(px,pz,HARBOUR.home,0)) continue; const s=.34+r()*.16; items.push({x:px,z:pz,y:groundHeight(t,px,pz)-.03,sx:s*(1+r()*.3),sz:s,ry:r()*3.1}); }
  const stone = new THREE.LatheGeometry([[.0,.075],[.36,.07],[.47,.045],[.5,-.02]].map(p=>new THREE.Vector2(...p)).reverse(),8); stone.computeVertexNormals();
  const mk = (geo,list) => { const c = new Float32Array(geo.attributes.position.count*3).fill(1); geo.setAttribute('color',new THREE.BufferAttribute(c,3)); geo.setAttribute('sway',new THREE.BufferAttribute(new Float32Array(c.length/3),1)); const m = new THREE.InstancedMesh(geo,mats.stone,list.length), k = new THREE.Color(); list.forEach((p,i)=>{m.setMatrixAt(i,mat4(p.x,p.y,p.z,(r()-.5)*.03,p.ry,(r()-.5)*.03,p.sx,1,p.sz));m.setColorAt(i,k.set(col[r()*6|0]).multiplyScalar(.9+r()*.16));}); m.receiveShadow = true; m.computeBoundingSphere(); return m; };
  const g = new THREE.Group(); g.add(mk(rbox(1,.1,1,.035,2),items.filter(i=>i.box)), mk(stone,items.filter(i=>!i.box))); return g;
}

/** 岸壁・桟橋・石橋 */
export function buildWaterfront(kit, t, P) {
  const q = HARBOUR.quay, r = kit.r;
  const wall = (x0,z0,x1,z1) => { const L = Math.hypot(x1-x0,z1-z0), a = Math.atan2(-(z1-z0),x1-x0); for (let row=0;row<4;row++) for (let u=(row%2)*-.4;u<L;) { const w=.7+r()*.5, a0=Math.max(0,u), b=Math.min(L,u+w); if (b-a0>.12) kit.add(rbox(b-a0-.03,.44,.62,.07,2),'stone',row===0?'#dccdb4':['#c3b39c','#b8a793','#cdbda3'][r()*3|0],mat4(x0+(x1-x0)*(a0+b)/2/L,.72-row*.45+(row===0?.02:0),z0+(z1-z0)*(a0+b)/2/L,0,a,0),{vary:.1,ao:.3}); u+=w; } };
  wall(54.25,82,54.25,87); wall(54,86.75,61.6,86.75); wall(47.2,82.2,54,82.2);
  // 桟橋
  const p = HARBOUR.pier; for (let z=p.z0+.02;z<p.z1;z+=.33) { const w = 3+(r()-.5)*.16; kit.add(rbox(w,.09,.295,.025,1),'wood',['#b98f66','#a98059','#c69d73','#b3895f'][r()*4|0],mat4(56.5+(r()-.5)*.05,.875,z+.16,0,(r()-.5)*.012,0),{vary:.12,ao:.05}); }
  for (const x of [55.25,57.75]) kit.add(rbox(.16,.18,7,.03),'wood','#7b583f',mat4(x,.74,90.5));
  for (let z=87.6;z<94.2;z+=2.1) for (const x of [54.95,58.05]) { kit.add(cyl(.13,.15,2.9,9),'wood','#8a6547',mat4(x,.0,z)); kit.add(new THREE.SphereGeometry(.15,9,5,0,6.3,0,1.6),'wood','#a27a56',mat4(x,1.44,z,0,0,0,1,.6,1)); kit.add(new THREE.TorusGeometry(.155,.03,5,12),'cloth','#e4d3ae',mat4(x,1.2,z,1.57)); }
  for (const x of [54.95,58.05]) for (let z=87.6;z<92.5;z+=2.1) kit.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x,1.2,z),new THREE.Vector3(x,.82,z+1.05),new THREE.Vector3(x,1.2,z+2.1)),10,.028,5),'cloth','#d9c49a');
  // 石橋は districts/works.js（直る前と後がある）
}

export function createWater(t, hTex) {
  const group = new THREE.Group();
  const make = stream => {
    const m = new THREE.MeshStandardMaterial({color:0xffffff, roughness:.3, transparent:true, depthWrite:false});
    m.userData.uniforms = {uH:{value:hTex}};
    felt(m, {fuzz:0, outdoor:false, key:'water'+stream, extra:{
      vpars:stream?'varying vec2 vSt;':'', vmain:stream?'vSt=uv;':'transformed.y+=.035*sin(uTime*.9+wp0.x*.5)*cos(uTime*.7+wp0.z*.42)*uWind;',
      pars:`uniform sampler2D uH;${stream?'varying vec2 vSt;':''}float gFoam;vec2 gN;
float dash(vec2 p,float t){vec2 c=floor(p);float r=h21(c);vec2 f=fract(p)-.5;f.x+=(r-.5)*.4;f.y+=(h21(c+9.)-.5)*.5+f.x*f.x*1.1-.06;float life=sin(t*(.5+r*.4)+r*40.);return smoothstep(.075,.035,abs(f.y))*smoothstep(.3,.24,abs(f.x))*smoothstep(.35,.9,life)*step(.45,h21(c+4.));}`,
      color:stream?`{vec2 p=vec2(vSt.x*1.2,vSt.y-uTime*.9);float n=vnoise(p*vec2(3.,1.1));float n2=vnoise(p*vec2(6.,2.3)+7.);float fall=1.-smoothstep(.62,.9,vWNor.y);float st=vnoise(vec2(vSt.x*9.,p.y*.8));
gN=(vec2(vnoise(p*3.+.1),vnoise(p*3.+5.))-.5)*.5;gFoam=max(smoothstep(.78,.96,abs(vSt.x)+n2*.22)*.7,fall*smoothstep(.42,.72,st*.65+n*.4));gFoam=max(gFoam,dash(vec2(vSt.x*3.,p.y*1.7),uTime)*.5);
diffuseColor.rgb=mix(mix(${c3('#79c3bd')},${c3('#4f9fa8')},n*.6),${c3('#fff8ea')},gFoam);diffuseColor.a=mix(.8,.96,gFoam);}`
      :`{vec2 uvh=(vWPos.xz*2.+.5)/vec2(${t.nx}.,${t.nz}.);float inside=step(0.,uvh.x)*step(uvh.x,1.)*step(0.,uvh.y)*step(uvh.y,1.);vec2 ed=min(vWPos.xz,vec2(${WIDTH}.,${HEIGHT}.)-vWPos.xz);float bed=mix(-2.6,texture2D(uH,uvh).r,inside*smoothstep(0.,6.,min(ed.x,ed.y)));float dep=vWPos.y-bed;
vec2 p=vWPos.xz;float n=vnoise(p*.55+uTime*.12),n2=vnoise(p*1.4-uTime*.2);
vec2 e=vec2(.12,0.);float a=vnoise(p*1.9+vec2(uTime*.35,uTime*.21));gN=vec2(vnoise((p+e)*1.9+vec2(uTime*.35,uTime*.21))-a,vnoise((p+e.yx)*1.9+vec2(uTime*.35,uTime*.21))-a)*1.1;
vec3 c=mix(${c3('#b5e3d3')},${c3('#6cbcbc')},smoothstep(.05,1.1,dep+(n-.5)*.35));c=mix(c,${c3('#4a97ab')},smoothstep(1.,2.6,dep+(n-.5)*.9));
float w=.17+.13*sin(uTime*.8+n*5.);float f1=smoothstep(w+.05,w-.03,dep+(n2-.5)*.16);float w2=.62+.16*sin(uTime*.8+n*5.-1.1);float f2=smoothstep(.055,.0,abs(dep-w2+(n2-.5)*.2))*.55;
gFoam=max(f1,f2)*inside;gFoam=max(gFoam,dash(p*vec2(.75,1.5)+vec2(uTime*.05,0.),uTime)*.6*smoothstep(.5,1.2,dep));
diffuseColor.rgb=mix(c,${c3('#fffaee')},gFoam);diffuseColor.a=mix(mix(.55,.93,smoothstep(.0,1.5,dep)),.92,gFoam)*smoothstep(-.02,.05,dep);}`,
      normal:`{vec3 r=rainRings(vWPos.xz,uTime)*uRain;vec2 nn=gN+r.xy*.45;vec3 wn=normalize(vec3(-nn.x,1.,-nn.y));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);diffuseColor.rgb+=r.z*.1;}roughnessFactor=mix(.24,.9,gFoam);`,
      out:`{float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);outgoingLight=mix(outgoingLight,uSky,(.12+.62*fr)*(1.-gFoam*.85));}`,
    }});
    return m;
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(420,400,90,90), make(false)); sea.geometry.rotateX(-Math.PI/2); sea.position.set(WIDTH/2,0,HEIGHT/2); sea.receiveShadow = true; sea.renderOrder = 2; group.add(sea);
  const sm = make(true);
  for (const st of t.streams) { const pos=[],nor=[],uv=[],idx=[]; let L=0; const K=4;
    st.forEach((p,i)=>{ const a=st[Math.max(0,i-1)], b=st[Math.min(st.length-1,i+1)], dx=b.x-a.x, dz=b.z-a.z, l=Math.hypot(dx,dz)||1, nx=-dz/l, nz=dx/l, sl=(a.y-b.y)/l; if(i) L+=Math.hypot(p.x-st[i-1].x,p.z-st[i-1].z,p.y-st[i-1].y);
      const nn=new THREE.Vector3(dx/l*sl,1,dz/l*sl).normalize(); for(let k=0;k<=K;k++){const u=k/K*2-1; pos.push(p.x+nx*u*(p.w+.45),p.y,p.z+nz*u*(p.w+.45)); nor.push(nn.x,nn.y,nn.z); uv.push(u,L);} if(i) for(let k=0;k<K;k++){const o=(i-1)*(K+1)+k; idx.push(o,o+1,o+K+1,o+1,o+K+2,o+K+1);} });
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
    // 海に入った先は海の板に任せる
    const m=new THREE.Mesh(g,sm); sm.side=THREE.DoubleSide; m.receiveShadow=true; m.renderOrder=1; group.add(m); }
  { const pos=[],nor=[],uv=[],idx=[],N=56,K=5; for(let i=0;i<=N;i++){ const a=i/N*Math.PI*2; let R=1.2; for(let n=0;n<12;n++) R-=(lakeDist(LAKE.x+Math.cos(a)*LAKE.rx*R,LAKE.z+Math.sin(a)*LAKE.rz*R)-.35)/4.6*.7; for(let k=0;k<=K;k++){const q=k/K*R; pos.push(LAKE.x+Math.cos(a)*LAKE.rx*q,LAKE.y,LAKE.z+Math.sin(a)*LAKE.rz*q); nor.push(0,1,0); uv.push(k/K*.96,(LAKE.z+Math.sin(a)*LAKE.rz*q)*.5); if(i&&k){const o=(i-1)*(K+1)+k-1; idx.push(o,o+1,o+K+1,o+1,o+K+2,o+K+1);}} }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); const lk=make(true); lk.side=THREE.DoubleSide; const f=lk.onBeforeCompile; lk.onBeforeCompile=sh=>{f(sh); sh.fragmentShader=sh.fragmentShader.replace('uTime*.9)','uTime*.12)');}; lk.customProgramCacheKey=()=>'felt|lake'; const m=new THREE.Mesh(g,lk); m.receiveShadow=true; m.renderOrder=1; m.name='lake'; group.add(m); }
  // 魚影：水面のすぐ下をゆっくり回る
  const fg=new THREE.ShapeGeometry((()=>{const s=new THREE.Shape();s.moveTo(.34,0);s.quadraticCurveTo(.12,.13,-.2,.03);s.lineTo(-.38,.12);s.lineTo(-.33,0);s.lineTo(-.38,-.12);s.lineTo(-.2,-.03);s.quadraticCurveTo(.12,-.13,.34,0);return s;})()); fg.rotateX(-Math.PI/2);
  const fish=new THREE.InstancedMesh(fg,new THREE.MeshBasicMaterial({color:'#1f5560',transparent:true,opacity:.34,depthWrite:false}),14); fish.renderOrder=3; fish.frustumCulled=false;
  const spots=[[50.4,91,2.2],[48.6,88.6,1.1],[61.5,92.6,1.8],[52,93.4,1.6],[38.6,84,1.1],[66,94,2.4],[53,89.3,1]], d=new THREE.Object3D();
  const update=(time)=>{ for(let i=0;i<14;i++){const s=spots[i%spots.length],a=time*(.16+(i%5)*.02)*(i%2?1:-1)+i*2.1,R=s[2]*(.55+.4*Math.sin(time*.2+i)); d.position.set(s[0]+Math.cos(a)*R,.07,s[1]+Math.sin(a)*R*.7); d.rotation.y=-a-(i%2?1:-1)*Math.PI/2+Math.sin(time*3+i)*.12; d.scale.setScalar(.7+(i%3)*.25); d.updateMatrix(); fish.setMatrixAt(i,d.matrix);} fish.instanceMatrix.needsUpdate=true; };
  update(0); group.add(fish); return {group, update};
}
