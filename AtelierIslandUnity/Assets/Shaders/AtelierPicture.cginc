// 光を受けない面: 木版の世界、空、窓の外、色ガラス、火、掛けた絵、光の筋。
#ifndef ATELIER_PICTURE
#define ATELIER_PICTURE
uniform float4 _Mode;    // x:種類 y:模様があるか z:薄さ(門) w:明るさ
uniform float4 _ColA; uniform float4 _ColB; uniform float4 _ColC; uniform float4 _Num;
uniform sampler2D _Map; uniform sampler2D _Map2;
struct Pic { float3 P; float3 O; float2 uv; float3 col; float2 aw; float4 fx; float2 px; float depth; float3 cam; };

// 距離が変わっても紙目の大きさがほぼ同じになるよう、二段を混ぜる
float2 washi(float3 w, float d) { float2 q = w.xy+w.z*float2(0.31,0.87); float l = log2(max(d,1.0)*0.09), a = floor(l), s = exp2(-a)*0.42; float2 dx = ddx(q)*s, dy = ddy(q)*s; return lerp(A_GRAD(_Map2,q*s,dx,dy).rg, A_GRAD(_Map2,q*s*0.5,dx*0.5,dy*0.5).rg, l-a); }
float3 press(float3 c, float2 g) { float dark = 1.0-dot(c,float3(0.3,0.5,0.2)); c = lerp(c, float3(0.86,0.8,0.68), g.y*lerp(0.10,0.035,dark)+smoothstep(0.55,0.9,g.x)*0.10*dark); return c*(0.87+0.26*g.x); }
float3 swell(float3 p, float2 w) { float a = _ATime.x*0.7+w.y; return p+w.x*_ATime.y*float3(0.62*sin(a+p.y*0.13), 0.34*sin(a+1.1+p.x*0.09), 0.55*cos(a+p.y*0.1)-0.55); }

float4 printFrag(Pic s) {
  float3 c = s.col, w = s.P; float t = _ATime.x, d = distance(s.cam,w); float2 g = washi(w,d);
  if (_Mode.z < 1.0 && ign(s.px) > _Mode.z) discard;
  if (_Mode.y > 0.5) c *= toLinear3(tex2D(_Map,s.uv).rgb);
  if (_Mode.x > 0.5 && _Mode.x < 1.5) { // 岸
    float h = w.y+(vnoise(w.xz*1.3)-0.5)*0.05; c = lerp(float3(0.36,0.50,0.53),c,smoothstep(0.0,0.26,h)); float n = vnoise(w.xz*float2(0.55,2.2)), r = abs(frac(h*7.0+n*0.8)-0.5);
    c = lerp(c,float3(0.52,0.42,0.29),(1.0-smoothstep(0.0,0.06,r-0.015))*smoothstep(0.45,0.75,n)*0.42*smoothstep(0.16,0.3,h)*smoothstep(46.0,14.0,d));
    float k = h21(floor(w.xz*7.0)); c = lerp(c,float3(0.33,0.3,0.28),step(0.965,k)*smoothstep(0.09,0.05,length(frac(w.xz*7.0)-0.5)*0.33)*0.5*smoothstep(26.0,10.0,d));
  }
  if (_Mode.x > 1.5) { // 海
    float2 q = w.xz; float f = s.aw.x, fr = smoothstep(12.0,75.0,d), n = vnoise(q*float2(0.16,0.3)+float2(t*0.04,0.0)), n2 = vnoise(q*float2(0.5,1.2)-float2(t*0.07,t*0.03));
    float u = q.y*0.52+0.55*sin(q.x*0.34+n*4.0)+0.2*sin(q.x*0.9-t*0.35)+n2*0.35, k = frac(u), wd = fwidth(u), id = floor(u), brk = vnoise(float2(q.x*0.22+id*7.3,id*3.1)), th = 0.36*smoothstep(0.3,0.8,brk);
    float ln0 = smoothstep(th+wd,th-wd,abs(k-0.5))*step(0.02,th), hair = smoothstep(0.045+wd,0.02,abs(k-0.08))*smoothstep(0.35,0.6,brk);
    float3 deep = lerp(float3(0.018,0.128,0.295),float3(0.010,0.036,0.112),smoothstep(0.55,0.85,brk)*smoothstep(0.12,0.0,abs(k-0.42)));
    c = lerp(c,deep,ln0*(0.9-0.45*fr)); c = lerp(c,float3(0.02,0.05,0.12),hair*0.75*(1.0-fr)); c = lerp(c,float3(0.012,0.05,0.135),fr*0.8);
    float e = -f+(n2-0.5)*0.55, a = sin(t*0.8+q.x*0.12)*0.16; c = lerp(float3(0.93,0.87,0.74),c,smoothstep(0.34,0.46,e+a)); c = lerp(c,float3(0.02,0.05,0.12),smoothstep(0.055,0.015,abs(e+a-0.47))*0.85);
    c = lerp(c,float3(0.93,0.87,0.74),smoothstep(0.1,0.03,abs(e+a*1.6-1.15))*smoothstep(0.42,0.62,n2));
  }
  return finish(toSrgb3(press(c,g)), 1.0);
}

