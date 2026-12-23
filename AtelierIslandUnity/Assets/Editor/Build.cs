// 場面と設定を作り、Mac用のアプリを書き出す。台帳・絵・曲は、書き出した後のアプリの中へブラウザ版から写す。
using System.IO; using UnityEditor; using UnityEditor.Build.Reporting; using UnityEditor.SceneManagement; using UnityEngine; using UnityEngine.UIElements;
public static class Build
{
    const string Scene = "Assets/Scenes/Island.unity", Panel = "Assets/Resources/Panel.asset", Theme = "Assets/Resources/Theme.tss";
    public static void Setup()
    {
        Directory.CreateDirectory("Assets/Scenes"); Directory.CreateDirectory("Assets/Resources"); if (!File.Exists(Theme)) { File.WriteAllText(Theme, "@import url(\"unity-theme://default\");\n"); AssetDatabase.ImportAsset(Theme); }
        var p = AssetDatabase.LoadAssetAtPath<PanelSettings>(Panel); if (p == null) { p = ScriptableObject.CreateInstance<PanelSettings>(); AssetDatabase.CreateAsset(p, Panel); } p.themeStyleSheet = AssetDatabase.LoadAssetAtPath<ThemeStyleSheet>(Theme); p.scaleMode = PanelScaleMode.ScaleWithScreenSize; p.referenceResolution = new Vector2Int(1440, 810); p.match = .5f; EditorUtility.SetDirty(p);
        var s = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single); var c = new GameObject("Main Camera", typeof(Camera), typeof(AudioListener)) {tag = "MainCamera"}; EditorSceneManager.SaveScene(s, Scene); EditorBuildSettings.scenes = new[] {new EditorBuildSettingsScene(Scene, true)};
        PlayerSettings.productName = "AtelierIsland"; PlayerSettings.companyName = "Atelier"; PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.Standalone, "island.atelier.game"); PlayerSettings.colorSpace = ColorSpace.Gamma; PlayerSettings.defaultScreenWidth = 1440; PlayerSettings.defaultScreenHeight = 810; PlayerSettings.fullScreenMode = FullScreenMode.Windowed; PlayerSettings.resizableWindow = true; PlayerSettings.runInBackground = true; QualitySettings.antiAliasing = 4;
        var so = new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset")[0]); so.FindProperty("activeInputHandler").intValue = 1; so.ApplyModifiedProperties(); AssetDatabase.SaveAssets();
    }
    public static void Mac()
    {
        Setup(); const string app = "Build/AtelierIsland.app"; var r = BuildPipeline.BuildPlayer(new[] {Scene}, app, BuildTarget.StandaloneOSX, BuildOptions.None); if (r.summary.result != BuildResult.Succeeded) { Debug.LogError("書き出し失敗"); EditorApplication.Exit(1); return; }
        string from = Path.GetFullPath("../AtelierIsland"), to = app + "/Contents/Resources/Data/StreamingAssets/game"; foreach (var d in new[] {"data", "assets"}) Copy(Path.Combine(from, d), Path.Combine(to, d)); Debug.Log("書き出し完了 " + app);
    }
    static void Copy(string a, string b) { Directory.CreateDirectory(b); foreach (var f in Directory.GetFiles(a)) File.Copy(f, Path.Combine(b, Path.GetFileName(f)), true); foreach (var d in Directory.GetDirectories(a)) if (Path.GetFileName(d) is not ("parts" or "hard")) Copy(d, Path.Combine(b, Path.GetFileName(d))); }
}
