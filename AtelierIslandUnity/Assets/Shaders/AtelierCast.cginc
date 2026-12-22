// 毛・布・金・絵具を一枚で描き分ける、人物の面。
#ifndef ATELIER_CAST
#define ATELIER_CAST
uniform sampler2D _Fibre; uniform sampler2D _Decal;
uniform float4 _Tint; uniform float4 _Cheek; uniform float4 _CheekCol; uniform float4 _MosA; uniform float4 _MosB; uniform float4 _Look;   // Look x:頬の赤み y:毛の濃淡 z:毛の層か
struct Body { float3 P; float3 N; float3 col; float4 mat; float4 ex; float2 uv; float3 rest; float3 restN; float shell; float2 px; float depth; float3 cam; };
float4 tri(float3 p, float s, float3 w) { return tex2D(_Fibre,p.zy*s)*w.x+tex2D(_Fibre,p.xz*s)*w.y+tex2D(_Fibre,p.xy*s)*w.z; }
float4 castFrag(Body s) {
  float3 V = normalize(s.cam-s.P), n0 = normalize(s.N), N = n0, c = s.col, r0 = s.rest; float3 tw = pow(abs(normalize(s.restN)),float3(5.0,5.0,5.0)); tw /= tw.x+tw.y+tw.z;
  float4 fb = tri(r0,3.6,tw), fs = tri(r0,9.0,tw), mo = tri(r0,2.3,tw), dc = tex2D(_Decal,s.uv); float furry = s.mat.z*(1.0-s.mat.w)*step(0.5,s.mat.x), hgt = 0.0, fine = _Look.y;
  if (_Look.z > 0.5) { if (fs.r*0.62+fs.b*0.36 < s.shell*0.60+0.10) discard; c *= 0.93+0.10*s.shell; }
  c *= lerp(1.0,1.0-0.13*fine+0.34*fine*fb.r,furry*0.85); c *= lerp(1.0,0.88+0.24*fb.a,0.6);
  if (s.mat.w > 0.0) { c *= lerp(1.0,0.80+0.38*fs.g,s.mat.w*0.75); hgt += fs.g*0.0011*s.mat.w; }
  hgt += fb.r*0.0024*furry;
  if (s.ex.y > 0.0) { float m = mo.a+0.22*(fb.a-0.5), g = smoothstep(0.505,0.53,m), e = smoothstep(0.47,0.505,m)*(1.0-g); c = lerp(c,lerp(_MosA.rgb,_MosB.rgb,smoothstep(0.4,0.75,fb.r+0.3*fb.a)),g*s.ex.y*0.88); c *= 1.0-e*0.18*s.ex.y; hgt += g*0.004*s.ex.y; }
  c = lerp(c,c*_Tint.rgb,s.ex.z);
  float gold; { // 刺繍の絵。色は濃さを掛けて焼いてある
    float a0 = max(dc.a,0.002); dc.rgb = toLinear3(dc.rgb); if (_Look.z > 0.5) dc *= 0.92; float3 q = dc.rgb, cp = float3(abs(r0.x),r0.yz)-_Cheek.xyz; float ck = exp(-dot(cp,cp)/(_Cheek.w*_Cheek.w)), bl = _Look.x;
    q = lerp(q,_CheekCol.rgb*dc.a*1.05,clamp(bl*ck*s.ex.w,0.0,1.0)*step(0.001,dc.a)*0.7); c = lerp(c,lerp(c,_CheekCol.rgb,0.75),clamp(bl*0.62,0.0,0.85)*ck*ck*max(furry,step(0.01,s.ex.w)));
    gold = smoothstep(0.22,0.42,(dc.r-dc.b)/max(dc.a,0.01))*dc.a*step(0.2,s.mat.w); q *= lerp(1.0,0.8+0.4*fb.r,0.7); c = c*(1.0-dc.a)+q; hgt += dc.a*0.0022*step(0.05,s.mat.z+s.mat.w)*step(0.001,a0);
  }
  float rough = lerp(lerp(s.mat.x,0.62,dc.a*0.5),0.42,gold), metal = max(s.mat.y*0.8,gold*0.4);
  if (_Look.z < 0.5) { float3 sx = ddx(s.P), sy = ddy(s.P), a = cross(sy,n0), b = cross(n0,sx); float d = dot(sx,a); N = normalize(abs(d)*n0-sign(d)*(ddx(hgt)*a+ddy(hgt)*b)); }
  Mat m; m.base = c; m.metal = metal; m.diff = c*(1.0-metal); m.rough = rough; m.env = 0.0; m.sheen = lerp(float3(1.0,1.0,1.0),c*1.6+0.12,0.72)*s.mat.z*0.34*(1.0-gold); m.sheenR = lerp(0.42,0.6,s.mat.w); m.recv = 1.0; m.shn = n0;
  float3 sh; Lit L = light(m,s.P,N,n0,V,s.px,sh); float3 o = L.direct+L.indirect+L.spec+sh;
  float3 irr = L.irr/A_PI+L.direct/max(c+0.08,float3(0.1,0.1,0.1))*0.55; float amb = dot(irr,float3(0.34,0.34,0.34)), nv = clamp(dot(N,V),0.0,1.0); float3 R = reflect(-V,N); float met = max(s.mat.y,gold*0.45);
  float band = smoothstep(0.05,0.22,R.y)*(1.0-smoothstep(0.3,0.62,R.y)); float3 env = lerp(float3(0.46,0.38,0.30),float3(1.30,1.28,1.24),smoothstep(-0.35,0.75,R.y))+band*0.55+pow(max(R.y,0.0),18.0)*1.2;
  o += env*c*amb*met*1.15; o += env*amb*(1.0-smoothstep(0.1,0.45,s.mat.x))*(1.0-s.mat.y)*(0.05+0.5*pow(1.0-nv,4.0)); o += c*irr*pow(1.0-nv,2.6)*s.mat.z*0.34;
  return tone(o,1.0,s.depth);
}
#endif
