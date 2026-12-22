// 島の見え方の芯。元のブラウザ版（three.js r188 の標準材料＋フェルトの手触り）と同じ計算を、Unity の灯りを使わずに一回の描画で行う。
// 約束: 位置と向きはすべてゲームの座標（x 右、y 上、z 手前）。HLSL と GLSL の両方で読める書き方だけを使う
//       （Tools/WorldExport/viewer.js が同じファイルを GLSL に読みかえて、書き出しの確かめに使うため）。行列と float3x3 は使わない。
#ifndef ATELIER_CORE
#define ATELIER_CORE

uniform float4 _ATime;      // x:時間 y:風 z:色空間(1=ガンマ) w:手前の物を透かす強さ
uniform float4 _AWeather;   // x:ぬれ y:雪 z:雨 w:色の戻りを使うか
uniform float4 _AGlow;      // x:灯り y:窓の灯り z:火
uniform float4 _AFocus;     // xyz:注目点
uniform float4 _ARim; uniform float4 _ASkyC;
uniform float4 _AFog; uniform float4 _AFogR;                 // 色は sRGB。R は x:近 y:遠 z:使う
uniform float4 _ASunDir; uniform float4 _ASunCol; uniform float4 _AHemiSky; uniform float4 _AHemiGround;
uniform float4 _APtPos[8]; uniform float4 _APtCol[8];        // pos.w:届く距離 col.w:弱まり方
uniform float4 _ASpPos[6]; uniform float4 _ASpDir[6]; uniform float4 _ASpCol[6]; uniform float4 _ASpCone[6];   // 0番だけが影を持つ
uniform float4 _ALights;    // x:点の灯りの数 y:絞った灯りの数
uniform float4 _AShA[4]; uniform float4 _AShB[4]; uniform float4 _AShAP; uniform float4 _AShBP;   // 影の写し方。P は x:有効 y:画素数 z:深さのずれ w:ぼかし
uniform float4 _AShN;       // x,y:面の向きへのずれ
uniform sampler2D _AShAMap; uniform sampler2D _AShBMap; uniform sampler2D _AEnv; uniform sampler2D _ADfg; uniform sampler2D _ALife;

static const float A_PI = 3.14159265359;
float sq(float v) { return v*v; }
float3 toLinear3(float3 c) { return lerp(c/12.92, pow(max((c+0.055)/1.055, float3(0.0,0.0,0.0)), float3(2.4,2.4,2.4)), step(float3(0.04045,0.04045,0.04045), c)); }
float3 toSrgb3(float3 c) { c = max(c, float3(0.0,0.0,0.0)); return lerp(c*12.92, 1.055*pow(c, float3(0.41666,0.41666,0.41666))-0.055, step(float3(0.0031308,0.0031308,0.0031308), c)); }
// 最後の一手。sRGB の値を受け取り、色空間に合わせて返す
float4 finish(float3 srgb, float a) { return float4(_ATime.z > 0.5 ? srgb : toLinear3(saturate(srgb)), a); }

