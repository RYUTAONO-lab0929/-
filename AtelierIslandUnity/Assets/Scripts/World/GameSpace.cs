// ゲームの座標（x 右、y 上、z 手前。ブラウザ版と同じ）と Unity の座標（z 奥）の橋渡し。向きを変えるのは、ここと Shaders/AtelierUnity.cginc の toGame だけ。
using UnityEngine;
namespace Atelier.World
{
    public static class GameSpace
    {
        public static Vector3 ToUnity(double x, double y, double z) => new Vector3((float)x, (float)y, -(float)z);
        public static Vector3 ToUnity(V3 p) => ToUnity(p.X, p.Y, p.Z);
        public static Vector3 ToUnity(Vector3 p) => new Vector3(p.x, p.y, -p.z);
        public static V3 ToGame(Vector3 p) => new V3(p.x, p.y, -p.z);
        /// 回り。鏡に映すと、x と y の軸まわりだけが逆になる
        public static Quaternion ToUnity(Quaternion q) => new Quaternion(-q.x, -q.y, q.z, q.w);
        public static Quaternion Heading(double h) => new Quaternion(0, -Mathf.Sin((float)h / 2), 0, Mathf.Cos((float)h / 2));
        /// three.js の 'XYZ' の順の回り（ゲーム座標）
        public static Quaternion Euler(double x, double y, double z) => Axis(1, 0, 0, x) * Axis(0, 1, 0, y) * Axis(0, 0, 1, z);
        public static Quaternion Axis(float x, float y, float z, double a) { float s = Mathf.Sin((float)a / 2); return new Quaternion(x * s, y * s, z * s, Mathf.Cos((float)a / 2)); }
        /// 捨てる。エディタの確かめでは、その場で消す
        public static void Gone(Object o) { if (Application.isPlaying) Object.Destroy(o); else Object.DestroyImmediate(o); }
        public static Vector4 V(V3 v, double w = 0) => new Vector4((float)v.X, (float)v.Y, (float)v.Z, (float)w);
        public static Vector4 V(double x, double y = 0, double z = 0, double w = 0) => new Vector4((float)x, (float)y, (float)z, (float)w);
    }
}
