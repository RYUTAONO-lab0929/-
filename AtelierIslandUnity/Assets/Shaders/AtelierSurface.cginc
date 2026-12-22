// フェルトの手触りの面。地面・水・床の色ガラスも、ここで同じ順に足す。
#ifndef ATELIER_SURFACE
#define ATELIER_SURFACE
uniform float4 _Color;   // 掛ける色と濃さ
uniform float4 _MapST;   // xy:くり返し z:模様があるか w:sRGB か
uniform float4 _Surf;    // x:粗さ y:金けの強さ z:凹凸 w:映り込み
uniform float4 _Felt;    // x:風 y:人の手前で透ける z:毛羽 w:雨と雪を受ける
uniform float4 _Kind;    // x:水たまり y:特別な種類(1 灯り 2 窓 3 色ガラスの床 4 葉と草 5 海 6 川 7 湖) z:両面 w:影を受ける
uniform float4 _More;    // x:絵そのものの明るさ y:毛羽を足さない
uniform float4 _AGlassDir; uniform float4 _AGlassP;   // 色ガラスの床: 向き、x:窓の位置 y:濃さ
uniform sampler2D _Map; uniform sampler2D _Bump; uniform sampler2D _Map2; uniform sampler2D _Stone; uniform sampler2D _AHeight;
struct Surf { float3 P; float3 N; float2 uv; float3 col; float depth; float2 px; float face; float3 cam; };
float3 srgb3(float r, float g, float b) { return toLinear3(float3(r,g,b)/255.0); }

float2 heightSteps(float2 uv) { float2 dx = ddx(uv), dy = ddy(uv); float a = tex2D(_Bump,uv).x, b = tex2D(_Bump,uv+dx).x, c = tex2D(_Bump,uv+dy).x; if (_MapST.w > 0.5) { float3 q = toLinear3(float3(a,b,c)); a = q.x; b = q.y; c = q.z; } return float2(b-a,c-a)*_Surf.z; }

#ifdef A_WATER
float dash(float2 p, float t) { float2 c = floor(p); float r = h21(c); float2 f = frac(p)-0.5; f.x += (r-0.5)*0.4; f.y += (h21(c+9.0)-0.5)*0.5+f.x*f.x*1.1-0.06; float life = sin(t*(0.5+r*0.4)+r*40.0); return smoothstep(0.075,0.035,abs(f.y))*smoothstep(0.3,0.24,abs(f.x))*smoothstep(0.35,0.9,life)*step(0.45,h21(c+4.0)); }
#endif
#ifdef A_GROUND
/** 地面：重み地図で草・砂・道・岩を塗り分ける */
float3 groundColor(Surf s, float3 base, float3 WN, inout float rough, out float pud) {
  float3 w3 = s.P; float t = _ATime.x; float4 w = tex2D(_Map2, float2(w3.x/112.0, w3.z/96.0)); float sl = smoothstep(0.93,0.8,WN.y);
  float st = lerp(base.g, toLinear3(tex2D(_Stone, float2(w3.x+w3.z,w3.y)*0.45).rgb).g*0.92, sl), st2 = toLinear3(tex2D(_Map, w3.zx*0.093+0.37).rgb).g; float big = vnoise(w3.xz*0.37)*0.6+vnoise(w3.xz*1.3)*0.4;
  float3 grass = lerp(srgb3(125.0,159.0,99.0), srgb3(169.0,186.0,114.0), clamp(w.b*1.1-0.1+(big-0.5)*0.7,0.0,1.0)); grass = lerp(grass, srgb3(201.0,195.0,131.0), smoothstep(0.62,0.95,big+st2*0.18-0.05)*0.55);
  float3 path = lerp(srgb3(201.0,171.0,132.0), srgb3(226.0,205.0,166.0), big), sand = lerp(srgb3(227.0,201.0,156.0), srgb3(243.0,226.0,189.0), big);
  sand = lerp(sand, srgb3(189.0,159.0,119.0), smoothstep(0.42,0.05,w3.y)); sand = lerp(sand, srgb3(110.0,167.0,155.0), smoothstep(-0.1,-1.6,w3.y));
  float edge = (st-0.68)*1.5+(st2-0.68)*1.2; float3 c = lerp(grass,sand,smoothstep(0.35,0.65,w.g+edge)); c = lerp(c,path,smoothstep(0.38,0.62,w.r+edge*0.8));
  float steep = smoothstep(0.86,0.6,WN.y+edge*0.12), band = vnoise(float2(w3.y*3.2+vnoise(w3.xz*0.7)*1.4,3.0));
  float3 rock = lerp(srgb3(160.0,134.0,115.0), srgb3(211.0,189.0,159.0), band*0.75+0.25*vnoise(w3.xz*2.0+w3.y)); rock *= 0.8+0.35*toLinear3(tex2D(_Stone, float2(w3.x+w3.z,w3.y)*0.5).rgb).g;
  rock = lerp(rock, grass*0.85, smoothstep(0.55,0.95,WN.y+vnoise(w3.xz*1.7)*0.35-0.05)); c = lerp(c,rock,steep)*(0.5+st*0.74);
  pud = _AWeather.x*smoothstep(0.45,0.75,w.a)*smoothstep(0.985,0.999,WN.y)*smoothstep(0.25,0.9,w.r+0.22)*step(0.3,w3.y); c = lerp(c,c*0.55,pud); rough = lerp(rough,0.08,pud); return c;
}
#endif

