// 画面の部品。UI Toolkit を、置き場所と色だけの薄い道具で使う。十字ボタンの移動は、見えている位置から決める。
using System; using System.Collections.Generic; using System.Linq; using System.Threading.Tasks; using UnityEngine; using UnityEngine.TextCore.Text; using UnityEngine.UIElements;
namespace Atelier.Play
{
    public static class El
    {
        public static readonly Color Ink = C("#3f2c22"), Soft = C("#7a5f49"), Paper = C("#fbf3e2"), Paper2 = C("#f1e3c8"), Gold = C("#c39a4e"), Wine = C("#5b1f33"), Green = C("#1f4638"), Pick = C("#e4570b"), PickFill = C("#ffd44a"), White = C("#fffaf0");
        public static Color C(string hex) { ColorUtility.TryParseHtmlString(hex, out var c); return c; }
        public static T Put<T>(this VisualElement p, T c, Action<IStyle> s = null) where T : VisualElement { s?.Invoke(c.style); p.Add(c); return c; }
        public static VisualElement Box(Action<IStyle> s = null, params VisualElement[] kids) { var e = new VisualElement(); s?.Invoke(e.style); foreach (var k in kids) if (k != null) e.Add(k); return e; }
        /// 行の高さをそろえる。書体が混ざっても、行間がばらつかない
        public static string Line(string t) => string.IsNullOrEmpty(t) ? "" : "<line-height=145%>" + t.Replace("<", "＜");
        public static ScrollView Scroll() { var v = new ScrollView {verticalScrollerVisibility = ScrollerVisibility.Hidden, horizontalScrollerVisibility = ScrollerVisibility.Hidden}; return v; }
        public static Label Text(string t, float size = 20, Color? c = null, bool bold = false, Action<IStyle> s = null)
        {
            var l = new Label(Line(t)) {enableRichText = true}; l.style.fontSize = size; l.style.color = c ?? Ink; l.style.whiteSpace = WhiteSpace.Normal; l.style.marginLeft = l.style.marginRight = l.style.marginTop = l.style.marginBottom = 0; l.style.paddingLeft = l.style.paddingRight = l.style.paddingTop = l.style.paddingBottom = 0;
            if (bold) l.style.unityFontStyleAndWeight = FontStyle.Bold; s?.Invoke(l.style); return l;
        }
        public static void Pad(this IStyle s, float v, float h = -1) { s.paddingTop = s.paddingBottom = v; s.paddingLeft = s.paddingRight = h < 0 ? v : h; }
        public static void Gap(this IStyle s, float v, float h = 0) { s.marginTop = s.marginBottom = v; s.marginLeft = s.marginRight = h; }
        public static void Round(this IStyle s, float r) { s.borderTopLeftRadius = s.borderTopRightRadius = s.borderBottomLeftRadius = s.borderBottomRightRadius = r; }
        public static void Border(this IStyle s, float w, Color c) { s.borderTopWidth = s.borderBottomWidth = s.borderLeftWidth = s.borderRightWidth = w; s.borderTopColor = s.borderBottomColor = s.borderLeftColor = s.borderRightColor = c; }
        public static void Full(this IStyle s) { s.position = Position.Absolute; s.left = s.right = s.top = s.bottom = 0; }
        public static void Row(this IStyle s, Align a = Align.Center) { s.flexDirection = FlexDirection.Row; s.alignItems = a; }
        public static Image Pic(Texture t, float w, float h, Action<IStyle> s = null) { var i = new Image {image = t, scaleMode = ScaleMode.ScaleToFit}; i.style.width = w; i.style.height = h; i.style.flexShrink = 0; s?.Invoke(i.style); return i; }
    }
    /// 押せるもの
    public sealed class Btn : VisualElement
    {
        public Action Click, Focused; public string Name; public Label Caption; public bool Ghost;
        public Btn(string text, Action click, bool primary = false, float size = 20)
        {
            Name = text; Click = click; AddToClassList("btn"); style.Pad(9, 20); style.Gap(4, 4); style.Round(20); style.alignItems = Align.Center; style.justifyContent = Justify.Center; style.flexShrink = 0;
            style.backgroundColor = primary ? El.Wine : El.White; style.Border(2, El.Gold); if (text != null) Add(Caption = El.Text(text, size, primary ? El.White : El.Ink)); RegisterCallback<ClickEvent>(e => { Click?.Invoke(); e.StopPropagation(); });
        }
        bool lit; StyleColor ground, letters;
        /// 選んでいる間は、丸ごと黄色で、ふちは太い橙。はずれたら元の色へもどす
        public void Look(bool on)
        {
            if (on && !lit) { ground = style.backgroundColor; style.backgroundColor = El.PickFill; if (Caption != null) { letters = Caption.style.color; Caption.style.color = El.Ink; style.scale = new Scale(new Vector2(1.05f, 1.05f)); } }
            else if (!on && lit) { style.backgroundColor = ground; if (Caption != null) { Caption.style.color = letters; style.scale = StyleKeyword.Null; } }
            lit = on; style.Border(on ? 5 : 2, on ? El.Pick : El.Gold); style.Pad(on ? 6 : 9, on ? 17 : 20); if (on) Focused?.Invoke();
        }
        /// 二度押しで決める
        public static Btn Confirm(string text, string ask, Action go) { bool armed = false; Btn b = null; b = new Btn(text, () => { if (!armed) { armed = true; b.Caption.text = b.Name = ask; } else go(); }, true); return b; }
    }
    public sealed class Layer
    {
        public VisualElement El; public Btn Focus; public Action Back; public Func<string, bool, bool> OnAction; public Action<Axes, float> OnAxis; public Action OnTick; public string Name = ""; internal Action Closed;
        public List<Btn> Items() => El.Query<Btn>().ToList().Where(b => b.resolvedStyle.display != DisplayStyle.None && b.enabledSelf && b.worldBound.width > 0).ToList();
    }
    public sealed class Ui
    {
        public readonly VisualElement Root; readonly VisualElement hud, layers, prompt, toast, caption, fade; readonly List<Layer> stack = new List<Layer>(); readonly Inputs input; public Action<string> Sfx = n => {};
        public bool Modal => stack.Count > 0; public Layer Top => stack.LastOrDefault(); float toastEnd, captionEnd; Label place, goal, purse; string promptText;
        public bool Captions = true, Still;
        public Ui(UIDocument doc, Inputs input)
        {
            this.input = input; Root = doc.rootVisualElement; Root.style.Full(); FontAsset f = null;
            foreach (var n in new[] {("Hiragino Maru Gothic ProN", "W4"), ("Hiragino Sans", "W4"), ("Hiragino Sans", "W3"), ("Arial Unicode MS", "Regular")}) { try { f = FontAsset.CreateFontAsset(n.Item1, n.Item2, 48); } catch { } if (f != null) break; }
            if (f != null) { f.isMultiAtlasTexturesEnabled = true; Root.style.unityFontDefinition = FontDefinition.FromSDFFont(f); } else Debug.LogWarning("日本語の書体が見つからない");
            hud = Root.Put(El.Box(s => { s.Full(); s.Row(Align.FlexStart); s.justifyContent = Justify.SpaceBetween; s.Pad(16, 20); })); hud.pickingMode = PickingMode.Ignore;
            VisualElement Pill(Label l) => El.Box(s => { s.backgroundColor = El.Paper; s.Round(20); s.Border(2, El.Gold); s.Pad(7, 18); s.marginRight = 12; }, l);
            hud.Add(El.Box(s => s.Row(), Pill(place = El.Text("", 18, null, true)), Pill(goal = El.Text("", 18)))); hud.Add(Pill(purse = El.Text("", 20, null, true)));
            VisualElement Bar(float bottom, Color bg) { var b = Root.Put(El.Box(s => { s.position = Position.Absolute; s.left = s.right = 0; s.bottom = bottom; s.alignItems = Align.Center; })); b.pickingMode = PickingMode.Ignore; b.Add(El.Box(s => { s.backgroundColor = bg; s.Round(24); s.Pad(10, 24); s.maxWidth = 1000; })); b.style.display = DisplayStyle.None; return b; }
            prompt = Bar(44, El.Paper); caption = Bar(110, new Color(.16f, .13f, .11f, .9f)); layers = Root.Put(El.Box(s => s.Full())); layers.pickingMode = PickingMode.Ignore; toast = Bar(690, El.Green); fade = Root.Put(El.Box(s => { s.Full(); s.backgroundColor = El.C("#231a16"); s.opacity = 0; })); fade.pickingMode = PickingMode.Ignore;
        }
        static void Say(VisualElement bar, string text, Color c, float size) { bar.style.display = string.IsNullOrEmpty(text) ? DisplayStyle.None : DisplayStyle.Flex; bar[0].Clear(); bar[0].Add(El.Text(text, size, c)); }
        public void Prompt(string t) { promptText = t; Say(prompt, string.IsNullOrEmpty(t) ? null : $"［{input.Label("interact")}］ {t}", El.Ink, 21); }
        public void HideToast() { toastEnd = 0; toast.style.display = DisplayStyle.None; }
        public void Toast(string t, Texture pic = null) { if (string.IsNullOrEmpty(t)) return; Say(toast, t, El.White, 19); toast[0].style.Row(); if (pic != null) toast[0].Insert(0, El.Pic(pic, 52, 52, s => { s.marginTop = s.marginBottom = -10; s.marginRight = 10; })); toastEnd = Time.unscaledTime + 2.6f + t.Length * .07f; }
        public void Caption(string t) { if (string.IsNullOrEmpty(t) || !Captions) return; Say(caption, $"［{t}］", El.White, 18); captionEnd = Time.unscaledTime + 3.4f + t.Length * .08f; }
        public void Hud(string where, string aim, string money) { place.text = where; goal.text = aim ?? ""; goal.parent.style.display = string.IsNullOrEmpty(aim) ? DisplayStyle.None : DisplayStyle.Flex; purse.text = money; }
        public void Refresh() { Prompt(promptText); }
        public async Task Fade(bool on) { float a = fade.resolvedStyle.opacity, b = on ? 1 : 0; for (float t = 0; t < 1; t += Time.unscaledDeltaTime / (Still ? .06f : .28f)) { fade.style.opacity = Mathf.Lerp(a, b, t); await Awaitable.NextFrameAsync(); } fade.style.opacity = b; }

