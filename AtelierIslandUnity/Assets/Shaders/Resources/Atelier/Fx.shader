Shader "Atelier/Fx" {
  Properties { [HideInInspector] _Cull ("裏表", Float) = 0 [HideInInspector] _Src ("元", Float) = 1 [HideInInspector] _Dst ("先", Float) = 0 _Map ("模様", 2D) = "white" {} _Map2 ("二枚目", 2D) = "white" {} }
  SubShader { Tags { "RenderType"="Opaque" "Queue"="Transparent" "IgnoreProjector"="True" }
    Pass { Tags { "LightMode"="Always" } Cull [_Cull] ZWrite Off Blend [_Src] [_Dst] Offset -1,-1
      CGPROGRAM
      #pragma target 4.5
      #pragma vertex vert
      #pragma fragment frag
      #include "../../AtelierUnity.cginc"
      #include "../../AtelierPicture.cginc"
      struct PI { float4 vertex : POSITION; float4 color : COLOR; float2 uv : TEXCOORD0; float2 aw : TEXCOORD1; float4 fx : TEXCOORD2; };
      struct V { float4 pos : SV_POSITION; float3 P : TEXCOORD0; float3 O : TEXCOORD1; float4 uv : TEXCOORD2; float3 col : TEXCOORD3; float4 fx : TEXCOORD4; float depth : TEXCOORD5; };
      V vert(PI v) { V o; o.O = toGame(v.vertex.xyz); o.uv = float4(v.uv,v.aw); o.col = _VCol.x > 0.5 ? vcol(v.color) : float3(1,1,1); o.fx = v.fx; float t = _ATime.x; float3 p = o.O;
        float k = _Mode.x;
        if (k > 3.5 && k < 6.5) { // 点は、画面の上の四角に広げる。uv は四隅
          float size; float s = v.fx.y; o.fx = float4(0,0,0,1);
          if (k < 4.5) { if (_Num.y > 0.5) { p += float3(sin(t*0.23+s*40.0)*0.14,sin(t*0.17+s*90.0)*0.16,cos(t*0.2+s*60.0)*0.14); o.fx.w = 0.8*(0.35+0.65*pow(0.5+0.5*sin(t*0.8+s*70.0),2.0)); size = (18.0+s*26.0)*2.2; }
            else { float3 q = _ColB.xyz; p += q*(v.fx.x*p.y/max(0.2,-q.y))+float3(sin(t*0.23+s*40.0)*0.16,sin(t*0.17+s*90.0)*0.18,cos(t*0.2+s*60.0)*0.16); o.fx.w = 0.6*(0.3+0.7*pow(0.5+0.5*sin(t*0.8+s*70.0),2.0)); size = (26.0+v.fx.x*22.0)*2.0; } size *= _ScreenParams.y/810.0; }
          else if (k < 5.5) size = _ScreenParams.y*2.6*abs(UNITY_MATRIX_P[1][1])*0.5;
          else { p.y += 0.06*sin(t*1.3+s); float f = frac(t*0.42+s*0.37); o.fx.w = smoothstep(0,0.18,f)*smoothstep(0.55,0.2,f); size = _ScreenParams.y*0.42*abs(UNITY_MATRIX_P[1][1])*0.5*(0.6+0.5*o.fx.w); }
          o.P = toGame(mul(unity_ObjectToWorld,float4(toGame(p),1)).xyz); o.pos = clipOf(o.P); float3 toCam = normalize(gameCam()-o.P); float w = o.pos.w; o.pos = clipOf(o.P+toCam*(k < 4.5 ? 0.0 : k < 5.5 ? 0.35 : 0.3)); o.pos.xy += (v.uv-0.5)*2.0*size/_ScreenParams.xy; }
        else { if (k > 1.5 && k < 2.5) { float3 q = _ColB.xyz; p += q*(v.fx.x*p.y/max(0.2,-q.y)); } o.P = toGame(mul(unity_ObjectToWorld,float4(toGame(p),1)).xyz); o.pos = clipOf(o.P); }
        o.depth = o.pos.w; return o; }
      float4 frag(V i) : SV_Target { Pic s; s.P = i.P; s.O = i.O; s.uv = i.uv.xy; s.col = i.col; s.aw = i.uv.zw; s.fx = i.fx; s.px = i.pos.xy; s.depth = i.depth; s.cam = gameCam(); float4 c = fxFrag(s);
        if (_Mode.x > 1.5 && _Mode.x < 4.5 && _ATime.z < 0.5) c.rgb = toSrgb3(c.rgb)*1.3; // 色空間が Linear の時、足し合わせる光が沈まないようにする（下の色が中くらいの明るさの時に合う強さ）
        return c; }
      ENDCG
    }
  }
}
