// 開発専用: 島の見た目を、窓を開かずに写して元の画面と比べる。
//   Unity -batchmode -quit -projectPath AtelierIslandUnity -executeMethod WorldShots.Run -world-in <verify.mjs の出力先> -world-out <写真の出力先> [-world-only 名前,名前]
using System; using System.Collections.Generic; using System.IO; using System.Linq; using UnityEditor; using UnityEditor.SceneManagement; using UnityEngine; using Atelier.Core; using Atelier.Play; using Atelier.World;
public static class WorldShots
{
    static string Arg(string n) { var a = Environment.GetCommandLineArgs(); int i = Array.IndexOf(a, n); return i >= 0 && i + 1 < a.Length ? a[i + 1] : null; }
    static Vector3 At(Json a) => GameSpace.ToUnity(a[0].N, a[1].N, a[2].N);
    static double Or(Json a, double or) => double.IsNaN(a.N) ? or : a.N;
    public static void Run()
    {
        try
        {
            foreach (var n in new[] {"Felt", "FeltInstanced", "Ground", "Water", "Cast", "Print", "View", "Fx", "Weather", "Text"}) { var s = Resources.Load<Shader>("Atelier/" + n); if (s == null) { Debug.LogError("シェーダーがない " + n); continue; } foreach (var m in ShaderUtil.GetShaderMessages(s)) Debug.Log("SHADER " + n + " " + m.severity + " " + m.message + " " + m.file + ":" + m.line); }
            if (Arg("-world-linear") != null) PlayerSettings.colorSpace = ColorSpace.Linear; string from = Arg("-world-in"), to = Arg("-world-out"), only = Arg("-world-only"); if (from == null || to == null) return; Directory.CreateDirectory(to); EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var states = Json.Parse(File.ReadAllText(Path.Combine(from, "states.json"))); var host = new GameObject("確かめ"); var w = new IslandWorld(host); var cam = new GameObject("写す", typeof(Camera)).GetComponent<Camera>(); cam.nearClipPlane = .1f; cam.farClipPlane = 600; var rt = new RenderTexture(1280, 720, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB) {antiAliasing = 4}; cam.targetTexture = rt; cam.aspect = 1280f / 720; Debug.Log("SHOT 色空間 " + QualitySettings.activeColorSpace + " " + SystemInfo.graphicsDeviceType);
            foreach (string name in Directory.GetFiles(from, "*-a.png").Select(f => Path.GetFileName(f).Replace("-a.png", "")).OrderBy(n => n))
            {
                var st = states[name]; if (st.Empty || only != null && !only.Split(',').Contains(name)) continue; var o = st["shot"]; string area = o["area"].S; var watch = System.Diagnostics.Stopwatch.StartNew();
                w.SetUnlocks(o["unlocks"].Empty && o["lv"].N != 0 ? Json.Parse(File.ReadAllText(Path.Combine(WorldAssets.Dir, "outdoor.json")))["unlocks"].Rows.Select(u => u.S) : o["unlocks"].Rows.Select(u => u.S)); w.SetMuseumLevel((int)Or(o["lv"], 3)); w.SetFestival(o["fest"].B); w.SetTime(st["hour"].N); w.SetWeather(st["weather"].S); w.SetArea(area);
                w.SetDecor(o["decor"]); w.SetFurniture(o["furniture"]); var art = o["exhibit"]["art"]; if (!o["exhibit"].Empty) w.SetExhibit(area, o["exhibit"]["ex"], id => new Art {File = Path.Combine(Path.GetFullPath("../AtelierIsland"), art[id]["file"].S), Title = art[id]["title"].S, Artist = art[id]["artist"].S, W = (float)art[id]["widthCm"].N, H = (float)art[id]["heightCm"].N}); else if (area is "gallery" or "museum") w.SetExhibit(area, Json.Null, null);
                foreach (var id in new[] {"player", "perne", "sepio", "ryumi", "mimosa", "grano", "nocta", "polka", "fuki", "loupe", "marino", "coco", "oribe"}) if (o["cast"].Length > 0 || host.transform.Find("世界/cast:" + id) != null) { var a = w.Person(id); var p = o["cast"].Rows.FirstOrDefault(q => q["id"].S == id); if (p != null) { a.Motion(p["motion"].S ?? "idle"); a.Speed(Or(p["speed"], 0)); } a.Set(area, p == null ? 0 : p["x"].N, p == null ? 0 : p["z"].N, p == null ? 0 : p["heading"].N, p != null); }
                cam.transform.position = At(o["pos"]); cam.transform.LookAt(At(o["look"])); cam.fieldOfView = (float)Or(o["fov"], 32); var focus = At(o["focus"]); for (int i = 0; i < 110; i++) w.Tick(.1f, focus, cam, false); w.Jump(Or(st["felt"]["uTime"], 1)); w.Tick(0, focus, cam, false); foreach (var p in o["cast"].Rows) if (p["motion"].S == null) w.Person(p["id"].S).Freeze("idle", 20);
                cam.Render(); RenderTexture.active = rt; var t = new Texture2D(1280, 720, TextureFormat.RGB24, false); t.ReadPixels(new Rect(0, 0, 1280, 720), 0, 0); t.Apply(); RenderTexture.active = null; File.WriteAllBytes(Path.Combine(to, name + "-u.png"), t.EncodeToPNG());
                var b = new Texture2D(2, 2); b.LoadImage(File.ReadAllBytes(Path.Combine(from, name + "-a.png"))); var A = b.GetPixels32(); var B = t.GetPixels32(); double sum = 0; var pair = new Texture2D(1280, 360, TextureFormat.RGB24, false); var P = new Color32[1280 * 360]; for (int y = 0; y < 360; y++) for (int x = 0; x < 640; x++) for (int s = 0; s < 2; s++) { var S = s == 0 ? A : B; int i = y * 2 * 1280 + x * 2; int M(int c) => c / 4; P[y * 1280 + x + s * 640] = new Color32((byte)M(S[i].r + S[i + 1].r + S[i + 1280].r + S[i + 1281].r), (byte)M(S[i].g + S[i + 1].g + S[i + 1280].g + S[i + 1281].g), (byte)M(S[i].b + S[i + 1].b + S[i + 1280].b + S[i + 1281].b), 255); }
                for (int y = 0; y < 360; y++) for (int x = 0; x < 640; x++) { var c = P[y * 1280 + x]; var d = P[y * 1280 + x + 640]; sum += Math.Abs(c.r - d.r) + Math.Abs(c.g - d.g) + Math.Abs(c.b - d.b); } pair.SetPixels32(P); File.WriteAllBytes(Path.Combine(to, name + "-au.png"), pair.EncodeToPNG()); Debug.Log($"SHOT {name} 平均の差 {sum / (640 * 360 * 3):F2} /255  {watch.ElapsedMilliseconds}ms"); UnityEngine.Object.DestroyImmediate(t); UnityEngine.Object.DestroyImmediate(b); UnityEngine.Object.DestroyImmediate(pair);
            }
            UnityEngine.Object.DestroyImmediate(host);
        }
        catch (Exception e) { Debug.LogException(e); if (Application.isBatchMode) EditorApplication.Exit(1); }
    }
}
