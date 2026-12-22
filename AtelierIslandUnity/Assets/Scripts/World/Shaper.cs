// 額縁や札のように、遊びの途中で大きさが決まる物だけを作る小さな型抜き。ほかの形はすべて書き出した物を使う。計算はゲームの座標。
using System; using System.Collections.Generic; using UnityEngine;
namespace Atelier.World
{
    public sealed class Shaper
    {
        sealed class Part { public readonly List<Vector3> P = new List<Vector3>(), N = new List<Vector3>(); public readonly List<Vector2> U = new List<Vector2>(); public readonly List<Color32> C = new List<Color32>(); }
        readonly Dictionary<string, Part> parts = new Dictionary<string, Part>(); static readonly Dictionary<string, float> uvs = new Dictionary<string, float> {["paint"] = .5f, ["cloth"] = 1.6f, ["wood"] = .7f, ["plaster"] = .32f};
        public static Matrix4x4 At(double x, double y, double z, double rz = 0, double sx = 1, double sy = 1, double sz = 1) => Matrix4x4.TRS(new Vector3((float)x, (float)y, (float)z), Quaternion.Euler(0, 0, (float)(rz * 180 / Math.PI)), new Vector3((float)sx, (float)sy, (float)sz));
        static readonly Dictionary<string, V3> cols = new Dictionary<string, V3>(); static V3 Col(string h) => cols.TryGetValue(h, out var v) ? v : cols[h] = V3.Hex(h);
        /// 三角形の並びを足す。向きは法線に合わせて直す
        void Put(string mat, string color, Matrix4x4 m, List<Vector3> p, List<Vector3> n, float ao)
        {
            if (!parts.TryGetValue(mat, out var o)) parts[mat] = o = new Part(); float y0 = 1e9f, y1 = -1e9f, k = uvs.TryGetValue(mat, out var q) ? q : 1; foreach (var v in p) { y0 = Mathf.Min(y0, v.y); y1 = Mathf.Max(y1, v.y); } var c = Col(color); var im = m.inverse.transpose;
            Color32 Shade(Vector3 v) { float t = (v.y - y0) / Mathf.Max(.001f, y1 - y0), a = 1 - Mathf.Min(1, t * 1.6f), e = 1 - ao * a * a; byte B(double z) => (byte)Math.Round(Math.Sqrt(Rules.Clamp(z * e / 1.4, 0, 1)) * 255); return new Color32(B(c.X), B(c.Y), B(c.Z), 0); }
            for (int i = 0; i < p.Count; i += 3) { bool flip = Vector3.Dot(Vector3.Cross(p[i + 1] - p[i], p[i + 2] - p[i]), n[i] + n[i + 1] + n[i + 2]) < 0; for (int j = 0; j < 3; j++) { int s = i + (flip ? (3 - j) % 3 : j); var v = p[s]; var w = n[s]; var a = new Vector3(Mathf.Abs(w.x), Mathf.Abs(w.y), Mathf.Abs(w.z)); o.P.Add(m.MultiplyPoint3x4(v)); o.N.Add(im.MultiplyVector(w).normalized); o.U.Add((a.x > a.y && a.x > a.z ? new Vector2(v.z, v.y) : a.y > a.z ? new Vector2(v.x, v.z) : new Vector2(v.x, v.y)) * k); o.C.Add(Shade(v)); } }
        }
        static void Quad(List<Vector3> p, List<Vector3> n, Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 na, Vector3 nb, Vector3 nc, Vector3 nd) { p.Add(a); p.Add(b); p.Add(c); p.Add(b); p.Add(d); p.Add(c); n.Add(na); n.Add(nb); n.Add(nc); n.Add(nb); n.Add(nd); n.Add(nc); }
        public void Box(string mat, string col, Matrix4x4 m, double w, double h, double d, float ao = 0)
        {
            var p = new List<Vector3>(); var n = new List<Vector3>(); var e = new Vector3((float)w, (float)h, (float)d) / 2; for (int ax = 0; ax < 3; ax++) for (int s = -1; s <= 1; s += 2) { var N = Vector3.zero; N[ax] = s; Vector3 C(int i, int j) { var v = Vector3.zero; v[ax] = s * e[ax]; v[(ax + 1) % 3] = i * e[(ax + 1) % 3]; v[(ax + 2) % 3] = j * e[(ax + 2) % 3]; return v; } Quad(p, n, C(-1, -1), C(1, -1), C(-1, 1), C(1, 1), N, N, N, N); } Put(mat, col, m, p, n, ao);
        }
        /// 直径1の玉。大きさは行列で決める
        public void Ball(string mat, string col, Matrix4x4 m, int u = 8, int v = 6, float ao = .1f) { var p = new List<Vector3>(); var n = new List<Vector3>(); Vector3 S(int i, int j) { float a = i * Mathf.PI * 2 / u, b = j * Mathf.PI / v; return new Vector3(Mathf.Cos(a) * Mathf.Sin(b), Mathf.Cos(b), Mathf.Sin(a) * Mathf.Sin(b)); } for (int j = 0; j < v; j++) for (int i = 0; i < u; i++) { Vector3 a = S(i, j), b = S(i + 1, j), c = S(i, j + 1), d = S(i + 1, j + 1); Quad(p, n, a / 2, b / 2, c / 2, d / 2, a, b, c, d); } Put(mat, col, m, p, n, ao); }
        /// 輪の一部。半径 .5、太さ .17
        public void Curl(string mat, string col, Matrix4x4 m, float arc = 4.6f) { var p = new List<Vector3>(); var n = new List<Vector3>(); (Vector3, Vector3) T(int i, int j) { float a = i / 12f * arc, b = j * Mathf.PI * 2 / 6; var o = new Vector3(Mathf.Cos(a), Mathf.Sin(a), 0); var N = o * Mathf.Cos(b) + Vector3.forward * Mathf.Sin(b); return (o * .5f + N * .17f, N); } for (int i = 0; i < 12; i++) for (int j = 0; j < 6; j++) { var a = T(i, j); var b = T(i + 1, j); var c = T(i, j + 1); var d = T(i + 1, j + 1); Quad(p, n, a.Item1, b.Item1, c.Item1, d.Item1, a.Item2, b.Item2, c.Item2, d.Item2); } Put(mat, col, m, p, n, .1f); }
        public void Tube(string mat, string col, float r, params Vector3[] at)
        {
            var p = new List<Vector3>(); var n = new List<Vector3>(); for (int k = 0; k + 1 < at.Length; k++) { var d = (at[k + 1] - at[k]).normalized; var x = Vector3.Cross(d, Mathf.Abs(d.y) > .9f ? Vector3.right : Vector3.up).normalized; var y = Vector3.Cross(d, x); for (int i = 0; i < 6; i++) { Vector3 N(int j) { float a = j * Mathf.PI / 3; return x * Mathf.Cos(a) + y * Mathf.Sin(a); } var a0 = N(i); var a1 = N(i + 1); Quad(p, n, at[k] + a0 * r, at[k] + a1 * r, at[k + 1] + a0 * r, at[k + 1] + a1 * r, a0, a1, a0, a1); } } Put(mat, col, Matrix4x4.identity, p, n, 0);
        }
        static readonly Dictionary<string, (string c, string m, bool o)> kinds = new Dictionary<string, (string, string, bool)> {["gold"] = ("#dfb053", "metal", true), ["walnut"] = ("#6d4632", "wood", false), ["white"] = ("#efe5d2", "wood", false), ["black"] = ("#38302f", "wood", false), ["oak"] = ("#c1935f", "wood", false), ["silver"] = ("#cfd2cf", "metal", true), ["red"] = ("#8c3b3f", "wood", false)};
        static readonly Dictionary<string, string> alias = new Dictionary<string, string> {["dark"] = "walnut", ["brown"] = "walnut", ["ebony"] = "black", ["wood"] = "oak", ["natural"] = "oak"};
        static readonly float[] gold = {0, 0, 0, .45f, .1f, .62f, .2f, .55f, .3f, .72f, .52f, 1, .72f, .92f, .84f, .7f, .92f, .74f, 1, .5f, 1, 0}, flat = {0, 0, 0, .55f, .08f, .6f, .12f, .9f, .9f, .9f, 1, .8f, 1, 0}, plain = {0, 0, 0, .4f, .14f, .5f, .2f, .42f, .5f, .62f, .8f, .95f, .94f, .9f, 1, .7f, 1, 0}, lip = {0, 0, 0, .62f, 1, .62f, 1, 0};
        void Sides(string mat, string col, Matrix4x4 m, float w, float h, float[] prof, float b0, float b1, float d, float z)
        {
            for (int s = 0; s < 4; s++) { float L = s % 2 == 1 ? h : w, H = s % 2 == 1 ? w : h; var p = new List<Vector3>(); var n = new List<Vector3>(); for (int i = 0; i + 3 < prof.Length; i += 2) { float q0 = b0 + prof[i] * (b1 - b0), q1 = b0 + prof[i + 2] * (b1 - b0), z0 = prof[i + 1] * d + z, z1 = prof[i + 3] * d + z; if (q0 == q1 && z0 == z1) continue; var N = new Vector3(0, -(z1 - z0), q1 - q0).normalized; Quad(p, n, new Vector3(-L / 2 - q0, H / 2 + q0, z0), new Vector3(L / 2 + q0, H / 2 + q0, z0), new Vector3(-L / 2 - q1, H / 2 + q1, z1), new Vector3(L / 2 + q1, H / 2 + q1, z1), N, N, N, N); } Put(mat, col, m * At(0, 0, 0, -s * Math.PI / 2), p, n, 0); }
        }
        /// 額縁。big は大展示室の作り
        public void Frame(Matrix4x4 m, double W, double H, double bar, string style, bool big)
        {
            style ??= "gold"; if (!kinds.ContainsKey(style)) style = alias.TryGetValue(style, out var a0) ? a0 : "gold"; var (c, mt, ornate) = kinds[style]; float w = (float)W, h = (float)H, b = (float)bar, d = big ? .12f : .125f; Sides(mt, c, m, w, h, !big || ornate ? gold : style is "white" or "black" ? flat : plain, 0, b, d, 0); if (big && !ornate && style != "white") Sides("metal", "#dfb053", m, w, h, lip, -.004f, b * .13f, d, .002f); if (big && !ornate) return;
            string g = style == "silver" ? "#e0e2de" : "#ecc168"; void Leaf(double x, double y, double z, double r, double sx, double sy, double sz) => Ball("metal", g, m * At(x, y, z, r, sx, sy, sz), 7, 4); void Bead(double x, double y, double z, double s, bool round = false) => Ball("metal", g, m * At(x, y, z, 0, s, s, s), round ? 8 : 5, round ? 6 : 3);
            foreach (int sx in new[] {1, -1}) foreach (int sy in new[] {1, -1}) { double x = sx * (w / 2 + b * .55), y = sy * (h / 2 + b * .55), a = Math.Atan2(sy, sx); Bead(x, y, d * .95, b * .62, true); foreach (double e in new[] {-.75, 0, .75}) Leaf(x + Math.Cos(a + e) * b * .55, y + Math.Sin(a + e) * b * .55, d * .75, a + e, b * .95, b * .42, b * .4); foreach (int e in new[] {-1, 1}) { bool ax = e > 0; Curl("metal", g, m * At(x - (ax ? sx * b * 1.15 : 0), y - (ax ? 0 : sy * b * 1.15), d * .98, a + e * 1.3, b * .5, b * .5, b * .5)); Leaf(x - (ax ? sx * b * 1.95 : 0), y - (ax ? 0 : sy * b * 1.95), d * .9, ax ? 0 : 1.57, b * 1.1, b * .34, b * .36); } }
            for (int i = -2; i <= 2; i++) Leaf(Math.Sin(i * .42) * b * .75, h / 2 + b * (big ? .62 : .75) + Math.Cos(i * .42) * b * (big ? .42 : .5), d * .9, Math.PI / 2 - i * .42, b * 1.1, b * .42, b * .5); Bead(0, h / 2 + b * .6, d * 1.1, b * .52, true); if (!big) foreach (int e in new[] {-1, 1}) { Curl("metal", g, m * At(e * b * 1.5, h / 2 + b * .72, d, e > 0 ? .4 : 2.4, b * .62, b * .62, b * .62)); Leaf(e * b * 2.5, h / 2 + b * .6, d * .95, e * -.12, b * 1.5, b * .36, b * .4); }
            foreach (bool vert in new[] {false, true}) { float L = vert ? h : w; int n = Mathf.FloorToInt(L / (b * (big ? .62f : .42f))); for (int i = 0; i < n; i++) foreach (int s in new[] {-1, 1}) { double u = -L / 2 + (i + .5) * L / n; Bead(vert ? s * (w / 2 + b * .12) : u, vert ? u : s * (h / 2 + b * .12), d * .6, b * (big ? .22 : .2)); } }
        }
        /// できた形を、Unity の座標の網にする
        public IEnumerable<(string mat, Mesh mesh)> Build() { foreach (var p in parts) { var o = p.Value; int n = o.P.Count; var P = new Vector3[n]; var N = new Vector3[n]; var ix = new int[n]; for (int i = 0; i < n; i++) { P[i] = GameSpace.ToUnity(o.P[i]); N[i] = GameSpace.ToUnity(o.N[i]); ix[i] = i; } Pack.Flip(ix); var m = new Mesh {name = "額:" + p.Key, indexFormat = UnityEngine.Rendering.IndexFormat.UInt32, vertices = P, normals = N, uv = o.U.ToArray(), colors32 = o.C.ToArray(), triangles = ix}; m.RecalculateBounds(); yield return (p.Key, m); } }
    }
}
