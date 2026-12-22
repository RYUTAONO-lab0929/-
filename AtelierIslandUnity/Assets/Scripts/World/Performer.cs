// 人物。書き出した骨の動きを、なめらかに混ぜて流す。まばたきと、相手を見る首の動きはここで足す。
using System; using System.Collections.Generic; using System.Linq; using UnityEngine; using Atelier.Core; using Atelier.Play; using static Atelier.World.GameSpace;
namespace Atelier.World
{
    public sealed class Performer : IActor
    {
        sealed class Clip { public string Name; public int Frames, Fps; public bool Phase; public float Speed, Freq, Blush; public Track[] Tracks; }
        struct Track { public int Bone, Kind, Frames; public float[] V; }
        sealed class Layer { public string Motion, Mood; public float W, T; }
        struct Pose { public Vector3 P, S; public Quaternion Q; }
        readonly GameObject root; readonly Transform[] bones; readonly Pose[] rest, shut, open; readonly bool[] lids; readonly Dictionary<string, Clip> clips = new Dictionary<string, Clip>(); readonly Clip[] walks; readonly List<Layer> layers = new List<Layer>(); readonly Material body, fur; readonly int chest, head, arc; readonly float seatY, headY; readonly Vector3[] p, s; readonly Vector4[] q; readonly System.Random dice;
        string motion = "idle", mood = "neutral", area = "away"; float speed, phase, blinkAt = 1.4f, blink, yaw, pitch, wantYaw, wantPitch, blush; double seat = double.NaN, sitW; V3 at, look; bool looking; double heading; public readonly Caster Shadow; public bool Visible => root.activeSelf; public Transform Root => root.transform; public Func<string, double, double, double> Height; public string Area => area; bool want;
        static Vector3 P3(Json j) => new Vector3((float)j[0].N, (float)j[1].N, (float)j[2].N); static Pose Read(Json j) => new Pose {P = P3(j), Q = new Quaternion((float)j[3].N, (float)j[4].N, (float)j[5].N, (float)j[6].N), S = new Vector3((float)j[7].N, (float)j[8].N, (float)j[9].N)};
        public Performer(WorldAssets a, string id, Transform parent, int layer)
        {
            var k = a.Load("cast-" + id); var j = k.J; root = new GameObject("cast:" + id); root.transform.SetParent(parent, false); root.layer = layer; dice = new System.Random(id.GetHashCode() & 0xffff); int n = j["bones"].Length; bones = new Transform[n]; rest = new Pose[n]; shut = new Pose[n]; open = new Pose[n]; lids = new bool[n]; p = new Vector3[n]; s = new Vector3[n]; q = new Vector4[n]; var world = new Vector3[n]; var bind = new Matrix4x4[n]; chest = head = arc = -1;
            for (int i = 0; i < n; i++) { var b = j["bones"][i]; int up = (int)b["parent"].N; string name = b["name"].S; bones[i] = new GameObject(name).transform; bones[i].SetParent(up < 0 ? root.transform : bones[up], false); rest[i] = new Pose {P = P3(b["pos"]), Q = Quaternion.identity, S = Vector3.one}; world[i] = rest[i].P + (up < 0 ? Vector3.zero : world[up]); bones[i].localPosition = GameSpace.ToUnity(rest[i].P); bind[i] = Matrix4x4.Translate(-GameSpace.ToUnity(world[i])); if (name == "chest") chest = i; if (name == "head") head = i; if (b["blink"].Length > 0) { lids[i] = true; shut[i] = Read(b["blink"]); open[i] = Read(b["open"]); } }
            seatY = (float)j["seatHeight"].N; headY = head >= 0 ? world[head].y + .18f : 1; foreach (var c in j["clips"].Rows) clips[c["name"].S] = ReadClip(k, c); walks = clips.Values.Where(c => c.Phase).OrderBy(c => c.Speed).ToArray();
            var u = j["uniforms"]; Material M(float shell) { var m = new Material(WorldAssets.Sh("Cast")); m.SetTexture("_Fibre", a.Tex(a.TexId("fibre"))); m.SetTexture("_Decal", a.Tex((int)j["tex"].N)); void C(string to, string from) { var c = u[from]; m.SetVector(to, new Vector4((float)c[0].N, (float)c[1].N, (float)c[2].N, c.Length > 3 ? (float)c[3].N : 1)); } C("_Tint", "uTint"); C("_Cheek", "uCheek"); C("_CheekCol", "uCheekCol"); C("_MosA", "uMosA"); C("_MosB", "uMosB"); m.SetVector("_Look", new Vector4(0, (float)u["uFine"].N, shell, 0)); m.SetVector("_VCol", new Vector4(1, 1, 0, 0)); m.renderQueue = shell > 0 ? 2001 : 2000; return m; }
            body = M(0); var skin = Skin(k, (int)j["body"].N, 1, body, bind); if (j["shell"].N >= 0) { fur = M(1); Skin(k, (int)j["shell"].N, 3, fur, bind); } Shadow = new Caster {Skin = skin, At = root.transform, OneSided = true, On = () => root.activeSelf}; layers.Add(new Layer {Motion = "idle", Mood = "neutral", W = 1}); root.SetActive(false); Step(0.001f);
        }
        Clip ReadClip(Pack k, Json c)
        {
            int off = (int)c["off"].N; var o = new Clip {Name = c["name"].S, Frames = (int)c["frames"].N, Fps = (int)c["fps"].N, Phase = c["phase"].B, Speed = (float)c["speed"].N, Freq = (float)Rules.Num(c["freq"]), Blush = (float)c["blush"].N};
            o.Tracks = c["tracks"].Rows.Select(t => { int kind = (int)t["kind"].N, d = kind == 1 ? 4 : 3, f = (int)t["frames"].N, at = (int)t["at"].N; float lo = (float)t["lo"].N, ex = (float)t["ext"].N; var v = new float[f * d]; for (int i = 0; i < v.Length; i++) v[i] = lo + BitConverter.ToUInt16(k.Bin, off + (at + i) * 2) / 65535f * ex; return new Track {Bone = (int)t["bone"].N, Kind = kind, Frames = f, V = v}; }).ToArray();
            var have = new HashSet<int>(o.Tracks.Select(t => t.Bone * 3 + t.Kind)); o.Tracks = o.Tracks.Concat(Enumerable.Range(0, rest.Length * 3).Where(i => !have.Contains(i)).Select(i => new Track {Bone = i / 3, Kind = i % 3, Frames = 1, V = i % 3 == 0 ? new[] {rest[i / 3].P.x, rest[i / 3].P.y, rest[i / 3].P.z} : i % 3 == 1 ? new[] {0f, 0, 0, 1} : new[] {1f, 1, 1}})).ToArray(); return o; // 動かない成分は書き出していない
        }
        /// 毛は、同じ面を少しずつふくらませて三枚重ねる
        SkinnedMeshRenderer Skin(Pack k, int mesh, int layers, Material m, Matrix4x4[] bind)
        {
            var j = k.J["meshes"][mesh]; int n = (int)j["verts"].N, d; var pos = k.Stream(j, "pos", out d); var nor = k.Stream(j, "nor", out d); var flat = k.Stream(j, "uv", out d); var uv = flat == null ? new Vector2[n] : Pack.V2s(flat); var col = Pack.Cols(k.Stream(j, "col", out d)); var mat = Pack.V4s(k.Stream(j, "mat", out d), 1 / 255f); var ex = Pack.V4s(k.Stream(j, "ex", out d)); var si = k.Stream(j, "si", out d); var sw = k.Stream(j, "sw", out d); var ix = k.Index(j); Pack.Flip(ix); int N = n * layers;
            var P = new Vector3[N]; var W = new Vector3[N]; var U = new Vector2[N]; var C = new Color32[N]; var A = new Vector4[N]; var E = new Vector4[N]; var R = new Vector4[N]; var Q = new Vector3[N]; var B = new BoneWeight[N]; var T = new int[ix.Length * layers];
            for (int l = 0; l < layers; l++) { float h = layers == 1 ? 0 : (l + 1f) / layers; for (int i = 0; i < n; i++) { int o = l * n + i; var v = new Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); var w = new Vector3(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); R[o] = new Vector4(v.x, v.y, v.z, h); Q[o] = w; if (h > 0) v += new Vector3(w.x, w.y - .55f * h, w.z) * (h * ex[i].x); P[o] = GameSpace.ToUnity(v); W[o] = GameSpace.ToUnity(w); U[o] = uv[i]; C[o] = col[i]; A[o] = mat[i]; E[o] = ex[i]; B[o] = new BoneWeight {boneIndex0 = (int)si[i * 4], boneIndex1 = (int)si[i * 4 + 1], boneIndex2 = (int)si[i * 4 + 2], boneIndex3 = (int)si[i * 4 + 3], weight0 = sw[i * 4] / 255f, weight1 = sw[i * 4 + 1] / 255f, weight2 = sw[i * 4 + 2] / 255f, weight3 = sw[i * 4 + 3] / 255f}; } for (int i = 0; i < ix.Length; i++) T[l * ix.Length + i] = ix[i] + l * n; }
            var g = new Mesh {name = j["name"].S, indexFormat = UnityEngine.Rendering.IndexFormat.UInt32, vertices = P, normals = W, uv = U, colors32 = C}; g.SetUVs(1, A); g.SetUVs(2, E); g.SetUVs(3, R); g.SetUVs(4, Q); g.triangles = T; g.boneWeights = B; g.bindposes = bind; g.RecalculateBounds();
            var r = new GameObject(g.name) {layer = root.layer}.AddComponent<SkinnedMeshRenderer>(); r.transform.SetParent(root.transform, false); r.sharedMesh = g; r.bones = bones; r.rootBone = root.transform; r.quality = SkinQuality.Bone4; r.sharedMaterial = m; r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; r.receiveShadows = false; r.lightProbeUsage = UnityEngine.Rendering.LightProbeUsage.Off; r.reflectionProbeUsage = UnityEngine.Rendering.ReflectionProbeUsage.Off; r.localBounds = new Bounds(new Vector3(0, .7f, 0), Vector3.one * 2.8f); r.updateWhenOffscreen = false; return r;
        }
        // ---- 頼まれること ----
        public void Set(string a, double x, double z, double h, bool visible) { area = a; at.X = x; at.Z = z; heading = h; want = visible; }
        public void Motion(string n) { if (n is "idle" or "walk" or "sit" or "talk" or "work") motion = n; }
        public void Mood(string n) { if (n == "neutral" || clips.ContainsKey("idle:" + n)) mood = n; }
        public void Speed(double v) => speed = double.IsNaN(v) ? 0 : Mathf.Clamp((float)v, 0, 8);
        public void Look(double x, double y, double z, bool on) { looking = on; look = new V3(x, y, z); }
        public void Seat(double h) => seat = double.IsNaN(h) ? h : Rules.Clamp(h, 0, .8);
        /// 場所を決め、姿勢を進める。here は、いま描いている場所
        public void Update(float dt, string here)
        {
            bool show = want && area == here; if (root.activeSelf != show) root.SetActive(show); if (!show) return; at.Y = Height?.Invoke(area, at.X, at.Z) ?? 0; double up = double.IsNaN(seat) ? 0 : (seat - seatY) * sitW; root.transform.SetPositionAndRotation(GameSpace.ToUnity(at.X, at.Y + up, at.Z), Heading(heading));
            for (int n = Math.Max(1, Mathf.CeilToInt(dt / .034f)), i = 0; i < n; i++) Step(dt / n, i == n - 1);
        }
        static float Ease(double v, float dt) => 1 - Mathf.Exp(-dt * (float)v);
        void Step(float dt, bool apply = true)
        {
            string go = motion == "walk" && speed < .02f ? "idle" : motion; var cur = layers.FirstOrDefault(l => l.Motion == go && l.Mood == mood); if (cur == null) layers.Add(cur = new Layer {Motion = go, Mood = mood}); float k = Ease(motion == "walk" ? 14 : 9, dt), sum = 0; for (int i = layers.Count - 1; i >= 0; i--) { var l = layers[i]; l.W += ((l == cur ? 1 : 0) - l.W) * k; l.T += dt; if (l != cur && l.W < .002f) { layers.RemoveAt(i); continue; } sum += l.W; }
            sitW = layers.Where(l => l.Motion == "sit").Sum(l => l.W) / sum; float v = Mathf.Max(speed, 0); int hi = 1; while (hi < walks.Length - 1 && walks[hi].Speed < v) hi++; var a = walks[hi - 1]; var b = walks[hi]; float t = Mathf.Clamp01((v - a.Speed) / (b.Speed - a.Speed)), f = v < a.Speed ? a.Freq * Mathf.Pow(v / a.Speed, .55f) : Mathf.Lerp(a.Freq, b.Freq, t); if (v < .02f) f = 0; phase = (phase + f * dt) % 1;
            if (looking) { double dx = look.X - at.X, dz = look.Z - at.Z, c = Math.Cos(heading), s0 = Math.Sin(heading), lx = dx * c - dz * s0, lz = dx * s0 + dz * c, r = Rules.Hypot(lx, lz), y = Math.Atan2(lx, lz); if (r < .05 || Math.Abs(y) > 2.5) wantYaw = wantPitch = 0; else { wantYaw = (float)Rules.Clamp(y, -1.15, 1.15); wantPitch = (float)Rules.Clamp(Math.Atan2(look.Y - at.Y - headY, r), -.45, .5); } } else wantYaw = wantPitch = 0; float e = Ease(6, dt); yaw += (wantYaw - yaw) * e; pitch += (wantPitch - pitch) * e;
            blinkAt -= dt; if (blinkAt <= 0) { blink = 1; blinkAt = dice.NextDouble() < .16 ? .24f : 2 + (float)dice.NextDouble() * 3.4f; } blink = Mathf.Max(0, blink - dt / .17f); if (!apply) return;
            for (int i = 0; i < p.Length; i++) { p[i] = s[i] = Vector3.zero; q[i] = Vector4.zero; } blush = 0; foreach (var l in layers) { float w = l.W / sum; if (l.Motion == "walk") { float slow = Mathf.Clamp01(v / a.Speed); Add(a, phase * a.Frames, w * (1 - t) * slow); if (t > 0) Add(b, phase * b.Frames, w * t); if (slow < 1) Add(clips["idle"], l.T * 24, w * (1 - t) * (1 - slow)); } else { string n = l.Mood != "neutral" ? l.Motion + ":" + l.Mood : l.Motion; if (!clips.TryGetValue(n, out var c)) c = clips[l.Motion]; Add(c, l.T * c.Fps, w); } }
            float shutK = Mathf.Sin(Mathf.PI * blink) * (mood is "joy" ? 0 : 1); for (int i = 0; i < bones.Length; i++) { var P = p[i]; var S = s[i]; var Q = new Quaternion(q[i].x, q[i].y, q[i].z, q[i].w).normalized; if (lids[i] && shutK > 0) { P += (shut[i].P - open[i].P) * shutK; S = new Vector3(Ratio(S.x, shut[i].S.x, open[i].S.x, shutK), Ratio(S.y, shut[i].S.y, open[i].S.y, shutK), Ratio(S.z, shut[i].S.z, open[i].S.z, shutK)); Q = Q * Quaternion.Slerp(Quaternion.identity, Quaternion.Inverse(open[i].Q) * shut[i].Q, shutK); } if (i == chest) Q = Axis(0, 1, 0, yaw * .22) * Q; if (i == head) Q = Axis(0, 1, 0, yaw * .78) * Axis(1, 0, 0, -pitch) * Q; bones[i].localPosition = GameSpace.ToUnity(P); bones[i].localRotation = GameSpace.ToUnity(Q); bones[i].localScale = S; }
            foreach (var m in new[] {body, fur}) if (m != null) { var L = m.GetVector("_Look"); L.x = blush; m.SetVector("_Look", L); }
        }
        static float Ratio(float v, float to, float from, float k) => Mathf.Abs(from) < 1e-4f ? v : v * Mathf.Lerp(1, to / from, k);
        void Add(Clip c, float frame, float w)
        {
            if (w <= 0) return; blush += c.Blush * w; float f = Mathf.Repeat(frame, c.Frames); int i0 = (int)f % c.Frames, i1 = (i0 + 1) % c.Frames; float t = f - Mathf.Floor(f); foreach (var r in c.Tracks)
            {
                int d = r.Kind == 1 ? 4 : 3, a = r.Frames > 1 ? i0 * d : 0, b = r.Frames > 1 ? i1 * d : 0; var v = r.V; if (r.Kind == 1) { var x = new Vector4(v[a], v[a + 1], v[a + 2], v[a + 3]); var y = new Vector4(v[b], v[b + 1], v[b + 2], v[b + 3]); if (Vector4.Dot(x, y) < 0) y = -y; x = Vector4.Lerp(x, y, t); if (Vector4.Dot(x, q[r.Bone]) < 0) x = -x; q[r.Bone] += x * w; } else { var x = Vector3.Lerp(new Vector3(v[a], v[a + 1], v[a + 2]), new Vector3(v[b], v[b + 1], v[b + 2]), t) * w; if (r.Kind == 0) p[r.Bone] += x; else s[r.Bone] += x; }
            }
        }
        /// 確かめ用。決まったこまで止める
        public void Freeze(string clip, int frame) { for (int i = 0; i < p.Length; i++) { p[i] = s[i] = Vector3.zero; q[i] = Vector4.zero; } blush = 0; Add(clips[clip], frame, 1); for (int i = 0; i < bones.Length; i++) { bones[i].localPosition = GameSpace.ToUnity(p[i]); bones[i].localRotation = GameSpace.ToUnity(new Quaternion(q[i].x, q[i].y, q[i].z, q[i].w).normalized); bones[i].localScale = s[i]; } }
        public void Dispose() => GameSpace.Gone(root);
    }
}
