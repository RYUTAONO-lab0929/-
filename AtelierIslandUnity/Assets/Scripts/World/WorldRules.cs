// 島と部屋の決まりごと。歩ける所、足元の高さ、条件、絵の掛け方。画面を使わない計算だけ（Tools/WorldExport/check が元の答えと突き合わせる）。
// 座標はすべてゲームの座標（x 右、z 手前、y 上）。
using System; using System.Collections.Generic; using System.Linq; using Atelier.Core;
namespace Atelier.World
{
    public sealed class Solid
    {
        public bool Circle; public double X, Z, R, X0, Z0, X1, Z1; public string Unlock = "", Until = "", When = "";
        public static Solid From(Json j) => new Solid {Circle = j["circle"].B, X = Rules.Num(j["x"]), Z = Rules.Num(j["z"]), R = Rules.Num(j["r"]), X0 = Rules.Num(j["x0"]), Z0 = Rules.Num(j["z0"]), X1 = Rules.Num(j["x1"]), Z1 = Rules.Num(j["z1"]), Unlock = j["unlock"].S ?? "", Until = j["until"].S ?? "", When = j["when"].S ?? ""};
        public static Solid Box(double x0, double z0, double x1, double z1) => new Solid {X0 = x0, Z0 = z0, X1 = x1, Z1 = z1};
        public bool On(HashSet<string> on) => (Unlock == "" || on.Contains(Unlock)) && (Until == "" || !on.Contains(Until)) && Rules.Met(When, on);
    }
    /// 掛けた一枚。Left と Right は、額と札をふくむ左右の幅
    public sealed class Work { public double X, Y, W, H, Bar, Left, Right, LabelX, LabelY, LabelW, LabelH; public string Id; }