float4 surface(Surf s) {
  float3 V = normalize(s.cam-s.P), WN = normalize(s.N), n0 = _Kind.z > 0.5 ? WN*s.face : WN, N = n0; float rough = _Surf.x, a = _Color.a, pud = 0.0, t = _ATime.x; float3 emit = float3(0.0,0.0,0.0);
  if (_Felt.y > 0.5 && hidden(s.P,s.cam,s.px) > 0.5) discard;
  float3 c = _Color.rgb*s.col; float3 tx = float3(1.0,1.0,1.0); if (_MapST.z > 0.5) { tx = tex2D(_Map, s.uv*_MapST.xy).rgb; if (_MapST.w > 0.5) tx = toLinear3(tx); c *= tx; }
  if (_Surf.z > 0.0) N = bumped(s.P, n0, heightSteps(s.uv*_MapST.xy), _Kind.z > 0.5 ? s.face : 1.0);
  if (_Kind.y > 3.5 && _Kind.y < 4.5) N = WN;   // 葉と草は、裏から見ても表と同じ明るさにする
  if (_Felt.w > 0.5) { // 雨と雪
    float up = clamp(WN.y,0.0,1.0); c *= 1.0-_AWeather.x*0.27*(0.5+0.5*up); rough = lerp(rough, max(0.34,rough*0.5), _AWeather.x*(0.35+0.65*up));
    if (_AWeather.y > 0.0) c = lerp(c, float3(0.86,0.9,0.96), _AWeather.y*smoothstep(0.42,0.78,WN.y+vnoise(s.P.xz*3.0)*0.22-0.1)*0.93);
  }
  if (_Kind.x > 0.5) { pud = _AWeather.x*smoothstep(0.5,0.72,vnoise(s.P.xz*0.62+3.0)*0.75+vnoise(s.P.xz*2.3)*0.25)*smoothstep(0.93,0.99,WN.y)*step(s.P.y,1.15); c *= 1.0-pud*0.42; rough = lerp(rough,0.07,pud); }
#ifdef A_GROUND
  c = groundColor(s, c, WN, rough, pud);
#endif
#ifdef A_WATER
  float foam = 0.0; float2 gn = float2(0.0,0.0);
  if (_Kind.y > 5.5) { // 川と湖。uv.x は幅、uv.y は流れの長さ
    float2 p = float2(s.uv.x*1.2, s.uv.y-t*(_Kind.y > 6.5 ? 0.12 : 0.9)); float n = vnoise(p*float2(3.0,1.1)), n2 = vnoise(p*float2(6.0,2.3)+7.0), fall = 1.0-smoothstep(0.62,0.9,WN.y), st = vnoise(float2(s.uv.x*9.0,p.y*0.8));
    gn = (float2(vnoise(p*3.0+0.1),vnoise(p*3.0+5.0))-0.5)*0.5; foam = max(smoothstep(0.78,0.96,abs(s.uv.x)+n2*0.22)*0.7, fall*smoothstep(0.42,0.72,st*0.65+n*0.4)); foam = max(foam, dash(float2(s.uv.x*3.0,p.y*1.7),t)*0.5);
    c = lerp(lerp(srgb3(121.0,195.0,189.0),srgb3(79.0,159.0,168.0),n*0.6),srgb3(255.0,248.0,234.0),foam); a = lerp(0.8,0.96,foam);
  } else {
    float2 p = s.P.xz, uvh = (p*2.0+0.5)/_AGlassP.zw; float inside = step(0.0,uvh.x)*step(uvh.x,1.0)*step(0.0,uvh.y)*step(uvh.y,1.0); float2 ed = min(p, float2(112.0,96.0)-p); float bed = lerp(-2.6, A_LOD(_AHeight,uvh,0.0).r, inside*smoothstep(0.0,6.0,min(ed.x,ed.y))), dep = s.P.y-bed;
    float n = vnoise(p*0.55+t*0.12), n2 = vnoise(p*1.4-t*0.2); float2 dr = float2(t*0.35,t*0.21); float b = vnoise(p*1.9+dr); gn = float2(vnoise((p+float2(0.12,0.0))*1.9+dr)-b, vnoise((p+float2(0.0,0.12))*1.9+dr)-b)*1.1;
    float3 w = lerp(srgb3(181.0,227.0,211.0),srgb3(108.0,188.0,188.0),smoothstep(0.05,1.1,dep+(n-0.5)*0.35)); w = lerp(w,srgb3(74.0,151.0,171.0),smoothstep(1.0,2.6,dep+(n-0.5)*0.9));
    float e1 = 0.17+0.13*sin(t*0.8+n*5.0), f1 = smoothstep(e1+0.05,e1-0.03,dep+(n2-0.5)*0.16), e2 = 0.62+0.16*sin(t*0.8+n*5.0-1.1), f2 = smoothstep(0.055,0.0,abs(dep-e2+(n2-0.5)*0.2))*0.55;
    foam = max(f1,f2)*inside; foam = max(foam, dash(p*float2(0.75,1.5)+float2(t*0.05,0.0),t)*0.6*smoothstep(0.5,1.2,dep));
    c = lerp(w,srgb3(255.0,250.0,238.0),foam); a = lerp(lerp(0.55,0.93,smoothstep(0.0,1.5,dep)),0.92,foam)*smoothstep(-0.02,0.05,dep);
  }
  float3 rr = rainRings(s.P.xz,t)*_AWeather.z; float2 nn = gn+rr.xy*0.45; N = normalize(float3(-nn.x,1.0,-nn.y)); c += rr.z*0.1; rough = lerp(0.24,0.9,foam);
#endif
  if (_Kind.y > 2.5 && _Kind.y < 3.5) { // 美術館の床へ、色ガラスの光を落とす
    float k = (s.P.x-_AGlassP.x)/_AGlassDir.x; float3 q = s.P-_AGlassDir.xyz*k; if (k > 0.0) for (int i=0; i<2; i++) { float2 g = float2((q.z-(i==0?2.35:5.95))*-sign(_AGlassDir.x)/2.0+0.5, (q.y-0.95)/4.2); if (g.x > 0.0 && g.x < 1.0 && g.y > 0.0 && g.y < 1.0) { float3 e = toLinear3(A_LOD(_Map2,g,2.0).rgb); c *= lerp(float3(1.0,1.0,1.0), e*e*1.5+0.06, _AGlassP.y*0.85); } }
  }
  if (_Felt.w > 0.5 && _AWeather.w > 0.5) { float lf = A_LOD(_ALife, float2(s.P.x/112.0,s.P.z/96.0), 0.0).r, lg = dot(c,float3(0.3,0.59,0.11)); c = lerp(lerp(float3(lg,lg,lg), float3(0.62,0.56,0.47)*(0.35+lg*1.1), 0.45), c, lf); }
#ifndef A_WATER
  if (pud > 0.0) { float3 r = rainRings(s.P.xz,t)*_AWeather.z; N = normalize(lerp(N, normalize(float3(r.x*0.5,1.0,r.y*0.5)), pud)); }
#endif
  if (_Kind.y > 0.5 && _Kind.y < 1.5) emit = s.col*(0.06+_AGlow.x*1.7);
  if (_Kind.y > 1.5 && _Kind.y < 2.5) emit = float3(1.0,0.62,0.26)*_AGlow.y*(0.75+0.35*vnoise(s.P.xy*2.3));
  emit += tx*_More.x;
  Mat m; m.base = c; m.metal = _Surf.y; m.diff = c*(1.0-_Surf.y); m.rough = rough; m.env = _Surf.w; m.sheen = emit; m.sheenR = 0.0; m.recv = _Kind.w; m.shn = WN; float3 sh; Lit L = light(m, s.P, N, n0, V, s.px, sh); float3 o = L.direct+L.indirect+L.spec+emit;
  float nv = clamp(dot(N,V),0.0,1.0); if (_More.y < 0.5) o += c*_ARim.rgb*pow(1.0-nv,2.6)*_Felt.z;
#ifdef A_GROUND
  o = lerp(o, _ASkyC.rgb*(0.55+0.45*sq(1.0-nv)), pud*(0.28+0.5*sq(1.0-nv)));
#else
  o = lerp(o, _ASkyC.rgb*1.05, pud*(0.3+0.5*sq(1.0-nv)));
#endif
#ifdef A_WATER
  o = lerp(o, _ASkyC.rgb, (0.12+0.62*pow(1.0-nv,3.0))*(1.0-foam*0.85));
#endif
  return tone(o, a, s.depth);
}
#endif
