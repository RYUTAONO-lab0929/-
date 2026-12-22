// 物語と暮らしの流れ。src/play.js と src/main.js の会話の部分を、同じ順で移したもの。規則は Core に置く。
using System; using System.Collections.Generic; using System.IO; using System.Linq; using System.Threading.Tasks; using UnityEngine; using Atelier.Core;
namespace Atelier.Play
{
    public sealed partial class GameMain
    {
        static readonly Dictionary<string, string> FindText = new Dictionary<string, string> {{"viewpoint", "ここに立つと、波と富士が、絵と同じ場所にそろって見えます"}, {"boat", "波をくぐる舟。漕ぎ手たちが、体をふせています"}, {"foam", "つめのような波しぶき。ひとつずつ、形がちがいます"}, {"fuji", "大きな波の谷間に、小さな富士。遠さが、よくわかります"}, {"shell-cave", "岩のかげに、潮の音をためた貝がらがあります"}};
        readonly Queue<int> cards = new Queue<int>(); readonly List<string> recent = new List<string>(), said = new List<string>(); readonly Dictionary<string, Json> shards = new Dictionary<string, Json>(); Json lineIndex;
        Json Res(string id) => Data["talk"]["residents"][id]; static (string, string) C(string id, string label) => (id, label); static T Pick<T>(IList<T> l) => l[dice.Next(l.Count)];
        static List<string> Lines(Json j) => j.IsArray ? j.Rows.Select(x => x.S).ToList() : j.S == null ? new List<string>() : new List<string> {j.S};
        public Json NextStep() => State == null ? Json.Null : Game.StoryView(State, Data)["next"].Or(Json.Null);
        Json Spec(Json next) => next.Empty ? Json.Null : Data["story"]["chapters"].Rows.SelectMany(c => c["steps"].Rows).FirstOrDefault(s => s["id"].S == next["id"].S) ?? Json.Null;
        Json SceneAt(string id) { var s = Spec(NextStep()); return s["scene"].Truthy && s["spot"]["id"].S == id ? s : Json.Null; }
        public string ItemName(string id) => Data["items"]["items"].Find(id)["name"].S ?? id;
        bool Unlocked(string id) => Ids(State["unlocks"]).Contains(id); bool Present(string id) => !Game.Arrivals.TryGetValue(id, out var by) || Unlocked(by);
        bool Fair => State != null && State["story"]["counts"]["festival"].Truthy && !State["story"]["finished"].B;
        Json Home(string id)
        {
            var places = Data["island"]["places"]; if (Fair) { var c = places["musichall"]; int i = Array.IndexOf(People, id); double row = i > 5 ? 1.5 : 0, a = (i % 6 - (i > 5 ? 2 : 2.5)) * .5; var p = World.Collide("outdoor", c["x"].N + Math.Sin(a) * (4.6 + row), c["z"].N - .9 + Math.Cos(a) * (3.6 + row), .4); return Json.O("area", "outdoor", "x", p.x, "z", p.z, "heading", Math.Atan2(c["x"].N - p.x, c["z"].N - .5 - p.z)); }
            return places[id].Or(Data["island"]["spots"][id]);
        }
        Task<string> Narrate(string name, IEnumerable<string> lines, params (string, string)[] c) => Ui.Dialogue(name, lines, c);
        public async Task<string> Say(string who, IEnumerable<string> lines, string mood = "happy", params (string, string)[] c)
        {
            var a = Actors[who]; a.Body.Motion("talk"); a.Body.Mood(mood); a.Heading = Math.Atan2(P.X - a.X, P.Z - a.Z); float m = Sound.Music; Sound.Music *= .55f; try { return await Ui.Dialogue(Name(who), lines, c); } finally { Sound.Music = m; a.Body.Motion(a.Rest); a.Body.Mood("neutral"); }
        }

