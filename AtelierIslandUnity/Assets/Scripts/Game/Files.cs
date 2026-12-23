// 台帳、絵、曲の置き場所。エディターではブラウザ版のフォルダを直に読み、書き出した後は StreamingAssets/game を読む。
using System.Collections.Generic; using System.IO; using UnityEngine; using Atelier.Core;
namespace Atelier.Play
{
    public static class Files
    {
        public static string Root => Application.isEditor ? Path.Combine(Application.dataPath, "../../AtelierIsland") : Path.Combine(Application.streamingAssetsPath, "game");
        public static Json Read(string p) => Json.Parse(File.ReadAllText(Path.Combine(Root, p)));
        static readonly Dictionary<string, Texture2D> pics = new Dictionary<string, Texture2D>(); static readonly LinkedList<string> order = new LinkedList<string>();
        public static Texture2D Pic(string p)
        {
            p = p.TrimStart('.', '/'); if (pics.TryGetValue(p, out var t) && t != null) { order.Remove(p); order.AddLast(p); return t; } var f = Path.Combine(Root, p); if (!File.Exists(f)) return null;
            t = new Texture2D(2, 2, TextureFormat.RGB24, true) {anisoLevel = 8}; t.LoadImage(File.ReadAllBytes(f), false); t.wrapMode = TextureWrapMode.Clamp; pics[p] = t; order.AddLast(p); while (order.Count > 90) { var old = order.First.Value; order.RemoveFirst(); if (pics.TryGetValue(old, out var o)) Object.Destroy(o); pics.Remove(old); } return t;
        }
        public static Json LoadData()
        {
            var d = Json.O(); d["artworks"] = Read("data/artworks.json")["artworks"]; d["variants"] = Read("data/variants.json")["variants"]; foreach (var n in new[] {"voices", "story", "items", "talk", "island", "tastes", "reactions", "soundtrack", "signs", "news"}) d[n] = Read($"data/{n}.json"); d["cues"] = Read("data/cues.json")["cues"]; return d;
        }
    }
    /// 保存。書きかけで止まっても前の記録が残るように、別名で書いてから入れかえる
    public sealed class DiskStorage : ISaveStorage
    {
        readonly string dir; public DiskStorage(string d) { dir = d; Directory.CreateDirectory(d); }
        string At(string k) => Path.Combine(dir, k + ".json");
        public string GetItem(string k) => File.Exists(At(k)) ? File.ReadAllText(At(k)) : null;
        public void SetItem(string k, string v) { var t = At(k) + ".new"; File.WriteAllText(t, v); if (File.Exists(At(k))) File.Replace(t, At(k), null); else File.Move(t, At(k)); }
        public void RemoveItem(string k) { if (File.Exists(At(k))) File.Delete(At(k)); }
    }
}
