// 時刻と天気から、空・日・灯り・影の写し方を決める。画面を使わない計算だけ。色は特に書かない限りリニア。
using System; using System.Collections.Generic; using System.Globalization; using System.Linq; using Atelier.Core;
namespace Atelier.World
{
    /// 三つの数。位置にも色にも使う
    public struct V3
    {
        public double X, Y, Z; public V3(double x, double y, double z) { X = x; Y = y; Z = z; }
        public static V3 operator +(V3 a, V3 b) => new V3(a.X + b.X, a.Y + b.Y, a.Z + b.Z); public static V3 operator -(V3 a, V3 b) => new V3(a.X - b.X, a.Y - b.Y, a.Z - b.Z); public static V3 operator *(V3 a, double k) => new V3(a.X * k, a.Y * k, a.Z * k);
        public double Dot(V3 b) => X * b.X + Y * b.Y + Z * b.Z; public V3 Cross(V3 b) => new V3(Y * b.Z - Z * b.Y, Z * b.X - X * b.Z, X * b.Y - Y * b.X); public double Len => Math.Sqrt(Dot(this)); public V3 Unit { get { double l = Len; return l == 0 ? this : this * (1 / l); } }
        public V3 To(V3 b, double t) => this + (b - this) * t; public V3 Map(Func<double, double> f) => new V3(f(X), f(Y), f(Z));
        public V3 Linear => Map(c => c <= .04045 ? c / 12.92 : Math.Pow((c + .055) / 1.055, 2.4)); public V3 Srgb => Map(c => c <= .0031308 ? c * 12.92 : 1.055 * Math.Pow(c, .41666) - .055);
        /// '#rrggbb' をリニアの色へ
        public static V3 Hex(string s) { int n = int.Parse(s.TrimStart('#'), NumberStyles.HexNumber, CultureInfo.InvariantCulture); return new V3((n >> 16 & 255) / 255.0, (n >> 8 & 255) / 255.0, (n & 255) / 255.0).Linear; }
        public static V3 From(Json a, int i = 0) => new V3(a[i].N, a[i + 1].N, a[i + 2].N);
    }
    /// 影の一枚。Rows は、ゲーム座標から灯りの画面への四行
    public sealed class Shade
    {
        public readonly double[] Rows = new double[16]; public int Size; public double Bias, Radius, Normal; public V3 Eye; public bool Spot;
        static void View(double[] m, V3 eye, V3 target) { V3 z = (eye - target).Unit, x = new V3(0, 1, 0).Cross(z); if (x.Len < 1e-6) x = new V3(1, 0, 0); x = x.Unit; V3 y = z.Cross(x); void R(int i, V3 a) { m[i] = a.X; m[i + 1] = a.Y; m[i + 2] = a.Z; m[i + 3] = -a.Dot(eye); } R(0, x); R(4, y); R(8, z); m[15] = 1; }
        public Shade Ortho(V3 eye, V3 target, double w, double h, double n, double f) { View(Rows, eye, target); Eye = (eye - target).Unit; Spot = false; for (int i = 0; i < 4; i++) { Rows[i] /= w; Rows[4 + i] /= h; Rows[8 + i] *= -2 / (f - n); } Rows[11] -= (f + n) / (f - n); return this; }
        public Shade Cone(V3 eye, V3 target, double angle, double n, double f) { View(Rows, eye, target); Eye = eye; Spot = true; double t = 1 / Math.Tan(angle); for (int i = 0; i < 4; i++) { double z = Rows[8 + i]; Rows[i] *= t; Rows[4 + i] *= t; Rows[12 + i] = -z; Rows[8 + i] = z * -(f + n) / (f - n); } Rows[11] -= 2 * f * n / (f - n); return this; }
        /// 箱が影の範囲にかかるか。奥行きは見ない
        public bool Sees(V3 c, double r) { double w = Rows[12] * c.X + Rows[13] * c.Y + Rows[14] * c.Z + Rows[15]; for (int i = 0; i < 8; i += 4) { double v = Rows[i] * c.X + Rows[i + 1] * c.Y + Rows[i + 2] * c.Z + Rows[i + 3], g = r * Math.Sqrt(Rows[i] * Rows[i] + Rows[i + 1] * Rows[i + 1] + Rows[i + 2] * Rows[i + 2]); if (Spot) { if (w + r < 0) return false; g += r; } if (Math.Abs(v) > w + g) return false; } return true; }
    }
    public struct Lamp { public V3 Pos, Dir, Col; public double Dist, Decay, Cone, Pen; }
    /// 一場面の光
    public sealed class Rig
    {
        public bool HasSun; public V3 SunDir, SunCol, HemiSky, HemiGround, Rim, SkyC, Background; public readonly List<Lamp> Points = new List<Lamp>(), Spots = new List<Lamp>(); public Shade A, B; public double Glow, WindowGlow, Fire = .92; public bool Fog; public V3 FogCol; public double FogNear, FogFar;
        public Sky Sky; public V3 GlassDir; public double GlassX, GlassTint; public int Side; public V3 ShaftCol, ShaftDir; public bool Shaft;   // 部屋だけ
        public V3 ViewA, ViewB, ViewC; public double ViewN;                                                                                       // 窓の外
        public void Clear() { HasSun = false; Points.Clear(); Spots.Clear(); A = B = null; Fog = false; Sky = null; Shaft = false; Side = 0; }
        public static Lamp Point(V3 p, V3 c, double dist, double decay) => new Lamp {Pos = p, Col = c, Dist = dist, Decay = decay};
        public static Lamp Spot(V3 p, V3 to, V3 c, double dist, double angle, double decay, double pen = 1) => new Lamp {Pos = p, Dir = (p - to).Unit, Col = c, Dist = dist, Cone = Math.Cos(angle), Pen = Math.Cos(angle * (1 - pen)), Decay = decay};
    }
    /// 空
    public sealed class Sky
    {
        readonly double[] keys; public double Lamp, Haze, SunI, HemiI, Night, Star, Cloud; public V3 Dir, SunCol, HemiSky, HemiGround, Fog, Top, Mid, Hor, Sun, CloudCol, Zenith, Rim; public V3 SunLight; public static readonly V3 Moon = new V3(-.5, .92, .62).Unit;
        public Sky(Json k) => keys = k.Rows.Select(v => v.N).ToArray();
        static V3 Over(V3 c, double amt, double mul, string tint) { double l = (c.X * .3 + c.Y * .59 + c.Z * .11) * mul; return c.To(V3.Hex(tint) * l, amt); }
        public void Apply(double h, double cloudy, double snow)
        {
            int n = keys.Length / 23, i = 0; while (i < n - 2 && keys[(i + 1) * 23] <= h) i++; double t = Rules.Smooth(0, 1, (h - keys[i * 23]) / (keys[(i + 1) * 23] - keys[i * 23])); double K(int j) => keys[i * 23 + j] + (keys[(i + 1) * 23 + j] - keys[i * 23 + j]) * t; V3 C(int j) => new V3(K(j), K(j + 1), K(j + 2));
            double star = K(22), dayl = 1 - star; Lamp = Math.Min(1, K(21) + cloudy * .38); Night = star; double a = (h - 5.3) / 13.6 * Math.PI; Sun = new V3(Math.Cos(a) * .95, .3 + Math.Max(-.6, Math.Sin(a)) * .95, .66).Unit;
            double swap = Math.Min(1, Rules.Smooth(18.6, 19.4, h) + (1 - Rules.Smooth(4.6, 5.5, h))), dip = 1 - .75 * (1 - Math.Abs(swap * 2 - 1)); Dir = Sun.To(Moon, swap).Unit; Haze = Rules.Smooth(4.8, 6.5, h) * (1 - Rules.Smooth(8.5, 10.5, h));
            SunCol = Over(C(1), cloudy * .55, 1, "#dfe6f2"); SunI = K(4) * (1 - cloudy * .66) * dip; HemiSky = Over(C(5), cloudy * .45, .98, "#dfe5f4"); HemiGround = C(8); HemiI = K(11) * (1 - cloudy * .04) + snow * .15;
            Top = Over(C(12), cloudy * .72, 1.08, "#d2dcea"); Mid = Over(C(15), cloudy * .7, 1, "#dce0ea"); Hor = Over(C(18), cloudy * .62, .94, "#ece2e2"); Star = star * (1 - cloudy); Cloud = .42 + cloudy * .6; CloudCol = Hor.To(new V3(1, 1, 1), .45 * dayl * (1 - cloudy * .6)) * (1 - .12 * cloudy);
            Fog = Hor.To(Mid, .45); Zenith = Mid.To(Top, .35); Rim = HemiSky * (.6 * HemiI + .35 * dayl);
        }
    }
    /// 部屋の窓の光
    public sealed class RoomSky
    {
        public V3 Sun, Out; public int Side; public double Night, Day, Power, Slope, Drift; readonly double[] keys; public RoomSky(Json k) => keys = k.Rows.Select(v => v.N).ToArray();
        static double S(double t) { t = Rules.Clamp(t, 0, 1); return t * t * (3 - 2 * t); }
        public void Apply(double h)
        {
            int n = keys.Length / 9, i = 0; while (i < n - 2 && keys[(i + 1) * 9] <= h) i++; double t = (h - keys[i * 9]) / (keys[(i + 1) * 9] - keys[i * 9]); double K(int j) => keys[i * 9 + j] * (1 - t) + keys[(i + 1) * 9 + j] * t;
            Sun = new V3(K(1), K(2), K(3)).Linear; Out = new V3(K(5), K(6), K(7)).Linear; Side = h >= 5 && h < 12.4 ? 1 : -1; Night = K(8); Day = 1 - Night; Power = K(4) * S(Math.Abs(h - 12.4) / .7) * S(Math.Abs(h - 5) / .5); Slope = h >= 5 && h <= 19 ? .5 + .55 * Math.Sin((h - 5) / 14 * Math.PI) : .8; Drift = h >= 5 && h <= 19 ? (h - 12) * -.03 : .12;
        }
    }
    public struct LampAt { public V3 Pos; public bool Small; public string When; }
    /// 場面ごとの灯りの置き方
    public static class Lighting
    {
        static V3 C(string s) => V3.Hex(s); static readonly V3 roomRim = V3.Hex("#fff0dc") * .45;
        public static V3 Kelvin(double t) { t = Rules.Clamp(t / 100, 18, 90); return new V3(Math.Min(1, t <= 66 ? 1 : 1.29 * Math.Pow(t - 60, -.133)), Math.Min(1, t <= 66 ? .39 * Math.Log(t) - .632 : 1.13 * Math.Pow(t - 60, -.0755)), Math.Min(1, t >= 66 ? 1 : .543 * Math.Log(Math.Max(1.01, t - 10)) - 1.196)).Linear; }
        /// 島。rain と snow は 0〜1、cam は見る位置
        public static void Outdoor(Rig g, Sky s, double rain, double snow, V3 focus, V3 cam, List<LampAt> lamps)
        {
            g.Clear(); double cl = Math.Max(rain, snow * .8), dist = (cam - focus).Len; g.Sky = s; g.HasSun = true; g.SunDir = s.Dir; g.SunCol = s.SunCol * s.SunI; g.HemiSky = s.HemiSky * (s.HemiI * 1.12); g.HemiGround = s.HemiGround * (s.HemiI * 1.12); g.Rim = s.Rim; g.SkyC = s.Zenith; g.Glow = g.WindowGlow = s.Lamp; g.Fog = true; g.FogCol = s.Fog.Srgb; g.FogNear = dist + (s.Haze > 0 ? 4 : 14) - cl * 6; g.FogFar = dist + 130 - cl * 50 - s.Haze * 45; g.Background = s.Hor;
            double half = Math.Max(15, Math.Min(64, Math.Ceiling(dist * .98 / 5) * 5)), tx = half * 2 / 2048; V3 c = new V3(focus.X, 0, focus.Z - half * .3), x = new V3(0, 1, 0).Cross(s.Dir).Unit, u = s.Dir.Cross(x); double a = c.Dot(x), b = c.Dot(u); c = c + x * (Math.Round(a / tx) * tx - a) + u * (Math.Round(b / tx) * tx - b); g.A = new Shade {Size = 2048, Bias = .0005, Radius = 2.4, Normal = .03 + half * .0012}.Ortho(c + s.Dir * 70, c, half, half, 1, 140);
            var near = lamps.Select(p => (d: Rules.Hypot(p.Pos.X - focus.X, p.Pos.Z - (focus.Z - 3)), p)).OrderBy(q => q.d).Take(5).ToList(); double edge = Math.Min(26, near.Count > 4 ? near[4].d : 26); if (s.Lamp > 0) for (int i = 0; i < Math.Min(4, near.Count); i++) { var (d, p) = near[i]; double I = s.Lamp * 7.5 * (1 - Rules.Smooth(edge * .72, edge, d)) * (p.Small ? .6 : 1); if (I > 0) g.Points.Add(Rig.Point(p.Pos + new V3(0, -.12, .05), C("#ffc286") * I, 9, 1.4)); }
        }
        public static readonly V3 GalleryDir = new V3(1, -.72, .16).Unit;
        /// 小さな展示室。cx,cy は絵の中心、angle は度、count は絵の数
        public static void Gallery(Rig g, Sky s, double rain, double snow, double cx, double cy, int count, double temp, double power, double angle)
        {
            g.Clear(); double cl = Math.Max(rain, snow * .7), day = 1 - s.Night, dim = day > .5 ? 1 : .55; g.HasSun = true; g.SunDir = GalleryDir * -1; g.SunCol = s.SunCol * (s.SunI * 1.7 * (1 - cl * .6) * dim); double hi = 1.25 + 1.15 * day * (1 - cl * .25); g.HemiSky = C("#ffe9cf").To(s.HemiSky, .28 * day) * hi; g.HemiGround = C("#d6b08c") * hi; g.Rim = s.Rim; g.SkyC = s.Zenith; g.Glow = 1; g.WindowGlow = 0;
            g.Points.Add(Rig.Point(new V3(5, 3.1, 5.2), C("#ffc37f") * (3.5 + 5 * (1 - day) + cl * 1.2), 8, 1.5)); g.Points.Add(Rig.Point(new V3(9.2, 1.45, 5.75), C("#ffb870") * (1.2 + 2.4 * (1 - day)), 4, 1.6));
            double dy = 3.42 - cy, dz = Rules.Clamp(dy * Math.Tan(angle * Math.PI / 180) * 1.15, .9, 3.2), cone = count > 1 ? 1.15 : 1.0; V3 at = new V3(cx + .55, 3.42, dz), to = new V3(cx, cy - .12, 0); g.Spots.Add(Rig.Spot(at, to, Kelvin(temp) * ((26 + 12 * day) * power), 9, cone, 1.4)); g.B = new Shade {Size = 2048, Bias = .0004, Radius = 3, Normal = .012}.Cone(at, to, cone, .4, 9);
            V3 sp = new V3(-7, 2 + .72 * 7.2, 3.3 - 1.1); g.A = new Shade {Size = 1024, Bias = .0006, Radius = 2.2, Normal = .02}.Ortho(sp, sp + GalleryDir * 9, 6, 5, .5, 20); g.Shaft = true; g.ShaftCol = s.SunCol * (Math.Min(1.1, s.SunI * .34) * (1 - cl * .72) * (day > .5 ? 1 : .6)); g.ShaftDir = GalleryDir; g.ViewA = s.Zenith; g.ViewB = s.Fog; g.ViewN = 1 - day * (1 - .35 * cl);
            g.Background = C("#3b2c2b").To(C("#d8c3a8"), (1 - s.Night) * .5);
        }
        static void Window(Rig g, RoomSky L, V3 dir, double w, double d, double span, double k) { g.HasSun = true; g.SunDir = dir * -1; g.SunCol = L.Sun * (L.Power * k); V3 t = new V3(w / 2, 0, d / 2); g.A = new Shade {Size = 2048, Bias = .0005, Radius = 2.6, Normal = .025}.Ortho(t - dir * 20, t, span, span * .75, 1, 44); g.ShaftDir = dir; g.Side = L.Side; g.Shaft = L.Power > .02; g.Rim = roomRim; g.Glow = 1; g.WindowGlow = 0; }
        public static void Museum(Rig g, RoomSky L, IReadOnlyList<Work> works, double temp, double power, double angle)
        {
            g.Clear(); V3 dir = new V3(-L.Side, -L.Slope * .85, L.Drift + .1).Unit; Window(g, L, dir, 20, 12, 14, 1.75); g.GlassDir = dir; g.GlassX = L.Side > 0 ? 20.27 : -.27; g.GlassTint = 1 - .6 * L.Night; double hi = .86 + .62 * L.Day; g.HemiSky = L.Out.To(C("#ffe6c6"), .72 - .25 * L.Night) * hi; g.HemiGround = C("#b08d6c") * hi; g.SkyC = L.Out;
            V3 at = new V3(10, 6.62, 8.6), to = new V3(10, 0, 4.4); g.Spots.Add(Rig.Spot(at, to, C("#ffdcae") * (30 + 9 * L.Night), 24, 1.13, 1)); g.B = new Shade {Size = 2048, Bias = .0004, Radius = 4, Normal = .02}.Cone(at, to, 1.13, .8, 24); V3 lamp = C("#ffc98c") * (2.5 + 5 * L.Night); g.Points.Add(Rig.Point(new V3(2.9, 3.1, 10.2), lamp, 6, 1.5)); g.Points.Add(Rig.Point(new V3(16.9, 2.2, 9.3), lamp, 6, 1.5));
            double an = Rules.Clamp(Math.Abs(angle), 12, 60) * Math.PI / 180; V3 kc = Kelvin(temp); foreach (var o in works) { double d = 1.25 + o.H * .35, y = Math.Min(6.3, o.Y + Math.Cos(an) * d + o.H * .3), z = Math.Max(.95, Math.Sin(an) * d + .35), D = Rules.Hypot(y - o.Y, z); g.Spots.Add(Rig.Spot(new V3(o.X + .12, y, z), new V3(o.X, o.Y - .1, 0), kc * (7.5 * power * Math.Pow(D, 1.2)), 7, Math.Min(1.25, Math.Atan((Rules.Hypot(o.W, o.H) / 2 + .75) / D)), 1.2)); }
            g.ShaftCol = L.Sun * (Math.Min(1, L.Power * .36) * (1 - .25 * L.Night) * 1.9); g.ViewA = L.Out; g.ViewN = 1.05 + 1.3 * L.Night; g.Background = C("#8d7761").To(C("#241d22"), L.Night * .85 + .1);
        }
        /// 異国の工房。time は部屋の時計（火のゆれ）
        public static void Abroad(Rig g, RoomSky L, double time, bool still)
        {
            g.Clear(); V3 dir = L.Side > 0 ? new V3(.22, -L.Slope * .95, 1).Unit : new V3(1, -L.Slope * .9, L.Drift + .18).Unit; Window(g, L, dir, 12, 9, 9.5, 1.7); double hi = .8 + .62 * L.Day; g.HemiSky = L.Out.To(C("#ffe2bd"), .7 - .2 * L.Night) * hi; g.HemiGround = C("#b98a66") * hi; g.SkyC = L.Out;
            V3 at = new V3(6.2, 4.18, 6.4), to = new V3(6, 0, 3.4); g.Spots.Add(Rig.Spot(at, to, C("#ffd9a4") * (15 + 3 * L.Night), 16, 1.15, 1)); g.B = new Shade {Size = 2048, Bias = .0004, Radius = 4, Normal = .018}.Cone(at, to, 1.15, .5, 16);
            double f = still ? 1 : 1 + .09 * Math.Sin(time * 5.3) + .06 * Math.Sin(time * 8.7 + 1) + .04 * Math.Sin(time * 13.1); g.Fire = .92 * f; g.Points.Add(Rig.Point(new V3(10.1, 1.15, 2.35), C("#ff8a3a") * ((6 + 5 * L.Night) * f), 6.5, 1.4)); V3 l = C("#ffc27a") * (2 + 4.5 * L.Night); g.Points.Add(Rig.Point(new V3(4, 2.7, 5.3), l, 5.5, 1.5)); g.Points.Add(Rig.Point(new V3(9.3, 2.6, 5.9), l, 5.5, 1.5));
            g.ViewB = L.Out; g.ViewA = C("#7fbcd6").To(C("#141c3c"), L.Night).To(L.Out, .2); g.ViewC = L.Sun.To(new V3(1, 1, 1), .35) * (.62 + .1 * Math.Min(3.2, L.Power)); g.ViewN = L.Night; g.ShaftCol = L.Sun * (Math.Min(1, L.Power * .36) * (1 - .25 * L.Night) * (L.Side > 0 ? .42 : 1)); g.Background = C("#7d6450").To(C("#231b22"), L.Night * .85 + .1);
        }
        public static void Painting(Rig g, V3 low) { g.Clear(); g.HasSun = true; g.SunDir = new V3(10, 26, 22).Unit; g.SunCol = C("#fff1d8") * 2.1; g.HemiSky = C("#f6eddc") * 1.75; g.HemiGround = C("#7f97a8") * 1.75; g.Rim = new V3(0, 0, 0); g.SkyC = low; g.Background = low; g.Glow = g.WindowGlow = 0; }
    }
}
