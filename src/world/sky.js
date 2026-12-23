// 時刻と天気から、空・太陽・月・灯りの色をなめらかに決める。
import * as THREE from 'three';
import {U} from './shading.js';
import {smooth} from './terrain.js';
const K = [ // 時, 光の色, 強さ, 空からの光, 地面の照り返し, 強さ, 天頂, 中ほど, 地平, 灯り, 星
  [0,'#93a9e0',1.05,'#5668a8','#43395c',1.15,'#171d3f','#273060','#465089',1,1],
  [4.3,'#93a0d6',.9,'#5e6cac','#4a3e60',1.1,'#1f2750','#3b4479','#77709f',1,.8],
  [5.6,'#ffb59a',1.0,'#a5a9cf','#8a6f78',1.2,'#6d8fb5','#b9b7cb','#ffc4ae',.55,.12],
  [6.8,'#ffcfae',2.6,'#d8efe6','#e3bfa6',1.7,'#93cdce','#cfe6d8','#ffdcc6',.08,0],
  [8.8,'#ffe6cb',3.2,'#dcf3ec','#e2c6a8',1.8,'#86cbd2','#bfe5dc','#fff0da',0,0],
  [12,'#fff2dc',3.35,'#cfe7f4','#d3c39b',1.6,'#6fb8de','#a9dbe6','#e6f3e8',0,0],
  [15.5,'#ffe4b8',3.15,'#d8e8f0','#dcc19c',1.6,'#79b6d8','#b5d8dc','#fbecd0',0,0],
  [17.6,'#ffbc8a',2.5,'#dccfe0','#cfa08a',1.45,'#7f9fcb','#d9bfca','#ffc79e',.4,0],
  [18.8,'#e7a0a6',1.15,'#a9a3d6','#86687c',1.45,'#4a5596','#a07fae','#f0a08f',.92,.15],
  [20,'#93a5de',1.0,'#5f6cae','#483c60',1.15,'#20274f','#363f74','#6a659a',1,.8],
  [24,'#93a9e0',1.05,'#5668a8','#43395c',1.15,'#171d3f','#273060','#465089',1,1],
].map(k=>k.map((v,i)=>typeof v==='string'?new THREE.Color(v):v));
const pick = h => { let i=0; while (i<K.length-2 && K[i+1][0]<=h) i++; const a=K[i],b=K[i+1],t=smooth(0,1,(h-a[0])/(b[0]-a[0])); return a.map((v,j)=>v.isColor?v.clone().lerp(b[j],t):v+(b[j]-v)*t); };
const SUN = new THREE.Vector3(), MOON = new THREE.Vector3(-.5,.92,.62).normalize();
export function sunDirection(h, out=new THREE.Vector3()) { const t=(h-5.3)/13.6*Math.PI; return out.set(Math.cos(t)*.95,.3+Math.max(-.6,Math.sin(t))*.95,.66).normalize(); }

