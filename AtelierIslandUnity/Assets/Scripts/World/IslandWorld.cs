// 島と部屋の入口。遊びの側（Scripts/Game）は IWorld だけを通して使う。振る舞いは AtelierIsland/src/world と同じ。
using System; using System.Collections.Generic; using System.Linq; using System.Threading.Tasks; using UnityEngine; using Atelier.Core; using Atelier.Play; using static Atelier.World.GameSpace;
namespace Atelier.World
{
    /// 読み込んだ一つの場所
    sealed class Place
    {
        public string Id; public Pack K; public GameObject Root; public readonly List<(GameObject g, string when)> Gated = new List<(GameObject, string)>(); public readonly List<Caster> Casters = new List<Caster>(); public readonly List<Field> Fields = new List<Field>(); public readonly Dictionary<string, List<GameObject>> Groups = new Dictionary<string, List<GameObject>>(); public readonly Dictionary<string, List<Material>> Mats = new Dictionary<string, List<Material>>(); public readonly Dictionary<string, List<int>> Moulds = new Dictionary<string, List<int>>();
        public Hanging Show; public double Time; public RoomSky Light; public List<Solid> Solids; public GraphicsBuffer Inst; public float[] Spread; public List<Point> Points;
        public List<GameObject> Group(string g) => Groups.TryGetValue(g, out var l) ? l : Groups[g] = new List<GameObject>(); public List<Material> Mat(string s) => Mats.TryGetValue(s, out var l) ? l : Mats[s] = new List<Material>();
    }
    public sealed class IslandWorld : IWorld
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)] static void Register() => GameMain.MakeWorld = host => new IslandWorld(host);
        static readonly string[] areas = {"outdoor", "gallery", "museum", "abroad", "painting"};
        readonly GameObject root; readonly WorldAssets assets = new WorldAssets(); readonly WorldDraw draw = new WorldDraw(); readonly Dictionary<string, Place> places = new Dictionary<string, Place>(); readonly Dictionary<string, Performer> cast = new Dictionary<string, Performer>(); readonly HashSet<string> on = new HashSet<string>(), gone = new HashSet<string>(), found = new HashSet<string>(); readonly Rig rig = new Rig(); readonly int layer;
        Ground ground; Shore shore; Sky sky; Life life; Texture2D lifeMap; Dictionary<int, List<Solid>> near; List<LampAt> lamps = new List<LampAt>(); Json decorList = Json.Null, furnitureList = Json.Null; readonly List<GameObject> decor = new List<GameObject>(), furniture = new List<GameObject>(); readonly List<Solid> decorSolids = new List<Solid>(); readonly List<LampAt> decorLamps = new List<LampAt>(); List<Solid> roomSolids = new List<Solid>(); readonly Dictionary<string, (Json ex, Func<string, Art> r)> waiting = new Dictionary<string, (Json, Func<string, Art>)>();
        string area = "outdoor"; double hour = 8, time, rain, snow, wantRain, wantSnow, wet, calm = 1, spin, gate = 1; bool fresh = true, stale = true, picked = true; V3 lastFocus = new V3(1e9, 0, 0); double lastReach; int level; Transform boat, sails, dome; readonly List<Transform> fish = new List<Transform>(); Mesh halos, glints; GameObject haloObj, glintObj; Material haloMat; readonly List<(GameObject g, Material m, int kind)> weather = new List<(GameObject, Material, int)>(); readonly Dictionary<string, double> pops = new Dictionary<string, double>(); Transform blob;
        static readonly double[][] pools = {new[] {50.4, 91, 2.2}, new[] {48.6, 88.6, 1.1}, new[] {61.5, 92.6, 1.8}, new[] {52, 93.4, 1.6}, new[] {38.6, 84, 1.1}, new[] {66, 94, 2.4}, new[] {53, 89.3, 1}};

        public IslandWorld(GameObject host) { root = new GameObject("世界"); if (host != null) root.transform.SetParent(host.transform, false); layer = root.layer; var k = root.AddComponent<Keeper>(); k.World = this; Shader.SetGlobalVector("_AGlassP", new Vector4(0, 0, 1, 1)); }
        sealed class Keeper : MonoBehaviour { public IslandWorld World; void OnDestroy() => World.Dispose(); }
        void Dispose() { draw.Dispose(); foreach (var p in places.Values) { foreach (var f in p.Fields) f.Dispose(); p.Inst?.Dispose(); } }

        // ---- 読み込み ----
        public async Task<bool> Prepare(string id) { if (places.ContainsKey(id)) return true; if (!areas.Contains(id) || !assets.Has(id)) return false; await Task.Yield(); try { Need(id); return true; } catch (Exception e) { Debug.LogException(e); return false; } }
        Place Need(string id)
        {
            if (places.TryGetValue(id, out var p)) return p; if (!areas.Contains(id) || !assets.Has(id)) return null; p = new Place {Id = id, K = assets.Load(id)}; var j = p.K.J; p.Root = Child(id, root.transform); p.Root.SetActive(false); var parts = new Dictionary<string, Transform>(); Transform In(string g) => parts.TryGetValue(g, out var t) ? t : parts[g] = Child(g == "" ? "形" : g, p.Root.transform).transform;
            for (int i = 0; i < j["nodes"].Length; i++)
            {
                var n = j["nodes"][i]; string g = n["group"].S ?? ""; if (g.StartsWith("decor:") || g.StartsWith("furniture:")) { if (!p.Moulds.TryGetValue(g, out var l)) p.Moulds[g] = l = new List<int>(); l.Add(i); continue; }
                bool moves = g is "boat" or "sails" or "sky" or "shadow" || g.StartsWith("ring:") || g.StartsWith("seal:"); var q = Make(p, i, In(moves || g == "" ? g : g), moves, p.Casters); p.Group(g).Add(q); if (!string.IsNullOrEmpty(n["when"].S)) p.Gated.Add((q, n["when"].S)); if (n["name"].S == "title" && id == "museum") p.Group("title").Add(q);
            }
            p.Solids = j["solids"].Rows.Select(Solid.From).ToList(); places[id] = p; if (id == "outdoor") Island(p, In); else Room(p); if (p.Show != null && waiting.TryGetValue(id, out var w)) { p.Show.Set(w.ex, w.r); waiting.Remove(id); } Refresh(p); p.Root.SetActive(id == area); return p;
        }
        GameObject Child(string n, Transform at) { var g = new GameObject(n) {layer = layer}; g.transform.SetParent(at, false); return g; }
        /// 書き出した部品を一つ置く
        GameObject Make(Place p, int i, Transform at, bool moves, List<Caster> casters)
        {
            var n = p.K.J["nodes"][i]; int mi = (int)n["mat"].N; var mj = p.K.J["materials"][mi]; string s = mj["shader"].S; var mesh = p.K.Mesh((int)n["mesh"].N, n["points"].B); var g = Child(n["name"].S is {Length: > 0} nm ? nm : s, at); var m = p.K.Mat(mi, n["recv"].B);
            if (s == "shaft" || s == "print") mesh.bounds = new Bounds(mesh.bounds.center, mesh.bounds.size + Vector3.one * (s == "shaft" ? 40 : 8)); // 頂点をシェーダーで動かす物は、見える範囲を広く取る
            if (m != null) { g.AddComponent<MeshFilter>().sharedMesh = mesh; var r = g.AddComponent<MeshRenderer>(); r.sharedMaterial = m; Hanging.Plain(r); int o = (int)Rules.Num(n["order"]); if (m.renderQueue >= 3000 && o > 0) m.renderQueue = 3000 + o; if (s is "sky" or "printsky") { m.renderQueue = 1000; m.SetFloat("_ZW", 0); } var l = p.Mat(s); if (!l.Contains(m)) l.Add(m); if (p.Id == "gallery" && s == "dust") m.SetVector("_Num", new Vector4(0, 1, 0, 0)); }
            if (mj["cast"].B && !n["points"].B) { var b = mesh.bounds; casters.Add(new Caster {Mesh = mesh, At = moves ? g.transform : null, OneSided = mj["side"].N != 2, On = () => g.activeInHierarchy, Mid = ToGame(b.center), R = b.extents.magnitude}); } return g;
        }
        void Room(Place p)
        {
            var j = p.K.J; if (j["roomKeys"].Length > 0) p.Light = new RoomSky(j["roomKeys"]); if (p.Id is "gallery" or "museum") p.Show = new Hanging(assets, p.K, p.Root.transform, p.Id == "museum", p.Group("hook"), p.Group("title")); if (p.Id == "gallery") { Need("outdoor"); roomSolids = places["outdoor"].K.J["roomSolids"].Rows.Select(Solid.From).ToList(); Furnish(p); }
            if (p.Id == "painting") { shore = new Shore(j); foreach (var r in j["rings"].Rows) { foreach (var g in p.Group("ring:" + r["id"].S)) g.transform.localPosition = GameSpace.ToUnity(r["x"].N, r["y"].N, r["z"].N); pops[r["id"].S] = 1; } blob = p.Group("shadow").FirstOrDefault()?.transform; var low = V(V3.From(j["skyLow"]), 1); foreach (var m in p.Mat("printsky")) m.SetVector("_ColA", low); }
        }
        // ---- 島だけの物 ----
        void Island(Place p, Func<string, Transform> In)
        {
            var j = p.K.J; ground = new Ground(j["terrain"], p.K.Bin); sky = new Sky(j["skyKeys"]); life = new Life(j["lifeAreas"]); lifeMap = new Texture2D(Life.W, Life.H, TextureFormat.RGBA32, false, true) {wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear}; Shader.SetGlobalTexture("_ALife", lifeMap);
            var h = new Texture2D(ground.Nx, ground.Nz, TextureFormat.RFloat, false, true) {wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear}; h.SetPixelData(ground.Heights, 0); h.Apply(false, true); Shader.SetGlobalTexture("_AHeight", h); boat = In("boat"); sails = In("sails"); var b = j["boat"]; boat.SetLocalPositionAndRotation(GameSpace.ToUnity(b["pos"][0].N, b["pos"][1].N, b["pos"][2].N), Heading(b["ry"].N)); sails.localPosition = GameSpace.ToUnity(j["sails"][0].N, j["sails"][1].N, j["sails"][2].N);
            // 並べる物
            int off = (int)j["instOffset"].N, total = j["instances"].Rows.Select(i => (int)(i["start"].N + i["count"].N)).DefaultIfEmpty(0).Max(); var f = new float[total * 15]; Buffer.BlockCopy(p.K.Bin, off, f, 0, f.Length * 4); var all = new float[total * 16]; p.Spread = new float[total * 2]; for (int i = 0; i < total; i++) { Array.Copy(f, i * 15, all, i * 16, 15); p.Spread[i * 2] = f[i * 15 + 3]; p.Spread[i * 2 + 1] = f[i * 15 + 11]; } p.Inst = new GraphicsBuffer(GraphicsBuffer.Target.Structured, total, 64); p.Inst.SetData(all); Shader.SetGlobalBuffer("_Inst", p.Inst); var by = new Dictionary<string, Field>();
            for (int e = 0; e < j["instances"].Length; e++)
            {
                var i = j["instances"][e]; string g = i["group"].S ?? ""; int start = (int)i["start"].N, count = (int)i["count"].N, mat = (int)i["mat"].N; var mesh = p.K.Mesh((int)i["mesh"].N);
                if (g == "fish") { var m = p.K.Mat(mat, false); m.renderQueue = 3003; var at = In("fish"); for (int k = 0; k < count; k++) fish.Add(Piece("魚", mesh, m, at).transform); continue; }
                if (g.StartsWith("decor:")) { string key = "inst:" + g; if (!p.Moulds.TryGetValue(key, out var l)) p.Moulds[key] = l = new List<int>(); l.Add(e); continue; }
                string id = i["mesh"].N + "|" + mat + "|" + i["near"].N + "|" + i["far"].N + "|" + g; if (!by.TryGetValue(id, out var q)) { by[id] = q = new Field {Mesh = mesh, Mat = p.K.Mat(mat, i["recv"].B, true), Near = i["near"].N, Far = i["far"].N, Max = (int)Math.Min(1e9, i["max"].N), Cast = p.K.J["materials"][mat]["cast"].B}; p.Fields.Add(q); }
                if (g == "gather") for (int k = 0; k < count; k++) q.Parts.Add((start + k, 1, "+拾える:" + i["ids"][k].S)); else q.Parts.Add((start, count, i["when"].S));
            }
            // 空、灯りのにじみ、きらめき、天気
            dome = Piece("空", Dome(), Paint("View", 1000, 1), p.Root.transform).transform; dome.GetComponent<MeshRenderer>().sharedMaterial.SetFloat("_ZW", 0); haloMat = assets.Fx("halo", 3007); haloObj = Piece("にじみ", halos = new Mesh(), haloMat, p.Root.transform); glintObj = Piece("きらめき", glints = new Mesh(), assets.Fx("glint", 3008), p.Root.transform);
            foreach (var (kind, n, w, d, seg) in new[] {(1, 1500, 1f, 1f, 1), (2, 420, 1f, 1f, 1), (3, 900, 1f, 1f, 1), (4, 46, .11f, .075f, 2)}) { var m = Paint("Weather", 3006, kind); weather.Add((Piece("天気" + kind, Drops(n, w, d, seg, kind), m, p.Root.transform), m, kind)); }
            stale = true;
        }
        GameObject Piece(string n, Mesh m, Material mat, Transform at) { var g = Child(n, at); g.AddComponent<MeshFilter>().sharedMesh = m; var r = g.AddComponent<MeshRenderer>(); r.sharedMaterial = mat; Hanging.Plain(r); return g; }
        static Material Paint(string shader, int queue, int mode) { var m = new Material(WorldAssets.Sh(shader)) {renderQueue = queue}; m.SetVector("_Mode", new Vector4(mode, 0, 0, 0)); m.SetVector("_ColA", Vector4.one); m.SetVector("_VCol", Vector4.zero); m.SetFloat("_Cull", 0); return m; }
        static Mesh Dome() { const int U = 40, W = 24; var p = new Vector3[(U + 1) * (W + 1)]; var ix = new List<int>(); for (int j = 0; j <= W; j++) for (int i = 0; i <= U; i++) { float a = i * Mathf.PI * 2 / U, b = j * Mathf.PI / W; int o = j * (U + 1) + i; p[o] = new Vector3(Mathf.Cos(a) * Mathf.Sin(b), Mathf.Cos(b), Mathf.Sin(a) * Mathf.Sin(b)) * 230; if (i < U && j < W) ix.AddRange(new[] {o, o + 1, o + U + 1, o + 1, o + U + 2, o + U + 1}); } return new Mesh {name = "空", vertices = p, triangles = ix.ToArray(), bounds = new Bounds(Vector3.zero, Vector3.one * 2000)}; }
        static Mesh Drops(int n, float w, float h, int seg, int seed) { var r = new System.Random(seed); int c = (seg + 1) * 2; var p = new Vector3[n * c]; var u = new Vector2[n * c]; var q = new Vector4[n * c]; var ix = new List<int>(); for (int i = 0; i < n; i++) { var v = new Vector4((float)r.NextDouble(), (float)r.NextDouble(), (float)r.NextDouble(), (float)r.NextDouble()); for (int k = 0; k < c; k++) { float x = (k >> 1) / (float)seg, y = k & 1; int o = i * c + k; p[o] = new Vector3((x - .5f) * w, (y - .5f) * h, 0); u[o] = new Vector2(x, y); q[o] = v; } for (int k = 0; k < seg; k++) { int o = i * c + k * 2; ix.AddRange(new[] {o, o + 1, o + 2, o + 2, o + 1, o + 3}); } } var m = new Mesh {name = "天気", vertices = p, uv = u}; m.SetUVs(1, q); m.triangles = ix.ToArray(); m.bounds = new Bounds(Vector3.zero, Vector3.one * 2000); return m; }

        // ---- 状態 ----
        public void SetArea(string a) { area = areas.Contains(a) ? a : "outdoor"; Need("outdoor"); Need(area); foreach (var p in places.Values) p.Root.SetActive(p.Id == area); lastFocus = new V3(1e9, 0, 0); }
        public void SetUnlocks(IEnumerable<string> ids) { var all = Need("outdoor").K.J["unlocks"].Rows.Select(u => u.S).ToList(); var want = new HashSet<string>((ids ?? Enumerable.Empty<string>()).Where(all.Contains)); if (all.All(i => want.Contains(i) == on.Contains(i))) return; foreach (var i in all) if (want.Contains(i)) on.Add(i); else on.Remove(i); stale = true; }
        public void SetMuseumLevel(int n) { if (n == level) return; level = n; for (int i = 1; i <= 3; i++) if (n >= i) on.Add("lv" + i); else on.Remove("lv" + i); stale = true; }
        public void SetFestival(bool v) { if (v ? on.Add("fest") : on.Remove("fest")) stale = true; }
        public void SetGathered(IEnumerable<string> ids) { gone.Clear(); foreach (var i in ids ?? Enumerable.Empty<string>()) gone.Add(i.Substring(i.LastIndexOf(':') + 1)); stale = true; }
        public void SetFound(IEnumerable<string> ids) { var s = new HashSet<string>(ids ?? Enumerable.Empty<string>()); foreach (var i in s) if (!found.Contains(i) && places.TryGetValue("painting", out var p) && p.Time > 0) pops[i] = 0; found.Clear(); found.UnionWith(s); }
        public void SetTime(double h) => hour = (h % 24 + 24) % 24;
        public void SetWeather(string w) { wantRain = w == "rain" ? 1 : 0; wantSnow = w == "snow" ? 1 : 0; if (fresh) { rain = wantRain; snow = wantSnow; } }
        public void SetDecor(Json list) { list ??= Json.Null; if (list.ToString() == decorList.ToString()) return; decorList = list.Empty ? Json.Null : list.Clone(); stale = true; Placed(); }
        void Placed()
        {
            var p = Need("outdoor"); p.Casters.RemoveAll(c => c.At != null && c.At.parent != null && c.At.parent.name.StartsWith("飾り:")); foreach (var g in decor) GameSpace.Gone(g); decor.Clear(); decorSolids.Clear(); decorLamps.Clear();
            foreach (var d in decorList.Rows)
            {
                string kind = (d["kind"].S ?? "").Replace("decor-", ""); var info = p.K.J["decor"].Rows.FirstOrDefault(q => q["kind"].S == kind); if (info == null) continue; double x = Rules.Num(d["x"]), z = Rules.Num(d["z"]), rot = Rules.Num(d["rot"]), y = ground.At(x, z); var g = Child("飾り:" + kind, p.Root.transform); g.transform.SetLocalPositionAndRotation(GameSpace.ToUnity(x, y, z), Heading(rot)); decor.Add(g);
                if (p.Moulds.TryGetValue("decor:" + kind, out var l)) foreach (int i in l) Make(p, i, g.transform, true, p.Casters); if (p.Moulds.TryGetValue("inst:decor:" + kind, out l)) foreach (int e in l) Planted(p, e, g.transform);
                foreach (var s in info["solids"].Rows) decorSolids.Add(Rules.Placed(Solid.From(s), x, z, rot)); foreach (var q in info["lamps"].Rows) { double c = Math.Cos(rot), n = Math.Sin(rot), lx = q["x"].N, lz = q["z"].N; decorLamps.Add(new LampAt {Pos = new V3(x + lx * c + lz * n, y + q["y"].N, z - lx * n + lz * c), Small = q["small"].B, When = ""}); }
            }
        }
        /// 飾りに植えた花。並びの行列を、そのまま一つずつの物にする
        void Planted(Place p, int e, Transform at) { var i = p.K.J["instances"][e]; var mesh = p.K.Mesh((int)i["mesh"].N); var m = p.K.Mat((int)i["mat"].N, i["recv"].B); int off = (int)p.K.J["instOffset"].N; for (int k = 0; k < i["count"].N; k++) { var a = new float[15]; Buffer.BlockCopy(p.K.Bin, off + ((int)i["start"].N + k) * 60, a, 0, 60); var M = new Matrix4x4(new Vector4(a[0], a[4], -a[8]), new Vector4(a[1], a[5], -a[9]), new Vector4(-a[2], -a[6], a[10]), new Vector4(a[3], a[7], -a[11], 1)); var t = Piece("花", mesh, m, at).transform; t.localPosition = M.GetColumn(3); t.localRotation = Quaternion.LookRotation(M.GetColumn(2), M.GetColumn(1)); t.localScale = Vector3.one * M.GetColumn(1).magnitude; p.Casters.Add(new Caster {Mesh = mesh, At = t}); } }
        public void SetFurniture(Json list) { list ??= Json.Null; if (list.ToString() == furnitureList.ToString()) return; furnitureList = list.Empty ? Json.Null : list.Clone(); if (places.TryGetValue("gallery", out var p)) Furnish(p); }
        void Furnish(Place p)
        {
            p.Casters.RemoveAll(c => c.At != null); foreach (var g in furniture) GameSpace.Gone(g); furniture.Clear(); p.Solids = roomSolids.ToList();
            foreach (var f in furnitureList.Rows)
            {
                string s = f["kind"].S ?? ""; bool Has(params string[] w) => w.Any(s.Contains); string kind = Has("rug", "mat") ? "rug" : Has("plant", "flower") ? "plant" : Has("pedestal", "stand") ? "pedestal" : Has("lamp", "light") ? "lamp" : Has("shelf", "book") ? "shelf" : Has("table", "desk") ? "table" : "stool"; float w = (float)Rules.Nz(f["w"]), d = (float)Rules.Nz(f["d"]), m = Mathf.Min(w, d); var g = Child("家具:" + kind, p.Root.transform); g.transform.SetLocalPositionAndRotation(GameSpace.ToUnity(Rules.Num(f["x"]), 0, Rules.Num(f["z"])), Heading(Rules.Num(f["rot"]))); g.transform.localScale = kind == "lamp" ? Vector3.one : kind == "plant" ? Vector3.one * m : new Vector3(w, 1, d); furniture.Add(g); if (p.Moulds.TryGetValue("furniture:" + kind, out var l)) foreach (int i in l) Make(p, i, g.transform, true, p.Casters); if (kind != "rug") p.Solids.Add(Rules.Furniture(f));
            }
        }
        public void SetExhibit(string room, Json ex, Func<string, Art> resolve) { if (room != "museum") room = "gallery"; if (places.TryGetValue(room, out var p)) { p.Show.Set(ex, resolve); Refresh(p); } else waiting[room] = (ex, resolve); }
        static Point ToPoint(Json i) { var r = i["raw"].S == null ? i : Json.Parse(i["raw"].S); return new Point {Id = r["id"].S, Kind = r["kind"].S ?? "", Label = r["label"].S, ShopId = r["shopId"].S, InstanceId = r["instanceId"].S, Actor = r["actor"].S, X = r["x"].N, Z = r["z"].N, R = Rules.Num(r["r"], 1.6), Heading = r["heading"].N, Seat = r["seat"].N, First = r["first"].B, Raw = r}; }
        /// 調べられる点を作り直す
        void Refresh(Place p)
        {
            p.Points = p.K.J["interactables"].Rows.Where(i => (string.IsNullOrEmpty(i["area"].S) || i["area"].S == p.Id) && Rules.Active(i, on)).Select(ToPoint).ToList(); if (p.Id != "museum") return; for (int i = 0; i < p.Show.Works.Count; i++) { var o = p.Show.Works[i]; string label = p.Show.Titles[i] + "を見る"; p.Points.Add(new Point {Id = "museum-art-" + (i + 1), Kind = "artwallslot", X = o.X, Z = 1.65, R = 1.35, Label = label, InstanceId = o.Id, Raw = Json.O("id", "museum-art-" + (i + 1), "kind", "artwallslot", "index", i, "instanceId", o.Id, "label", label)}); }
            if (p.Show.Works.Count == 0) p.Points.Add(new Point {Id = "museum-artwall", Kind = "artwallslot", X = 10, Z = 1.7, R = 2.4, Label = "展示の壁", Raw = Json.O("id", "museum-artwall", "kind", "artwallslot", "label", "展示の壁")});
        }
        /// 解放・飾り・評判・芸術祭・採取のどれかが変わった時に、見た目と当たり判定をそろえる
        void Sync()
        {
            if (!stale) return; stale = false; var p = Need("outdoor"); var j = p.K.J; foreach (var (g, w) in p.Gated) g.SetActive(Rules.Met(w, on)); on.RemoveWhere(k => k.StartsWith("拾える:")); near = Rules.Bucket(p.Solids.Where(s => s.On(on)).Concat(decorSolids)); life.Set(on); lamps = j["lamps"].Rows.Where(l => Rules.Met(l["when"].S, on)).Select(l => new LampAt {Pos = new V3(l["x"].N, l["y"].N, l["z"].N), Small = l["small"].B}).Concat(decorLamps).ToList(); foreach (var q in places.Values) Refresh(q);
            var spots = j["gather"].Rows.Where(g => Rules.Active(g, on) && !gone.Contains(g["id"].S)).ToList(); foreach (var g in spots) on.Add("拾える:" + g["id"].S); halos.Set(WorldAssets.Quads(lamps.Count, i => GameSpace.ToUnity(lamps[i].Pos), i => Vector4.zero)); glints.Set(WorldAssets.Quads(spots.Count, i => { double x = spots[i]["x"].N, z = spots[i]["z"].N; return GameSpace.ToUnity(x, ground.At(x, z) + ((spots[i]["itemId"].S ?? "").StartsWith("flower") ? .85 : .45), z); }, i => new Vector4(0, i * 1.7f, 0, 0))); picked = true;
        }

        // ---- 決まりごと ----
        public (double x, double z) Collide(string a, double x, double z, double r) { Sync(); if (a == "outdoor") return Rules.Outdoor(ground, Rules.Near(near, x, z), x, z, r); var p = Need(a); if (p == null) return (x, z); if (a == "painting") return shore.Collide(x, z, r); var j = p.K.J; return Rules.InRoom(p.Solids, j["size"]["w"].N, j["size"]["d"].N, j["exit"]["x"].N, j["exit"]["half"].N, a == "gallery" ? 3 : 4, x, z, r); }
        public double HeightAt(string a, double x, double z) { if (a == "outdoor") { Need(a); return ground.At(x, z); } if (a == "painting" && Need(a) != null) return shore.At(x, z); if (a == "museum" && Need(a) is Place p) { var s = p.K.J["stage"]; return Rules.OnStage(s, x, z) ? s["y"].N : 0; } return 0; }
        public string Surface(string a, double x, double z) { switch (a) { case "outdoor": Need(a); return ground.Surface(x, z); case "painting": return Need(a) == null ? "sand" : shore.Surface(x, z); case "museum": return HeightAt(a, x, z) > 0 || Need(a)?.Show.Marble == false ? "wood" : "marble"; case "gallery": return Need(a)?.Show.Marble == true ? "marble" : "wood"; default: return "stone"; } }
        public IEnumerable<Point> Interactables(string a) { Sync(); return Need(a)?.Points ?? Enumerable.Empty<Point>(); }
        public IReadOnlyList<Hung> Artworks(string room) { var p = Need(room); return p?.Show == null ? new List<Hung>() : p.Show.Works.Select(o => new Hung {InstanceId = o.Id, X = (float)o.X, Y = (float)o.Y, Z = (float)p.Show.Z, W = (float)o.W, H = (float)o.H}).ToList(); }
        public Vector3 ToUnity(double x, double y, double z) => GameSpace.ToUnity(x, y, z);
        public IActor Actor(string id) { if (cast.TryGetValue(id, out var a)) return a; a = new Performer(assets, id, root.transform, layer) {Height = HeightAt}; return cast[id] = a; }
        static Vector3 Vec(Json a) => new Vector3((float)a[0].N, (float)a[1].N, (float)a[2].N);
        public (Vector3 at, Vector3 look, float fov) Camera(string a, double x, double y, double z)
        {
            if (a == "outdoor" || Need(a) == null) return (new Vector3((float)x, (float)y + 8.4f, (float)z + 12.6f), new Vector3((float)x, (float)y + .9f, (float)z - .6f), 32); if (a == "gallery") { float X = 5 + ((float)x - 5) * .45f, Z = (float)z * .35f + .6f; return (new Vector3(X, 4.3f, Z + 10.2f), new Vector3(X, 1.45f, Z), 32); }
            var j = Need(a).K.J; var c = j["camera"]; if (c["follow"].B) { double w = j["size"]["w"].N, d = j["size"]["d"].N; x = w / 2 + (x - w / 2) * c["ease"][0].N; z = d / 2 + (z - d / 2) * c["ease"][1].N; y *= .5; } var f = new Vector3((float)x, (float)y, (float)z); return (f + Vec(c["offset"]), f + Vec(c["look"]), (float)c["fov"].N);
        }
        public (Vector3 at, Vector3 look, float fov) Scenic() { var v = Need("painting")?.K.J["viewCamera"]; return v == null ? Camera("outdoor", 56, 1, 80) : (Vec(v["position"]), Vec(v["target"]), (float)v["fov"].N); }
        Json Spot(string a, string name) { var p = Need(a); return p == null ? Json.Null : p.K.J["spots"].Rows.FirstOrDefault(s => s["name"].S == name) ?? Json.Null; }
        public (double x, double z, double heading) Entry(string a) { var s = Spot(a, a == "outdoor" ? "spawn" : a == "gallery" ? "galleryInside" : "entry"); return s.Empty ? (5, 5, Math.PI) : (s["x"].N, s["z"].N, s["heading"].N); }
        public (double x, double z)? ViewSpot(string room) { var s = Spot(room, room == "gallery" ? "ryumiView" : "view/0"); if (s.Empty) s = Spot(room, "artwall"); return s.Empty ? ((double, double)?)null : (s["x"].N, s["z"].N); }

        // ---- 毎フレーム ----
        public void Tick(float dt, Vector3 focusU, Camera cam, bool still)
        {
            Sync(); var p = Need(area); if (p == null || cam == null) return; dt = Mathf.Clamp(dt, 0, .1f); V3 focus = ToGame(focusU), eye = ToGame(cam.transform.position); double m = still ? .25 : 1; time += dt * (still ? .5 : 1); double k = fresh ? 1 : 1 - Math.Exp(-dt * 1.1); rain += (wantRain - rain) * k; snow += (wantSnow - snow) * k; if (Math.Abs(rain - wantRain) < .004) rain = wantRain; if (Math.Abs(snow - wantSnow) < .004) snow = wantSnow; fresh = false; wet += (rain - wet) * Math.Min(1, Math.Max(k, rain == wantRain && rain == 0 ? dt * .25 : k));
            foreach (var a in cast.Values) a.Update(dt, area); draw.Attach(cam); sky.Apply(hour, Math.Max(rain, snow * .8), snow); bool room = p.Light != null; double wind = m * (1 + rain * .7), t = time; if (area != "outdoor") p.Time += dt * (room && still ? .3 : 1);
            if (area == "outdoor") Outside(p, dt, m, focus, eye, still); else if (area == "gallery") { var w = p.Show.Works; Lighting.Gallery(rig, sky, rain, snow, w.Count > 0 ? w.Average(o => o.X) : 5, w.Count > 0 ? w.Average(o => o.Y) : 1.9, w.Count, p.Show.Temp, p.Show.Power, p.Show.Angle); } else if (area == "painting") { calm += ((still ? .3 : 1) - calm) * (1 - Math.Exp(-dt * 2)); Print(p, dt, focus, eye, still); t = p.Time; wind = calm; } else { p.Light.Apply(hour); t = p.Time; wind = still ? 0 : .35; if (area == "museum") Lighting.Museum(rig, p.Light, p.Show.Works, p.Show.Temp, p.Show.Power, p.Show.Angle); else Lighting.Abroad(rig, p.Light, p.Time, still); }
            if (area != "outdoor") Indoors(p, still); WorldDraw.Globals(rig, focus, t, wind, 1); bool open = area == "outdoor"; Shader.SetGlobalVector("_AWeather", V(open ? wet : 0, open ? snow : 0, open ? rain * (still ? .4 : 1) : 0, open ? 1 : 0)); Shader.SetGlobalVector("_AGlassDir", V(rig.GlassDir)); Shader.SetGlobalVector("_AGlassP", V(rig.GlassX, area == "museum" ? rig.GlassTint : 0, ground.Nx, ground.Nz));
            IEnumerable<Caster> casters = p.Casters.Concat(cast.Values.Where(a => a.Visible).Select(a => a.Shadow)); if (p.Show != null) casters = casters.Concat(p.Show.Casters); draw.Record(rig, casters, p.Fields); cam.clearFlags = CameraClearFlags.SolidColor; var b = rig.Background.Srgb; cam.backgroundColor = new Color((float)b.X, (float)b.Y, (float)b.Z);
        }
        void Outside(Place p, float dt, double m, V3 focus, V3 eye, bool still)
        {
            Lighting.Outdoor(rig, sky, rain, snow, focus, eye, lamps); dome.position = GameSpace.ToUnity(eye); double reach = Math.Max(1, (eye - focus).Len / 17); if (picked || (focus - lastFocus).Len > .7 || Math.Abs(reach - lastReach) > .05) { picked = false; lastFocus = focus; lastReach = reach; foreach (var f in p.Fields) f.Choose(p.Spread, on, focus, reach); }
            life.Update(dt); if (life.Dirty) { life.Dirty = false; var px = new Color32[Life.W * Life.H]; for (int i = 0; i < px.Length; i++) { byte v = (byte)(life.Now[i] * 255); px[i] = new Color32(v, v, v, 255); } lifeMap.SetPixels32(px); lifeMap.Apply(false); }
            var b = p.K.J["boat"]; boat.localPosition = GameSpace.ToUnity(b["pos"][0].N, b["pos"][1].N + Math.Sin(time * .9) * .045 * m, b["pos"][2].N); boat.localRotation = GameSpace.ToUnity(GameSpace.Euler(Math.Sin(time * .62) * .022 * m, b["ry"].N, Math.Sin(time * .75 + .6) * .018 * m)); spin += dt * .42 * m * (on.Contains("flowerfield") ? 1 : .12) * (1 + rain * .5); sails.localRotation = GameSpace.ToUnity(GameSpace.Euler(p.K.J["sails"][3].N, 0, -spin));
            for (int i = 0; i < fish.Count; i++) { var s = pools[i % pools.Length]; int d = i % 2 == 1 ? 1 : -1; double a = time * (.16 + i % 5 * .02) * d + i * 2.1, R = s[2] * (.55 + .4 * Math.Sin(time * .2 + i)); fish[i].localPosition = GameSpace.ToUnity(s[0] + Math.Cos(a) * R, .07, s[1] + Math.Sin(a) * R * .7); fish[i].localRotation = Heading(-a - d * Math.PI / 2 + Math.Sin(time * 3 + i) * .12); fish[i].localScale = Vector3.one * (.7f + i % 3 * .25f); }
            foreach (var f in p.Mat("fountain")) f.SetVector("_Num", V(.42 + .58 * (1 - sky.Lamp * .75))); haloObj.SetActive(sky.Lamp > .01 && lamps.Count > 0); haloMat.SetVector("_Num", V(sky.Lamp)); glintObj.SetActive(glints.vertexCount > 0); V3 c = sky.HemiSky.To(new V3(1, 1, 1), .35) * (.62 + .38 * (1 - sky.Night));
            foreach (var (g, mat, kind) in weather) { double n = kind < 3 ? rain * (still ? .45 : 1) : kind == 3 ? snow * (still ? .5 : 1) : still ? 0 : 1 - Math.Max(rain, snow); g.SetActive(kind == 1 ? rain > .01 : kind == 2 ? rain > .01 && !still : kind == 3 ? snow > .01 : n > .02); mat.SetVector("_WC", V(focus, n)); mat.SetVector("_WL", V(c)); }
        }
        void Indoors(Place p, bool still)
        {
            foreach (int s in new[] {-1, 1}) foreach (var g in p.Group("shaft:" + s)) g.SetActive(rig.Shaft && rig.Side == s && !(still && g.name == "dust")); if (p.Id == "gallery") foreach (var g in p.Group("")) if (g.name == "dust") g.SetActive(!still || sky.Night < .5);
            foreach (var k in new[] {"shaft", "gshaft", "dust"}) foreach (var m in p.Mat(k)) { m.SetVector("_ColA", V(rig.ShaftCol, 1)); m.SetVector("_ColB", V(rig.ShaftDir)); } foreach (var m in p.Mat("gallerywindow")) Window(m); foreach (var m in p.Mat("stained")) Window(m); foreach (var m in p.Mat("canal")) Window(m);
        }
        void Window(Material m) { m.SetVector("_ColA", V(rig.ViewA, 1)); m.SetVector("_ColB", V(rig.ViewB, 1)); m.SetVector("_ColC", V(rig.ViewC, 1)); m.SetVector("_Num", V(rig.ViewN)); }
        /// 絵の中。切れた輪と朱の印、人のかげ、近づくと薄くなる掛け軸
        void Print(Place p, float dt, V3 focus, V3 eye, bool still)
        {
            Lighting.Painting(rig, V3.From(p.K.J["skyLow"])); foreach (var g in p.Group("sky")) g.transform.position = GameSpace.ToUnity(eye); var v = p.K.J["viewCamera"]["position"]; bool view = (eye - V3.From(v)).Len < 1; int n = 0;
            foreach (var r in p.K.J["rings"].Rows) { string id = r["id"].S; bool f = found.Contains(id); double ph = n++ * 1.3; foreach (var g in p.Group("blank:" + id)) g.SetActive(!f); foreach (var g in p.Group("ring:" + id)) { g.SetActive(!f && !view); g.transform.localPosition = GameSpace.ToUnity(r["x"].N, r["y"].N + (still ? 0 : Math.Sin(p.Time * 1.6 + ph) * .07), r["z"].N); g.transform.localRotation = Heading(still ? 0 : Math.Sin(p.Time * .8 + ph) * .5); } double q = pops[id] = still ? 1 : Math.Min(1, pops[id] + dt * 2.2); foreach (var g in p.Group("seal:" + id)) { g.SetActive(f); g.transform.localPosition = GameSpace.ToUnity(0, 0, (1 - q) * (1 - q) * .5); } }
            if (blob != null) { blob.localPosition = GameSpace.ToUnity(focus.X, shore.At(focus.X, focus.Z) + .03, focus.Z); blob.localScale = new Vector3(1, 1, .8f); } double gx = p.K.J["gate"]["x"].N, gz = p.K.J["gate"]["z"].N, want = focus.Z < gz && focus.Z > gz - 9 && Math.Abs(focus.X - gx) < 2.6 && eye.Z > gz ? .22 : 1; gate += (want - gate) * Math.Min(1, dt * 5); foreach (var g in p.Group("gate")) { var m = g.GetComponent<MeshRenderer>().sharedMaterial; var q = m.GetVector("_Mode"); q.z = (float)gate; m.SetVector("_Mode", q); }
        }
        /// 確かめ用（Editor/WorldShots）
        public Performer Person(string id) => (Performer)Actor(id); public IReadOnlyDictionary<string, double> Clock => new Dictionary<string, double> {["time"] = time}; public void Jump(double t) { time = t; foreach (var p in places.Values) p.Time = t; }
    }
}
