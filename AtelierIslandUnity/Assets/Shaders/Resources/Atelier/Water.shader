Shader "Atelier/Water" {
  Properties { [HideInInspector] _Cull ("裏表", Float) = 2 [HideInInspector] _Src ("元", Float) = 1 [HideInInspector] _Dst ("先", Float) = 0 [HideInInspector] _ZW ("奥行きを書く", Float) = 1 _Map ("模様", 2D) = "white" {} _Bump ("凹凸", 2D) = "white" {} _Map2 ("二枚目", 2D) = "white" {} _Stone ("石", 2D) = "white" {} }
  SubShader { Tags { "RenderType"="Opaque" "Queue"="Transparent" "IgnoreProjector"="True" }
    Pass { Tags { "LightMode"="Always" } Cull [_Cull] ZWrite [_ZW] Blend [_Src] [_Dst]
      CGPROGRAM
      #pragma target 4.5
      #pragma vertex vert
      #pragma fragment frag
      #define A_WATER
      #include "../../AtelierUnity.cginc"
      #include "../../AtelierSurface.cginc"

      struct V { float4 pos : SV_POSITION; float3 P : TEXCOORD0; float3 N : TEXCOORD1; float4 uv : TEXCOORD2; float3 col : TEXCOORD3; };
      V vert(AIn v) { V o; float3 P, N; place(v,P,N,o.col); P = windMove(P,P,_Felt.x,v.color.a*3.0); if (_Kind.y > 4.5 && _Kind.y < 5.5) P.y += 0.035*sin(_ATime.x*0.9+P.x*0.5)*cos(_ATime.x*0.7+P.z*0.42)*_ATime.y; o.P = P; o.N = N; o.uv = float4(v.uv,0,0); o.pos = clipOf(P); o.uv.z = o.pos.w; return o; }
      float4 frag(V i, float f : VFACE) : SV_Target { Surf s; s.P = i.P; s.N = i.N; s.uv = i.uv.xy; s.col = i.col; s.depth = i.uv.z; s.px = i.pos.xy; s.face = faceSign(f); s.cam = gameCam(); return surface(s); }
      ENDCG
    }
  }
}