float cloudFb(float2 p) { return vnoise(p)*0.5+vnoise(p*2.1+3.0)*0.27+vnoise(p*4.3+9.0)*0.15+vnoise(p*9.1)*0.08; }
float3 sceneOutside(float2 p) { float t = clamp(p.y,0.0,1.0); float3 s = lerp(_ColB.rgb,_ColA.rgb,smoothstep(0.1,1.1,t)); float4 c = float4(0.0,0.0,0.0,0.0); float3 g = float3(0.0,0.0,0.0); if (p.y < 0.998 && p.y > 0.0) { c = A_LOD(_Map,p,0.0); c.rgb = toLinear3(c.rgb); g = toLinear3(A_LOD(_Map2,p,0.0).rgb); } float3 b = c.rgb*lerp(_ColC.rgb,float3(0.13,0.16,0.3),_Num.x)+g*_Num.x*1.25; return lerp(s,b,c.a); }
uniform float4 _SkyTop; uniform float4 _SkyMid; uniform float4 _SkyHor; uniform float4 _SkySun; uniform float4 _SkySunC; uniform float4 _SkyMoon; uniform float4 _SkyCloudC;   // Top.w:星 Mid.w:雲

/** _Mode.x 1:空 2:版画の空 3:展示室の窓 4:色ガラス 5:異国の窓 6:火 7:掛けた絵 8:掛け軸の絵 9:灯りを受けない一色 */
float4 viewFrag(Pic s) {
  float k = _Mode.x, t = _ATime.x; float3 c = s.col*_ColA.rgb; float2 v = s.uv;
  if (k < 1.5) {
    float3 d = normalize(s.O); float y = max(d.y,0.0), st = _SkyTop.w, cl = _SkyMid.w; c = lerp(_SkyHor.rgb,_SkyMid.rgb,smoothstep(0.0,0.22,y)); c = lerp(c,_SkyTop.rgb,smoothstep(0.12,0.75,y));
    float sd = max(dot(d,_SkySun.xyz),0.0); c += _SkySunC.rgb*(pow(sd,5.0)*0.12+pow(sd,60.0)*0.22)*(1.0-st)*(1.0-cl*0.6);
    float2 g = d.xz/max(0.12,d.y+0.12), sg = floor(g*34.0), sf = frac(g*34.0)-0.5; float h = h21(sg); c += st*step(0.965,h)*smoothstep(0.3*frac(h*91.0),0.0,length(sf))*float3(1.0,0.95,0.82)*(0.6+0.4*sin(t*1.7+h*90.0))*smoothstep(0.03,0.25,d.y);
    float md = dot(d,_SkyMoon.xyz); c = lerp(c,float3(1.0,0.95,0.82),smoothstep(0.9988,0.9991,md)*st); c += float3(0.5,0.55,0.75)*pow(max(md,0.0),90.0)*0.35*st;
    float2 dr = float2(t*0.006,0.0); float f = cloudFb(g*0.75+dr), f2 = cloudFb(g*0.75+dr+_SkySun.xz*0.16), q = smoothstep(0.62-cl*0.42,0.78-cl*0.3,f)*smoothstep(0.0,0.16,d.y); c = lerp(c,_SkyCloudC.rgb*(1.0+clamp((f-f2)*1.4,-0.12,0.12)),q*(0.75+0.2*cl));
  } else if (k < 2.5) {
    float r = s.O.y/length(s.O.xz), a = atan2(s.O.x,-s.O.z), n = vnoise(float2(a*9.0,r*14.0)), fib = vnoise(float2(a*60.0-r*90.0,r*620.0))*0.5+vnoise(float2(a*190.0+r*260.0,r*900.0))*0.5;
    c = _ColA.rgb; c = lerp(c,float3(0.83,0.675,0.43),smoothstep(0.262,0.288,r+(n-0.5)*0.09)*(0.80+0.2*smoothstep(0.3,0.6,r))); float g = smoothstep(0.175,0.045,r+(fib-0.5)*0.022); c = lerp(c,float3(0.178,0.166,0.157),g*0.97); c *= 0.97+0.06*fib;
    c = press(c, A_LOD(_Map2,float2(a,r)*6.0,1.0).rg*0.5+A_LOD(_Map2,float2(a,r)*12.0,2.0).rg*0.5);
  } else if (k < 3.5) {
    c = lerp(_ColB.rgb,_ColA.rgb,smoothstep(0.3,1.0,v.y)); float h = 0.36+0.07*sin(v.x*7.0)+0.03*sin(v.x*23.0)+0.015*sin(v.x*61.0); c = lerp(c,lerp(float3(0.3,0.43,0.25),float3(0.06,0.08,0.14),_Num.x),smoothstep(h+0.01,h-0.01,v.y)); h -= 0.12+0.05*sin(v.x*11.0+2.0); c = lerp(c,lerp(float3(0.45,0.55,0.3),float3(0.09,0.11,0.17),_Num.x),smoothstep(h+0.01,h-0.01,v.y));
  } else if (k < 4.5) { float3 p = s.O; float n = 0.86+0.14*sin(p.x*9.0+sin(p.y*7.0)*1.7)*sin(p.y*5.0+p.z*6.0); c = min(toLinear3(tex2D(_Map,v).rgb)*_ColA.rgb*_Num.x*n, float3(1.0,1.0,1.0)); }
  else if (k < 5.5) {
    float Y = lerp(-1.2,4.02,v.y), L = 1.25, S = 2.75; if (Y > L) c = sceneOutside(float2(v.x,(Y-L)/S));
    else { float d = L-Y, w = sin(d*34.0+t*1.3+sin(v.x*60.0+t)*1.5)*0.0035+sin(d*13.0-t*0.8+v.x*90.0)*0.0025; c = sceneOutside(float2(v.x+w*(1.0+d*2.0),d/S*1.15+w*2.0)); float3 q = lerp(float3(0.24,0.5,0.52),float3(0.05,0.08,0.17),_Num.x); c = lerp(c,q,0.38+0.25*smoothstep(0.0,1.6,d)); float e = smoothstep(0.94,1.0,sin(d*52.0+sin(v.x*120.0+t*0.7)*2.0+t*1.6)*sin(v.x*210.0+d*30.0)); c += e*0.22*(1.0-_Num.x*0.7)*_ColB.rgb; c = lerp(c,float3(0.36,0.3,0.26)*(1.0-_Num.x*0.8),smoothstep(0.03,0.0,d)*0.6); }
  } else if (k < 6.5) c = s.col*_AGlow.z;
  else if (k < 7.5) { c = _ColA.rgb; if (_Mode.y > 0.5) c = toLinear3(tex2D(_Map,v).rgb); }
  else if (k < 8.5) { float2 p = v-0.5; float d = length(p*float2(1.3,1.0)), a = 0.22*sin(d*9.0-t*1.3)*(1.0-smoothstep(0.1,0.62,d)), ca = cos(a), sa = sin(a); c = toLinear3(tex2D(_Map,float2(ca*p.x+sa*p.y,ca*p.y-sa*p.x)*0.94+0.5).rgb); // 掛け軸の絵。ゆっくり渦を巻く
    c = lerp(c,float3(1.0,0.93,0.7),smoothstep(0.34,0.5,max(abs(p.x),abs(p.y)))*(0.55+0.2*sin(t*2.0))); c += float3(0.16,0.2,0.24)*pow(max(0.0,sin(d*14.0-t*2.2)),6.0)*(1.0-d); c *= 1.12; }
  return finish(toSrgb3(c), 1.0);
}
/** 足し合わせる光と、薄い面。_Mode.x 1:噴水 2:筋 3:展示室の筋 4:ほこり 5:にじみ 6:きらめき 7:足もとの影 8:魚 */
float4 fxFrag(Pic s) {
  float k = _Mode.x, t = _ATime.x; float2 v = s.uv; float3 c = _ColA.rgb;
  if (k < 1.5) { c = lerp(float3(0.42,0.72,0.74),_ASkyC.rgb,0.4); float a = 0.72; if (s.aw.x > 0.5) { a = smoothstep(0.3,0.75,vnoise(float2(v.x*26.0,v.y*3.0+t*3.4)))*0.75; c = lerp(c,float3(1.0,1.0,1.0),0.55); } else { float d = length(v-0.5)*2.0; c += smoothstep(0.75,1.0,sin(d*22.0-t*4.0))*0.22*(1.0-d*0.5); } return finish(toSrgb3(c*_Num.x),a); }
  if (k < 2.5) { float e = smoothstep(0.0,0.18,s.fx.y)*smoothstep(1.0,0.82,s.fx.y), n = 0.72+0.28*sin(s.fx.y*19.0+s.fx.z*4.0+sin(t*0.21+s.fx.z)*1.3), f = (1.0-smoothstep(0.0,1.0,s.fx.x))*0.9+0.1; return finish(c*e*n*f*0.19,1.0); }
  if (k < 3.5) { float n = 0.75+0.25*sin(s.O.y*5.0+s.O.z*3.0+t*0.3); return finish(c*n*(1.0-s.fx.x*0.8)*0.16,1.0); }
  float d = length(v-0.5)*2.0;
  if (k < 4.5) return finish(c*smoothstep(1.0,0.1,d)*s.fx.w,1.0);
  if (k < 5.5) return finish(float3(1.0,0.66,0.3)*pow(max(0.0,1.0-d),2.6)*_Num.x*0.62*pow(max(0.0,1.0-d),2.6),1.0);
  if (k < 6.5) { float2 p = abs(v-0.5)*2.0; float a = max(0.0,1.0-pow(p.x,0.55)-pow(p.y,0.55)*0.9); a = smoothstep(0.0,0.25,a)+0.35*smoothstep(0.5,0.0,length(p)); return finish(toSrgb3(float3(1.0,0.97,0.82)),saturate(a*s.fx.w)); }
  if (k < 7.5) return finish(float3(0.05,0.09,0.18),0.42*smoothstep(0.42,0.26,length(s.O.xz)));
  return tone(c,_ColA.a,s.depth);
}
#endif
