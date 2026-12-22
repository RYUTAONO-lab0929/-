// 雨・跳ね返り・雪・花びら。動きは全部ここで計算する。
Shader "Atelier/Weather" {
  SubShader { Tags { "RenderType"="Transparent" "Queue"="Transparent+20" "IgnoreProjector"="True" }
    Pass { Tags { "LightMode"="Always" } Cull Off ZWrite Off Blend SrcAlpha OneMinusSrcAlpha
      CGPROGRAM
      #pragma target 4.5
      #pragma vertex vert
      #pragma fragment frag
      #include "../../AtelierUnity.cginc"
      uniform sampler2D _AHeight; uniform float4 _AGlassP; uniform float4 _WC; uniform float4 _WL; uniform float4 _Mode;  // WC:中心(w 量) WL:色 Mode.x 1:雨 2:跳ね 3:雪 4:花びら
      struct WI { float4 vertex : POSITION; float2 uv : TEXCOORD0; float4 rnd : TEXCOORD1; };
      struct V { float4 pos : SV_POSITION; float2 uv : TEXCOORD0; float a : TEXCOORD1; };
      float3 amod(float3 a, float3 b) { return a-b*floor(a/b); }
      float hgt(float2 p) { return max(A_LOD(_AHeight,(p*2+0.5)/_AGlassP.zw,0).r,0); }
      V vert(WI v) {
        V o; o.uv = v.uv; float4 r = v.rnd; float t = _ATime.x, amt = _WC.w; float3 C = _WC.xyz, q = toGame(v.vertex.xyz), cam = gameCam(), w;
        if (_Mode.x < 1.5) { float3 b = float3(26,15,26), p = r.xyz*b; p.y -= t*(11+r.w*4); p.x -= t*1.1; p = amod(p-C,b)-b*0.5+C; p.y += 4; float3 dir = normalize(float3(-0.09,-1,0)), side = normalize(cross(dir,cam-p)); w = p+side*q.x*0.017+dir*q.y*(0.42+r.w*0.4); o.a = amt*step(r.x*0.999,amt)*(0.55+0.45*r.z)*smoothstep(5,10,distance(cam,p))*step(hgt(p.xz)-0.2,p.y); }
        else if (_Mode.x < 2.5) { float k = t*(1.6+r.w)+r.z*9, c = floor(k), f = frac(k); float2 b = float2(24,20), g = frac(r.xy+float2(0.618,0.377)*c)*b-C.xz; float2 p = g-b*floor(g/b)-b*0.5+C.xz+float2(0,-3); float3 right = normalize(toGame(UNITY_MATRIX_V[0].xyz)); float s = 0.07+0.13*f; w = float3(p.x,hgt(p)+0.05,p.y)+right*q.x*s*1.5+float3(0,1,0)*(q.y+0.45)*s*(1.1-f*0.5); o.a = amt*(1-f)*smoothstep(0,0.12,f); }
        else if (_Mode.x < 3.5) { float3 b = float3(26,14,26), p = r.xyz*b; p.y -= t*(0.75+r.w*0.5); p.x += sin(t*0.7+r.y*20)*0.5-t*0.25; p.z += cos(t*0.5+r.x*20)*0.4; p = amod(p-C,b)-b*0.5+C; p.y += 4; float s = 0.045+0.06*r.w; w = p+normalize(toGame(UNITY_MATRIX_V[0].xyz))*q.x*s+normalize(toGame(UNITY_MATRIX_V[1].xyz))*q.y*s; o.a = amt*step(r.x*0.999,amt)*step(hgt(p.xz),p.y); }
        else { float3 b = float3(24,7,22), p = r.xyz*b; p.y -= t*(0.28+r.w*0.2); p.x += t*0.42+sin(t*0.9+r.x*30)*0.4; p = amod(p-C,b)-b*0.5+C; p.y += 2.4; float a = t*(1.2+r.w)+r.y*20, c = cos(a), s = sin(a); q.z += abs(q.x)*0.5; q.yz = float2(c*q.y+s*q.z,c*q.z-s*q.y); q.xz = float2(c*q.x-s*q.z,s*q.x+c*q.z); w = p+q; o.a = amt*step(hgt(p.xz)+0.03,p.y); }
        o.pos = clipOf(w); return o;
      }
      float4 frag(V i) : SV_Target {
        float3 c = _WL.rgb; float a;
        if (_Mode.x < 1.5) a = smoothstep(0,0.5,i.uv.y)*smoothstep(1,0.8,i.uv.y)*(1-abs(i.uv.x-0.5)*2)*i.a*0.62;
        else if (_Mode.x < 2.5) { float2 p = (i.uv-float2(0.5,0.08))*float2(2,1); a = smoothstep(0.1,0,abs(length(p)-0.72))*step(0,p.y)*(0.35+0.65*step(0.45,frac(atan2(p.y,p.x)*2.3)))*i.a*0.75; }
        else if (_Mode.x < 3.5) { a = smoothstep(1,0.35,length(i.uv-0.5)*2)*i.a*0.92; c = lerp(c,1,0.4); }
        else { float2 p = (i.uv-0.5)*2; if (length(p*float2(1,1.1+p.x*0.5)) > 1 || i.a < 0.05) discard; a = i.a; c *= lerp(float3(0.96,0.62,0.52),float3(1,0.83,0.74),i.uv.x); }
        return finish(toSrgb3(c),a);
      }
      ENDCG
    }
  }
}