float h21(float2 p) { p = frac(p*float2(123.34,456.21)); p += dot(p, p+45.32); return frac(p.x*p.y); }
float vnoise(float2 p) { float2 i = floor(p), f = frac(p); f = f*f*(3.0-2.0*f); return lerp(lerp(h21(i),h21(i+float2(1.0,0.0)),f.x), lerp(h21(i+float2(0.0,1.0)),h21(i+float2(1.0,1.0)),f.x), f.y); }
float ign(float2 px) { return frac(52.9829189*frac(dot(px, float2(0.06711056,0.00583715)))); }
// 雨粒の輪。xy は傾き、z は輪の明るさ
float3 rainRings(float2 p, float t) {
  float3 o = float3(0.0,0.0,0.0);
  for (int k=0; k<2; k++) { float K = float(k); float2 q = p*(k==0?1.7:2.6)+K*17.3; float2 c = floor(q); float r = h21(c+K*7.0); float ph = frac(t*(0.75+r*0.5)+r*7.0); float2 d = q-c-0.5-(float2(h21(c+3.1),h21(c+8.7))-0.5)*0.5; float l = length(d); float w = smoothstep(0.055,0.0,abs(l-ph*0.42))*(1.0-ph)*step(0.18,r); o.xy += d/max(l,0.01)*w; o.z += w; }
  return o;
}
float3 neutral(float3 c) {
  float x = min(c.r, min(c.g, c.b)); float off = x < 0.08 ? x-6.25*x*x : 0.04; c -= off; float peak = max(c.r, max(c.g, c.b));
  if (peak < 0.76) return c;
  float np = 1.0-0.0576/(peak+0.24-0.76); c *= np/peak; float g = 1.0-1.0/(0.15*(peak-np)+1.0); return lerp(c, float3(np,np,np), g);
}
float3 fogged(float3 srgb, float depth) { return _AFogR.z > 0.5 ? lerp(srgb, _AFog.rgb, smoothstep(_AFogR.x, _AFogR.y, depth)) : srgb; }
/** 光の計算が終わった色を、画面の色にする */
float4 tone(float3 c, float a, float depth) { return finish(fogged(toSrgb3(neutral(c)), depth), a); }

// 風。kind 1:葉 2:草 3:布
float3 windMove(float3 p, float3 w, float kind, float sway) {
  float t = _ATime.x, k = sway*_ATime.y;
  if (kind > 2.5) { float g = sin(t*2.1+w.x*1.9+w.y*1.1); p.z += 0.07*g*k; p.x += 0.02*sin(t*1.4+w.y*2.0)*k; }
  else if (kind > 1.5) { float g = sin(t*1.6+w.x*0.6+w.z*0.45)+0.5*sin(t*3.7+w.x*2.1); p.x += 0.05*g*k; p.z += 0.02*g*k; }
  else if (kind > 0.5) { float g = sin(t*1.1+w.x*0.35+w.z*0.28)*0.6+sin(t*2.7+w.x*1.7+w.y*1.3)*0.25; p.x += 0.055*g*k; p.z += 0.03*g*k; p.y += 0.018*sin(t*3.1+w.x*4.0+w.z*3.0)*k; }
  return p;
}
/** カメラと人の間にある物を、点々に透かす */
float hidden(float3 w, float3 cam, float2 px) {
  float3 a = _AFocus.xyz+float3(0.0,0.75,0.0), ab = cam-a, ap = w-a; float L = length(ab); float s = dot(ap,ab)/L; float rd = length(ap-ab*(s/L));
  float k = (1.0-smoothstep(0.9,2.1,rd))*smoothstep(0.5,1.3,s)*_ATime.w; return step(ign(px), k*0.9-1e-5);
}
/** 模様の明るさを凹凸として向きに足す。h は手前・右・上の三つの高さ */
float3 bumped(float3 pos, float3 n, float2 dh, float face) {
  float3 sx = normalize(ddx(pos)), sy = normalize(ddy(pos)); float3 r1 = cross(sy,n), r2 = cross(n,sx); float d = dot(sx,r1)*face; return normalize(abs(d)*n-sign(d)*(dh.x*r1+dh.y*r2));
}