    public static class Rules
    {
        public static double Num(Json j, double d = 0) => j.IsNumber ? j.N : d;
        public static double Clamp(double v, double a, double b) => v < a ? a : v > b ? b : v;
        public static double Smooth(double a, double b, double v) { double t = Clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
        public static double Hypot(double a, double b) => Math.Sqrt(a * a + b * b);
        /// 条件。'+market' は解放後、'-market' は解放前、空白は「かつ」、| は「または」
        public static bool Met(string when, HashSet<string> on)
        {
            if (string.IsNullOrEmpty(when)) return true;
            foreach (var c in when.Split('|')) { bool ok = true; foreach (var q in c.Split(' ')) if (q.Length > 1 && on.Contains(q.Substring(1)) == (q[0] == '-')) { ok = false; break; } if (ok) return true; }
            return false;
        }
        public static bool Active(Json p, HashSet<string> on) => (string.IsNullOrEmpty(p["unlock"].S) || on.Contains(p["unlock"].S)) && (string.IsNullOrEmpty(p["until"].S) || !on.Contains(p["until"].S));

        // ---- 当たり判定 ----
        public static void Push(ref double x, ref double z, double r, Solid s)
        {
            if (s.Circle) { double dx = x - s.X, dz = z - s.Z, d = Hypot(dx, dz), m = s.R + r; if (d < m) { if (d < 1e-6) z += m; else { x = s.X + dx / d * m; z = s.Z + dz / d * m; } } return; }
            PushBox(ref x, ref z, r, s.X0, s.Z0, s.X1, s.Z1);
        }
        static void PushBox(ref double x, ref double z, double r, double x0, double z0, double x1, double z1)
        {
            double qx = Math.Max(x0, Math.Min(x, x1)), qz = Math.Max(z0, Math.Min(z, z1)), dx = x - qx, dz = z - qz, d = Hypot(dx, dz);
            if (d >= r) return; if (d > 1e-6) { x = qx + dx / d * r; z = qz + dz / d * r; return; }
            double a = x - x0, b = x1 - x, c = z - z0, e = z1 - z, m = Math.Min(Math.Min(a, b), Math.Min(c, e));
            if (a == m) x = x0 - r; else if (b == m) x = x1 + r; else if (c == m) z = z0 - r; else z = z1 + r;
        }
        /// 四角い部屋。手前の出入口だけ、少し外へ出られる
        public static (double x, double z) InRoom(IEnumerable<Solid> solids, double w, double d, double exitX, double half, int passes, double x, double z, double r)
        {
            for (int i = 0; i < passes; i++) { foreach (var s in solids) Push(ref x, ref z, r, s); x = Math.Max(r + .12, Math.Min(w - r - .12, x)); z = Math.Max(r + .12, Math.Min(d - r + (Math.Abs(x - exitX) < half - r ? .3 : 0), z)); }
            return (x, z);
        }
        static readonly int[] near = {0, 0, 1, 0, -1, 0, 0, 1, 0, -1}, far = {2, 0, -2, 0, 0, 2, 0, -2}, diag = {1, 1, -1, 1, 1, -1, -1, -1};
        public static (double x, double z) Outdoor(Ground t, List<Solid> solids, double x, double z, double r)
        {
            x = Math.Max(1, Math.Min(t.W - 1, x)); z = Math.Max(1, Math.Min(t.H - 1, z));
            for (int pass = 0; pass < 3; pass++)
            {
                if (solids != null) foreach (var s in solids) Push(ref x, ref z, r, s);
                int cx = (int)Math.Floor(x), cz = (int)Math.Floor(z); Tiles(t, near, cx, cz, ref x, ref z, r); if (Math.Ceiling(r) > 1) Tiles(t, far, cx, cz, ref x, ref z, r); Tiles(t, diag, cx, cz, ref x, ref z, r);
            }
            return (x, z);
        }
        static void Tiles(Ground t, int[] o, int cx, int cz, ref double x, ref double z, double r)
        {
            for (int i = 0; i < o.Length; i += 2) { int tx = cx + o[i], tz = cz + o[i + 1]; if (tx < 0 || tz < 0 || tx >= t.W || tz >= t.H || t.Walk[tz * t.W + tx] != 0) continue; PushBox(ref x, ref z, r, tx, tz, tx + 1, tz + 1); }
        }
        /// 家具（回転つき）を、安全側の箱に直す
        public static Solid Furniture(Json f) { double a = Num(f["rot"]), c = Math.Abs(Math.Cos(a)), s = Math.Abs(Math.Sin(a)), W = Nz(f["w"]), D = Nz(f["d"]), w = W * c + D * s, d = W * s + D * c, x = Num(f["x"]), z = Num(f["z"]); return Solid.Box(x - w / 2, z - d / 2, x + w / 2, z + d / 2); }
        public static double Nz(Json j) { double v = Num(j); return v == 0 ? 1 : v; }
        /// 置いた飾りの当たり。見本の箱と丸を、置いた向きへ回す
        public static Solid Placed(Solid s, double x, double z, double rot)
        {
            double c = Math.Cos(rot), n = Math.Sin(rot); if (s.Circle) return new Solid {Circle = true, X = x + s.X * c + s.Z * n, Z = z - s.X * n + s.Z * c, R = s.R};
            double w = s.X1 - s.X0, d = s.Z1 - s.Z0, W = w * Math.Abs(c) + d * Math.Abs(n), D = w * Math.Abs(n) + d * Math.Abs(c); return Solid.Box(x - W / 2, z - D / 2, x + W / 2, z + D / 2);
        }
        /// 8mごとの箱に分け、足元の分だけを引く
        public static Dictionary<int, List<Solid>> Bucket(IEnumerable<Solid> solids)
        {
            var g = new Dictionary<int, List<Solid>>(); const double S = 8;
            foreach (var s in solids) { double x0 = s.Circle ? s.X - s.R : s.X0, z0 = s.Circle ? s.Z - s.R : s.Z0, x1 = s.Circle ? s.X + s.R : s.X1, z1 = s.Circle ? s.Z + s.R : s.Z1; for (int k = (int)Math.Floor((z0 - 2) / S); k <= (int)Math.Floor((z1 + 2) / S); k++) for (int i = (int)Math.Floor((x0 - 2) / S); i <= (int)Math.Floor((x1 + 2) / S); i++) { int q = k * 64 + i; if (!g.TryGetValue(q, out var l)) g[q] = l = new List<Solid>(); l.Add(s); } }
            return g;
        }
        public static List<Solid> Near(Dictionary<int, List<Solid>> g, double x, double z) => g.TryGetValue((int)Math.Floor(z / 8) * 64 + (int)Math.Floor(x / 8), out var l) ? l : null;

        // ---- 大展示室 ----
        public static bool OnStage(Json s, double x, double z)
        {
            double X = s["x"].N, Z = s["z"].N, Z1 = s["z1"].N, r = s["r"].N; if (x > X || z < Z || z > Z1) return false; double cx = X - r; if (x <= cx) return true;
            double c0 = Z + r, c1 = Z1 - r; return z < c0 ? Hypot(x - cx, z - c0) <= r : z > c1 ? Hypot(x - cx, z - c1) <= r : true;
        }
        static double Pos(double v, double d) => v > 0 && !double.IsInfinity(v) ? v : d;
        /// 本当の大きさの比を保って 1〜5 点を並べる。x と y は、決まっていなければ NaN
        public static List<Work> Hang(Json H, IList<(double cw, double ch, double x, double y)> items)
        {
            int n = items.Count; if (n == 0) return new List<Work>(); double x0 = H["x0"].N, x1 = H["x1"].N, y0 = H["y0"].N, y1 = H["y1"].N, maxW = H["maxW"].N, maxH = H["maxH"].N, gap = H["gap"].N, lw = H["labelW"].N, lh = H["labelH"].N, lg = H["labelGap"].N;
            Work Size(int i, double q, double f) { double cw = Pos(items[i].cw, 60), ch = Pos(items[i].ch, 45), s = q; s = Math.Max(s, Math.Max(H["minLong"].N * f / Math.Max(cw, ch), H["minMean"].N * f / Math.Sqrt(cw * ch))); s = Math.Min(s, Math.Min(maxW / cw, maxH / ch)); double w = cw * s, h = ch * s, bar = Math.Min(.24, .12 + Math.Max(w, h) * .032); return new Work {W = w, H = h, Bar = bar, Left = w / 2 + bar, Right = w / 2 + bar + lg + lw}; }
            double room = x1 - x0; double Total(double q, double f) { double a = 0; for (int i = 0; i < n; i++) { var s = Size(i, q, f); a += s.Left + s.Right; } return a + (n - 1) * gap; }
            double Shrink(Func<double, bool> test) { if (test(1)) return 1; double a = 0, b = 1; for (int i = 0; i < 40; i++) { double m = (a + b) / 2; if (test(m)) a = m; else b = m; } return a; }
            double k = H["kMax"].N, F = 1; foreach (var it in items) k = Math.Min(k, Math.Min(maxW / Pos(it.cw, 60), maxH / Pos(it.ch, 45)));
            { double k0 = k; k *= Shrink(t => Total(k0 * t, 1) <= room); } if (Total(k, 1) > room) { double k1 = k; F = Shrink(t => Total(k1 * t, t) <= room); } if (F < 1) k *= F;
            var S = Enumerable.Range(0, n).Select(i => Size(i, k, F)).ToList(); var order = Enumerable.Range(0, n).ToList(); var want = new double[n];
            if (items.All(i => !double.IsNaN(i.x))) { for (int i = 0; i < n; i++) want[i] = items[i].x; order = order.OrderBy(i => want[i]).ThenBy(i => i).ToList(); }
            else { double g = (room - Total(k, F) + (n - 1) * gap) / (n + 1), c = x0; for (int i = 0; i < n; i++) { double x = c + g + S[i].Left; c = x + S[i].Right; want[i] = x; } }
            var off = new double[n]; for (int i = 1; i < n; i++) off[i] = off[i - 1] + S[order[i - 1]].Right + gap + S[order[i]].Left;
            var blocks = new List<(double sum, int n)>(); for (int i = 0; i < n; i++) { var b = (sum: want[order[i]] - off[i], n: 1); while (blocks.Count > 0 && blocks[^1].sum / blocks[^1].n > b.sum / b.n) { var a = blocks[^1]; blocks.RemoveAt(blocks.Count - 1); b = (a.sum + b.sum, a.n + b.n); } blocks.Add(b); }
            double lo = x0 + S[order[0]].Left, hi = x1 - S[order[n - 1]].Right - off[n - 1]; int at = 0; foreach (var b in blocks) for (int j = 0; j < b.n; j++, at++) S[order[at]].X = Math.Max(lo, Math.Min(Math.Max(lo, hi), b.sum / b.n)) + off[at];
            for (int i = 0; i < n; i++) { var s = S[i]; s.Y = Math.Max(y0 + s.H / 2 + s.Bar, Math.Min(y1 - s.H / 2 - s.Bar, double.IsNaN(items[i].y) ? H["defaultY"].N : items[i].y)); s.LabelX = s.X + s.Right - lw / 2; s.LabelY = Math.Max(1.32, s.Y - s.H / 2 + .12); s.LabelW = lw; s.LabelH = lh; }
            return S;
        }
        /// 小さな展示室。置き場所は画面の割合でも、壁の m でもよい
        public static Work HangSmall(double cw, double ch, double px, double py)
        {
            double L = Math.Max(cw, ch), s = Clamp(1.5 * Math.Pow(L / 60, .45), 1.2, 2.2) / L, w = cw * s, h = ch * s, x = double.IsNaN(px) ? 5 : px, y = double.IsNaN(py) ? 1.6 : py; if (px > 0 && px <= 1 && py <= 1) { x = px * 10; y = 3.6 * (1 - py); }
            double bar = .13 + Math.Max(w, h) * .022; x = Math.Max(w / 2 + .4, Math.Min(10 - w / 2 - .4, x)); y = Math.Min(2.98 - h / 2 - bar * 1.4, Math.Max(y, 1.0 + h / 2 + bar)); return new Work {X = x, Y = y, W = w, H = h, Bar = bar, LabelX = x + w / 2 + bar + .42, LabelY = Math.Max(1.22, y - h / 2 + .12), LabelW = .52, LabelH = .29};
        }
    }