        // --- 重なり ---
        public Layer Open(VisualElement el, Action back = null, string name = "") { var l = new Layer {El = el, Back = back, Name = name}; stack.Add(l); layers.Add(el); hud.style.display = DisplayStyle.None; prompt.style.display = DisplayStyle.None; return l; }
        public void Close(Layer l) { if (!stack.Remove(l)) return; l.El.RemoveFromHierarchy(); l.Closed?.Invoke(); if (!Modal) { hud.style.display = DisplayStyle.Flex; Prompt(promptText); } }
        public void FocusOn(Btn b) { var l = Top; if (l == null || b == null) return; if (l.Focus != b) l.Focus?.Look(false); l.Focus = b; b.Look(true); for (var p = b.parent; p != null; p = p.parent) if (p is ScrollView v) { v.ScrollTo(b); break; } }
        public void Tick(float dt)
        {
            if (toastEnd > 0 && Time.unscaledTime > toastEnd) { toastEnd = 0; toast.style.display = DisplayStyle.None; } if (captionEnd > 0 && Time.unscaledTime > captionEnd) { captionEnd = 0; caption.style.display = DisplayStyle.None; }
            var l = Top; if (l == null) return; if (l.Focus == null || l.Focus.panel == null || l.Focus.resolvedStyle.display == DisplayStyle.None) { var i = l.Items(); if (i.Count > 0) { l.Focus = null; FocusOn(i[0]); } } l.OnAxis?.Invoke(input.Axes, dt); if (Top == l) l.OnTick?.Invoke();
        }
        public void Handle(string a, bool repeat)
        {
            var l = Top; if (l == null) return; if (l.OnAction != null && l.OnAction(a, repeat)) return;
            if (a == "back") { if (!repeat) l.Back?.Invoke(); return; } if (a == "interact") { if (!repeat) l.Focus?.Click?.Invoke(); return; }
            var d = a == "up" ? new Vector2(0, -1) : a == "down" ? new Vector2(0, 1) : a == "left" ? new Vector2(-1, 0) : a == "right" ? new Vector2(1, 0) : Vector2.zero; if (d == Vector2.zero || l.Focus == null) return;
            var from = l.Focus.worldBound; Btn best = null; float bs = 1e9f;
            foreach (var b in l.Items()) { if (b == l.Focus) continue; var r = b.worldBound; Vector2 v = r.center - from.center; float go = Vector2.Dot(v, d); if (go < 3) continue; float gap = d.x != 0 ? Mathf.Max(0, Mathf.Max(r.yMin - from.yMax, from.yMin - r.yMax)) : Mathf.Max(0, Mathf.Max(r.xMin - from.xMax, from.xMin - r.xMax)); float side = Mathf.Abs(Vector2.Dot(v, new Vector2(d.y, d.x))), score = go + gap * 4 + side * .35f; if (score < bs) { bs = score; best = b; } }
            if (best != null) { FocusOn(best); Sfx("ui.move"); }
        }
        public VisualElement Guide(params (string key, string text)[] items) { var g = El.Box(s => { s.Row(); s.justifyContent = Justify.Center; s.Pad(8); }); foreach (var (k, t) in items) g.Add(El.Text($"［{input.Label(k)}］{t}", 16, El.White, false, s => s.Gap(0, 12))); return g; }