        // --- 物語 ---
        async Task<bool> Scene(Json spec)
        {
            var sc = spec["scene"]; string who = sc["speaker"].S, name = names.TryGetValue(who ?? "", out var n) ? n : who == "abroad" || who == "host" ? Data["talk"]["abroad"]["name"].S : null; var ch = sc["choices"].Rows.ToList();
            var r = await During(who != null && People.Contains(who) ? $"resident.{who}" : null, () => Ui.Talk(name, Lines(sc["lines"]), true, ch.Select(x => (x["id"].S, x["label"].S)).ToArray())); if (r.closed) return false;
            var re = ch.FirstOrDefault(x => x["id"].S == r.answer)?["reply"] ?? Json.Null; if (re.Truthy) { var w = re["speaker"].S; await Ui.Dialogue(names.TryGetValue(w ?? "", out var rn) ? rn : name, Lines(re["lines"])); } Must(Act("story.seen", "stepId", spec["id"])); return true;
        }
        void ResumeCards() { int done = State["story"]["done"].Keys.Count(); var shownCard = State["settings"]["chapterCard"]; if (shownCard.Empty) Act("settings.set", "patch", Json.O("chapterCard", done)); else for (int n = (int)shownCard.N + 1; n <= done; n++) if (!cards.Contains(n)) cards.Enqueue(n); }
        async Task ShowCards()
        {
            var all = Data["story"]["chapters"]; while (cards.Count > 0)
            {
                int n = cards.Peek(); Sound.Sfx("bell"); await Ui.Card($"第{n}章　おわり", all[n - 1]["title"].S, Lines(all[n - 1]["outro"]["lines"])); if (ChapterCue(n + 1) != null) LiveFor(ChapterCue(n + 1), 100000); if (n < all.Length) await Ui.Card($"第{n + 1}章", all[n]["title"].S, Lines(all[n]["intro"]["lines"])); else await Narrate("みんなのアトリエじま", new[] {"大芸術祭は、島の新しい一日になりました。", "このあとも、絵を集めたり、飾ったり、好きなように暮らせます。"});
                Act("settings.set", "patch", Json.O("chapterCard", Math.Max(n, State["settings"]["chapterCard"].IsNumber ? State["settings"]["chapterCard"].N : 0))); cards.Dequeue();
            }
        }
        void SyncWorld()
        {
            World.SetUnlocks(Ids(State["unlocks"])); World.SetDecor(State["decor"]); World.SetFound(Ids(State["painting"]["found"])); World.SetFestival(State["story"]["counts"]["festival"].Truthy); int g = State["instances"].Rows.Count(i => i["owner"].S == "museum"); World.SetMuseumLevel(g >= 10 ? 3 : g >= 5 ? 2 : g > 0 ? 1 : 0); SyncGathered();
            foreach (var id in People) { var a = Actors[id]; if (a.Path != null || a.Area is "museum" or "gallery") continue; Place(a, Home(id)); a.Area = Present(id) ? "outdoor" : "away"; }
        }
        void SyncGathered() { var day = Clock()["dayKey"].S + ":"; World.SetGathered(State["gathered"].Keys.Where(k => k.StartsWith(day)).Select(k => k.Substring(day.Length))); }

