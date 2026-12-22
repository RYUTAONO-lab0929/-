Shader "Atelier/Cast" {
  Properties { _Fibre ("毛の筋", 2D) = "white" {} _Decal ("刺繍の絵", 2D) = "black" {} }
  SubShader { Tags { "RenderType"="Opaque" "Queue"="Geometry" "IgnoreProjector"="True" }
    CGINCLUDE
      #pragma target 4.5
      #include "../../AtelierUnity.cginc"
      // 形は骨で動く。元の位置と向き、質感は uv に入れてある
      struct CI { float4 vertex : POSITION; float3 normal : NORMAL; float4 color : COLOR; float2 uv : TEXCOORD0; float4 mat : TEXCOORD1; float4 ex : TEXCOORD2; float4 rest : TEXCOORD3; float3 restN : TEXCOORD4; };
    ENDCG
    Pass { Tags { "LightMode"="Always" } Cull Back
      CGPROGRAM
      #pragma vertex vert
      #pragma fragment frag
      #include "../../AtelierCast.cginc"
      struct V { float4 pos : SV_POSITION; float3 P : TEXCOORD0; float3 N : TEXCOORD1; float4 uv : TEXCOORD2; float3 col : TEXCOORD3; float4 mat : TEXCOORD4; float4 ex : TEXCOORD5; float3 rest : TEXCOORD6; float3 restN : TEXCOORD7; };
      V vert(CI v) { V o; o.P = toGame(mul(unity_ObjectToWorld,float4(v.vertex.xyz,1)).xyz); o.N = toGame(UnityObjectToWorldNormal(v.normal)); o.pos = clipOf(o.P); o.uv = float4(v.uv,o.pos.w,v.rest.w); o.col = vcol(v.color); o.mat = v.mat; o.ex = v.ex; o.rest = v.rest.xyz; o.restN = v.restN; return o; }
      float4 frag(V i) : SV_Target { Body s; s.P = i.P; s.N = i.N; s.col = i.col; s.mat = i.mat; s.ex = i.ex; s.uv = i.uv.xy; s.rest = i.rest; s.restN = i.restN; s.shell = i.uv.w; s.px = i.pos.xy; s.depth = i.uv.z; s.cam = gameCam(); return castFrag(s); }
      ENDCG
    }
    Pass { Name "ATELIERSHADOW" Tags { "LightMode"="AtelierShadow" } Cull Off
      CGPROGRAM
      #pragma vertex vert
      #pragma fragment shadowF
      SV vert(CI v) { return shadowV(toGame(mul(unity_ObjectToWorld,float4(v.vertex.xyz,1)).xyz), toGame(UnityObjectToWorldNormal(v.normal))); }
      ENDCG
    }
  }
}
