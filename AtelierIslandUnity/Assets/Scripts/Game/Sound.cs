// 曲と効果音。曲の選びかたは src/audio/select.js と同じ順。二つの口を入れかえながら、なめらかに移る。
using System; using System.Collections.Generic; using System.IO; using System.Linq; using UnityEngine; using UnityEngine.Networking; using Atelier.Core;
namespace Atelier.Play
{
    public sealed class Sound
    {
        readonly AudioSource[] mouth = new AudioSource[2]; readonly AudioSource sfx, rain; readonly Json cues; readonly float[] goal = new float[2]; readonly double[] from = new double[2], to = new double[2]; int now; string playing = ""; int ticket;
        public bool EffectsOn = true, StepsOn = true; readonly Dictionary<string, List<AudioClip>> steps = new Dictionary<string, List<AudioClip>>(); int foot; public float Music = .8f, Effects = .8f, Ambience = .6f; public string Playing => playing; readonly Dictionary<string, AudioClip> made = new Dictionary<string, AudioClip>();
        public Sound(GameObject host, Json cues) { this.cues = cues; for (int i = 0; i < 2; i++) { mouth[i] = host.AddComponent<AudioSource>(); mouth[i].playOnAwake = false; } sfx = host.AddComponent<AudioSource>(); rain = host.AddComponent<AudioSource>(); rain.loop = true; rain.clip = Noise(); rain.volume = 0; rain.Play(); LoadSteps(); }
        /// 足音は、ブラウザ版の合成音を書き出したもの（assets/sfx）
        async void LoadSteps()
        {
            foreach (var f in Directory.GetFiles(Path.Combine(Files.Root, "assets/sfx"), "step-*.wav").OrderBy(x => x)) { using var q = UnityWebRequestMultimedia.GetAudioClip("file://" + Uri.EscapeDataString(f).Replace("%2F", "/"), AudioType.WAV); var op = q.SendWebRequest(); while (!op.isDone) await Awaitable.NextFrameAsync(); if (q.result != UnityWebRequest.Result.Success) { Debug.LogWarning("足音を読めない: " + q.error); continue; } var k = Path.GetFileName(f).Split('-')[1]; if (!steps.ContainsKey(k)) steps[k] = new List<AudioClip>(); steps[k].Add(DownloadHandlerAudioClip.GetContent(q)); }
        }
        public int StepSounds => steps.Values.Sum(l => l.Count);
        public void Step(string surface) { if (StepsOn) Foot(surface); }
        void Foot(string surface) { if (steps.TryGetValue(surface, out var l) || steps.TryGetValue("grass", out l)) sfx.PlayOneShot(l[foot++ % l.Count], Effects); }
        Json Can(string id) { if (string.IsNullOrEmpty(id)) return Json.Null; var c = cues.Find(id); return c.Empty ? Json.Null : c["path"].S != null ? c : Can(c["sourceCueId"].S); }
        Json Hourly(int h, string w) { var c = cues.First(x => x["conditions"]["hour"].N == h && x["conditions"]["weather"].S == w); return c.Empty ? Json.Null : Can(c["id"].S); }
        /// 場面ごとの曲の候補から一つ選ぶ。ブラウザ版 src/audio/soundtrack.js と同じ
        public static string Pick(Json track, string scene, int turn) { var l = track["pools"][scene]; return l.Length > 0 ? l[(turn % l.Length + l.Length) % l.Length].S : scene; }
        public static int Turn(Json track, string dayKey, int hour, int minute) { int each = (int)track["minutes"].N, day = (int)(DateTime.ParseExact(dayKey, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture) - new DateTime(1970, 1, 1)).TotalDays; return day * (1 + 1440 / each) + (hour * 60 + minute) / each; }
        public Json Select(int hour, string weather, string area, bool viewing, string exhibit, string special, string live)
        {
            foreach (var id in new[] {special, live, viewing ? "viewing" : null, exhibit, area == "gallery" || area == "museum" || area == "abroad" ? "gallery" : null}) { var c = Can(id); if (!c.Empty) return c; }
            if (weather != "clear") { var w = Hourly(hour, weather); if (!w.Empty) return w; } var clear = Hourly(hour, "clear"); for (int d = 1; clear.Empty && d < 12; d++) clear = Hourly((hour + 24 - d) % 24, "clear"); return clear;
        }
        public async void Play(Json cue)
        {
            var id = cue["id"].S ?? ""; if (id == playing) return; playing = id; int mine = ++ticket; if (id == "") { goal[now] = 0; return; }
            var takes = new[] {cue}.Concat(cue["alternates"].Rows.Where(a => a["path"].S != null)).ToArray(); cue = takes[DateTime.Now.DayOfYear % takes.Length]; // 録音が二つある場面は日替わり
            var path = Path.Combine(Files.Root, cue["path"].S); using var q = UnityWebRequestMultimedia.GetAudioClip("file://" + Uri.EscapeDataString(path).Replace("%2F", "/"), AudioType.MPEG); ((DownloadHandlerAudioClip)q.downloadHandler).streamAudio = true;
            var op = q.SendWebRequest(); while (!op.isDone) await Awaitable.NextFrameAsync(); if (mine != ticket) return; if (q.result != UnityWebRequest.Result.Success) { Debug.LogWarning("曲を読めない: " + q.error); return; }
            int n = 1 - now; goal[now] = 0; now = n; var old = mouth[n].clip; mouth[n].Stop(); mouth[n].clip = DownloadHandlerAudioClip.GetContent(q); if (old != null) UnityEngine.Object.Destroy(old); mouth[n].volume = 0; mouth[n].loop = true; from[n] = cue["loopStart"].N; to[n] = cue["loopEnd"].N; goal[n] = Mathf.Pow(10, (float)(cue["gain"].IsNumber ? cue["gain"].N : -6) / 20); mouth[n].Play();
        }
        public void Tick(float dt, bool raining) { for (int i = 0; i < 2; i++) { var m = mouth[i]; m.volume = Mathf.MoveTowards(m.volume, goal[i] * Music, dt * .4f); if (m.isPlaying && m.volume <= 0 && goal[i] == 0) m.Stop(); if (m.isPlaying && to[i] > 1 && m.time > to[i]) m.time = (float)from[i]; } rain.volume = Mathf.MoveTowards(rain.volume, raining ? .12f * Ambience : 0, dt * .1f); }
        static AudioClip Noise() { int n = 44100 * 2; var d = new float[n]; var r = new System.Random(4); float low = 0; for (int i = 0; i < n; i++) { low += ((float)r.NextDouble() * 2 - 1 - low) * .25f; d[i] = low; } for (int i = 0; i < 2000; i++) d[i] = Mathf.Lerp(d[n - 2000 + i], d[i], i / 2000f); var c = AudioClip.Create("rain", n, 1, 44100, false); c.SetData(d, 0); return c; }
        static readonly Dictionary<string, (float decay, float noise, int[] keys)> Notes = new Dictionary<string, (float, float, int[])> {{"frame.open", (.35f, 0, new[] {50, 57})}, {"frame.latch", (.12f, .5f, new[] {45})}, {"brush", (.25f, .9f, new[] {72})}, {"ui.tap", (.06f, .2f, new[] {75})}, {"ui.move", (.04f, .1f, new[] {70})}, {"ui.page", (.18f, .9f, new[] {60})}, {"paper", (.2f, .9f, new[] {64})}, {"coin", (.4f, 0, new[] {88, 93})}, {"bell", (1.4f, 0, new[] {76, 83, 88})}, {"stamp", (.15f, .4f, new[] {48, 60})}, {"step.stone", (.05f, .8f, new[] {55})}, {"step.wood", (.06f, .6f, new[] {48})}, {"step.grass", (.07f, 1f, new[] {60})}, {"step.sand", (.08f, 1f, new[] {52})}, {"step.marble", (.05f, .5f, new[] {67})}};
        public void Sfx(string n)
        {
            if (!EffectsOn) return; if (n.StartsWith("step.")) { Foot(n.Substring(5)); return; } if (!Notes.TryGetValue(n, out var v)) return; if (!made.TryGetValue(n, out var c)) { int len = (int)(44100 * (v.decay * 3 + .09f * v.keys.Length)); var d = new float[len]; var r = new System.Random(n.Length); for (int k = 0; k < v.keys.Length; k++) { float f = 440 * Mathf.Pow(2, (v.keys[k] - 69) / 12f), low = 0; for (int i = (int)(k * .084f * 44100); i < len; i++) { float t = i / 44100f - k * .084f, e = Mathf.Exp(-t / v.decay * 2.2f) * Mathf.Min(1, t * 300); low += ((float)r.NextDouble() * 2 - 1 - low) * .35f; d[i] += e * .3f * ((1 - v.noise) * (Mathf.Sin(t * f * 6.283f) + .3f * Mathf.Sin(t * f * 12.566f)) + v.noise * low * 1.6f); } } c = AudioClip.Create(n, len, 1, 44100, false); c.SetData(d, 0); made[n] = c; }
            sfx.PlayOneShot(c, Effects);
        }
    }
}