// ---- 影 ----
float3 shadowUv(float4 a, float4 b, float4 c, float4 d, float3 p) { float4 q = float4(p,1.0); float w = dot(d,q); return float3(dot(a,q),dot(b,q),dot(c,q))/w*0.5+0.5; }
float shadowTap(float v, float z) { return z <= v ? 1.0 : 0.0; }
#define A_SHADOW_FN(NAME, MAP) \
float NAME(float3 q, float4 P, float2 px) { \
  if (P.x < 0.5 || q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0; \
  float z = q.z-P.z, phi = ign(px)*6.2831853, s = 0.0; \
  for (int i=0; i<5; i++) { float r = sqrt((float(i)+0.5)/5.0), th = float(i)*2.399963229728653+phi; \
    float2 g = (q.xy+float2(cos(th),sin(th))*r*P.w/P.y)*P.y-0.5, f = frac(g), o = (floor(g)+0.5)/P.y; float e = 1.0/P.y; \
    s += lerp(lerp(shadowTap(A_LOD(MAP,A_VFLIP(o),0.0).r,z), shadowTap(A_LOD(MAP,A_VFLIP(o+float2(e,0.0)),0.0).r,z), f.x), lerp(shadowTap(A_LOD(MAP,A_VFLIP(o+float2(0.0,e)),0.0).r,z), shadowTap(A_LOD(MAP,A_VFLIP(o+float2(e,e)),0.0).r,z), f.x), f.y); } \
  return s*0.2; }
A_SHADOW_FN(shadowA, _AShAMap)
A_SHADOW_FN(shadowB, _AShBMap)

// ---- 光 ----
struct Mat { float3 diff; float3 base; float metal; float rough; float env; float3 sheen; float sheenR; float recv; float3 shn; };   // shn:影をずらす向き（両面でも裏返さない）
struct Lit { float3 direct; float3 indirect; float3 spec; float3 irr; };
float3 fresnel(float3 f0, float vh) { float f = exp2((-5.55473*vh-6.98316)*vh); return f0*(1.0-f)+f; }
float sheenDG(float nv, float r) { float r2 = r*r, ri = 1.0/(r+0.1); return saturate(exp((-1.9362+1.0678*r+0.4573*r2-0.8469*ri)*nv+(-0.6014+0.5538*r-0.4670*r2-0.1255*ri))); }
float3 hemiSpec(float3 v, float rough) {
  float al = rough*rough, t = 2.0*al/(1.0+al), d = v.y, hw = 0.5*length(float2(ddx(d),ddy(d))), lw = t*t*(1.0-d*d); float up = sqrt(sq(d+hw)+lw), lo = sqrt(sq(d-hw)+lw);
  return lerp(_AHemiGround.rgb, _AHemiSky.rgb, saturate(d/max(up+lo,2e-4)+0.5))/A_PI;
}
// 映り込み。粗さごとに焼いた六段の正距円筒図
float3 envRow(float3 v, float k) { float2 u = float2(atan2(v.x,v.z)/6.2831853+0.5, asin(clamp(v.y,-1.0,1.0))/A_PI+0.5); return A_LOD(_AEnv, float2(u.x, (k+clamp(u.y,0.004,0.996))/6.0), 0.0).rgb; }
float3 envAt(float3 v, float mip) { float k = floor(mip); return lerp(envRow(v,k), envRow(v,min(k+1.0,5.0)), mip-k); }

void addLight(Mat m, float3 N, float3 V, float3 L, float3 col, float3 spec0, float3 comp, inout Lit o, inout float3 sheen) {
  float nl = saturate(dot(N,L)); float3 irr = nl*col; if (nl <= 0.0) return;
  float3 H = normalize(L+V); float nv = saturate(dot(N,V)), nh = saturate(dot(N,H)), vh = saturate(dot(V,H));
  if (m.sheenR > 0.0) { float al = m.sheenR*m.sheenR, ia = 1.0/al; float D = (2.0+ia)*pow(max(1.0-nh*nh,0.0078125), ia*0.5)/(2.0*A_PI); float Vn = saturate(1.0/(4.0*(nl+nv-nl*nv)+1e-5)); sheen += irr*m.sheen*(D*Vn); irr *= 1.0-max(m.sheen.r,max(m.sheen.g,m.sheen.b))*max(sheenDG(nv,m.sheenR),sheenDG(nl,m.sheenR)); }
  float a = m.rough*m.rough, a2 = a*a; float vg = 0.5/max(nl*sqrt(a2+(1.0-a2)*nv*nv)+nv*sqrt(a2+(1.0-a2)*nl*nl), 1e-6); float dn = nh*nh*(a2-1.0)+1.0;
  o.spec += irr*fresnel(spec0,vh)*(vg*a2/(A_PI*dn*dn))*comp; o.direct += irr*m.diff/A_PI*(1.0-fresnel(float3(0.04,0.04,0.04),vh));
}
/** すべての灯りを当てる。n0 は凹凸を足す前の向き */
Lit light(Mat m, float3 P, float3 N, float3 n0, float3 V, float2 px, out float3 sheen) {
  Lit o; o.direct = float3(0.0,0.0,0.0); o.indirect = o.direct; o.spec = o.direct; o.irr = o.direct; sheen = o.direct;
  float3 dn = max(abs(ddx(n0)), abs(ddy(n0))); m.rough = min(max(m.rough,0.045)+max(dn.x,max(dn.y,dn.z)), 1.0);
  float nv = saturate(dot(N,V)); float2 fab = A_LOD(_ADfg, float2(m.rough,nv), 0.0).rg; float3 spec0 = lerp(float3(0.04,0.04,0.04), m.base, m.metal); float3 comp = 1.0+spec0*(1.0/(fab.x+fab.y)-1.0);
  if (_ASunCol.a > 0.5) { float s = m.recv > 0.5 ? shadowA(shadowUv(_AShA[0],_AShA[1],_AShA[2],_AShA[3], P+m.shn*_AShN.x), _AShAP, px) : 1.0; addLight(m,N,V,_ASunDir.xyz,_ASunCol.rgb*s,spec0,comp,o,sheen); }
  int i; for (i=0; i<8; i++) { if (float(i) >= _ALights.x) break; float3 d = _APtPos[i].xyz-P; float l = length(d); float at = 1.0/max(pow(l,_APtCol[i].w),0.01)*sq(saturate(1.0-sq(sq(l/_APtPos[i].w)))); if (at > 0.0) addLight(m,N,V,d/l,_APtCol[i].rgb*at,spec0,comp,o,sheen); }
  for (i=0; i<6; i++) { if (float(i) >= _ALights.y) break; float3 d = _ASpPos[i].xyz-P; float l = length(d); d /= l; float k = smoothstep(_ASpCone[i].x,_ASpCone[i].y,dot(d,_ASpDir[i].xyz)); if (k <= 0.0) continue;
    k *= 1.0/max(pow(l,_ASpCone[i].z),0.01)*sq(saturate(1.0-sq(sq(l/_ASpPos[i].w)))); if (i == 0 && m.recv > 0.5 && k > 0.0) k *= shadowB(shadowUv(_AShB[0],_AShB[1],_AShB[2],_AShB[3], P+m.shn*_AShN.y), _AShBP, px); addLight(m,N,V,d,_ASpCol[i].rgb*k,spec0,comp,o,sheen); }
  // まわりからの光
  float3 irr = lerp(_AHemiGround.rgb,_AHemiSky.rgb,0.5*N.y+0.5); float3 R = reflect(-V,N); float r4 = sq(sq(m.rough)); float3 rv = normalize(lerp(R,N,r4)); float3 rad = hemiSpec(rv,m.rough);
  if (m.env > 0.0) { irr += A_PI*envAt(N,5.0)*m.env; rad += envAt(rv, 5.0*m.rough*(2.0-m.rough))*m.env; }
  float Ess = fab.x+fab.y, Ems = 1.0-Ess; float3 F0 = float3(0.04,0.04,0.04), sd = F0*fab.x+fab.y, sm = m.base*fab.x+fab.y; float3 fa = F0+(1.0-F0)*0.047619, fm = m.base+(1.0-m.base)*0.047619; float3 md = sd*fa/(1.0-Ems*fa)*Ems, mm = sm*fm/(1.0-Ems*fm)*Ems;
  float se = 1.0; if (m.sheenR > 0.0) { float al = sheenDG(nv,m.sheenR); sheen += irr*m.sheen*al/A_PI; se = 1.0-max(m.sheen.r,max(m.sheen.g,m.sheen.b))*al; }
  o.irr = irr; o.indirect = irr*m.diff/A_PI*(1.0-sd-md)*se; o.spec += rad*lerp(sd+md,sm+mm,m.metal)*se; return o;
}
#endif
