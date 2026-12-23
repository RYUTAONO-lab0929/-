// 確認役のつづき: -story <始める章> -until <終わる章> -at <その記録の時刻(ms)>。物語を、人と同じボタンだけで終わりまで進める。
// 短くするのは、歩く道のりと、日が変わるのを待つ時間だけ。お金は、自分の絵を描いて一日に一枚売ってためる。
using System; using System.Collections.Generic; using System.Globalization; using System.Linq; using System.Threading.Tasks; using UnityEngine; using Atelier.Core;
namespace Atelier.Play
{
    public sealed partial class AutoPlay
    {
        Json S => G.State; static double Num(Json j) => j.IsNumber ? j.N : 0; double Count(string k) => Num(S["story"]["counts"][k]); double Have(string k) => Num(S["items"][k]); string Day => S["clock"]["lastDayKey"].S;
        HashSet<string> right; int drawn;
        async Task Story(int from, int until)
        {
            var at = Arg("-at"); await Begin(); if (at != null) G.Shift = DateTimeOffset.FromUnixTimeMilliseconds(long.Parse(at, CultureInfo.InvariantCulture)) - DateTimeOffset.UtcNow;
            right = G.Data["story"]["chapters"].Rows.SelectMany(c => c["steps"].Rows).SelectMany(s => s["scene"]["choices"].Rows).Where(c => !c["retry"].B).Select(c => c["label"].S).ToHashSet();
            await Choose("つづきから"); await Until(() => G.Started, "始まらない"); await Wait(1.5f); await Finish(); int chapter = 0, stuck = 0; string last = null;
            for (int i = 0; i < 260; i++)
            {
                await Finish(); if (S["story"]["finished"].B || S["story"]["chapter"].N > until) break; int ch = (int)S["story"]["chapter"].N; if (ch != chapter) { chapter = ch; log.Add($"第{ch}章 {S["wallet"].N} P"); await Shot($"ch{ch:00}"); }
                var step = G.NextStep(); var spec = G.Data["story"]["chapters"][ch - 1]["steps"].Find(step["id"].S); var need = spec["need"].Rows.First(n => Count(n["count"].S) < n["gte"].N); var key = need["count"].S + Count(need["count"].S);
                stuck = key == last ? stuck + 1 : 0; last = key; Need(stuck < 6, "進まない: " + spec["id"].S + " " + key); await Solve(spec, need["count"].S, (int)need["gte"].N);
            }
            await Finish(); Need(until < 11 || S["story"]["finished"].B, "終わりまで進んでいない"); await Shot("end"); log.Add($"到達 第{S["story"]["chapter"].N}章 終わり={S["story"]["finished"].B} {S["wallet"].N} P");
        }
        async Task Solve(Json spec, string count, int gte)
        {
            int c = count.IndexOf(':'); string k = c < 0 ? count : count.Substring(0, c), v = c < 0 ? null : count.Substring(c + 1); var D = G.Data;
            switch (k)
            {
                case "talk": await Home(); await Meet(v); break;
                case "fund": await Fund(D["story"]["projects"].Find(v)); break;
                case "seen": await Seen(spec); break;
                case "gather": if (!await Gather(null)) await NextDay(); break;
                case "craft": await Craft(v == null ? D["items"]["recipes"][0] : D["items"]["recipes"].Find(v)); break;
                case "shop.buy": { var shop = D["story"]["shops"].First(s => s["wares"].Rows.Any(w => w["id"].S == v)); await BuyWare(shop["id"].S, shop["wares"].Find(v)); break; }
                case "buy": await BuyPicture(); break;
                case "appraise": await Appraise(); break;
                case "creation": await Draw(); break;
                case "creation.gift": case "gift": await GiveGift(k == "creation.gift"); break;
                case "exhibit.open": await Museum(2); break;
                case "exhibit.works": await Museum(gte); break;
                case "painting.enter": await Home(); await Use("portal"); await Wait(.6f); await Shot("painting"); break;
                case "painting.find": if (G.Area != "painting") { await Home(); await Use("portal"); await Wait(.6f); } { var id = v ?? new[] {"foam", "fuji", "shell-cave", "boat", "viewpoint"}.First(x => !S["painting"]["found"].Has(x)); await Use(id); } break;
                case "travel": await Home(); await Use("ferry"); await Shot("abroad"); break;
                case "borrow": await Borrow(); break;
                case "decor": await Decor(); break;
                case "rehearsal": await Home(); await Use("musichall-door", "通し稽古"); break;
                case "festival": await Home(); await Use("festival-stage", "始まりを告げる"); await Shot("festival"); break;
                default: throw new Exception("知らない目標 " + count);
            }
        }

