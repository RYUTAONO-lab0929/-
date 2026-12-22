// 札の文字。文字の絵の濃さだけを使い、奥行きは守る（既定の文字の材料は、手前の物を突きぬけて見えるため使わない）
Shader "Atelier/Text" {
  Properties { _MainTex ("文字", 2D) = "white" {} }
  SubShader { Tags { "RenderType"="Transparent" "Queue"="Transparent" "IgnoreProjector"="True" }
    Pass { Tags { "LightMode"="Always" } Cull Back ZWrite Off Blend SrcAlpha OneMinusSrcAlpha Offset -1,-1
      CGPROGRAM
      #pragma target 4.5
      #pragma vertex vert
      #pragma fragment frag
      #include "../../AtelierUnity.cginc"
      uniform sampler2D _MainTex;
      struct TI { float4 vertex : POSITION; float4 color : COLOR; float2 uv : TEXCOORD0; };
      struct V { float4 pos : SV_POSITION; float2 uv : TEXCOORD0; float4 col : TEXCOORD1; };
      V vert(TI v) { V o; o.pos = UnityObjectToClipPos(v.vertex); o.uv = v.uv; o.col = v.color; return o; }
      float4 frag(V i) : SV_Target { // 遠い札の小さい字がざらつかないよう、画素の広さの分だけ細かく読んで均す
        float2 x = ddx(i.uv)/4.0, y = ddy(i.uv)/4.0; float a = 0; for (int j = 0; j < 4; j++) for (int k = 0; k < 4; k++) a += tex2Dlod(_MainTex,float4(i.uv+x*(j-1.5)+y*(k-1.5),0,0)).a; return finish(i.col.rgb, i.col.a*a/16.0); }
      ENDCG
    }
  }
}
