// 雨・雪・跳ね返り・花びら・灯りのにじみ。動きは全部GPU側で計算する。
import * as THREE from 'three';
import {U} from './shading.js';
import {WIDTH, HEIGHT, rng} from './terrain.js';

function inst(base, n, seed) { const g=new THREE.InstancedBufferGeometry(); g.index=base.index; g.setAttribute('position',base.attributes.position); g.setAttribute('uv',base.attributes.uv); const r=rng(seed),a=new Float32Array(n*4); for(let i=0;i<a.length;i++) a[i]=r(); g.setAttribute('rnd',new THREE.InstancedBufferAttribute(a,4)); g.instanceCount=n; return g; }
export function createWeather(hTex, t) {
  const group=new THREE.Group(), C=new THREE.Vector3(), light={value:new THREE.Color(1,1,1)};
  const u={uTime:U.uTime,uC:{value:C},uAmt:{value:0},uH:{value:hTex},uL:light,uMotion:{value:1}};
  const mk=(g,vs,fs,uni,blend=THREE.NormalBlending)=>{ const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,blending:blend,side:THREE.DoubleSide,vertexShader:`attribute vec4 rnd;varying vec2 vUv;varying float vA;uniform vec3 uC,uL;uniform float uTime,uAmt,uMotion;uniform sampler2D uH;float hgt(vec2 p){return max(texture2D(uH,(p*2.+.5)/vec2(${t.nx}.,${t.nz}.)).r,0.);}\n`+vs,fragmentShader:'varying vec2 vUv;varying float vA;uniform vec3 uL;\n'+fs})); m.frustumCulled=false; m.renderOrder=6; group.add(m); return m; };
  const rainU={...u,uAmt:{value:0}}, snowU={...u,uAmt:{value:0}}, petU={...u,uAmt:{value:1}};
  const rain=mk(inst(new THREE.PlaneGeometry(1,1),1500,1),`void main(){vUv=uv;float sp=11.+rnd.w*4.;vec3 b=vec3(26.,15.,26.);vec3 p=rnd.xyz*b;p.y-=uTime*sp;p.x-=uTime*1.1;p=mod(p-uC,b)-b*.5+uC;p.y+=4.;vec3 dir=normalize(vec3(-.09,-1.,0.));vec3 side=normalize(cross(dir,cameraPosition-p));vec3 w=p+side*position.x*.017+dir*position.y*(.42+rnd.w*.4);vA=uAmt*step(rnd.x*.999,uAmt)*(.55+.45*rnd.z)*smoothstep(5.,10.,distance(cameraPosition,p))*step(hgt(p.xz)-.2,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    `void main(){float a=smoothstep(0.,.5,vUv.y)*smoothstep(1.,.8,vUv.y)*(1.-abs(vUv.x-.5)*2.);gl_FragColor=vec4(uL,a*vA*.62);\n#include <colorspace_fragment>\n}`,rainU);
  const splash=mk(inst(new THREE.PlaneGeometry(1,1),420,2),`void main(){vUv=uv;float k=uTime*(1.6+rnd.w)+rnd.z*9.;float c=floor(k),f=fract(k);vec2 q=fract(rnd.xy+vec2(.618,.377)*c);vec2 b=vec2(24.,20.);vec2 p=mod(q*b-uC.xz,b)-b*.5+uC.xz+vec2(0.,-3.);float y=hgt(p);vec3 r=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]));float s=.07+.13*f;vec3 w=vec3(p.x,y+.05,p.y)+r*position.x*s*1.5+vec3(0.,1.,0.)*(position.y+.45)*s*(1.1-f*.5);vA=uAmt*(1.-f)*smoothstep(0.,.12,f);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    `void main(){vec2 p=(vUv-vec2(.5,.08))*vec2(2.,1.);float d=length(p);float a=smoothstep(.1,.0,abs(d-.72))*step(0.,p.y)*(.35+.65*step(.45,fract(atan(p.y,p.x)*2.3)));gl_FragColor=vec4(uL,a*vA*.75);\n#include <colorspace_fragment>\n}`,rainU);
  const snow=mk(inst(new THREE.PlaneGeometry(1,1),900,3),`void main(){vUv=uv;vec3 b=vec3(26.,14.,26.);vec3 p=rnd.xyz*b;p.y-=uTime*(.75+rnd.w*.5);p.x+=sin(uTime*.7+rnd.y*20.)*.5-uTime*.25;p.z+=cos(uTime*.5+rnd.x*20.)*.4;p=mod(p-uC,b)-b*.5+uC;p.y+=4.;vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*(.045+.06*rnd.w);vA=uAmt*step(rnd.x*.999,uAmt)*step(hgt(p.xz),p.y);gl_Position=projectionMatrix*v;}`,
    `void main(){float d=length(vUv-.5)*2.;gl_FragColor=vec4(mix(uL,vec3(1.),.4),smoothstep(1.,.35,d)*vA*.92);\n#include <colorspace_fragment>\n}`,snowU);
  const petals=mk(inst(new THREE.PlaneGeometry(.11,.075,2,1),46,4),`void main(){vUv=uv;vec3 b=vec3(24.,7.,22.);vec3 p=rnd.xyz*b;p.y-=uTime*(.28+rnd.w*.2);p.x+=uTime*.42+sin(uTime*.9+rnd.x*30.)*.4;p=mod(p-uC,b)-b*.5+uC;p.y+=2.4;float a=uTime*(1.2+rnd.w)+rnd.y*20.,c=cos(a),s=sin(a);vec3 q=position;q.z+=abs(q.x)*.5;q.yz=mat2(c,-s,s,c)*q.yz;q.xz=mat2(c,s,-s,c)*q.xz;vA=uAmt*step(hgt(p.xz)+.03,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);}`,
    `void main(){vec2 p=(vUv-.5)*2.;float d=length(p*vec2(1.,1.1+p.x*.5));if(d>1.||vA<.05)discard;gl_FragColor=vec4(uL*mix(vec3(.96,.62,.52),vec3(1.,.83,.74),vUv.x),vA);\n#include <colorspace_fragment>\n}`,petU);
  return {group, set(rainAmt, snowAmt, center, lightColor, reduced) {
    C.copy(center); light.value.copy(lightColor); rainU.uAmt.value=rainAmt*(reduced?.45:1); snowU.uAmt.value=snowAmt*(reduced?.5:1); petU.uAmt.value=(1-Math.max(rainAmt,snowAmt))*(reduced?0:1);
    rain.visible=splash.visible=rainAmt>.01; snow.visible=snowAmt>.01; petals.visible=petU.uAmt.value>.02; splash.visible&&=!reduced; } };
}
/** 灯りのまわりの、やわらかいにじみ */
export function createHalos(max=400) {
  const g=new THREE.BufferGeometry(), A=new THREE.Float32BufferAttribute(max*3,3); g.setAttribute('position',A); g.setDrawRange(0,0); const uni={uK:{value:0},uH:{value:810}};
  const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:'uniform float uH;void main(){vec4 v=viewMatrix*vec4(position,1.);v.z+=.35;gl_Position=projectionMatrix*v;gl_PointSize=uH*2.6*projectionMatrix[1][1]*.5/gl_Position.w;}',fragmentShader:'uniform float uK;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),2.6);gl_FragColor=vec4(vec3(1.,.66,.3)*a*uK*.62,a);}'})); m.frustumCulled=false; m.renderOrder=7;
  return {mesh:m, points(list){ const n=Math.min(max,list.length); for(let i=0;i<n;i++) A.setXYZ(i,list[i].x,list[i].y,list[i].z); A.needsUpdate=true; g.setDrawRange(0,n); }, set(k,h){uni.uK.value=k;uni.uH.value=h;m.visible=k>.01;}};
}