        /// 会話、扉絵、景色を終わりまで進める。選択肢は、よい答え、なければ断る札をえらぶ
        readonly List<string> trace = new List<string>();
        void Trace(string t) { t = $"{Time.unscaledTime:0.0} {t}"; if (trace.Count == 0 || trace[trace.Count - 1].Substring(trace[trace.Count - 1].IndexOf(' ')) != t.Substring(t.IndexOf(' '))) trace.Add(t); if (trace.Count > 24) trace.RemoveAt(0); }
        async Task Finish(params string[] want)
        {
            for (int i = 0, free = 0; i < 400 && free < 4; i++)
            {
                var top = G.Ui.Top; Trace($"{G.Area} 忙しい={G.Busy} {top?.Name} {(top == null ? "" : Text.Replace("<line-height=145%>", "").Substring(0, Math.Min(60, Text.Replace("<line-height=145%>", "").Length)))} 歩き={string.Join(",", G.Actors.Values.Where(a => a.Path != null).Select(a => $"{a.Id}@{a.Area}"))}"); if (!G.Busy && top == null) { free++; await Wait(.1f); continue; } free = 0; if (top == null) { if (G.EndLook != null) { await Wait(.8f); await Shot("scenic"); await Press("interact"); } else await Wait(.12f); continue; }
                var items = top.Items(); if (top.Name == "say" && items.Count > 1)
                {
                    var b = items.FirstOrDefault(x => want.Any(w => x.Name.Contains(w))) ?? items.FirstOrDefault(x => right.Contains(x.Name)) ?? items.FirstOrDefault(x => x.Name is "またね" or "あとにする" or "やめておく" or "またあとで" or "そのまま" or "今日は見送る" or "このまま続ける" or "もう少し待つ") ?? items[0]; await Pick(b); continue;
                }
                if (top.Name == "say" || top.Name == "card") await Press("interact"); else { await Press("back"); await Wait(.1f); }
            }
            if (G.Busy && !G.Ui.Modal) { await Until(() => !G.Busy || G.Ui.Modal, "手があかない", 30); await Finish(want); return; } // ちょうど来訪が始まった
            if (G.Busy || G.Ui.Modal) log.Add("直前 " + string.Join("\n  ", trace)); Need(!G.Busy && !G.Ui.Modal, "画面が終わらない");
        }
        /// 目あての画面が開くまで、会話を進める
        async Task Reach(string name, params string[] want)
        {
            for (int i = 0; i < 200; i++) { var top = G.Ui.Top; if (top != null && top.Name.StartsWith(name)) { await Frames(8); return; } if (top == null) { await Wait(.1f); if (i > 60 && !G.Busy) break; continue; } var items = top.Items(); if (top.Name == "say" && items.Count > 1) { var b = items.FirstOrDefault(x => want.Any(w => x.Name.Contains(w))) ?? items.FirstOrDefault(x => right.Contains(x.Name)); Need(b != null, "進む札がない（" + name + "）"); await Pick(b); } else if (top.Name is "say" or "card") await Press("interact"); else break; }
            Need(false, name + " が開かない");
        }
        /// そばへ行き、案内に出たものを調べる
        async Task Near(string id, double x, double z)
        {
            foreach (var (dx, dz) in new[] {(0, .9), (0, 1.3), (.9, 0), (-.9, 0), (0, -.9), (0, .3), (1.3, .8), (-1.3, .8), (0, 1.9)}) { var q = G.World.Collide(G.Area, x + dx, z + dz, .32); Warp(G.Area, q.x, q.z); if (G.Nearest()?.Id == id) { await Frames(4); await Press("interact"); await Wait(.15f); return; } }
            Need(false, $"{id} のそばへ行けない（{G.Area}、先に出るのは {G.Nearest()?.Id}、目あて {x:0.0},{z:0.0}、いま {G.P.X:0.0},{G.P.Z:0.0}、{(G.Actors.TryGetValue(id, out var who) ? who.Area + " " + (who.Path != null) : "")}）");
        }
        async Task Open(string id) { await Finish(); var p = G.World.Interactables(G.Area).FirstOrDefault(i => i.Id == id); Need(p != null, $"{id} が見つからない（{G.Area}）"); await Near(id, p.X, p.Z); }
        async Task Use(string id, params string[] want) { await Open(id); await Finish(want); }
        async Task Home() { await Finish(); if (G.Area == "outdoor") return; await Use(G.World.Interactables(G.Area).First(i => i.Kind == "exit").Id); await Until(() => G.Area == "outdoor", "外へ出られない"); }
        async Task NextDay() { var d = Day; G.Shift += TimeSpan.FromDays(1); await Until(() => Day != d, "日が変わらない"); await Finish(); }
        async Task Meet(string id, bool finish = true, params string[] want) { await Finish(); var a = G.Actors[id]; await Until(() => a.Area == G.Area && a.Path == null, id + "がいない", 20); await Near(id, a.X, a.Z); if (finish) await Finish(want); }
        async Task Press2(string label) { await Choose(label); await Press("interact"); await Frames(8); }