    /// 島の地面
    public sealed class Ground
    {
        public readonly int W, H, Nx, Nz; public readonly float[] Heights; public readonly byte[] Tile, Walk; readonly double[] pier, quay, ferry; readonly (double x0, double x1, double z, double w, double rise)[] bridges;
        public Ground(Json t, byte[] bin)
        {
            W = (int)t["width"].N; H = (int)t["height"].N; Nx = (int)t["nx"].N; Nz = (int)t["nz"].N; Heights = new float[Nx * Nz]; Buffer.BlockCopy(bin, (int)t["heights"].N, Heights, 0, Heights.Length * 4); Tile = new byte[W * H]; Walk = new byte[W * H]; Buffer.BlockCopy(bin, (int)t["tiles"].N, Tile, 0, W * H); Buffer.BlockCopy(bin, (int)t["walkable"].N, Walk, 0, W * H);
            double[] R(string k) => new[] {t[k]["x0"].N, t[k]["z0"].N, t[k]["x1"].N, t[k]["z1"].N}; pier = R("pier"); quay = R("quay"); ferry = R("ferry"); bridges = t["bridges"].Rows.Select(b => (b["x0"].N, b["x1"].N, b["z"].N, b["w"].N, b["rise"].N)).ToArray();
        }
        double Sample(double x, double z) { double fx = Rules.Clamp(x * 2, 0, Nx - 1.001), fz = Rules.Clamp(z * 2, 0, Nz - 1.001); int i = (int)fx, k = (int)fz, o = k * Nx + i; double u = fx - i, v = fz - k, a = Heights[o], b = Heights[o + 1], c = Heights[o + Nx], d = Heights[o + Nx + 1]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); }
        static bool In(double x, double z, double[] r, double m = 0) => x >= r[0] - m && x <= r[2] + m && z >= r[1] - m && z <= r[3] + m;
        public double At(double x, double z)
        {
            if (In(x, z, pier, .05)) return .92; if (In(x, z, quay)) return .94; if (In(x, z, ferry, .05)) return .92;
            foreach (var b in bridges) if (x >= b.x0 && x <= b.x1 && Math.Abs(z - b.z) <= b.w / 2 + .1) { double u = Rules.Clamp((x - b.x0) / (b.x1 - b.x0), 0, 1), y0 = Sample(b.x0 - .5, b.z), y1 = Sample(b.x1 + .5, b.z); return y0 + (y1 - y0) * u + Math.Sin(u * Math.PI) * b.rise + .04; }
            return Math.Max(Sample(x, z), -.3);
        }
        static readonly string[] names = {"sand", "sand", "sand", "grass", "stone", "wood", "grass", "stone", "stone"};
        public string Surface(double x, double z) => x < 0 || z < 0 || x >= W || z >= H ? "sand" : names[Tile[(int)z * W + (int)x]];
    }

