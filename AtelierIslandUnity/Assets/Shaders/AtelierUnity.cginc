// Unity 側の頂点まわり。左右の向きの違い（z の反転）はここと Scripts/World/GameSpace.cs だけで扱う。
#ifndef ATELIER_UNITY
#define ATELIER_UNITY
#include "UnityCG.cginc"
#define A_LOD(s,uv,l) tex2Dlod(s,float4(uv,0,l))
#define A_GRAD(s,uv,x,y) tex2Dgrad(s,uv,x,y)
#if UNITY_UV_STARTS_AT_TOP
#define A_VFLIP(o) float2((o).x,1.0-(o).y)
#else
#define A_VFLIP(o) (o)
#endif
#include "AtelierCore.cginc"
float3 toGame(float3 p) { return float3(p.x,p.y,-p.z); }
float3 gameCam() { return toGame(_WorldSpaceCameraPos); }
float faceSign(float f) { return f > 0 ? 1.0 : -1.0; }
float3 vcol(float4 c) { return c.rgb*c.rgb*1.4; }        // 書き出しで √ をとって詰めた色を戻す
uniform float4 _VCol;                                     // x:頂点色を使う y:裏だけを影に描く(1) 両面(0)
#ifdef A_INST
struct Inst { float4 a, b, c; float4 col; };               // ゲーム座標の行列の三行と、掛ける色
StructuredBuffer<Inst> _Inst; StructuredBuffer<uint> _Ids;
#endif
struct AIn { float4 vertex : POSITION; float3 normal : NORMAL; float2 uv : TEXCOORD0; float4 color : COLOR;
#ifdef A_INST
  uint id : SV_InstanceID;
#endif
};
// 位置と向きをゲーム座標の世界へ
void place(AIn v, out float3 P, out float3 N, out float3 C) {
  C = _VCol.x > 0.5 ? vcol(v.color) : float3(1,1,1);
#ifdef A_INST
  Inst q = _Inst[_Ids[v.id]]; float4 p = float4(toGame(v.vertex.xyz),1); float3 n = toGame(v.normal); P = float3(dot(q.a,p),dot(q.b,p),dot(q.c,p));
  float3 s = float3(length(float3(q.a.x,q.b.x,q.c.x)),length(float3(q.a.y,q.b.y,q.c.y)),length(float3(q.a.z,q.b.z,q.c.z))); n /= s*s; N = normalize(float3(dot(q.a.xyz,n),dot(q.b.xyz,n),dot(q.c.xyz,n))); C *= q.col.rgb;
#else
  P = toGame(mul(unity_ObjectToWorld,float4(v.vertex.xyz,1)).xyz); N = toGame(UnityObjectToWorldNormal(v.normal));
#endif
}
float4 clipOf(float3 P) { return mul(UNITY_MATRIX_VP,float4(toGame(P),1)); }

// ---- 影の一枚。灯りから見た深さを、そのまま数で書く ----
uniform float4 _AShNow[4];
struct SV { float4 pos : SV_POSITION; float3 N : TEXCOORD0; float2 z : TEXCOORD1; float3 L : TEXCOORD2; };
uniform float4 _AShEye;                                    // 平行な光は向き(w=0)、絞った光は位置(w=1)
SV shadowV(float3 P, float3 N) {
  SV o; float4 q = float4(P,1); float w = dot(_AShNow[3],q), z = dot(_AShNow[2],q)/w*0.5+0.5; o.z = float2(dot(_AShNow[2],q),w); o.N = N; o.L = _AShEye.w > 0.5 ? _AShEye.xyz-P : _AShEye.xyz;
#if defined(UNITY_REVERSED_Z)
  float d = 1.0-z;
#else
  float d = z*2.0-1.0;
#endif
  o.pos = float4(dot(_AShNow[0],q),dot(_AShNow[1],q),d*w,w); return o;
}
float4 shadowF(SV i) : SV_Target { if (_VCol.y > 0.5 && dot(i.N,i.L) > 0) discard; return i.z.x/i.z.y*0.5+0.5; }   // 割り算は画素で（頂点で割ると広い面でゆがむ）
#endif