        async Task Seen(Json spec)
        {
            var sp = spec["spot"]; if (sp["area"].S == "abroad") { if (G.Area != "abroad") { await Home(); await Use("ferry"); } else await Use(G.World.Interactables("abroad").First(i => i.Kind == "host").Id); return; }
            await Home(); if (G.Actors.ContainsKey(sp["id"].S)) await Meet(sp["id"].S); else { var p = G.Data["island"]["places"][sp["id"].S]; await Near("story", p["x"].N, p["z"].N); await Finish(); }
        }
        async Task Earn(double n)
        {
            for (int i = 0; i < 30 && S["wallet"].N < n; i++) { await NextDay(); await Home(); if (!S["creations"].Rows.Any(c => c["location"].S == "bag")) await Draw(); double w = S["wallet"].N; if (S["unlocks"].Has("market")) { await Open("shop-market"); await Reach("list"); await Press("tabNext"); await Press("tabNext"); await Frames(6); await Press("interact"); await Press2("この絵を売る"); await Finish(); } else Need(G.Act("creation.sell", "id", S["creations"].Rows.First(c => c["location"].S == "bag")["id"]).Ok, "絵を売れない"); Need(S["wallet"].N > w, "絵が売れていない"); }
            Need(S["wallet"].N >= n, "お金がたまらない");
        }
        async Task<bool> Gather(string item)
        {
            await Home(); foreach (var g in G.Data["island"]["gather"].Rows.Where(g => item == null || g["itemId"].S == item)) { Warp("outdoor", g["x"].N, g["z"].N); if (G.Nearest()?.Id != g["id"].S) continue; int n = S["gathered"].Keys.Count(); await Frames(3); await Press("interact"); await Wait(.6f); await Finish(); if (S["gathered"].Keys.Count() > n) return true; } return false;
        }
        async Task Supply(Json needs)
        {
            foreach (var id in needs.Keys.ToList()) for (int i = 0; i < 40 && Have(id) < needs[id].N; i++)
            {
                if (await Gather(id)) continue; var shop = G.Data["story"]["shops"].Rows.FirstOrDefault(s => Game.ShopView(S, G.Data, s["id"].S).Rows.Any(w => w["itemId"].S == id && w["reason"].S != "NOT_UNLOCKED")); if (shop != null) { await BuyWare(shop["id"].S, shop["wares"].First(w => w["itemId"].S == id)); continue; }
                var r = G.Data["items"]["recipes"].Rows.FirstOrDefault(x => x["out"].S == id && (x["tool"].Empty || S["tools"].Has(x["tool"].S))); if (r != null) { await Craft(r); continue; } await NextDay();
            }
        }
        async Task BuyWare(string shop, Json w)
        {
            await Earn(w["price"].N); await Home(); var item = w["itemId"].S; double n = Have(item); await Open("shop-" + shop); await Reach("list"); await Choose(G.Data["items"]["items"].Find(item)["name"].S); await Choose("P で買う"); Need(Have(item) > n, "買えない " + item); await Finish();
        }
        async Task Craft(Json r)
        {
            await Supply(r["needs"]); await Home(); double n = Count("craft"); await Open("workshop"); await Reach("list", "顔料や道具"); int at = G.Data["items"]["recipes"].Rows.ToList().FindIndex(x => x["id"].S == r["id"].S); await Pick(G.Ui.Top.Items().First(b => (b.userData as string) == r["id"].S)); await Choose("作る"); Need(Count("craft") > n, "作れない " + r["id"].S + at); await Finish();
        }
        async Task Fund(Json p)
        {
            await Supply(p["items"]); await Earn(p["cost"].N); await Home(); await Open("project-" + p["id"].S); await Reach("list"); await Choose(p["name"].S); await Press2("出資する"); Need(!S["projects"][p["id"].S].Empty, "出資できない " + p["id"].S); await Finish(); await Wait(.6f); await Shot("fund-" + p["id"].S);
        }
        async Task Draw()
        {
            await Home(); int n = S["creations"].Length; await Open("workshop"); for (int i = 0; i < 20 && G.Ui.Top?.Items().Any(b => b.Name == "絵を描く") != true; i++) { await Press("interact"); await Wait(.1f); } await Choose("絵を描く"); await Until(() => G.Ui.Top?.Items().Any(b => b.Name == "絵をしまう") == true, "絵の道具が開かない"); await Frames(8);
            foreach (var k in new[] {"interact", "right", "interact", "down", "interact"}) await Press(k); for (int i = 0; i < drawn % 9; i++) { await Press("right"); await Press("interact"); } drawn++; if (drawn == 1) await Shot("draw"); await Press("notebook"); await Choose("絵をしまう"); await Until(() => S["creations"].Length > n, "絵がしまえない"); await Finish();
        }
        IEnumerable<Json> Mine(string where) => S["instances"].Rows.Where(i => i["owner"].S == "player" && i["location"].S == where);
        async Task BuyPicture()
        {
            var own = S["instances"].Rows.Where(i => i["owner"].S == "player").Select(i => i["artId"].S).ToHashSet(); bool Good(Json o) => o["status"].S == "forSale" && !own.Contains(o["artId"].S); await Earn(500); await Home();
            if (!S["offers"].Rows.Any(Good)) { for (int i = 0; i < 3; i++) await NextDay(); await Home(); await Meet("sepio", false); await Reach("list", "つぎの船荷"); }
            else { await Meet("sepio", false); await Reach("list", "額を見る", "いまの額"); }
            var pick = S["offers"].Rows.FirstOrDefault(Good); if (pick == null) { await Finish(); return; } // 持っている絵ばかりの船荷。次を待つ
            var title = G.Data["artworks"].Find(pick["artId"].S)["titles"]["ja"].S; int n = S["guesses"].Keys.Count(); await Choose(title); await Choose("見くらべる"); await Until(() => G.Ui.Top?.Name == "compare", "見くらべが開かない"); await Wait(.4f); await Press("notebook"); await Press("tabNext"); await Press("tabNext"); await Choose("ほんものと思う"); await Press2("P で買う"); await Until(() => S["guesses"].Keys.Count() > n, "買えない"); await Finish();
        }
        async Task Appraise() { await Home(); double n = Count("appraise"); await Meet("perne", false); await Reach("verdict"); await Choose("手元に置く"); await Finish(); Need(Count("appraise") > n, "鑑定できない"); }
        async Task GiveGift(bool picture)
        {
            await Home(); if (picture && !S["creations"].Rows.Any(c => c["location"].S == "bag")) await Draw(); if (!picture && !S["items"].Keys.Any(k => Have(k) > 0)) await Gather(null);
            var who = new[] {"ryumi", "mimosa", "grano", "nocta"}.FirstOrDefault(id => G.Actors[id].Area == "outdoor" && S["residents"][id]["lastGift"].S != Day); if (who == null) { await NextDay(); return; } var key = picture ? "creation.gift" : "gift"; double n = Count(key); await Meet(who, true, "贈りものをする", picture ? "自分の絵" : "（"); if (Count(key) <= n) await Meet(who, true, "贈りものをする", picture ? "自分の絵" : "（");
        }
        /// 大展示室で、n点の企画展をひらく。足りない絵は、買って鑑定してもらう
        async Task Museum(int n)
        {
            for (int i = 0; i < 24; i++)
            {
                if (Mine("bag").Any(x => S["appraisals"][x["id"].S].Empty)) { await Appraise(); continue; } var hung = G.OpenIn("museum"); var free = S["instances"].Rows.Where(x => x["owner"].S == "loan" && x["location"].S == "bag" || x["owner"].S == "player" && !S["appraisals"][x["id"].S].Empty && (x["location"].S == "bag" || !hung.Empty && hung["placements"].Rows.Any(p => p["instanceId"].S == x["id"].S))).Select(x => x["artId"].S).Distinct().Count(); if (free >= n) break; await BuyPicture();
            }
            await Home(); await Use("museum-door"); await Until(() => G.Area == "museum", "大展示室へ入れない"); await Finish(); string Wall() => G.World.Interactables("museum").First(i => i.Kind.StartsWith("artwall")).Id;
            if (!G.OpenIn("museum").Empty) { await Open(Wall()); await Reach("gaze"); await Wait(1); await Shot("gaze"); await Press("notebook"); await Press2("会期を閉じる"); await Finish(); Need(G.OpenIn("museum").Empty, "会期を閉じられない"); await Wait(.5f); }
            await Open(Wall()); await Reach("list", "新しく絵を選ぶ"); var used = new HashSet<string>(); for (int k = 0; k < n; k++) { var b = G.Ui.Top.Items().First(x => x.userData is string id && S["instances"].Rows.Any(i => i["id"].S == id && !used.Contains(i["artId"].S))); used.Add(S["instances"].Find((string)b.userData)["artId"].S); await Pick(b); await Choose("えらぶ"); }
            await Shot("pick-" + n); await Choose("点で企画する"); await Until(() => G.Ui.Top?.Name == "planner", "計画が開かない"); await Wait(1); await Shot("plan-" + n); await Press2("この展示をひらく"); await Until(() => !G.OpenIn("museum").Empty, "展示がひらかない"); await Wait(1.2f); await Finish(); await Shot("museum-" + n);
        }
        async Task Borrow() { if (G.Area != "abroad") { await Home(); await Use("ferry"); } double n = Count("borrow"); await Open("abroad-borrow"); await Reach("list"); await Press("interact"); await Press2("この作品を借りる"); Need(Count("borrow") > n, "借りられない"); await Shot("borrow"); await Finish(); }
        async Task Decor()
        {
            if (!S["items"].Keys.Any(k => k.StartsWith("decor-") && Have(k) > 0)) { await Craft(G.Data["items"]["recipes"].Rows.First(r => r["out"].S == "decor-flowerbed" || r["out"].S.StartsWith("decor-"))); } await Home(); double n = Count("decor");
            for (double x = 66; x < 92; x += 2.7) for (double z = 32; z < 40; z += 2) { var q = G.World.Collide("outdoor", x, z, .32); if (Math.Abs(q.x - x) + Math.Abs(q.z - z) > .1) continue; Warp("outdoor", x, z); await Press("compare"); await Reach("list"); await Press("interact"); await Choose("ここに置く"); bool ok = Count("decor") > n; if (ok) await Shot("decor-" + Count("decor")); await Finish(); if (ok) return; } Need(false, "飾る場所がない");
        }
    }
}
