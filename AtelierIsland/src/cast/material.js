// 毛・布・金・絵具を1枚の材質で描き分ける。頂点ごとの質感と、共有の繊維模様、刺繍の絵を重ねる。
import * as THREE from 'three';

let fibre=null;
// R:毛の筋 G:織り目 B:毛先の粒 A:大きなまだら。端がつながる共有模様
export function fibreTexture(){
  if(fibre)return fibre;
  const S=256,d=new Uint8Array(S*S*4),R=new Float32Array(S*S);let s=12345;const rnd=()=>((s=Math.imul(s^(s>>>15),2246822519)+0x9e3779b9|0)>>>0)/4294967296;
  for(let i=0;i<4200;i++){let x=rnd()*S,y=rnd()*S;const l=14+rnd()*20,v=.35+rnd()*.65;let a=(rnd()-.5)*.9;const da=(rnd()-.5)*.03;
    for(let t=0;t<l;t++){const k=v*Math.sin(Math.PI*(t+.5)/l),p=(((y|0)%S+S)%S)*S+(((x|0)%S+S)%S);R[p]=Math.max(R[p]*.6,k);x+=Math.sin(a);y+=Math.cos(a);a+=da;}}
  const lat=(n)=>{const g=new Float32Array(n*n);for(let i=0;i<g.length;i++)g[i]=rnd();return (x,y)=>{x*=n/S;y*=n/S;const i=x|0,j=y|0,u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v),q=(m,k)=>g[(k%n)*n+(m%n)];return (q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b;};};
  const n1=lat(8),n2=lat(19),n3=lat(43),h=lat(86);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const p=y*S+x,q=p*4;d[q]=255*Math.min(1,R[p]*.85+.1*rnd());
    const w=((x+((y>>2)&1)*2)&3)/3,k=Math.sin((y&3)/4*Math.PI*2)*.5+.5;d[q+1]=255*(.25+.5*(w*.5+k*.5)+.25*rnd());
    d[q+2]=255*(h(x,y)*.75+rnd()*.25);d[q+3]=255*(n1(x,y)*.45+n2(x,y)*.35+n3(x,y)*.2);}
  fibre=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);fibre.wrapS=fibre.wrapT=THREE.RepeatWrapping;fibre.magFilter=THREE.LinearFilter;fibre.minFilter=THREE.LinearMipmapLinearFilter;fibre.generateMipmaps=true;fibre.anisotropy=4;fibre.needsUpdate=true;
  return fibre;
}
let blank=null;
export const blankTexture=()=>blank??=(()=>{const t=new THREE.DataTexture(new Uint8Array(4),1,1);t.needsUpdate=true;return t;})();

