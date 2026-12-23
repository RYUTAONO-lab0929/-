// 起動、記録、毎フレームの動き。流れは src/main.js、会話や店は Play.cs、画面は Screens.cs。
using System; using System.Collections.Generic; using System.IO; using System.Linq; using System.Threading.Tasks; using UnityEngine; using UnityEngine.UIElements; using Atelier.Core;
namespace Atelier.Play
{
    public sealed class Actor { public string Id, Area = "away", Rest = "idle"; public double X, Z, Heading; public IActor Body; public List<(double x, double z)> Path; public TaskCompletionSource<bool> Arrived; public void Put(string a, double x, double z, double h) { Area = a; X = x; Z = z; Heading = h; } }
    public sealed partial class GameMain : MonoBehaviour
    {
        public static GameMain I; public static Func<GameObject, IWorld> MakeWorld; public static string SaveDir;
        public Json Data, State; public Ui Ui; public Inputs Input; public Sound Sound; public IWorld World; public Camera Cam; public readonly Dictionary<string, Actor> Actors = new Dictionary<string, Actor>(); public Actor P => Actors["player"];
        public string Area = "outdoor", Weather = "clear"; public bool Busy, Started, Viewing, Planning; public string Live; public TimeSpan Shift; public Point Seated; SaveStore store; bool storageOk = true, snap = true; float slow, moved, stepGap; Vector3 look; string ambience, shown = "?", shownDay; int hudHour = -1;
        public (Vector3 at, Vector3 look, float fov)? Scenic; public Action EndLook; readonly Dictionary<string, string> names = new Dictionary<string, string>();
        public static readonly string[] People = {"perne", "sepio", "ryumi", "mimosa", "grano", "nocta", "polka", "fuki", "loupe", "marino", "coco", "oribe"}; static readonly System.Random dice = new System.Random();
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)] static void Boot() { if (I == null && UnityEngine.SceneManagement.SceneManager.GetActiveScene().name == "Island") new GameObject("みんなのアトリエじま").AddComponent<GameMain>(); }
        public Json Clock() => Game.MakeClock(DateTimeOffset.UtcNow.Add(Shift).ToUnixTimeMilliseconds(), TimeZone);
        static string TimeZone { get { try { var p = Path.GetFullPath("/etc/localtime"); var t = new FileInfo(p).LinkTarget() ?? ""; int i = t.IndexOf("zoneinfo/"); if (i >= 0) return t.Substring(i + 9); } catch { } return TimeZoneInfo.Local.Id.Contains("/") ? TimeZoneInfo.Local.Id : "Asia/Tokyo"; } }

        async void Awake()
        {
            I = this; Application.targetFrameRate = 60; QualitySettings.vSyncCount = 1; Application.runInBackground = true;
            try { await Begin(); } catch (Exception e) { Debug.LogException(e); Ui?.Toast("島の準備ができませんでした。" + e.Message); }
        }
        async Task Begin()
        {
            Cam = Camera.main ?? new GameObject("Camera", typeof(Camera), typeof(AudioListener)).GetComponent<Camera>(); Cam.fieldOfView = 32; Cam.nearClipPlane = .1f; Cam.farClipPlane = 400;
            Input = new Inputs(); var doc = gameObject.AddComponent<UIDocument>(); doc.panelSettings = Resources.Load<PanelSettings>("Panel"); Ui = new Ui(doc, Input); Data = Files.LoadData(); foreach (var id in People) names[id] = Data["talk"]["residents"][id]["name"].S;
            Sound = new Sound(gameObject, Data["cues"]); Ui.Sfx = Sound.Sfx; World = MakeWorld(gameObject); if (!await World.Prepare("outdoor")) throw new Exception("島の形を読めない"); await World.Prepare("gallery");
            foreach (var id in new[] {"player"}.Concat(People)) Actors[id] = new Actor {Id = id, Body = World.Actor(id)}; var sp = Data["island"]["spots"]; Place(P, sp["spawn"]); foreach (var id in new[] {"perne", "sepio", "ryumi"}) Place(Actors[id], Home(id)); Actors["ryumi"].Rest = "work"; Actors["ryumi"].Body.Motion("work");
            Input.OnAction = OnAction; Input.OnDevice = p => Ui.Refresh(); Input.OnPad = on => Ui.Toast(on ? "コントローラーがつながりました" : "コントローラーの接続が切れました"); SetArea("outdoor"); ready = true;
            store = new SaveStore(new DiskStorage(SaveDir ?? Path.Combine(Application.persistentDataPath, "save"))); var r = Checked(store.Load()); var saved = r.Ok ? r.State : Json.Null;
            if (!r.Ok && r.ErrorCode != "EMPTY") { if (await Ui.Dialogue("島の記録", new[] {"いちばん新しい記録が読めませんでした。元の記録は、そのまま残してあります。"}, ("restore", "ひとつ前の記録で続ける"), ("title", "タイトルへ")) == "restore") { var b = Checked(store.PeekBackup()); if (b.Ok) b = store.RestoreBackup(); if (b.Ok) saved = b.State; else Ui.Toast("前の記録も見つかりませんでした"); } }
            bool fresh = false; for (;;)
            {
                var t = await Title(!saved.Empty); if (t.cont) { State = saved; Place(P, State["player"]); break; }
                if (!store.StartOver(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds().ToString()).Ok) { await Ui.Dialogue("島の記録", new[] {"前の記録をしまう場所が足りないので、新しい島は始めていません。", "前の記録は、そのまま残っています。"}); continue; }
                State = Game.CreateGame(Seed ?? dice.Next(), Clock(), Data); Act("profile.set", "name", t.name, "islandName", t.island); fresh = true; break;
            }
            Started = true; ApplySettings(); foreach (var e in State["exhibitions"].Rows.Where(e => e["state"].S == "preview").ToList()) Act("exhibit.back", "id", e["id"]);
            World.SetUnlocks(Ids(State["unlocks"])); if (!await World.Prepare(P.Area)) Place(P, sp["spawn"]); var q = World.Collide(P.Area, P.X, P.Z, .32); P.X = q.x; P.Z = q.z; SetArea(P.Area); SyncWorld(); ShowExhibit(); Act("tick"); if (fresh) LiveFor("piece.story-01", 100000); Refresh(); ResumeCards(); if (fresh) Act("settings.set", "patch", Game.NewsHeard(Clock())); // 引っ越しの日は、放送はなし。あくる日から
            if (Game.VisitDue(State, Clock(), Data)["first"].B) { Place(P, sp["galleryInside"]); SetArea("gallery"); }
        }
        bool ready; public long? Seed;
        Result Checked(Result r) => r.Ok && !r.State.Empty && !Game.KnownWorks(r.State, Data) ? new Result(r.State, Json.A(), "INVALID_SAVE", "") : r;
        public static IEnumerable<string> Ids(Json a) => a.Rows.Select(x => x.S);
        public string Name(string id) => names[id];
        public void Place(Actor a, Json s) => a.Put(s["area"].S ?? "outdoor", s["x"].N, s["z"].N, s["heading"].IsNumber ? s["heading"].N : 0);

        // --- 記録 ---
        static readonly HashSet<string> Loose = new HashSet<string> {"player.move", "tick", "painting.leave"};
        public Result Act(string type, params Json[] pairs)
        {
            if (State == null) return new Result(Json.Null, Json.A(), "NO_GAME", "いまは操作できません"); var a = Json.O(pairs); a["type"] = type; if (type != "player.move" && type != "tick" && a["txId"].Empty) a["txId"] = Guid.NewGuid().ToString();
            var r = Game.Dispatch(State, a, Clock(), Data); if (!r.Ok) return r; bool loose = Loose.Contains(type) || type == "travel.go" && a["to"].S == "home";
            if (r.State != State) { var s = store.Save(r.State); if (!s.Ok) { if (storageOk) Ui.Toast("保存できませんでした。空き容量を確かめてください"); storageOk = false; if (!loose) return new Result(State, Json.A(), "SAVE_FAILED", "保存できなかったので、まだ決まっていません。もう一度ためしてください。"); } else storageOk = true; }
            State = r.State; React(type, r.Events); return r;
        }
        public bool Must(Result r) { if (!r.Ok) Ui.Toast(r.ErrorMessage); return r.Ok; }
        void React(string type, Json events)
        {
            if (type == "settings.set") ApplySettings(); if (type == "offer.buy") Sound.Sfx("coin");
            foreach (var e in events.Rows) { var t = e["type"].S; if (t == "mail.arrived" || t == "postcard.arrived") Ui.Toast("郵便受けに、絵葉書が届いています"); else if (t == "chapter.done") cards.Enqueue((int)e["chapter"].N); }
            if (type is "exhibit.open" or "exhibit.close") ShowExhibit(); var day = State["clock"]["lastDayKey"].S; if (day != shownDay) { shownDay = day; SyncGathered(); }
            if (type.StartsWith("project") || type.StartsWith("decor") || type.StartsWith("instance") || type.StartsWith("festival") || type == "exhibit.close" || events.Rows.Any(e => e["type"].S == "chapter.done")) SyncWorld(); if (type != "player.move" && type != "tick") Refresh();
        }
        void ApplySettings() { var s = State["settings"]; var v = s["volumes"]; float V(string k, float d) => v[k].IsNumber ? (float)v[k].N : d; Sound.Music = V("music", .8f); Sound.Effects = V("sfx", .8f); Sound.Ambience = V("ambience", .6f); Sound.StepsOn = s["footsteps"].Empty || s["footsteps"].B; Sound.EffectsOn = s["effects"].Empty || s["effects"].B; Ui.Still = s["reducedMotion"].B; Ui.Captions = s["captions"].Empty || s["captions"].B; }
        static bool Away(string a) => a == "painting" || a == "abroad";
        public void SaveMove() { if (State == null || P.Area != State["player"]["area"].S && (Away(P.Area) || Away(State["player"]["area"].S))) return; Act("player.move", "area", P.Area, "x", P.X, "z", P.Z, "heading", P.Heading); moved = 0; }

        // --- 展示、時刻、天気 ---
        public Json Work(string artId) => Data["artworks"].Find(artId); public Json Instance(string id) => State["instances"].Find(id); public Json WorkOf(string instanceId) => Work(Instance(instanceId)["artId"].S);
        public Json OpenIn(string room) => State == null ? Json.Null : State["exhibitions"].Rows.LastOrDefault(e => e["state"].S == "open" && (e["room"].S ?? "gallery") == room) ?? Json.Null;
        Art Resolve(string id) { var i = Instance(id); var v = Data["variants"].Find(i["variantId"].S); var a = Work(i["artId"].S); return new Art {File = v["asset"].S, Title = a["titles"]["ja"].S, Artist = a["artist"]["ja"].S, W = (float)a["dimensions"]["w"].N, H = (float)a["dimensions"]["h"].N}; }
        public void ShowExhibit(Json ex = null) { if (ex != null) { World.SetExhibit(ex["room"].S ?? "gallery", ex, Resolve); return; } foreach (var r in new[] {"gallery", "museum"}) World.SetExhibit(r, OpenIn(r), Resolve); }
        string WeatherFor(Json c) { if (State == null || !State["processedDays"].Keys.Any() && State["exhibitions"].Length == 0) return "clear"; uint h = 2166136261; foreach (char ch in c["dayKey"].S + ":" + (int)(c["hour"].N / 6) + ":" + State["seed"]) h = (h ^ ch) * 16777619; uint n = h % 100; return n < 24 ? c["month"].N is 12 or 1 or 2 ? "snow" : "rain" : "clear"; }
        public void Refresh()
        {
            var c = Clock(); Weather = WeatherFor(c); World.SetTime(c["hour"].N + c["minute"].N / 60); World.SetWeather(Weather); int h = (int)c["hour"].N; if (State != null) { var n = NextStep(); var p = n["progress"]; string aim = n.Empty ? null : n["text"].S + (p[1].N > 1 ? $"　{p[0]}/{p[1]}" : ""); Ui.Hud($"{Places[Area]}　{h}:{(int)c["minute"].N:00}　{(Weather == "rain" ? "雨" : Weather == "snow" ? "雪" : "晴れ")}", aim, $"{State["wallet"].N:N0} P"); }
            var ex = OpenIn(Area == "museum" ? "museum" : "gallery"); var track = Data["soundtrack"]; var now = Clock(); int turn = Sound.Turn(track, now["dayKey"].S, h, (int)now["minute"].N);
            var scene = Area switch {"gallery" => "gallery", "museum" => "piece.gallery-02", "abroad" => "piece.travel-02", "painting" => "piece.painting-01", _ => $"hour.{h:00}.{Weather}"}; var chosen = Area is "gallery" or "museum" ? ex["music"].S : null; // 展示に選んだ曲があれば、それを守る
            Sound.Play(Sound.Select(h, Weather, Area, Viewing, chosen ?? Sound.Pick(track, scene, turn), !Started ? "opening" : null, Live ?? (Viewing ? Sound.Pick(track, "viewing", turn) : null)));
        }
        public static readonly Dictionary<string, string> Places = new Dictionary<string, string> {{"outdoor", "港"}, {"gallery", "展示室"}, {"museum", "大展示室"}, {"painting", "絵の中の岸"}, {"abroad", "海外の工房"}};
        public void SetArea(string a) { Area = a; World.SetArea(a); snap = true; Refresh(); }
        public async Task Travel(string area, double x, double z, double heading, string sound = "frame.latch") { Sound.Sfx(sound); await Ui.Fade(true); P.Put(area, x, z, heading); SetArea(area); SaveMove(); await Awaitable.NextFrameAsync(); await Ui.Fade(false); }

        // --- 操作 ---
        bool Free => Started && !Busy && !Ui.Modal;
        public async void Run(Func<Task> f) { if (Busy) return; Busy = true; try { await f(); } catch (Exception e) { Debug.LogException(e); Ui.Toast("うまくいきませんでした。もう一度ためしてください"); } finally { Busy = false; } }
        void OnAction(string n, bool repeat)
        {
            if (Ui.Modal) { Ui.Handle(n, repeat); return; } if (!Started || repeat) return; if (EndLook != null) { if (n is "interact" or "back") EndLook(); return; } if (Busy) return;
            if (n == "interact") { if (Seated != null) { Stand(); return; } var it = Nearest(); if (it != null) Run(() => Interact(it)); }
            else if (n == "notebook") { Sound.Sfx("ui.page"); Run(Notebook); } else if (n == "compare") Run(Decorate); else if (n == "menu" || n == "back") { if (Seated != null) Stand(); else Run(Settings); }
        }
        void Stand() { P.Body.Seat(double.NaN); P.Body.Motion("idle"); var q = World.Collide(Area, P.X, P.Z + .9, .32); P.X = q.x; P.Z = q.z; Seated = null; }
        public Point Nearest()
        {
            Point best = null; double bd = 1e9; var all = World.Interactables(Area).Where(i => i.Kind != "sepio" && i.Kind != "perne").Concat(Extra()).Concat(People.Where(k => Actors[k].Area == Area && Actors[k].Path == null).Select(k => new Point {Id = k, Actor = k, X = Actors[k].X, Z = Actors[k].Z, R = 2.1, Label = Name(k) + "と話す"}));
            foreach (var i in all) { double d = Math.Sqrt((i.X - P.X) * (i.X - P.X) + (i.Z - P.Z) * (i.Z - P.Z)), near = d + (i.First ? -9 : i.Kind == "sign" ? .9 : 0); if (d < i.R && near < bd) { bd = near; best = i; } } return best;
        }
        public Task Walk(Actor a, double x, double z) { a.Path = new List<(double, double)> {(x, z)}; a.Arrived = new TaskCompletionSource<bool>(); a.Body.Motion("walk"); return a.Arrived.Task; }
        static double Turn(double a, double b, double t) => a + Math.Atan2(Math.Sin(b - a), Math.Cos(b - a)) * t;
        bool walking;
        void Update()
        {
            if (!ready) return; float dt = Mathf.Min(Time.unscaledDeltaTime, .05f); Input.Poll(Time.unscaledDeltaTime); Input.Tick(); Ui.Tick(dt); Sound.Tick(dt, Weather == "rain" && Area == "outdoor");
            var m = Input.Move; if (Free && Seated == null && EndLook == null && m.magnitude > .12f)
            {
                double sp = 3.6 * Math.Min(1, m.magnitude), ang = Math.Atan2(m.x, m.y); var q = World.Collide(Area, P.X + Math.Sin(ang) * sp * dt, P.Z + Math.Cos(ang) * sp * dt, .32); double real = Math.Sqrt((q.x - P.X) * (q.x - P.X) + (q.z - P.Z) * (q.z - P.Z)) / Math.Max(dt, 1e-4);
                P.X = q.x; P.Z = q.z; P.Heading = Turn(P.Heading, ang, 1 - Math.Exp(-14 * dt)); if (!walking) P.Body.Motion("walk"); P.Body.Speed(Math.Min(real, sp)); walking = true; moved += (float)real * dt; stepGap += (float)real * dt; if (stepGap > .85f) { stepGap = 0; Sound.Step(World.Surface(Area, P.X, P.Z)); } if (moved > 6) SaveMove();
            }
            else if (walking) { P.Body.Motion("idle"); P.Body.Speed(0); walking = false; if (Free) SaveMove(); }
            foreach (var a in Actors.Values)
            {
                if (a.Path != null) { if (a.Path.Count == 0) { a.Path = null; a.Body.Speed(0); a.Body.Motion("idle"); var d = a.Arrived; d.TrySetResult(true); } else { var t = a.Path[0]; double dx = t.x - a.X, dz = t.z - a.Z, d = Math.Sqrt(dx * dx + dz * dz), s = 1.7 * dt; if (d <= s) { a.X = t.x; a.Z = t.z; a.Path.RemoveAt(0); } else { a.X += dx / d * s; a.Z += dz / d * s; a.Heading = Turn(a.Heading, Math.Atan2(dx, dz), 1 - Math.Exp(-10 * dt)); } a.Body.Speed(1.7); } }
                a.Body.Set(a.Area, a.X, a.Z, a.Heading, a.Area == Area && !(a == P && Scenic != null)); if (a != P) { double d2 = (a.X - P.X) * (a.X - P.X) + (a.Z - P.Z) * (a.Z - P.Z); a.Body.Look(P.X, World.HeightAt(P.Area, P.X, P.Z) + 1, P.Z, a.Area == Area && a.Path == null && d2 < 16); }
            }
            float py = (float)World.HeightAt(Area, P.X, P.Z), k = snap ? 1 : 1 - Mathf.Exp(-(Ui.Still ? 9 : 4.5f) * dt); var c = Scenic ?? (Area == "outdoor" ? (new Vector3((float)P.X, py + 8.4f, (float)P.Z + 12.6f), new Vector3((float)P.X, py + .9f, (float)P.Z - .6f), 32f) : Area == "gallery" ? Gallery() : Planning && Area == "museum" ? (new Vector3(14.4f, 4.6f, 26), new Vector3(14.4f, 2.3f, 0), 32f) : World.Camera(Area, P.X, py, P.Z));
            var at = World.ToUnity(c.Item1.x, c.Item1.y, c.Item1.z); var to = World.ToUnity(c.Item2.x, c.Item2.y, c.Item2.z); look = Vector3.Lerp(look, to, k); Cam.transform.position = Vector3.Lerp(Cam.transform.position, at, k); Cam.transform.LookAt(look); Cam.fieldOfView = Mathf.Lerp(Cam.fieldOfView, c.Item3, k); snap = false;
            World.Tick(dt, World.ToUnity(P.X, py + .7f, P.Z), Cam, Ui.Still);
            if (Free && Seated == null && cards.Count > 0) Run(ShowCards); var it = Free && Seated == null && EndLook == null ? Nearest() : null; var label = Seated != null ? "立つ" : it?.Label; if (label != shown) { shown = label; Ui.Prompt(label); }
            if ((slow += dt) > 1) { slow = 0; if (Started) { Act("tick"); if (Free && Seated == null && cards.Count == 0) { if (NewsDue) Run(News); else { NewsHour(); var due = DueHere(); if (!due.Empty) Run(() => Visit(due)); } } } Refresh(); }
        }
        (Vector3, Vector3, float) Gallery() { float x = Planning ? 5.9f : 5 + ((float)P.X - 5) * .45f, z = Planning ? 1.2f : (float)P.Z * .35f + .6f; return (new Vector3(x, Planning ? 2.3f : 4.3f, Planning ? 9.2f : z + 10.2f), new Vector3(x, 1.45f, z), 32f); }
        void OnApplicationQuit() => SaveMove();
        public static Task Wait(int ms) => Task.Delay(ms);
    }
    static class LinkInfo { public static string LinkTarget(this FileInfo f) { try { var p = new System.Diagnostics.Process {StartInfo = new System.Diagnostics.ProcessStartInfo("/usr/bin/readlink", f.FullName) {RedirectStandardOutput = true, UseShellExecute = false}}; p.Start(); var s = p.StandardOutput.ReadToEnd().Trim(); p.WaitForExit(); return s; } catch { return null; } } }
}
