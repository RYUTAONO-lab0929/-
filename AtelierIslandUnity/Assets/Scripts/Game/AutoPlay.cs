// 起動時に -autoplay <出力先> を付けた時だけ動く確認役。人と同じ操作名を押して進め、画面を写し、結果を result.txt に書く。
using System; using System.Collections.Generic; using System.IO; using System.Linq; using System.Threading.Tasks; using UnityEngine; using UnityEngine.UIElements;
namespace Atelier.Play
{
    public sealed partial class AutoPlay : MonoBehaviour
    {
        static string outDir, tour; static readonly List<string> log = new List<string>(); GameMain G => GameMain.I; readonly List<float> frames = new List<float>();
        static string Arg(string n) { var a = Environment.GetCommandLineArgs(); int i = Array.IndexOf(a, n); return i >= 0 && i + 1 < a.Length ? a[i + 1] : null; }
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)] static void Boot() { outDir = Arg("-autoplay"); if (outDir == null) return; Directory.CreateDirectory(outDir); GameMain.SaveDir = Path.Combine(outDir, "save"); tour = Arg("-tour"); Application.logMessageReceived += (m, s, t) => { if (t is LogType.Error or LogType.Exception or LogType.Assert) log.Add("エラー " + m + "\n" + s); }; new GameObject("AutoPlay").AddComponent<AutoPlay>(); }
        void Update() => frames.Add(Time.unscaledDeltaTime * 1000);
        async void Start() { string end; try { await (Arg("-story") != null ? Story(int.Parse(Arg("-story")), int.Parse(Arg("-until") ?? "11")) : tour == null ? FirstDay() : Tour()); end = "合格"; } catch (Exception e) { end = "不合格 " + e.Message + "\n" + e.StackTrace; await Shot("99-fail"); } var f = frames.Skip(60).OrderBy(x => x).ToList(); if (f.Count > 0) log.Add($"描画 中央値 {f[f.Count / 2]:0.0} ms / 95% {f[(int)(f.Count * .95)]:0.0} ms"); File.WriteAllText(Path.Combine(outDir, "result.txt"), end + "\n" + string.Join("\n", log)); Application.Quit(); }
        static async Task Frames(int n) { for (int i = 0; i < n; i++) await Awaitable.NextFrameAsync(); }
        async Task Press(string n) { G.Input.Virtual.Add(n); await Frames(3); G.Input.Virtual.Remove(n); await Frames(4); }
        async Task Shot(string n) { await Awaitable.EndOfFrameAsync(); ScreenCapture.CaptureScreenshot(Path.Combine(outDir, n + ".png")); await Frames(3); }
        string Text => string.Join("|", (G.Ui.Top?.El ?? G.Ui.Root).Query<Label>().ToList().Select(l => l.text)); void Need(bool ok, string why) { if (!ok) throw new Exception(why + " / 画面: " + G.Ui.Top?.Name + " " + Text.Substring(0, Math.Min(300, Text.Length))); }
        async Task Until(Func<bool> f, string why, float sec = 15) { float t = Time.unscaledTime + sec; while (!f()) { Need(Time.unscaledTime < t, why); await Frames(2); } }
        /// 名前の一部で押すものを探し、十字ボタンだけで行く
        async Task Choose(string part) { await Until(() => G.Ui.Top != null && G.Ui.Top.Items().Any(b => b.Name.Contains(part)), "ボタンがない: " + part); await Pick(G.Ui.Top.Items().FirstOrDefault(b => b.Name == part) ?? G.Ui.Top.Items().First(b => b.Name.Contains(part))); }
        async Task Pick(Btn target)
        {
            for (int i = 0; i < 160 && G.Ui.Top.Focus != target; i++) { var a = G.Ui.Top.Focus.worldBound; var b = target.worldBound; var before = G.Ui.Top.Focus; bool vertical = Mathf.Abs(b.center.y - a.center.y) > 8; string v = b.center.y > a.center.y ? "down" : "up", h = b.center.x > a.center.x ? "right" : "left"; await Press(vertical && !(Mathf.Abs(b.center.x - a.center.x) > 260) ? v : h); if (G.Ui.Top.Focus == before) await Press(vertical ? v : h); }
            Need(G.Ui.Top.Focus == target, "十字ボタンで届かない: " + target.Name); await Press("interact"); await Frames(6);
        }
        /// 会話を送る。選択肢か別の画面が出たら止まる
        async Task Read() { for (int i = 0; i < 80 && G.Ui.Top?.Name == "say" && G.Ui.Top.Items().Count == 0; i++) await Press("interact"); await Wait(.3f); } static Task Wait(float s) => Task.Delay((int)(s * 1000));
        /// 会話や扉絵を、手があくまで送る
        async Task Clear() { for (int i = 0, free = 0; i < 160 && free < 5; i++) { if (G.Busy || G.Ui.Modal) { free = 0; if (G.Ui.Modal) await Press("interact"); } else free++; await Wait(.2f); } Need(!G.Busy && !G.Ui.Modal, "画面が終わらない"); }
        async Task Back() { for (int i = 0; i < 8 && G.Busy; i++) { if (G.Ui.Modal) await Press("back"); await Wait(.25f); } }
        void Warp(string area, double x, double z) { G.P.X = x; G.P.Z = z; if (G.Area != area) { G.P.Area = area; G.SetArea(area); } }
        async Task Go(string id) { var a = G.Actors[id]; Warp(a.Area, a.X + .9, a.Z + .9); await Frames(20); await Press("interact"); await Read(); }
        async Task Begin() { await Until(() => G != null && G.Ui?.Top != null, "タイトルが出ない", 90); await Wait(1); await Shot("01-title"); }
        async Task FirstDay()
        {
            G.Seed = 3; await Begin(); await Choose("あたらしい島"); await Shot("02-name"); await Choose("この島で暮らす"); await Until(() => G.Started, "始まらない"); await Wait(1.5f); await Shot("03-harbor");
            double x0 = G.P.X, z0 = G.P.Z; G.Input.VirtualMove = new Vector2(0, -1); await Wait(1.2f); G.Input.VirtualMove = Vector2.zero; await Shot("04-walk"); Need(Math.Abs(G.P.X - x0) + Math.Abs(G.P.Z - z0) > 1, "歩けない");
            await Go("sepio"); await Shot("05-sepio"); await Choose("額を見る"); await Until(() => G.Ui.Top?.Name.StartsWith("list") == true, "トランクが開かない"); await Frames(10); await Shot("06-trunk"); await Press("interact"); await Choose("見くらべる"); await Until(() => G.Ui.Top?.Name == "compare", "見くらべが開かない"); await Wait(.6f); await Shot("07-compare"); await Press("interact"); await Press("notebook"); await Press("tabNext"); await Press("tabNext"); await Choose("模写と思う"); await Shot("08-guess"); await Choose("P で買う"); await Press("interact"); await Until(() => G.State["guesses"].Keys.Any() && G.Ui.Top?.Name != "compare", "買えない"); await Read(); await Until(() => !G.Busy, "終わらない");
            await Go("perne"); await Until(() => G.Ui.Top?.Name == "verdict", "鑑定が出ない"); await Wait(.8f); await Shot("09-verdict"); await Choose("飾る"); await Until(() => G.Ui.Top?.Name == "planner", "計画が開かない"); await Wait(2); await Shot("10-planner"); await Choose("壁の色"); await Choose("この展示をひらく"); await Press("interact"); await Until(() => !G.OpenIn("gallery").Empty, "展示がひらかない"); await Until(() => G.Ui.Top?.Name == "say", "リュミが来ない", 25); await Shot("11-visit"); await Read(); await Until(() => G.Ui.Top?.Name == "card", "章の扉絵が出ない"); await Shot("11b-card"); await Clear(); Need(G.State["story"]["chapter"].N == 2, "第2章へ進まない");
            G.Shift = TimeSpan.FromDays(1); await Until(() => G.State["mail"].Length > 0, "絵葉書が来ない"); await Clear(); var m = G.Data["island"]["interactables"].Rows.First(i => i["kind"].S == "mailbox"); Warp("outdoor", m["x"].N, m["z"].N + .9); await Frames(30); await Press("interact"); await Until(() => Text.Contains("より") || Text.Contains("お願い"), "郵便受けが開かない"); if (Text.Contains("お願いを見る")) { await Choose("手紙"); await Frames(20); } await Shot("12-mail"); await Back(); await Until(() => !G.Busy, "手紙が閉じない"); Need(File.Exists(Path.Combine(GameMain.SaveDir, "atelier.save.json")) || Directory.GetFiles(GameMain.SaveDir).Length > 0, "記録がない");
        }
        async Task Tour()
        {
            await Begin(); await Choose("つづきから"); await Until(() => G.Started, "始まらない"); await Wait(2); await Clear(); int n = 20; foreach (var id in tour.Split(',')) { log.Add("場所 " + id); if (id is "museum" or "abroad" or "painting") { Need(await G.World.Prepare(id), id + "を読めない"); var e = G.World.Entry(id); Warp(id, e.x, e.z - 2); G.ShowExhibit(); } else { var p = G.Data["island"]["places"][id]; Need(!p.Empty, "場所がない: " + id); Warp("outdoor", p["x"].N, p["z"].N + 1); } await Wait(1.6f); await Shot($"{n++}-{id}"); }
            Warp("outdoor", 56, 88); await Clear(); await Frames(10); await Press("notebook"); await Until(() => G.Ui.Top?.Name == "list:手帳", "手帳が開かない"); for (int i = 0; i < 7; i++) { await Frames(8); await Shot($"{n++}-note{i}"); await Press("tabNext"); } await Back(); await Until(() => !G.Busy, "手帳が閉じない"); await Press("menu"); await Frames(8); await Shot($"{n++}-settings"); await Back();
            var post = G.World.Interactables("outdoor").First(i => i.Id == "sign-plaza"); Warp("outdoor", post.X, post.Z + .8); await Wait(1); await Shot($"{n++}-post"); await Press("interact"); await Until(() => G.Ui.Top?.Name == "sign", "道しるべが開かない"); await Frames(8); await Shot($"{n++}-sign"); await Back();
            if (!G.OpenIn("museum").Empty) { var e = G.World.Entry("museum"); Warp("museum", e.x, e.z - 2); G.ShowExhibit(); await Wait(.6f); await Clear(); G.Run(() => G.Interact(G.World.Interactables("museum").First(i => i.Kind.StartsWith("artwall") && i.InstanceId != null))); await Until(() => G.Ui.Top?.Name == "gaze", "絵が開かない"); await Wait(1); await Shot($"{n++}-gaze"); await Press("tabNext"); await Wait(1.2f); await Shot($"{n++}-gaze-spot"); await Press("notebook"); await Frames(8); await Shot($"{n++}-gaze-tools"); await Back(); await Back(); await Until(() => !G.Busy, "絵が閉じない"); Warp("outdoor", 56, 88); await Clear(); } Need(G.Sound.StepSounds == 20, "足音が読めていない");
            foreach (var kind in new[] {"shop", "workshop", "easel", "fishing", "archive"}) { log.Add("画面 " + kind); G.Run(() => G.Interact(new Point {Id = kind == "fishing" ? G.Data["island"]["fishing"][0]["id"].S : kind, Kind = kind, ShopId = "market"})); await Wait(.4f); await Read(); if (kind == "workshop") await Choose("顔料"); if (kind == "archive") await Choose("世界"); await Wait(.6f); if (kind == "easel") { foreach (var k in new[] {"interact", "right", "interact", "down", "interact"}) await Press(k); } if (kind == "fishing") { await Press("interact"); await Until(() => Text.Contains("引いて！"), "うきが沈まない"); await Press("interact"); await Until(() => Text.Contains("釣れた"), "釣れない"); } await Shot($"{n++}-{kind}"); await Back(); await Until(() => !G.Busy, kind + "が閉じない"); }
        }
    }
}