export function createSky(scene) {
  const uniforms = {uTop:{value:new THREE.Color()},uMid:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uStar:{value:0},uTime:U.uTime,uSun:{value:new THREE.Vector3()},uSunC:{value:new THREE.Color()},uMoon:{value:MOON},uCloud:{value:.45},uCloudC:{value:new THREE.Color()}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(230,40,24), new THREE.ShaderMaterial({uniforms,side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 vD;uniform vec3 uTop,uMid,uHor,uSun,uSunC,uMoon,uCloudC;uniform float uStar,uTime,uCloud;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+9.)*.15+n(p*9.1)*.08;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(uHor,uMid,smoothstep(0.,.22,y));c=mix(c,uTop,smoothstep(.12,.75,y));
float sd=max(dot(d,uSun),0.);c+=uSunC*(pow(sd,5.)*.12+pow(sd,60.)*.22)*(1.-uStar)*(1.-uCloud*.6);
vec2 g=d.xz/max(.12,d.y+.12);vec2 sg=floor(g*34.);float s=h(sg);vec2 sf=fract(g*34.)-.5;c+=uStar*step(.965,s)*smoothstep(.3*fract(s*91.),0.,length(sf))*vec3(1.,.95,.82)*(.6+.4*sin(uTime*1.7+s*90.))*smoothstep(.03,.25,d.y);
float md=dot(d,uMoon);c=mix(c,vec3(1.,.95,.82),smoothstep(.9988,.9991,md)*uStar);c+=vec3(.5,.55,.75)*pow(max(md,0.),90.)*.35*uStar;
float f=fb(g*.75+vec2(uTime*.006,0.));float f2=fb(g*.75+vec2(uTime*.006,0.)+uSun.xz*.16);float k=smoothstep(.62-uCloud*.42,.78-uCloud*.3,f)*smoothstep(.0,.16,d.y);
vec3 cc=uCloudC*(1.+clamp((f-f2)*1.4,-.12,.12));c=mix(c,cc,k*(.75+.2*uCloud));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}));
  dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'sky'; scene.add(dome);
  const s = {dome, lamp:0, haze:0, sunDir:new THREE.Vector3(0,1,.5), sunColor:new THREE.Color(), sunI:1, hemiSky:new THREE.Color(), hemiGround:new THREE.Color(), hemiI:1, fog:new THREE.Color(), night:0};
  const gray = new THREE.Color(), W = new THREE.Color();
  s.apply = (hour, cloudy, snow) => {
    const k = pick(hour), dayl = 1-k[10]; s.lamp = Math.min(1, k[9]+cloudy*.38); s.night = k[10];
    sunDirection(hour, SUN); const swap = smooth(18.6,19.4,hour)+(1-smooth(4.6,5.5,hour)); s.sunDir.copy(SUN).lerp(MOON,Math.min(1,swap)).normalize();
    const dip = 1-.75*(1-Math.abs(Math.min(1,swap)*2-1));
    const l = c => c.r*.3+c.g*.59+c.b*.11;
    const over = (c,amt,mul,tint) => { const v = l(c)*mul; gray.set(tint).multiplyScalar(v); return c.lerp(gray,amt); };
    s.haze = smooth(4.8,6.5,hour)*(1-smooth(8.5,10.5,hour));
    s.sunColor.copy(over(k[1],cloudy*.55,1,'#dfe6f2')); s.sunI = k[2]*(1-cloudy*.66)*dip;
    s.hemiSky.copy(over(k[3],cloudy*.45,.98,'#dfe5f4')); s.hemiGround.copy(k[4]); s.hemiI = k[5]*(1-cloudy*.04)+snow*.15;
    over(k[6],cloudy*.72,1.08,'#d2dcea'); over(k[7],cloudy*.7,1,'#dce0ea'); over(k[8],cloudy*.62,.94,'#ece2e2');
    uniforms.uTop.value.copy(k[6]); uniforms.uMid.value.copy(k[7]); uniforms.uHor.value.copy(k[8]); uniforms.uStar.value = k[10]*(1-cloudy); uniforms.uCloud.value = .42+cloudy*.6;
    uniforms.uSun.value.copy(SUN); uniforms.uSunC.value.copy(k[1]); uniforms.uCloudC.value.copy(k[8]).lerp(W.set('#ffffff'),.45*dayl*(1-cloudy*.6)).multiplyScalar(1-.12*cloudy);
    s.fog.copy(k[8]).lerp(k[7],.45); U.uSky.value.copy(k[7]).lerp(k[6],.35); U.uRim.value.copy(s.hemiSky).multiplyScalar(.6*s.hemiI+.35*dayl);
  };
  return s;
}

/** 金具の映り込み用の、小さな明るい部屋 */
export function makeEnv(renderer) {
  const sc = new THREE.Scene(), g = new THREE.SphereGeometry(10,24,16), c = new Float32Array(g.attributes.position.count*3), a=new THREE.Color('#fff1d8'), b=new THREE.Color('#8a6a4c'), m=new THREE.Color('#d9c5ad'), q=new THREE.Color();
  for (let i=0;i<c.length/3;i++) { const y=g.attributes.position.getY(i)/10; q.copy(m).lerp(y>0?a:b,Math.abs(y)); q.toArray(c,i*3); } g.setAttribute('color',new THREE.BufferAttribute(c,3));
  sc.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
  for (const [x,y,z,w,k] of [[4,6,3,3,'#fff6e2'],[-6,3,2,2,'#ffe3b0'],[1,4,-7,2.5,'#cfe8ec']]) { const p=new THREE.Mesh(new THREE.PlaneGeometry(w,w*1.4),new THREE.MeshBasicMaterial({color:new THREE.Color(k).multiplyScalar(5),side:THREE.DoubleSide})); p.position.set(x,y,z); p.lookAt(0,0,0); sc.add(p); }
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc,.03); pm.dispose(); return rt;
}