const VS_HEAD=`attribute vec4 aMat;attribute vec4 aEx;attribute vec2 aUv;
varying vec4 vMat;varying vec4 vEx;varying vec2 vDUv;varying vec3 vRest;varying vec3 vRestN;
#ifdef FUR_SHELL
attribute float aShell;varying float vShell;
#endif
`;
const FS_HEAD=`uniform sampler2D uFibre;uniform sampler2D uDecal;uniform vec3 uTint;uniform float uBlush;uniform vec4 uCheek;uniform vec3 uCheekCol;uniform vec3 uMosA;uniform vec3 uMosB;uniform float uFine;
varying vec4 vMat;varying vec4 vEx;varying vec2 vDUv;varying vec3 vRest;varying vec3 vRestN;
#ifdef FUR_SHELL
varying float vShell;
#endif
vec4 tri(float s,vec3 w){return texture2D(uFibre,vRest.zy*s)*w.x+texture2D(uFibre,vRest.xz*s)*w.y+texture2D(uFibre,vRest.xy*s)*w.z;}
vec3 bumpN(vec3 pos,vec3 n,float h,float fd){vec3 sx=dFdx(pos),sy=dFdy(pos),a=cross(sy,n),b=cross(n,sx);float det=dot(sx,a)*fd;vec3 g=sign(det)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(det)*n-g);}
`;
const COLOR=`#include <color_fragment>
vec3 tw=pow(abs(normalize(vRestN)),vec3(5.));tw/=(tw.x+tw.y+tw.z);
vec4 fb=tri(3.6,tw);
float furry=vMat.z*(1.-vMat.w)*step(.5,vMat.x),hgt=0.;
#ifdef FUR_SHELL
 vec4 fs=tri(9.,tw);
 if(fs.r*.62+fs.b*.36<vShell*.60+.10)discard;
 diffuseColor.rgb*=.93+.10*vShell;
#endif
diffuseColor.rgb*=mix(1.,1.-.13*uFine+.34*uFine*fb.r,furry*.85);
diffuseColor.rgb*=mix(1.,.88+.24*fb.a,.6);
if(vMat.w>0.){vec4 wv=tri(9.,tw);diffuseColor.rgb*=mix(1.,.80+.38*wv.g,vMat.w*.75);hgt+=wv.g*.0011*vMat.w;}
hgt+=fb.r*.0024*furry;
if(vEx.y>0.){vec4 m1=tri(2.3,tw);float m=m1.a+.22*(fb.a-.5);
 float g=smoothstep(.505,.53,m),e=smoothstep(.47,.505,m)*(1.-g);
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(uMosA,uMosB,smoothstep(.4,.75,fb.r+.3*fb.a)),g*vEx.y*.88);diffuseColor.rgb*=1.-e*.18*vEx.y;hgt+=g*.004*vEx.y;}
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*uTint,vEx.z);
float decalA=0.,goldA=0.;
{vec4 dc=texture2D(uDecal,vDUv);
 #ifdef FUR_SHELL
  dc*=.92;
 #endif
 decalA=dc.a;vec3 dcol=dc.rgb;
 vec3 cp=vec3(abs(vRest.x),vRest.yz)-uCheek.xyz;float ck=exp(-dot(cp,cp)/(uCheek.w*uCheek.w));
 dcol=mix(dcol,uCheekCol*dc.a*1.05,clamp(uBlush*ck*vEx.w,0.,1.)*step(.001,dc.a)*.7);
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,uCheekCol,.75),clamp(uBlush*.62,0.,.85)*ck*ck*max(furry,step(.01,vEx.w)));
 goldA=smoothstep(.22,.42,(dc.r-dc.b)/max(dc.a,.01))*dc.a*step(.2,vMat.w);
 dcol*=mix(1.,.8+.4*fb.r,.7);
 diffuseColor.rgb=diffuseColor.rgb*(1.-dc.a)+dcol;hgt+=dc.a*.0022*step(.05,vMat.z+vMat.w);}
`;
const LIGHT=`#include <lights_physical_fragment>
material.sheenColor=mix(vec3(1.),diffuseColor.rgb*1.6+.12,.72)*vMat.z*.34*(1.-goldA);
material.sheenRoughness=mix(.42,.6,vMat.w);
`;
const OUT=`
{ vec3 irr=irradiance*RECIPROCAL_PI+reflectedLight.directDiffuse/max(diffuseColor.rgb+.08,vec3(.1))*.55;
 float amb=dot(irr,vec3(.34));vec3 V=normalize(vViewPosition);float nv=clamp(dot(normal,V),0.,1.);
 vec3 rW=transformNormalByInverseViewMatrix(reflect(-V,normal),viewMatrix);
 #ifndef USE_ENVMAP
 float met=max(vMat.y,goldA*.45);
 float sky=smoothstep(-.35,.75,rW.y),band=smoothstep(.05,.22,rW.y)*(1.-smoothstep(.3,.62,rW.y));
 vec3 env=mix(vec3(.46,.38,.30),vec3(1.30,1.28,1.24),sky)+band*.55+pow(max(rW.y,0.),18.)*1.2;
 outgoingLight+=env*diffuseColor.rgb*amb*met*1.15;
 float gl=(1.-smoothstep(.1,.45,vMat.x))*(1.-vMat.y);
 outgoingLight+=env*amb*gl*(.05+.5*pow(1.-nv,4.));
 #endif
 outgoingLight+=diffuseColor.rgb*irr*pow(1.-nv,2.6)*vMat.z*.34;
}
#include <opaque_fragment>`;

export function createMaterial({decal,uniforms,shell=false}){
  const m=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:1,metalness:0,sheen:1,sheenColor:0xffffff,sheenRoughness:.5});
  m.defines={...m.defines};if(shell)m.defines.FUR_SHELL='';
  m.onBeforeCompile=(s)=>{
    Object.assign(s.uniforms,uniforms,{uFibre:{value:fibreTexture()},uDecal:{value:decal}});
    s.vertexShader=VS_HEAD+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vMat=aMat;vEx=aEx;vDUv=aUv;vRest=position;vRestN=normal;
#ifdef FUR_SHELL
vShell=aShell;transformed+=(normal+vec3(0.,-.55*aShell,0.))*aShell*aEx.x;
#endif`);
    s.fragmentShader=FS_HEAD+s.fragmentShader.replace('#include <color_fragment>',COLOR)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(vMat.x,.62,decalA*.5),.42,goldA);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=max(vMat.y*.8,goldA*.4);')
      .replace('#include <normal_fragment_maps>',shell?'':'normal=bumpN(-vViewPosition,normal,hgt,faceDirection);')
      .replace('#include <lights_physical_fragment>',LIGHT).replace('#include <opaque_fragment>',OUT);
  };
  m.customProgramCacheKey=()=>'atelier-cast-'+(shell?1:0);
  return m;
}