    /// 絵の中の岸
    public sealed class Shore
    {
        readonly double[] land, pier; readonly double pierY, W, D; readonly List<Solid> solids;
        public Shore(Json j) { land = j["land"].Rows.Select(v => v.N).ToArray(); var p = j["pierRect"]; pier = new[] {p["x0"].N, p["z0"].N, p["x1"].N, p["z1"].N}; pierY = j["pierY"].N; W = j["size"]["w"].N; D = j["size"]["d"].N; solids = j["solids"].Rows.Select(Solid.From).ToList(); }
        (double d, double qx, double qz) Seg(double x, double z, int s) { double ax = land[s], az = land[s + 1], dx = land[s + 2] - ax, dz = land[s + 3] - az, l = dx * dx + dz * dz, t = Rules.Clamp(((x - ax) * dx + (z - az) * dz) / (l == 0 ? 1 : l), 0, 1), qx = x - ax - dx * t, qz = z - az - dz * t; return (land[s + 4] - Rules.Hypot(qx, qz), qx, qz); }
        double Land(double x, double z) { double d = -1e9; for (int s = 0; s < land.Length; s += 5) d = Math.Max(d, Seg(x, z, s).d); return d; }
        double Pier(double x, double z) => Math.Min(Math.Min(x - pier[0], pier[2] - x), Math.Min(z - pier[1], pier[3] - z));
        double Flat(double x, double z) { double d = Land(x, z); if (d < 0) return Math.Max(-1.6, d * .3); double wob = Math.Sin(x * .9 + z * .37) * .5 + Math.Sin(z * 1.13 - x * .41 + 2) * .3 + Math.Sin(x * 2.3 + z * 1.9) * .2; return Rules.Smooth(0, 5, d) * .62 + d * .012 + wob * .05 * Rules.Smooth(.6, 2.5, d) + 1.5 * Rules.Smooth(4.8, 1.1, Rules.Hypot(x - 24, (z - 29.6) * 1.05)); }
        public double At(double x, double z) { double g = Flat(x, z); return Pier(x, z) >= 0 ? Math.Max(g, g + (pierY - g) * Rules.Smooth(1.2, -.9, Land(x, z))) : g; }
        public string Surface(double x, double z) => Pier(x, z) >= 0 && Land(x, z) < .8 ? "wood" : Rules.Hypot(x - 24, z - 29.6) < 3.4 || x < 11 && z < 18 ? "stone" : "sand";
        bool Free(double x, double z, double r) => x >= r + .59 && x <= W - r - .59 && z >= r + .59 && z <= D - r - .59 && (Pier(x, z) >= r - 1e-6 || Land(x, z) >= r + .22 - 1e-6) && solids.All(o => Rules.Hypot(x - o.X, z - o.Z) >= o.R + r - 1e-6);
        public (double x, double z) Collide(double x, double z, double r)
        {
            if (double.IsNaN(x)) x = 24; if (double.IsNaN(z)) z = 34.5; double need = r + .22;
            for (int pass = 0; pass < 6; pass++)
            {
                bool moved = false; foreach (var o in solids) { double dx = x - o.X, dz = z - o.Z, m = o.R + r, d = Rules.Hypot(dx, dz); if (d < m - 1e-9) { moved = true; if (d < 1e-6) z = o.Z + m; else { x = o.X + dx / d * m; z = o.Z + dz / d * m; } } }
                x = Math.Max(r + .6, Math.Min(W - r - .6, x)); z = Math.Max(r + .6, Math.Min(D - r - .6, z)); if (Pier(x, z) >= r - 1e-9 || Land(x, z) >= need - 1e-9) { if (!moved) break; continue; }
                double best = 1e9, bx = x, bz = z; for (int s = 0; s < land.Length; s += 5) { var q = Seg(x, z, s); double k = need - q.d, l = Rules.Hypot(q.qx, q.qz); if (l == 0) l = 1; if (k < best) { best = k; bx = x - q.qx / l * k; bz = z - q.qz / l * k; } }
                double cx = Math.Max(pier[0] + r, Math.Min(pier[2] - r, x)), cz = Math.Max(pier[1] + r, Math.Min(pier[3] - r, z)); if (Rules.Hypot(cx - x, cz - z) < best) { bx = cx; bz = cz; } x = bx; z = bz;
            }
            if (!Free(x, z, r)) for (double q = .1; q < 6; q += .1) for (int i = 0; i < 20; i++) { double X = x + Math.Cos(i * .314159) * q, Z = z + Math.Sin(i * .314159) * q; if (Free(X, Z, r)) return (X, Z); }
            return (x, z);
        }
    }