        // --- 会話 ---
        static bool Between(double h, Json r) => r[0].N < r[1].N ? h >= r[0].N && h < r[1].N : h >= r[0].N || h < r[1].N;
        List<string> Daily(string id)
        {
            var c = Clock(); double ch = State["story"]["chapter"].N; bool Ok(Json w) => (w["weather"].Empty || w["weather"].S == Weather) && (w["hours"].Empty || Between(c["hour"].N, w["hours"])) && (w["chapter"].Empty || ch >= w["chapter"][0].N && ch <= w["chapter"][1].N) && (w["unlock"].Empty || Unlocked(w["unlock"].S)) && (w["months"].Empty || w["months"].Has(c["month"]));
            var list = Res(id)["daily"].Rows.Select((d, i) => (d, key: id + i)).Where(x => Ok(x.d["when"])).ToList(); if (list.Count == 0) return Lines(Res(id)["catchphrase"]); var fresh = list.Where(x => !recent.Contains(x.key)).ToList(); var pool = fresh.Count > 0 ? fresh : list;
            var hot = pool.Where(x => !x.d["when"]["chapter"].Empty || !x.d["when"]["unlock"].Empty || !x.d["when"]["weather"].Empty).ToList(); var p = Pick(hot.Count > 0 && dice.NextDouble() < .6 ? hot : pool); recent.Add(p.key); if (recent.Count > 40) recent.RemoveAt(0); return Lines(p.d["lines"]);
        }
        async Task<List<string>> Chat(string id)
        {
            if (dice.NextDouble() < .3) return Daily(id); try
            {
                var on = State["exhibitions"].Rows.Where(e => e["state"].S == "open").SelectMany(e => e["placements"].Rows).ToList(); string art = on.Count > 0 ? Instance(Pick(on)["instanceId"].S)["artId"].S : null; lineIndex ??= Files.Read("data/lines/index.json"); var paths = Ids(Core.Lines.ShardPaths(lineIndex, Json.O("resident", id, "artId", art))).ToList(); var need = paths.Where(p => !shards.ContainsKey(p)).ToList();
                var root = Files.Root; var got = await Task.Run(() => need.Select(p => (p, Json.Parse(File.ReadAllText(Path.Combine(root, p))))).ToList()); foreach (var (p, j) in got) shards[p] = j; var c = Clock();
                var l = Core.Lines.PickLine(Json.ArrayOf(paths.Select(p => shards[p])), Json.O("resident", id, "recent", Json.ArrayOf(said.Select(x => (Json)x)), "seed", dice.Next(), "context", Json.O("weather", Weather, "hour", c["hour"], "month", c["month"], "friendship", State["residents"][id]["friendship"], "unlocks", State["unlocks"], "chapter", State["story"]["chapter"], "area", Area, "artId", art))); if (l.Empty) return Daily(id); said.Add(l["id"].S); if (said.Count > 300) said.RemoveAt(0); return Lines(l["lines"]);
            }
            catch (Exception e) { Debug.LogWarning("会話の台帳: " + e.Message); return Daily(id); }
        }
        bool CanGift(string id) => State["residents"][id]["lastGift"].S != State["clock"]["lastDayKey"].S && (State["items"].Keys.Any() || State["creations"].Rows.Any(c => c["location"].S == "bag"));
        async Task Gift(string id)
        {
            var all = State["creations"].Rows.Where(c => c["location"].S == "bag").Select(c => C("c:" + c["id"].S, $"自分の絵『{(string.IsNullOrEmpty(c["title"].S) ? "無題" : c["title"].S)}』")).Concat(State["items"].Keys.Select(k => C("i:" + k, $"{ItemName(k)}（{State["items"][k]}）"))).ToList();
            for (int page = 0; ;)
            {
                var opts = all.Skip(page * 4).Take(4).ToList(); if (all.Count > 4) opts.Add(C("more", "ほかのもの")); opts.Add(C("no", "やめておく")); var c = await Narrate("贈りもの", new[] {"なにを贈りますか。"}, opts.ToArray()); if (c == "more") { page = (page + 1) % ((all.Count + 3) / 4); continue; } if (c == null || c == "no") return;
                var key = c.Substring(2); bool pic = c[0] == 'c'; if (!Must(pic ? Act("creation.gift", "id", key, "to", id) : Act("resident.gift", "resident", id, "itemId", key))) return; Sound.Sfx("paper"); bool love = pic || Ids(Game.GiftLikes(Data, id)).Contains(key); await Say(id, new[] {Pick(Lines(Res(id)["gift"][love ? "like" : "ok"]))}, love ? "joy" : "happy"); return;
            }
        }
        async Task<bool> Greet(string id) { bool first = !State["residents"][id]["met"].B, late = Array.IndexOf(People, id) > 2; Act("resident.talk", "resident", id); if (first && late) await During($"resident.{id}", () => Say(id, Lines(Res(id)["meet"]))); var s = SceneAt(id); if (s.Empty) return first && late; await Scene(s); return true; }
        async Task<string> SmallTalk(string id, params (string, string)[] extra) { var lines = await Chat(id); var c = extra.ToList(); if (CanGift(id)) c.Add(C("gift", "贈りものをする")); if (c.Count == 0) { await Say(id, lines); return null; } c.Add(C("bye", "またね")); var r = await Say(id, lines, "happy", c.ToArray()); if (r == "gift") { await Gift(id); return null; } return r; }
        async Task Talk(string id)
        {
            if (id == "sepio") { await TalkSepio(); return; } if (id == "perne") { await TalkPerne(); return; } if (await Greet(id)) return; var shop = id == "mimosa" ? "flower" : id == "grano" ? "stone" : null; var e = new List<(string, string)>(); if (shop != null) e.Add(C("shop", "お店を見る")); if (id == "nocta" && !State["projects"]["musichall"].Empty) e.Add(C("play", "演奏をきく"));
            var c = await SmallTalk(id, e.ToArray()); if (c == "shop") await During(ShopCue(shop), () => Shop(shop)); if (c == "play") await Concert();
        }
        IEnumerable<Json> Bag() => State["instances"].Rows.Where(i => i["owner"].S == "player" && i["location"].S == "bag"); bool Known(Json i) => !State["appraisals"][i["id"].S].Empty; string TitleOf(Json i) => Work(i["artId"].S)["titles"]["ja"].S;
        async Task Look(Func<Task> f) { Viewing = true; Refresh(); try { await f(); } finally { Viewing = false; Refresh(); } }
        async Task TalkSepio()
        {
            if (await Greet("sepio")) return; bool sale = State["offers"].Rows.Any(o => o["status"].S == "forSale"), first = !State["guesses"].Keys.Any(); double days = (DateTime.Parse(Clock()["dayKey"].S) - DateTime.Parse(State["shipment"]["day"].S)).TotalDays; string c;
            if (!sale || days >= 3)
            {
                var e = new List<(string, string)> {C("ship", "つぎの船荷をひらいてもらう")}; if (sale) e.Add(C("look", "いまの額を見る")); c = await SmallTalk("sepio", e.ToArray()); if (c == "ship") { bool unseen = Bag().Any(i => !Known(i)); if (!Must(Act("shipment.next"))) return; Sound.Sfx("frame.open"); await Say("sepio", new[] {"おや、よい風です。新しい額が三つ、届きました。", unseen ? "先の包みも、館長にお見せするのをお忘れなく。" : ""}); } else if (c != "look") return; await During("piece.special-04", () => Look(Appraisal)); return;
            }
            var o = new List<(string, string)> {C("look", "額を見る")}; if (!first) o.Add(C("chat", "おしゃべりをする")); o.Add(C("later", "今日は見送る")); c = await Say("sepio", first ? new[] {"おや、お目が高い。船旅の額が三つ、いま開いたところです。", "ほんものも、模写もまじっています。買う前に、じっと見くらべてくださいな。"} : new[] {"額はまだありますよ。いそがず、どうぞじっくり。"}, "happy", o.ToArray());
            if (c == "chat") { await SmallTalk("sepio"); return; } if (c != "look") return; Sound.Sfx("frame.open"); await During("piece.special-04", () => Look(Appraisal)); if (Bag().Any(i => !Known(i))) await Say("sepio", new[] {"よい旅を、小さな額。", "館長は展示室の近くにいますよ。包みをひらくのは、館長の前でどうぞ。"});
        }
        async Task TalkPerne()
        {
            if (await Greet("perne")) return;
            foreach (var i in Bag().Where(i => !Known(i)).ToList()) { await Say("perne", new[] {"ほうほう、これはよい包みだねぇ。", "では、じっくりねぇ。きみの見立ても、いっしょに見せておくれ。"}, "think"); if (!Must(Act("appraise", "instanceId", i["id"]))) return; Sound.Sfx("stamp"); Input.Rumble(); Actors["perne"].Body.Mood("joy"); if (await AfterVerdict(i["id"].S)) return; }
            var ready = Bag().Where(Known).ToList(); var ex = OpenIn("gallery"); string c;
            if (!ex.Empty)
            {
                if (Game.VisitDue(State, Clock(), Data)["first"].B) { await Say("perne", new[] {"リュミが、こちらへ向かっているよ。展示室で、いっしょに待っていてあげておくれ。"}); return; }
                c = await Say("perne", new[] {ex["visits"].Length > 0 ? "リュミの感想、もう読んだかい。よい一枚展だねぇ。" : "開いたばかりの展示室は、すこし静かで、よい匂いがするねぇ。"}, "happy", C("keep", "このまま続ける"), C("close", "会期を閉じる"), C("chat", "おしゃべりをする")); if (c == "chat") await SmallTalk("perne"); if (c == "close" && Must(Act("exhibit.close", "id", ex["id"]))) await Say("perne", new[] {"おつかれさま。精算は手帳に書いておいたよ。絵も、きみのかばんへ戻したからねぇ。"}); return;
            }
            if (ready.Count == 0) { await Say("perne", new[] {"やあ、よく来たねぇ。わたしは館長のペルネ。", "港でセピオが額をひらいているよ。気になる一枚を、じっと見ておいで。", "まちがえても大丈夫。模写からも、学べることがたくさんあるんだよ。"}); return; }
            var opts = ready.Count <= 3 ? ready.Select(i => C(i["id"].S, $"『{TitleOf(i)}』")).ToList() : new List<(string, string)> {C("pick", "絵をえらぶ")}; opts.Add(C("chat", "おしゃべりをする")); opts.Add(C("no", "またあとで")); c = await Say("perne", new[] {"どの一枚を飾ろうかねぇ。"}, "happy", opts.ToArray());
            if (c == "chat") { await SmallTalk("perne"); return; } if (c == "pick") c = (await PickWorks("gallery"))?.FirstOrDefault(); if (ready.Any(i => i["id"].S == c)) await AfterVerdict(c);
        }
        async Task<bool> AfterVerdict(string id) { string choice = null; await Look(async () => choice = await Verdict(id)); if (choice != "exhibit") return false; if (Area != "gallery") { var g = Data["island"]["spots"]["galleryInside"]; await Travel("gallery", g["x"].N, g["z"].N, g["heading"].N); } await Plan(id); return true; }
        async Task Plan(string iid)
        {
            var ex = State["exhibitions"].Rows.FirstOrDefault(e => e["state"].S is "draft" or "preview" && (e["room"].S ?? "gallery") == "gallery" && e["placements"].Rows.Any(p => p["instanceId"].S == iid)); if (ex == null) { if (!Must(Act("exhibit.create", "instanceId", iid))) return; ex = State["exhibitions"][State["exhibitions"].Length - 1]; } await RunPlanner(ex["id"].S);
        }
        async Task RunPlanner(string id)
        {
            var room = State["exhibitions"].Find(id)["room"].S ?? "gallery"; Planning = true; bool opened; try { opened = await Planner(id); } finally { Planning = false; ShowExhibit(); } if (!opened) return; Sound.Sfx("frame.latch"); await Wait(700); Sound.Sfx("bell"); var due = DueHere(); if (!due.Empty) await Visit(due); else Ui.Caption("静かな開幕です。お客さまは、またべつの日に来るかもしれません");
        }

