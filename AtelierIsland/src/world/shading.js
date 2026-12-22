// 全部の材料に共通の「やわらかいフェルト」の見え方。濡れ、雪、風、遮蔽物の透過もここで足す。
import * as THREE from 'three';
export const U = {
  uTime:{value:0}, uWind:{value:1}, uWet:{value:0}, uSnow:{value:0}, uRain:{value:0},
  uFocus:{value:new THREE.Vector3()}, uFade:{value:1}, uRim:{value:new THREE.Color(1,1,1)}, uSky:{value:new THREE.Color(.8,.9,1)}, uGlow:{value:0}, uLife:{value:null},
};
// 島の色の戻りぐあい（districts/life.js）。屋外の島以外では白＝影響なし
{ const t=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1); t.needsUpdate=true; U.uLife.value=U.uLife.white=t; }
export const RIPPLE = /*glsl*/`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
// 雨粒の輪。xyは傾き、zは輪の明るさ
vec3 rainRings(vec2 p,float t){vec3 o=vec3(0);for(int k=0;k<2;k++){vec2 q=p*(k==0?1.7:2.6)+float(k)*17.3;vec2 c=floor(q);float r=h21(c+float(k)*7.);float ph=fract(t*(.75+r*.5)+r*7.);vec2 d=q-c-.5-(vec2(h21(c+3.1),h21(c+8.7))-.5)*.5;float l=length(d);float w=smoothstep(.055,.0,abs(l-ph*.42))*(1.-ph)*step(.18,r);o.xy+=d/max(l,.01)*w;o.z+=w;}return o;}
`;
/**
 * three標準の材料に手触りを足す。
 * wind: 'leaf'|'grass'|'cloth'  fade: カメラと人の間で透ける  fuzz: 縁の毛羽の明るさ  outdoor: 雨と雪を受ける
 */
export function felt(mat, {wind=null, fade=false, fuzz=.35, outdoor=true, puddle=false, extra=null, key=''} = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, mat.userData.uniforms || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vWPos; varying vec3 vWNor; uniform float uTime,uWind;${wind?'attribute float sway;':''}${extra?.vpars||''}`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
{vec3 wn=objectNormal;
#ifdef USE_INSTANCING
wn=mat3(instanceMatrix)*wn;
#endif
vWNor=normalize(mat3(modelMatrix)*wn);}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 wp0=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp0=instanceMatrix*wp0;
#endif
wp0=modelMatrix*wp0;
${wind==='leaf'?`float g=sin(uTime*1.1+wp0.x*.35+wp0.z*.28)*.6+sin(uTime*2.7+wp0.x*1.7+wp0.y*1.3)*.25;transformed.xz+=vec2(.055,.03)*g*sway*uWind;transformed.y+=.018*sin(uTime*3.1+wp0.x*4.+wp0.z*3.)*sway*uWind;`:''}
${wind==='grass'?`float g=sin(uTime*1.6+wp0.x*.6+wp0.z*.45)+.5*sin(uTime*3.7+wp0.x*2.1);transformed.x+=.05*g*sway*uWind;transformed.z+=.02*g*sway*uWind;`:''}
${wind==='cloth'?`float g=sin(uTime*2.1+wp0.x*1.9+wp0.y*1.1);transformed.z+=.07*g*sway*uWind;transformed.x+=.02*sin(uTime*1.4+wp0.y*2.)*sway*uWind;`:''}
vWPos=wp0.xyz;${extra?.vmain||''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWPos; varying vec3 vWNor; uniform float uTime,uWet,uSnow,uRain,uFade,uGlow; uniform vec3 uFocus,uRim,uSky;${outdoor?'uniform sampler2D uLife;':''}
${RIPPLE}${extra?.pars||''}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
${fade?`{vec3 a=uFocus+vec3(0.,.75,0.),ab=cameraPosition-a,ap=vWPos-a;float L=length(ab);float s=dot(ap,ab)/L;float rd=length(ap-ab*(s/L));
float k=(1.-smoothstep(.9,2.1,rd))*smoothstep(.5,1.3,s)*uFade;
float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(k*.9>ign)discard;}`:''}`)
    .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;
${outdoor?`float upw=clamp(vWNor.y,0.,1.);diffuseColor.rgb*=1.-uWet*.27*(.5+.5*upw);roughnessFactor=mix(roughnessFactor,max(.34,roughnessFactor*.5),uWet*(.35+.65*upw));
{float sn=uSnow*smoothstep(.42,.78,vWNor.y+vnoise(vWPos.xz*3.)*.22-.1);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),sn*.93);}`:''}
${puddle?'float pud=uWet*smoothstep(.5,.72,vnoise(vWPos.xz*.62+3.)*.75+vnoise(vWPos.xz*2.3)*.25)*smoothstep(.93,.99,vWNor.y)*step(vWPos.y,1.15);diffuseColor.rgb*=1.-pud*.42;roughnessFactor=mix(roughnessFactor,.07,pud);':''}
${extra?.color||''}
${outdoor?`{float lf=texture2D(uLife,vWPos.xz/vec2(112.,96.)).r;float lg=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(mix(vec3(lg),vec3(.62,.56,.47)*(.35+lg*1.1),.45),diffuseColor.rgb,lf);}`:''}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${puddle?'{vec3 r=rainRings(vWPos.xz,uTime)*uRain;normal=normalize(mix(normal,normalize((viewMatrix*vec4(r.x*.5,1.,r.y*.5,0.)).xyz),pud));}':''}
${extra?.normal||''}`)
    .replace('#include <opaque_fragment>', `{float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);outgoingLight+=diffuseColor.rgb*uRim*rim*${fuzz.toFixed(2)};}
${puddle?'{float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);outgoingLight=mix(outgoingLight,uSky*1.05,pud*(.3+.5*fr));}':''}
${extra?.out||''}
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `felt|${wind}|${fade}|${fuzz}|${outdoor}|${puddle}|${key}`;
  // 揺れる物は影も一緒に揺れる程度の差なので、影は標準の深度材料で済ませる
  return mat;
}