        // --- 会話 ---
        public async Task<string> Dialogue(string name, IEnumerable<string> lines, params (string id, string label)[] choices) => (await Talk(name, lines, false, choices)).answer;
        public Task<(string answer, bool closed)> Talk(string name, IEnumerable<string> lines, bool quit, params (string id, string label)[] choices)
        {
            var done = new TaskCompletionSource<(string, bool)>(); var list = lines.Where(x => !string.IsNullOrEmpty(x)).ToList(); int i = -1; float shown = 0, ready = 0; int put = -1; string answer = null; bool left = false, asked = false;
            var text = El.Text("", 25, null, false, s => s.minHeight = 76); var opts = El.Box(s => { s.position = Position.Absolute; s.right = 0; s.bottom = 196; s.width = 330; });
            var el = El.Box(s => { s.Full(); s.alignItems = Align.Center; s.justifyContent = Justify.FlexEnd; s.paddingBottom = 20; }, El.Box(s => s.width = 960, opts, name == null ? null : El.Box(s => { s.alignSelf = Align.FlexStart; s.backgroundColor = El.Green; s.Round(18); s.Pad(6, 22); s.marginLeft = 34; s.marginBottom = 4; }, El.Text(name, 19, El.White)), El.Box(s => { s.backgroundColor = El.Paper; s.Round(26); s.Border(3, El.Gold); s.Pad(30, 48); s.minHeight = 150; }, text)));
            Layer l = null; void Next() { if (i >= list.Count - 1) { if (choices.Length == 0) Close(l); return; } i++; shown = Still ? 999 : 0; text.text = ""; put = -1; }
            l = Open(el, () => { if (quit) { left = true; Close(l); } else if (i >= 0 && i < list.Count && shown < list[i].Length) shown = 999; else if (i < list.Count - 1) Next(); else Close(l); }, "say"); l.Closed = () => done.TrySetResult((answer, left));
            l.OnTick = () => { if (i < 0 || i >= list.Count) return; string s = list[i]; if (shown < s.Length) shown += Time.unscaledDeltaTime * 30; int n = Mathf.Min(s.Length, (int)shown); if (n > 0 && n < s.Length && char.IsHighSurrogate(s[n - 1])) n++; if (put != n) { put = n; text.text = El.Line(s.Substring(0, n)); }
                if (n >= s.Length && i == list.Count - 1 && choices.Length > 0 && !asked) Ask(); };
            void Ask() { asked = true; ready = Time.unscaledTime + .22f; foreach (var c in choices) opts.Add(new Btn(c.label, () => { answer = c.id; Sfx("ui.tap"); Close(l); })); }
            l.OnAction = (a, r) => { if (asked) return a == "interact" && Time.unscaledTime < ready; if (a == "interact" || a == "compare") { if (!r) { if (i >= 0 && shown < list[i].Length) shown = 999; else { Next(); Sfx("ui.tap"); } } return true; } return a != "back"; };
            if (list.Count > 0) Next(); else if (choices.Length > 0) Ask(); else Close(l); return done.Task;
        }