        // --- 音楽堂と芸術祭 ---
        // themeCue は時間で終わる曲、overCue は画面や場面のあいだの曲。overCue が先
        string themeCue, overCue; string NextTune(string scene) { if (scene == null) return null; var track = Data["soundtrack"]; int n = turns.TryGetValue(scene, out var v) ? v : Sound.Turn(track, Clock()["dayKey"].S, 0, 0); turns[scene] = n + 1; return Sound.Pick(track, scene, n); } readonly Dictionary<string, int> turns = new Dictionary<string, int>();
        void Tune() { Live = overCue ?? themeCue; Refresh(); }
        async void LiveFor(string scene, int ms) { var cue = NextTune(scene); themeCue = cue; Tune(); await Wait(ms); if (themeCue == cue) { themeCue = null; Tune(); } }
        async Task<T> During<T>(string cue, Func<Task<T>> f) { if (cue == null) return await f(); var before = overCue; overCue = NextTune(cue); Tune(); try { return await f(); } finally { overCue = before; Tune(); } }
        Task During(string cue, Func<Task> f) => During(cue, async () => { await f(); return true; });
        static string ShopCue(string shop) => shop switch {"market" => "piece.shop-02", "flower" => "flower", "stone" => "stone", _ => null};
        static string ChapterCue(int n) => n switch {4 => "piece.story-06", 6 => "piece.story-11", 7 => "piece.story-14", 10 => "piece.story-21", 11 => "piece.story-22", 12 => "piece.story-24", _ => null};
        async Task Concert() { var n = Actors["nocta"]; n.Body.Motion("work"); LiveFor("piece.special-03", 49000); Sound.Sfx("bell"); Ui.Caption("ノクタの指揮で、音楽堂がゆっくり鳴りはじめます"); await Wait(4000); await Say("nocta", new[] {"耳をすませてごらん。最後の音は、きみの足音に渡しておくよ。"}); n.Body.Motion("idle"); }
        async Task MusicHall()
        {
            var o = new List<(string, string)>(); if (State["story"]["chapter"].N >= 10 && !State["story"]["counts"]["rehearsal"].Truthy) o.Add(C("reh", "通し稽古をする")); o.Add(C("play", "演奏をきく")); o.Add(C("no", "あとにする")); var c = await Narrate("音楽堂", new[] {"舞台に、やわらかい明かりがついています。"}, o.ToArray());
            if (c == "reh") { await Concert(); if (Must(Act("rehearsal"))) await Say("nocta", new[] {"よし、通ったね。あとは本番の夜を待つだけさ。"}, "joy"); } if (c == "play") await Concert();
        }
        async Task Festival()
        {
            const string N = "広場の舞台"; if (State["story"]["counts"]["festival"].Truthy) { await Concert(); return; } if (NextStep()["id"].S != "open-festival") { await Narrate(N, new[] {State["story"]["chapter"].N < 11 ? "芸術祭の準備が進むと、ここから始まりを告げられます。" : "まだ、先にすることがあります。手帳の「物語」を見てみましょう。"}); return; }
            if (OpenIn("museum").Empty) { await Narrate(N, new[] {"先に、大展示室で展示をひらきましょう。", "芸術祭は、展示がひらいている間に始められます。"}); return; } var miss = People.Take(6).FirstOrDefault(id => !State["residents"][id]["met"].B); if (miss != null) { await Narrate(N, new[] {$"まだ、{Name(miss)}に声をかけていません。"}); return; }
            if (await Narrate(N, new[] {"みんなが、こちらを見ています。", "大芸術祭の始まりを告げますか。"}, C("yes", "始まりを告げる"), C("no", "もう少し待つ")) != "yes" || !Must(Act("festival.open"))) return; World.SetFestival(true); Sound.Sfx("bell"); LiveFor("piece.special-05", 180000); Input.Rumble(); foreach (var id in People.Where(Present)) { Actors[id].Body.Mood("joy"); await Narrate(Name(id), Lines(Res(id)["festival"]).Take(1)); }
        }

