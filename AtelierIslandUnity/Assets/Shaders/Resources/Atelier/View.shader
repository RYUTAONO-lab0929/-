Shader "Atelier/View" {
  Properties { [HideInInspector] _Cull ("裏表", Float) = 0 [HideInInspector] _Src ("元", Float) = 1 [HideInInspector] _Dst ("先", Float) = 0 [HideInInspector] _ZW ("奥行き", Float) = 1 _Map ("模様", 2D) = "white" {} _Map2 ("二枚目", 2D) = "white" {} }
  SubShader { Tags { "RenderType"="Opaque" "Queue"="Geometry" "IgnoreProjector"="True" }
    Pass { Tags { "LightMode"="Always" } Cull [_Cull] ZWrite [_ZW]
      CGPROGRAM
      #pragma target 4.5
      #pragma vertex vert
      #pragma fragment frag
      #include "../../AtelierUnity.cginc"
      #include "../../AtelierPicture.cginc"
      struct PI { float4 vertex : POSITION; float4 color : COLOR; float2 uv : TEXCOORD0; float2 aw : TEXCOORD1; float4 fx : TEXCOORD2; };
      struct V { float4 pos : SV_POSITION; float3 P : TEXCOORD0; float3 O : TEXCOORD1; float4 uv : TEXCOORD2; float3 col : TEXCOORD3; float4 fx : TEXCOORD4; float depth : TEXCOORD5; };
      V vert(PI v) { V o; o.O = toGame(v.vertex.xyz); o.uv = float4(v.uv,v.aw); o.col = _VCol.x > 0.5 ? vcol(v.color) : float3(1,1,1); o.fx = v.fx; float t = _ATime.x; float3 p = o.O;
        o.P = toGame(mul(unity_ObjectToWorld,float4(toGame(p),1)).xyz); o.pos = clipOf(o.P);
        o.depth = o.pos.w; return o; }
      float4 frag(V i) : SV_Target { Pic s; s.P = i.P; s.O = i.O; s.uv = i.uv.xy; s.col = i.col; s.aw = i.uv.zw; s.fx = i.fx; s.px = i.pos.xy; s.depth = i.depth; s.cam = gameCam(); return viewFrag(s); }
      ENDCG
    }
  }
}