        // --- 一覧と読みもの。店、工房、手帳、計画などが、みんなこの形を使う ---
        public sealed class Row { public string Id, Title, Sub, Tag; public Texture Pic; public Func<ListApi, IEnumerable<VisualElement>> Detail; public Action<ListApi> Act; }
        public sealed class Tab { public string Name, Empty = "まだ、ありません"; public Func<List<Row>> Rows; }
        public sealed class ListApi { public Action Refresh, Close; public Action<string> Say; }
        public Task List(string title, string note, string first, Action<ListApi, string> extra, params Tab[] tabs)
        {
            var done = new TaskCompletionSource<bool>(); int tab = 0; string sel = first; List<Row> rows = null; var left = El.Scroll(); left.style.width = 430; left.style.flexShrink = 0; left.style.Pad(12); left.style.backgroundColor = El.Paper2; var right = El.Scroll(); right.style.flexGrow = 1; right.style.Pad(22, 28); var bar = El.Box(s => { s.Row(); s.flexWrap = Wrap.Wrap; }); var say = El.Text("", 17, El.Wine, true, s => s.minHeight = 24);
            var el = El.Box(s => { s.Full(); s.backgroundColor = El.Green; s.Pad(14, 26); }, El.Box(s => { s.Row(); s.justifyContent = Justify.SpaceBetween; s.marginBottom = 8; }, El.Text(title, 27, El.White, true), El.Text(note, 17, El.White)), bar, El.Box(s => { s.flexGrow = 1; s.flexBasis = 0; s.Row(Align.Stretch); s.backgroundColor = El.Paper; s.Round(14); s.Border(3, El.Gold); s.overflow = Overflow.Hidden; }, left, right), El.Box(s => s.Pad(4, 10), say), Guide(("dpad", "えらぶ"), ("interact", "決める"), ("tabs", "頁"), ("stick", "文を送る"), ("back", "もどる")));
            say.style.color = El.White; Layer l = null; var api = new ListApi(); l = Open(el, () => { if (l.Focus != null && right.Contains(l.Focus)) FocusOn(left.Query<Btn>().ToList().FirstOrDefault(b => (string)b.userData == sel)); else Close(l); }, "list:" + title); l.Closed = () => done.TrySetResult(true);
            void Show(string id) { sel = id; right.Clear(); right.scrollOffset = Vector2.zero; var r = rows.FirstOrDefault(x => x.Id == id); if (r?.Detail != null) foreach (var e in r.Detail(api)) if (e != null) right.Add(e); if (r?.Act != null) right.Add(new Btn("決める", () => r.Act(api), true)); }
            void Fill() { rows = tabs[tab].Rows(); bar.Clear(); if (tabs.Length > 1) for (int i = 0; i < tabs.Length; i++) bar.Add(El.Box(s => { s.Pad(6, 16); s.marginRight = 6; s.borderTopLeftRadius = s.borderTopRightRadius = 12; s.backgroundColor = i == tab ? El.Paper : El.C("#2f5f4d"); }, El.Text(tabs[i].Name, 17, i == tab ? El.Ink : El.White)));
                left.Clear(); right.Clear(); if (rows.Count == 0) { right.Add(El.Text(tabs[tab].Empty, 21, El.Soft)); l.Focus = null; return; } if (rows.All(r => r.Id != sel)) sel = rows[0].Id;
                Btn now = null; foreach (var r in rows) { var b = new Btn(null, () => { Sfx("ui.tap"); var go = right.Query<Btn>().First(); if (go != null) FocusOn(go); }) {Name = r.Title, userData = r.Id}; b.style.Row(); b.style.justifyContent = Justify.FlexStart; b.style.Round(10); if (r.Pic != null) b.Add(El.Pic(r.Pic, 62, 50, s => s.marginRight = 12)); b.Add(El.Box(s => { s.flexShrink = 1; s.flexGrow = 1; }, El.Text(r.Title, 18, null, true), string.IsNullOrEmpty(r.Sub) ? null : El.Text(r.Sub, 15, El.Soft))); if (!string.IsNullOrEmpty(r.Tag)) b.Add(El.Text(r.Tag, 14, El.Green, true, s => s.marginLeft = 8)); b.Focused = () => { if (sel != r.Id) Show(r.Id); }; left.Add(b); if (r.Id == sel) now = b; }
                Show(sel); l.Focus = null; FocusOn(now); }
            api.Refresh = Fill; api.Close = () => Close(l); api.Say = t => { say.text = El.Line(t); };
            l.OnAction = (a, r) => { if (a == "tabPrev" || a == "tabNext") { int d = a == "tabNext" ? 1 : -1; if (tabs.Length > 1) { tab = (tab + d + tabs.Length) % tabs.Length; sel = null; say.text = ""; Sfx("ui.page"); Fill(); } else extra?.Invoke(api, a); return true; } if (a == "compare" && extra != null) { extra(api, a); return true; } return a == "notebook" || a == "menu" || a == "compare"; };
            l.OnAxis = (x, dt) => { if (Mathf.Abs(x.ry) > .1f) right.scrollOffset += new Vector2(0, x.ry * 900 * dt); }; Fill(); return done.Task;
        }
        public Task Card(string small, string big, IEnumerable<string> lines)
        {
            var done = new TaskCompletionSource<bool>(); Layer l = null; var box = El.Box(s => { s.width = 820; s.backgroundColor = El.Paper; s.Round(22); s.Border(4, El.Gold); s.Pad(44, 60); s.alignItems = Align.Center; }, El.Text(small, 21, El.Soft), El.Text(big, 42, El.Wine, true, s => s.Gap(14)));
            foreach (var t in lines) box.Add(El.Text(t, 22, null, false, s => { s.Gap(5); s.unityTextAlign = TextAnchor.MiddleCenter; })); box.Add(new Btn("つづける", () => Close(l), true)); l = Open(El.Box(s => { s.Full(); s.alignItems = Align.Center; s.justifyContent = Justify.Center; s.backgroundColor = new Color(.1f, .08f, .07f, .7f); }, box), () => Close(l), "card"); l.Closed = () => done.TrySetResult(true); return done.Task;
        }
    }
}