        // --- 展示 ---
        async Task PlanMuseum()
        {
            var old = State["exhibitions"].Rows.Where(e => e["room"].S == "museum" && e["state"].S is "draft" or "preview").Where(e => e["room"].S == "museum").Select(e => e["id"].S).ToList(); var id = old.LastOrDefault(); if (id != null) { var c = await Narrate("大展示室", new[] {"前に考えた、企画の下書きがあります。"}, C("go", "続きから考える"), C("new", "新しく絵を選ぶ"), C("no", "あとにする")); if (c == null || c == "no") return; if (c == "new") id = null; }
            if (id == null) { var ids = await PickWorks("museum"); if (ids == null) return; if (!Must(Act("exhibit.create", "instanceIds", Json.ArrayOf(ids.Select(x => (Json)x)), "room", "museum"))) return; id = State["exhibitions"][State["exhibitions"].Length - 1]["id"].S; foreach (var o in old) { Act("exhibit.back", "id", o); Act("exhibit.discard", "id", o); } } await RunPlanner(id);
        }
        async Task CloseShow(Json ex) { if (!Must(Act("exhibit.close", "id", ex["id"]))) return; Sound.Sfx("coin"); await Narrate("会期のおわり", new[] {$"『{ex["title"].S}』は、ぶじに閉幕しました。", "絵は、かばんと、もとの持ち主のところへ戻りました。"}); }
        async Task MuseumWall(Point it)
        {
            var ex = OpenIn("museum"); if (ex.Empty) { await PlanMuseum(); return; } var r = World.Artworks("museum").FirstOrDefault(x => x.InstanceId == it.InstanceId); var a = it.InstanceId == null ? Json.Null : WorkOf(it.InstanceId); var c = await Narrate(a.Empty ? ex["title"].S : $"『{a["titles"]["ja"].S}』", new[] {a.Empty ? ex["theme"].S : $"{a["artist"]["ja"].S}　{a["date"]["text"].S}"}, C("look", "近くで見る"), C("close", "会期を閉じる"), C("no", "そのまま"));
            if (c == "look" && r != null) await Look(() => { float d = Mathf.Max(r.H * 1.35f, r.W * 1.35f / Cam.aspect) / (2 * Mathf.Tan(16 * Mathf.Deg2Rad)); Ui.Caption(a["hitokoto"].S); return Hold((new Vector3(r.X, r.Y, r.Z + d), new Vector3(r.X, r.Y, 0), 32)); }); if (c == "close") await CloseShow(ex);
        }
        Task Hold((Vector3, Vector3, float) cam) { var t = new TaskCompletionSource<bool>(); Scenic = cam; EndLook = () => { EndLook = null; Scenic = null; t.TrySetResult(true); }; return t.Task; }
        Json DueHere() => Area is "gallery" or "museum" ? Game.VisitsDue(State, Clock(), Data).First(v => (State["exhibitions"].Find(v["exhibitionId"].S)["room"].S ?? "gallery") == Area).Or(Json.Null) : Json.Null;
        async Task Visit(Json due)
        {
            string who = due["resident"].S, room = Area; var R = Actors[who]; var ex = State["exhibitions"].Find(due["exhibitionId"].S); if (ex.Empty || R.Path != null) return; double dx = 5, dz = 7.6; var v = Data["island"]["spots"]["ryumiView"]; double sx = v["x"].N, sz = v["z"].N; if (room == "museum") { var e = World.Entry(room); dx = e.x; dz = e.z; var w = World.ViewSpot(room) ?? (10, 5); sx = w.x; sz = w.z; }
            R.Put(room, dx, dz, Math.PI); R.Rest = "idle"; R.Body.Motion("idle"); R.Body.Mood("surprise"); Ui.Caption("扉のむこうから、小さな足音がします"); if (Math.Abs(P.X - dx) + Math.Abs(P.Z - dz) < 1.6) { var q = World.Collide(room, dx + 1.8, dz - 2, .32); P.X = q.x; P.Z = q.z; }
            await Walk(R, sx, sz); R.Heading = Math.PI; R.Body.Mood("think"); await Wait(1500); R.Body.Mood("joy");
            async void Leave() { await Walk(R, dx, dz); Place(R, Home(who)); R.Area = "outdoor"; R.Rest = who == "ryumi" ? "work" : "idle"; R.Body.Motion(R.Rest); R.Body.Mood("happy"); }
            if (!Must(Act("visit.complete", "exhibitionId", ex["id"], "resident", who))) { Leave(); return; } var seen = State["exhibitions"].Find(ex["id"].S)["visits"].Rows.Last(x => x["resident"].S == who); var says = new[] {"comment", "reaction", "hint"}.Select(k => seen[k].S).Where(x => !string.IsNullOrEmpty(x));
            await Say(who, (who != "ryumi" ? says : due["first"].B ? says.Prepend("わあ。扉をあけたら、絵がこっちを見ていたの。").Append("この色、わすれないうちに帰って描かなくちゃ。あした、郵便受けを見てみてね。") : says.Prepend("また来ちゃった。絵って、日によってちがう顔をするの。")).ToArray(), "joy"); Leave();
        }

