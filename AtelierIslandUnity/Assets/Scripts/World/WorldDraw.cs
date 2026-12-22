// 毎フレームの描く準備。光の値をシェーダーへ渡し、影を二枚写し、草木をまとめて並べる。
using System; using System.Collections.Generic; using System.Linq; using UnityEngine; using UnityEngine.Rendering; using Atelier.Core; using static Atelier.World.GameSpace;
namespace Atelier.World
{
    /// 影を落とす物
    public sealed class Caster { public Mesh Mesh; public Renderer Skin; public Transform At; public bool OneSided; public Func<bool> On; public V3 Mid; public double R; }
    /// 同じ形をたくさん並べる草木。見える分だけを選ぶ
    public sealed class Field
    {
        public Mesh Mesh; public Material Mat; public double Near, Far; public int Max; public bool Cast; public readonly List<(int start, int count, string when)> Parts = new List<(int, int, string)>(); public GraphicsBuffer Ids, Args; public int Count; public MaterialPropertyBlock Block; uint[] pick;
        public void Choose(float[] pos, HashSet<string> on, V3 f, double reach)
        {
            if (pick == null) { int n = Math.Max(1, Parts.Sum(p => p.count)); pick = new uint[n]; Ids = new GraphicsBuffer(GraphicsBuffer.Target.Structured, n, 4); Args = new GraphicsBuffer(GraphicsBuffer.Target.IndirectArguments, 1, 20); Block = new MaterialPropertyBlock(); Block.SetBuffer("_Ids", Ids); }
            int c = 0; double a = Near < 0 ? -1 : Near * reach, b = Far * reach; foreach (var p in Parts) { if (!Rules.Met(p.when, on)) continue; for (int i = p.start; i < p.start + p.count && c < Max; i++) { double dx = pos[i * 2] - f.X, dz = pos[i * 2 + 1] - f.Z + 5, d = Math.Sqrt(dx * dx + dz * dz); if (d < a || d >= b) continue; pick[c++] = (uint)i; } }
            Count = c; if (c > 0) Ids.SetData(pick, 0, 0, c); Args.SetData(new[] {Mesh.GetIndexCount(0), (uint)c, Mesh.GetIndexStart(0), Mesh.GetBaseVertex(0), 0u});
        }
        public void Dispose() { Ids?.Dispose(); Args?.Dispose(); }
    }
    public sealed class WorldDraw
    {
        readonly CommandBuffer before = new CommandBuffer {name = "影"}, after = new CommandBuffer {name = "草木"}; readonly RenderTexture[] maps = new RenderTexture[2]; readonly Material one, two, skin; Camera cam; static readonly Vector4[] eight = new Vector4[8], six = new Vector4[6], four = new Vector4[4];
        public WorldDraw() { one = new Material(WorldAssets.Sh("Felt")); one.SetVector("_VCol", new Vector4(0, 1, 0, 0)); two = new Material(WorldAssets.Sh("Felt")); two.SetVector("_VCol", Vector4.zero); skin = new Material(WorldAssets.Sh("Cast")); skin.SetVector("_VCol", new Vector4(0, 1, 0, 0)); }
        static void Arr<T>(string n, List<T> l, Vector4[] to, Func<T, Vector4> f) { for (int i = 0; i < to.Length; i++) to[i] = i < l.Count ? f(l[i]) : Vector4.zero; Shader.SetGlobalVectorArray(n, to); }
        static void Rows(string n, Shade s) { for (int i = 0; i < 4; i++) four[i] = s == null ? Vector4.zero : V(s.Rows[i * 4], s.Rows[i * 4 + 1], s.Rows[i * 4 + 2], s.Rows[i * 4 + 3]); Shader.SetGlobalVectorArray(n, four); }
        public static void Globals(Rig g, V3 focus, double time, double wind, double fade)
        {
            Shader.SetGlobalVector("_ATime", V(time, wind, QualitySettings.activeColorSpace == ColorSpace.Gamma ? 1 : 0, fade)); Shader.SetGlobalVector("_AGlow", V(g.Glow, g.WindowGlow, g.Fire)); Shader.SetGlobalVector("_AFocus", V(focus)); Shader.SetGlobalVector("_ARim", V(g.Rim)); Shader.SetGlobalVector("_ASkyC", V(g.SkyC)); Shader.SetGlobalVector("_AFog", V(g.FogCol)); Shader.SetGlobalVector("_AFogR", V(g.FogNear, g.Fog ? g.FogFar : 1, g.Fog ? 1 : 0));
            Shader.SetGlobalVector("_ASunDir", V(g.SunDir)); Shader.SetGlobalVector("_ASunCol", V(g.SunCol, g.HasSun ? 1 : 0)); Shader.SetGlobalVector("_AHemiSky", V(g.HemiSky)); Shader.SetGlobalVector("_AHemiGround", V(g.HemiGround)); Arr("_APtPos", g.Points, eight, p => V(p.Pos, p.Dist)); Arr("_APtCol", g.Points, eight, p => V(p.Col, p.Decay)); Arr("_ASpPos", g.Spots, six, p => V(p.Pos, p.Dist)); Arr("_ASpDir", g.Spots, six, p => V(p.Dir)); Arr("_ASpCol", g.Spots, six, p => V(p.Col)); Arr("_ASpCone", g.Spots, six, p => V(p.Cone, p.Pen, p.Decay)); Shader.SetGlobalVector("_ALights", V(Math.Min(8, g.Points.Count), Math.Min(6, g.Spots.Count)));
            Rows("_AShA", g.A); Rows("_AShB", g.B); Vector4 P(Shade s) => s == null ? Vector4.zero : V(1, s.Size, s.Bias, s.Radius); Shader.SetGlobalVector("_AShAP", P(g.A)); Shader.SetGlobalVector("_AShBP", P(g.B)); Shader.SetGlobalVector("_AShN", V(g.A?.Normal ?? 0, g.B?.Normal ?? 0));
            var s = g.Sky; if (s != null) { Shader.SetGlobalVector("_SkyTop", V(s.Top, s.Star)); Shader.SetGlobalVector("_SkyMid", V(s.Mid, s.Cloud)); Shader.SetGlobalVector("_SkyHor", V(s.Hor)); Shader.SetGlobalVector("_SkySun", V(s.Sun)); Shader.SetGlobalVector("_SkySunC", V(s.SunCol)); Shader.SetGlobalVector("_SkyMoon", V(Sky.Moon)); Shader.SetGlobalVector("_SkyCloudC", V(s.CloudCol)); }
        }
        public void Attach(Camera c) { if (cam == c) return; Detach(); cam = c; if (c == null) return; c.AddCommandBuffer(CameraEvent.BeforeForwardOpaque, before); c.AddCommandBuffer(CameraEvent.AfterForwardOpaque, after); c.allowHDR = false; }
        void Detach() { if (cam != null) { cam.RemoveCommandBuffer(CameraEvent.BeforeForwardOpaque, before); cam.RemoveCommandBuffer(CameraEvent.AfterForwardOpaque, after); } cam = null; }
        public void Record(Rig g, IEnumerable<Caster> casters, List<Field> fields)
        {
            before.Clear(); after.Clear(); Shadow(0, g.A, casters, fields); Shadow(1, g.B, casters, fields); before.SetGlobalTexture("_AShAMap", maps[0] != null ? (Texture)maps[0] : Texture2D.whiteTexture); before.SetGlobalTexture("_AShBMap", maps[1] != null ? (Texture)maps[1] : Texture2D.whiteTexture);
            if (fields != null) foreach (var f in fields) if (f.Count > 0) after.DrawMeshInstancedIndirect(f.Mesh, 0, f.Mat, 0, f.Args, 0, f.Block);
        }
        void Shadow(int k, Shade s, IEnumerable<Caster> casters, List<Field> fields)
        {
            if (s == null) return; var t = maps[k]; if (t == null || t.width != s.Size) { if (t != null) t.Release(); maps[k] = t = new RenderTexture(s.Size, s.Size, 24, RenderTextureFormat.RFloat, RenderTextureReadWrite.Linear) {filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp, name = "影" + k}; t.Create(); }
            before.SetRenderTarget(t); before.ClearRenderTarget(true, true, Color.white); var r = new Vector4[4]; for (int i = 0; i < 4; i++) r[i] = V(s.Rows[i * 4], s.Rows[i * 4 + 1], s.Rows[i * 4 + 2], s.Rows[i * 4 + 3]); before.SetGlobalVectorArray("_AShNow", r); before.SetGlobalVector("_AShEye", V(s.Eye, s.Spot ? 1 : 0));
            foreach (var c in casters) { if (c.On != null && !c.On()) continue; if (c.Skin != null) { if (s.Sees(ToGame(c.At.position), 1.5)) before.DrawRenderer(c.Skin, skin, 0, 1); continue; } if (c.At == null && !s.Sees(c.Mid, c.R)) continue; before.DrawMesh(c.Mesh, c.At != null ? c.At.localToWorldMatrix : Matrix4x4.identity, c.OneSided ? one : two, 0, 1); }
            if (fields != null) foreach (var f in fields) if (f.Count > 0 && f.Cast) before.DrawMeshInstancedIndirect(f.Mesh, 0, f.Mat, 1, f.Args, 0, f.Block);
        }
        public void Dispose() { Detach(); before.Release(); after.Release(); foreach (var m in maps) if (m != null) m.Release(); }
    }
}
