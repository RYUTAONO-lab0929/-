// StreamingAssets/world の読み込み。形の並びは Tools/WorldExport/README.md。絵は色を変えずに読み、色の計算はシェーダーで行う。
using System; using System.Collections.Generic; using System.IO; using System.Linq; using UnityEngine; using Atelier.Core;
namespace Atelier.World
{
    /// 一つの場所か人物の、形と材料
    public sealed class Pack
    {
        public readonly Json J; public readonly byte[] Bin; readonly WorldAssets assets; readonly Mesh[] meshes; readonly Dictionary<string, Material> mats = new Dictionary<string, Material>();
        public Pack(WorldAssets a, string name) { assets = a; J = Json.Parse(File.ReadAllText(Path.Combine(WorldAssets.Dir, name + ".json"))); Bin = File.ReadAllBytes(Path.Combine(WorldAssets.Dir, name + ".bin")); meshes = new Mesh[J["meshes"].Length]; }
        public Mesh Mesh(int i, bool points = false) => meshes[i] != null ? meshes[i] : meshes[i] = Build(J["meshes"][i], points);
        public float[] Stream(Json m, string name, out int dim)
        {
            dim = 0; var s = m["streams"].Rows.FirstOrDefault(q => q["name"].S == name); if (s == null) return null; int d = (int)s["dim"].N, n = (int)m["verts"].N, off = (int)s["off"].N; dim = d;
            switch (s["type"].S)
            {
                case "f32": { var o = new float[n * d]; Buffer.BlockCopy(Bin, off, o, 0, o.Length * 4); return o; }
                case "u16": { var q = new ushort[n * d]; Buffer.BlockCopy(Bin, off, q, 0, q.Length * 2); var lo = s["min"].Rows.Select(v => (float)v.N).ToArray(); var ex = s["ext"].Rows.Select(v => (float)v.N).ToArray(); var o = new float[n * d]; for (int i = 0; i < o.Length; i++) o[i] = lo[i % d] + q[i] / 65535f * ex[i % d]; return o; }
                case "oct": { var q = new short[n * 2]; Buffer.BlockCopy(Bin, off, q, 0, q.Length * 2); var o = new float[n * 3]; dim = 3; for (int i = 0; i < n; i++) { float x = q[i * 2] / 32767f, y = q[i * 2 + 1] / 32767f, z = 1 - Mathf.Abs(x) - Mathf.Abs(y); if (z < 0) { float t = x; x = (1 - Mathf.Abs(y)) * (t >= 0 ? 1 : -1); y = (1 - Mathf.Abs(t)) * (y >= 0 ? 1 : -1); } float l = Mathf.Sqrt(x * x + y * y + z * z); o[i * 3] = x / l; o[i * 3 + 1] = y / l; o[i * 3 + 2] = z / l; } return o; }
                default: { var o = new float[n * d]; for (int i = 0; i < o.Length; i++) o[i] = Bin[off + i]; return o; }
            }
        }
        public int[] Index(Json m) { int n = (int)m["idx"].N, off = (int)m["ioff"].N; var o = new int[n]; if (m["wide"].B) Buffer.BlockCopy(Bin, off, o, 0, n * 4); else { var q = new ushort[n]; Buffer.BlockCopy(Bin, off, q, 0, n * 2); for (int i = 0; i < n; i++) o[i] = q[i]; } return o; }
        public static Vector3[] V3s(float[] a) { var o = new Vector3[a.Length / 3]; for (int i = 0; i < o.Length; i++) o[i] = new Vector3(a[i * 3], a[i * 3 + 1], -a[i * 3 + 2]); return o; }
        public static Vector2[] V2s(float[] a) { var o = new Vector2[a.Length / 2]; for (int i = 0; i < o.Length; i++) o[i] = new Vector2(a[i * 2], a[i * 2 + 1]); return o; }
        public static Vector4[] V4s(float[] a, float k = 1) { var o = new Vector4[a.Length / 4]; for (int i = 0; i < o.Length; i++) o[i] = new Vector4(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]) * k; return o; }
        public static Color32[] Cols(float[] a) { var o = new Color32[a.Length / 4]; for (int i = 0; i < o.Length; i++) o[i] = new Color32((byte)a[i * 4], (byte)a[i * 4 + 1], (byte)a[i * 4 + 2], (byte)a[i * 4 + 3]); return o; }
        public static void Flip(int[] ix) { for (int i = 0; i < ix.Length; i += 3) { int t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
        Mesh Build(Json m, bool points)
        {
            var o = new Mesh {name = m["name"].S, indexFormat = UnityEngine.Rendering.IndexFormat.UInt32}; int n = (int)m["verts"].N, d; var pos = V3s(Stream(m, "pos", out d)); var fx = Stream(m, "fx", out d);
            if (points) { o.Set(WorldAssets.Quads(pos.Length, i => pos[i], i => fx == null ? Vector4.zero : new Vector4(fx[i * 4], fx[i * 4 + 1], fx[i * 4 + 2], fx[i * 4 + 3]))); o.UploadMeshData(true); return o; }
            o.vertices = pos; var q = Stream(m, "nor", out d); if (q != null) o.normals = V3s(q); q = Stream(m, "uv", out d); if (q != null) o.uv = V2s(q); q = Stream(m, "aw", out d); if (q != null) o.uv2 = V2s(q); if (fx != null) o.SetUVs(2, V4s(fx));
            q = Stream(m, "col", out d); o.colors32 = q != null ? Cols(q) : Enumerable.Repeat(new Color32(255, 255, 255, 0), n).ToArray(); var ix = Index(m); Flip(ix); o.triangles = ix; o.RecalculateBounds(); var b = o.bounds; b.Expand(1.2f); o.bounds = b; o.UploadMeshData(false); return o;
        }
        /// recv は影を受けるか。inst は StructuredBuffer から並べる物
        public Material Mat(int i, bool recv, bool inst = false, bool plain = true) { string k = i + "|" + recv + "|" + inst; if (!mats.TryGetValue(k, out var m)) mats[k] = m = assets.Make(J["materials"][i], recv, inst); return m; }
        public IEnumerable<Material> MatsOf(int i) => mats.Where(p => p.Key.StartsWith(i + "|")).Select(p => p.Value);
        /// 名前で材料をさがす。額縁などを作る時に使う
        public Material Named(string name) { for (int i = 0; i < J["materials"].Length; i++) { var m = J["materials"][i]; if (m["name"].S == name && m["shader"].S == "felt" && m["vcol"].B) return Mat(i, true); } return null; }
    }

    public sealed class WorldAssets
    {
        public static string Dir => Path.Combine(Application.streamingAssetsPath, "world");
        public readonly Json Shared; readonly Texture2D[] tex; readonly Dictionary<string, Pack> packs = new Dictionary<string, Pack>(); static readonly Dictionary<string, Shader> shaders = new Dictionary<string, Shader>(); readonly Texture2D env, dfg;
        public static Shader Sh(string n) => shaders.TryGetValue(n, out var s) && s != null ? s : shaders[n] = Resources.Load<Shader>("Atelier/" + n);
        public WorldAssets()
        {
            Shared = Json.Parse(File.ReadAllText(Path.Combine(Dir, "shared.json"))); tex = new Texture2D[Shared["textures"].Length]; var b = File.ReadAllBytes(Path.Combine(Dir, "env.bin")); var e = Shared["env"]; int w = (int)e["w"].N, h = (int)e["h"].N, d = (int)e["dfg"].N, off = (int)e["dfgOffset"].N;
            Texture2D T(int W, int H, int at, TextureWrapMode u) { var t = new Texture2D(W, H, TextureFormat.RGBAHalf, false, true) {wrapModeU = u, wrapModeV = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear}; var part = new byte[W * H * 8]; Buffer.BlockCopy(b, at, part, 0, part.Length); t.LoadRawTextureData(part); t.Apply(false, true); return t; }
            env = T(w, h, 0, TextureWrapMode.Repeat); dfg = T(d, d, off, TextureWrapMode.Clamp); Bind();
        }
        public void Bind() { Shader.SetGlobalTexture("_AEnv", env); Shader.SetGlobalTexture("_ADfg", dfg); }
        public bool Has(string name) => File.Exists(Path.Combine(Dir, name + ".json")) && File.Exists(Path.Combine(Dir, name + ".bin"));
        public Pack Load(string name) => packs.TryGetValue(name, out var p) ? p : packs[name] = new Pack(this, name);
        public int TexId(string name) { for (int i = 0; i < tex.Length; i++) if (Shared["textures"][i]["name"].S == name) return i; return -1; }
        public Texture2D Tex(int i)
        {
            if (i < 0) return Texture2D.whiteTexture; if (tex[i] != null) return tex[i]; var t = Shared["textures"][i]; return tex[i] = Picture(Path.Combine(Dir, "tex", t["file"].S), t["mips"].B, (int)t["aniso"].N, t["repeat"].B);
        }
        /// 絵を、数を変えずに読む
        public static Texture2D Picture(string file, bool mips = true, int aniso = 8, bool repeat = false) { if (!File.Exists(file)) return null; var o = new Texture2D(2, 2, TextureFormat.RGBA32, mips, true); if (!o.LoadImage(File.ReadAllBytes(file), true)) { GameSpace.Gone(o); return null; } o.wrapMode = repeat ? TextureWrapMode.Repeat : TextureWrapMode.Clamp; o.filterMode = mips ? FilterMode.Trilinear : FilterMode.Bilinear; o.anisoLevel = aniso; return o; }
        /// 点を、画面の上の四角に広げるための形。uv は四隅、uv3 に点ごとの数
        public static (Vector3[] p, Vector2[] uv, Vector4[] fx, int[] ix) Quads(int n, Func<int, Vector3> at, Func<int, Vector4> fx)
        {
            var p = new Vector3[n * 4]; var u = new Vector2[n * 4]; var f = new Vector4[n * 4]; var ix = new int[n * 6]; for (int i = 0; i < n; i++) { for (int k = 0; k < 4; k++) { p[i * 4 + k] = at(i); f[i * 4 + k] = fx(i); u[i * 4 + k] = new Vector2(k & 1, k >> 1); } int o = i * 6, v = i * 4; ix[o] = v; ix[o + 1] = v + 1; ix[o + 2] = v + 2; ix[o + 3] = v + 2; ix[o + 4] = v + 1; ix[o + 5] = v + 3; } return (p, u, f, ix);
        }
        static readonly Dictionary<string, int> wind = new Dictionary<string, int> {["leaf"] = 1, ["grass"] = 2, ["cloth"] = 3}, key = new Dictionary<string, int> {["glow"] = 1, ["glass"] = 2, ["museumfloor"] = 3, ["tree"] = 4, ["small"] = 4, ["plant"] = 4, ["waterfalse"] = 5, ["watertrue"] = 6, ["lake"] = 7},
            view = new Dictionary<string, int> {["sky"] = 1, ["printsky"] = 2, ["gallerywindow"] = 3, ["stained"] = 4, ["canal"] = 5, ["fire"] = 6, ["portal"] = 8}, fx = new Dictionary<string, int> {["fountain"] = 1, ["shaft"] = 2, ["gshaft"] = 3, ["dust"] = 4, ["halo"] = 5, ["glint"] = 6, ["blob"] = 7, ["fish"] = 8};
        static readonly int[] cull = {2, 1, 0};
        public static void Blend(Material m, int src, int dst, bool z) { m.SetFloat("_Src", src); m.SetFloat("_Dst", dst); m.SetFloat("_ZW", z ? 1 : 0); }
        static float F(Json j) => (float)Rules.Num(j);
        /// 書き出した材料の数字から、描くための材料を作る。影だけの物は null
        public Material Make(Json m, bool recv, bool inst)
        {
            string s = m["shader"].S; if (s == "lid") return null; var c = m["color"]; int side = (int)m["side"].N; Material o;
            if (s is "felt" or "ground" or "water")
            {
                o = new Material(Sh(s == "ground" ? "Ground" : s == "water" ? "Water" : inst ? "FeltInstanced" : "Felt")); int map = (int)m["map"].N; bool srgb = map >= 0 && Shared["textures"][map]["srgb"].B, clear = m["opacity"].N < 1;
                o.SetVector("_Color", new Vector4(F(c[0]), F(c[1]), F(c[2]), F(m["opacity"]))); o.SetVector("_MapST", new Vector4(F(m["repeat"][0]), F(m["repeat"][1]), map >= 0 ? 1 : 0, srgb ? 1 : 0)); o.SetVector("_Surf", new Vector4(F(m["rough"]), F(m["metal"]), m["bump"].N >= 0 ? F(m["bumpScale"]) : 0, F(m["envI"])));
                o.SetVector("_Felt", new Vector4(wind.TryGetValue(m["wind"].S ?? "", out var w) ? w : 0, m["fade"].B ? 1 : 0, F(m["fuzz"]), m["outdoor"].B ? 1 : 0)); o.SetVector("_Kind", new Vector4(m["puddle"].B ? 1 : 0, key.TryGetValue(m["key"].S ?? "", out var k) ? k : 0, side == 2 ? 1 : 0, recv ? 1 : 0)); o.SetVector("_More", new Vector4(F(m["emissive"][0]), 0, 0, 0)); o.SetVector("_VCol", new Vector4(m["vcol"].B ? 1 : 0, side != 2 ? 1 : 0, 0, 0));
                o.SetTexture("_Map", Tex(map)); o.SetTexture("_Bump", Tex((int)m["bump"].N)); o.SetTexture("_Map2", Tex((int)m["map2"].N)); o.SetTexture("_Stone", Tex(TexId("stone"))); o.SetFloat("_Cull", cull[side]);
                if (s == "water") { Blend(o, 5, 10, false); o.renderQueue = 3000; } else if (clear) { Blend(o, 5, 10, true); o.renderQueue = 2990; } else Blend(o, 1, 0, true); return o;
            }
            bool print = s == "print", seen = view.ContainsKey(s); o = new Material(Sh(print ? "Print" : seen ? "View" : "Fx")); o.SetTexture("_Map", Tex((int)m["map"].N)); o.SetTexture("_Map2", Tex((int)m["map2"].N)); o.SetVector("_VCol", new Vector4(m["vcol"].B || print ? 1 : 0, 0, 0, 0)); o.SetVector("_ColA", new Vector4(F(c[0]), F(c[1]), F(c[2]), F(m["opacity"]))); o.SetFloat("_Cull", cull[side]);
            foreach (var n in new[] {"_ColB", "_ColC", "_Num"}) o.SetVector(n, Vector4.zero); if (print) { string q = m["key"].S; o.SetVector("_Mode", new Vector4(q == "ground" ? 1 : q == "sea" ? 2 : 0, m["map"].N >= 0 ? 1 : 0, 1, 0)); return o; }
            if (seen) { o.SetVector("_Mode", new Vector4(view[s], 1, 0, 0)); o.SetFloat("_ZW", 1); return o; }
            o.SetVector("_Mode", new Vector4(fx[s], 0, 0, 0)); bool add = s is "shaft" or "gshaft" or "dust" or "halo"; Blend(o, add ? 1 : 5, add ? 1 : 10, false); if (s == "fountain") o.SetVector("_Num", new Vector4(1, 0, 0, 0)); if (s == "dust") o.SetFloat("_Cull", 0); return o;
        }
        public Material Fx(string kind, int queue) { var m = Make(Json.Parse("{\"shader\":\"" + kind + "\",\"color\":[1,1,1],\"opacity\":1,\"side\":2,\"map\":-1,\"map2\":-1,\"vcol\":false}"), false, false); m.renderQueue = queue; return m; }
    }
    static class MeshSet { public static void Set(this Mesh m, (Vector3[] p, Vector2[] uv, Vector4[] fx, int[] ix) q) { m.Clear(); m.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32; m.vertices = q.p; m.uv = q.uv; m.SetUVs(2, q.fx); m.triangles = q.ix; m.bounds = new Bounds(Vector3.zero, Vector3.one * 2000); } }
}