        // --- 部屋の行き来 ---
        async Task<bool> Enter(string room, string sound = "frame.latch") { if (!await World.Prepare(room)) { Ui.Toast("ここは、まだ準備中です"); return false; } var e = World.Entry(room); await Travel(room, e.x, e.z, e.heading, sound); ShowExhibit(); return true; }
        async Task ToAbroad() { if (!await World.Prepare("abroad")) { Ui.Toast("船は、まだ準備中です"); return; } SaveMove(); if (!Must(Act("travel.go", "to", "abroad"))) return; await Enter("abroad", "bell"); var s = Spec(NextStep()); if (s["scene"].Truthy && s["spot"]["area"].S == "abroad") await Scene(s); else await Narrate(Data["talk"]["abroad"]["name"].S, Lines(Data["talk"]["abroad"]["enter"])); }
        async Task ToPainting() { if (!await World.Prepare("painting")) { Ui.Toast("光る額は、まだ静かです"); return; } SaveMove(); if (!Must(Act("painting.enter"))) return; await Enter("painting", "brush"); Ui.Caption("紙と潮の匂い。ここは、神奈川沖浪裏の岸です"); }
        async Task Leave()
        {
            var pl = Data["island"]["places"]; var a = Area; if (a == "gallery") { var d = Data["island"]["spots"]["galleryDoor"]; await Travel("outdoor", d["x"].N, d["z"].N, d["heading"].N); } else if (a == "museum") await Travel("outdoor", pl["museum"]["x"].N, pl["museum"]["z"].N + .6, 0);
            else if (a == "abroad") { Ui.Caption(Lines(Data["talk"]["abroad"]["leave"])[0]); if (Must(Act("travel.go", "to", "home"))) { LiveFor("piece.travel-01", 60000); await Travel("outdoor", pl["ferry"]["x"].N, pl["ferry"]["z"].N, pl["ferry"]["heading"].N, "bell"); } } else if (a == "painting" && Must(Act("painting.leave"))) { var p = State["player"]; await Travel(p["area"].S, p["x"].N, p["z"].N, p["heading"].N, "brush"); }
        }
        async Task Find(Point it) { bool had = Ids(State["painting"]["found"]).Contains(it.Id); if (it.Id == "viewpoint") await During("piece.special-01", () => Hold(World.Scenic())); if (had) { if (it.Id != "viewpoint") Ui.Caption(FindText[it.Id]); return; } if (!Must(Act("painting.find", "spotId", it.Id))) return; World.SetFound(Ids(State["painting"]["found"])); Sound.Sfx("stamp"); Input.Rumble(); Ui.Caption(FindText[it.Id]); Ui.Toast($"発見 {State["painting"]["found"].Length} / 5　100 P"); }