    /// 島の元気。解放した区画から色が広がる
    public sealed class Life
    {
        public const int W = 56, H = 48; public readonly double[] Now = new double[W * H]; readonly double[] goal = new double[W * H]; readonly List<(string id, double x, double z, double r)> areas; bool first = true; double wave = -1, ox = 56, oz = 56; HashSet<string> last = new HashSet<string>(); public bool Dirty;
        public Life(Json a) => areas = a.Rows.Select(l => (l["id"].S, l["x"].N, l["z"].N, l["r"].N)).ToList();
        public void Set(HashSet<string> on)
        {
            int n = areas.Select(a => a.id).Distinct().Count(on.Contains); double b = .5 + .35 * Math.Min(1, n / 14.0); foreach (var a in areas.GroupBy(q => q.id).Select(g => g.First())) if (on.Contains(a.id) && !last.Contains(a.id)) { ox = a.x; oz = a.z; } last = new HashSet<string>(on);
            for (int k = 0; k < H; k++) for (int i = 0; i < W; i++) { double x = (i + .5) * 2, z = (k + .5) * 2, dx = Math.Max(Math.Max(41 - x, x - 68), 0), dz = Math.Max(66 - z, 0), v = Math.Max(b, 1 - Rules.Smooth(0, 7, Rules.Hypot(dx, dz))); foreach (var a in areas) if (on.Contains(a.id)) v = Math.Max(v, 1 - (1 - b) * Rules.Smooth(a.r, a.r + 5, Rules.Hypot(x - a.x, z - a.z))); goal[k * W + i] = v; }
            if (first) { goal.CopyTo(Now, 0); first = false; Dirty = true; } else wave = 0;
        }
        public void Update(double dt)
        {
            if (wave < 0) return; wave += dt; bool left = false; for (int k = 0; k < H; k++) for (int i = 0; i < W; i++) { int o = k * W + i; double d = goal[o] - Now[o]; if (Math.Abs(d) < .003) continue; left = true; if (Rules.Hypot((i + .5) * 2 - ox, (k + .5) * 2 - oz) < wave * 9) Now[o] += d * Math.Min(1, dt * 2.2); }
            if (!left || wave > 16) { goal.CopyTo(Now, 0); wave = -1; } Dirty = true;
        }
    }
}