        // --- 屋外 ---
        async Task Workshop() { var c = await Narrate("工房", new[] {"大きな机に、朝の光が落ちています。", "なにをしますか。"}, C("craft", "顔料や道具を作る"), C("draw", "絵を描く"), C("no", "あとにする")); if (c == "craft") await During("piece.shop-04", () => Craft()); if (c == "draw") await During("piece.shop-06", () => Studio()); }
        async Task Archive() { var c = await Narrate("資料庫", new[] {"紙の匂いのする、静かな部屋です。"}, C("mine", "作品の来歴を読む"), C("world", "世界の図録をながめる"), C("no", "あとにする")); if (c == "mine") await ArchiveBook(); if (c == "world") await WorldBook(); }
        async Task Sign(Point it) { if (it.Id.StartsWith("project-")) { await Projects(it.Id.Substring(8)); return; } if (it.Id == "archive-door") { await Archive(); return; } if (it.Id == "festival-stage") { await Festival(); return; } if (it.Id == "museum-label" && State["projects"]["museum"].Empty) { await Projects("museum"); return; } var t = it.Raw == null ? Json.Null : it.Raw["text"].Or(it.Raw["lines"]); if (t.Empty) t = Data["island"]["signs"][it.Id]; var l = Lines(t); await Narrate("立て札", l.Count > 0 ? l : new List<string> {it.Label ?? "島の道しるべです。"}); }
        async Task Gather(Point g) { var r = Act("gather", "spotId", g.Id); if (!r.Ok) { Ui.Toast(r.ErrorCode == "GATHERED" ? "ここは、きょうはもうつみました。" : r.ErrorCode == "WRONG_TIME" ? "いまの季節や時間には、とれないようです。" : r.ErrorMessage); return; } P.Body.Motion("work"); Sound.Sfx(g.Id.StartsWith("stone") ? "step.stone" : "step.grass"); Ui.Toast(ItemName(r.Events.First(e => e["type"].S == "gathered")["itemId"].S) + "を手に入れました"); SyncGathered(); await Wait(450); P.Body.Motion("idle"); }
        async Task Mailbox()
        {
            var m = State["mail"].Rows.LastOrDefault(x => !x["read"].B); bool open = State["requests"].Rows.Any(r => r["state"].S == "open"), any = State["mail"].Length > 0; if (m == null && !any && !open) { Ui.Toast("郵便受けは、まだからっぽです"); return; } if (m != null || !open) { await ReadMail(m ?? State["mail"].Rows.Last()); return; }
            var o = new List<(string, string)> {C("req", "お願いを見る")}; if (any) o.Add(C("mail", "手紙を読みかえす")); o.Add(C("no", "あとにする")); var c = await Narrate("郵便受け", new[] {"きょうのお願いごとが、届いています。"}, o.ToArray()); if (c == "req") await Requests(); if (c == "mail") await ReadMail(State["mail"].Rows.Last());
        }
        IEnumerable<Point> Extra()
        {
            if (Area != "outdoor" || State == null) yield break; var c = Clock(); var isl = Data["island"]; bool Ok(Json g) => (g["unlock"].Empty || Unlocked(g["unlock"].S)) && (g["months"].Empty || g["months"].Has(c["month"])) && (g["hours"].Empty || Between(c["hour"].N, g["hours"]));
            foreach (var g in isl["gather"].Rows) if (Ok(g) && State["gathered"][c["dayKey"].S + ":" + g["id"].S].Empty) yield return new Point {Id = g["id"].S, Kind = "gather", X = g["x"].N, Z = g["z"].N, R = g["r"].IsNumber ? g["r"].N : 1.2, Label = g["label"].S, Raw = g}; foreach (var g in isl["fishing"].Rows) if (Ok(g)) yield return new Point {Id = g["id"].S, Kind = "fishing", X = g["x"].N, Z = g["z"].N, R = g["r"].IsNumber ? g["r"].N : 1.3, Label = g["label"].S, Raw = g};
            var s = Spec(NextStep()); var sp = s["spot"]; if (s["scene"].Truthy && sp["area"].S == "outdoor" && !People.Contains(sp["id"].S)) { var p = isl["places"][sp["id"].S]; if (!p.Empty) yield return new Point {Id = "story", Kind = "story", Raw = s, X = p["x"].N, Z = p["z"].N, R = 2.6, Label = s["text"].S, First = true}; }
        }
        public async Task Interact(Point it)
        {
            if (it.Actor != null) { await Talk(it.Actor); return; }
            switch (it.Kind)
            {
                case "story": await Scene(it.Raw); break; case "gather": await Gather(it); break; case "fishing": await During("piece.shop-07", () => Fishing(it.Id)); break; case "exit": await Leave(); break; case "museum-door": await Enter("museum"); break; case "shop": await During(ShopCue(it.ShopId ?? "market"), () => Shop(it.ShopId ?? "market")); break; case "workshop": await Workshop(); break; case "easel": await During("piece.shop-06", () => Studio()); break;
                case "door": { var g = Data["island"]["spots"]["galleryInside"]; await Travel("gallery", g["x"].N, g["z"].N, g["heading"].N); break; } case "portal": await ToPainting(); break; case "ferry": await ToAbroad(); break; case "musichall": await MusicHall(); break; case "sign": await Sign(it); break; case "find": await Find(it); break; case "archive": await Archive(); break; case "borrow": await Borrow(); break; case "mailbox": await Mailbox(); break;
                case "stage": Ui.Caption("小さな舞台です。芸術祭の夜には、ここにも音が届きます"); break; case "reception": { int n = State["instances"].Rows.Count(i => i["owner"].S == "museum"); await Narrate("受付", new[] {n > 0 ? $"島のみんなの収蔵品は、{n}点になりました。" : "寄贈された絵は、島のみんなの収蔵品になります。"}); break; }
                case "host": { var s = Spec(NextStep()); if (s["scene"].Truthy && s["spot"]["area"].S == "abroad") await Scene(s); else await Narrate(Data["talk"]["abroad"]["name"].S, Lines(Pick(Data["talk"]["abroad"]["daily"].Rows.ToList())["lines"])); break; }
                case "bench": Seated = it; P.Body.Seat(double.IsNaN(it.Seat) ? .46 : it.Seat); P.X = it.X; P.Z = it.Z; P.Heading = double.IsNaN(it.Heading) ? Area == "outdoor" ? 0 : Math.PI : it.Heading; P.Body.Motion("sit"); break;
                case "artwallslot": if (Area == "museum") { await MuseumWall(it); break; } var ex = OpenIn("gallery"); if (!ex.Empty) { Ui.Caption($"『{ex["title"].S}』{(ex["kind"].S == "study" ? "　模写研究" : "")}"); break; } var ready = Bag().Where(Known).ToList(); if (ready.Count == 0) { Ui.Toast("ここに、最初の一枚が飾られるのを待っています"); break; } var id = ready.Count == 1 ? ready[0]["id"].S : (await PickWorks("gallery"))?.FirstOrDefault(); if (id != null) await Plan(id); break;
            }
        }
    }
}
