// Xboxコントローラーとキーボードを、共通の操作名へ変える。ブラウザ版の src/input.js と同じ割り当て。
using System; using System.Collections.Generic; using UnityEngine; using UnityEngine.InputSystem;
namespace Atelier.Play
{
    public struct Axes { public float lx, ly, rx, ry, lt, rt; }
    public sealed class Inputs
    {
        public static readonly string[] Names = {"interact", "back", "compare", "notebook", "tabPrev", "tabNext", "menu", "up", "down", "left", "right"};
        public bool Pad { get; private set; }
        public Axes Axes; public Vector2 Move;
        public Action<string, bool> OnAction = (n, r) => {}; public Action<bool> OnDevice = p => {}, OnPad = on => {};
        /// 確認用。実機の代わりに押したことにする
        public readonly HashSet<string> Virtual = new HashSet<string>(); public Vector2 VirtualMove;
        readonly Dictionary<string, float> wait = new Dictionary<string, float>(); bool had;
        static Vector2 Dead(Vector2 v) { float l = v.magnitude; return l <= .18f ? Vector2.zero : v / l * Mathf.Min(1, (l - .18f) / .77f); }
        public void Poll(float dt)
        {
            var g = Gamepad.current; var k = Keyboard.current; var down = new HashSet<string>(Virtual);
            if ((g != null) != had) { had = g != null; OnPad(had); }
            void On(string n, bool b) { if (b) down.Add(n); }
            Axes = default; Move = Vector2.zero; bool pad = false;
            if (g != null)
            {
                Vector2 l = Dead(g.leftStick.ReadValue()), r = Dead(g.rightStick.ReadValue());
                Axes = new Axes {lx = l.x, ly = -l.y, rx = r.x, ry = -r.y, lt = g.leftTrigger.ReadValue(), rt = g.rightTrigger.ReadValue()};
                On("interact", g.buttonSouth.isPressed); On("back", g.buttonEast.isPressed); On("compare", g.buttonWest.isPressed); On("notebook", g.buttonNorth.isPressed);
                On("tabPrev", g.leftShoulder.isPressed); On("tabNext", g.rightShoulder.isPressed); On("menu", g.startButton.isPressed);
                On("up", g.dpad.up.isPressed || l.y > .5f); On("down", g.dpad.down.isPressed || l.y < -.5f); On("left", g.dpad.left.isPressed || l.x < -.5f); On("right", g.dpad.right.isPressed || l.x > .5f);
                Move = new Vector2(l.x, -l.y); pad = down.Count > 0 || l != Vector2.zero || r != Vector2.zero || Axes.lt > .1f || Axes.rt > .1f; if (pad) Use(true);
            }
            if (k != null)
            {
                bool any = k.anyKey.isPressed; if (any) Use(false);
                bool u = k.wKey.isPressed || k.upArrowKey.isPressed, d = k.sKey.isPressed || k.downArrowKey.isPressed, l = k.aKey.isPressed || k.leftArrowKey.isPressed, r = k.dKey.isPressed || k.rightArrowKey.isPressed;
                On("up", u); On("down", d); On("left", l); On("right", r); On("interact", k.eKey.isPressed || k.enterKey.isPressed); On("back", k.escapeKey.isPressed); On("notebook", k.tabKey.isPressed); On("compare", k.spaceKey.isPressed);
                On("tabPrev", k.qKey.isPressed); On("tabNext", k.rKey.isPressed); On("menu", k.mKey.isPressed);
                var m = new Vector2((r ? 1 : 0) - (l ? 1 : 0), (d ? 1 : 0) - (u ? 1 : 0)); if (m != Vector2.zero) Move = m.normalized;
                if (k.equalsKey.isPressed) Axes.rt = 1; if (k.minusKey.isPressed) Axes.lt = 1;
            }
            if (VirtualMove != Vector2.zero) Move = VirtualMove;
            foreach (var n in Names)
            {
                if (!down.Contains(n)) { wait.Remove(n); continue; }
                if (!wait.ContainsKey(n)) { wait[n] = .4f; OnAction(n, false); }
                else if (n == "up" || n == "down" || n == "left" || n == "right") { if ((wait[n] -= dt) <= 0) { wait[n] = .11f; OnAction(n, true); } }
            }
        }
        void Use(bool pad) { if (pad == Pad) return; Pad = pad; OnDevice(pad); }
        float stop; public void Rumble(float s = .4f, float sec = .16f) { if (Gamepad.current == null) return; Gamepad.current.SetMotorSpeeds(s * .6f, s); stop = Time.unscaledTime + sec; }
        public void Tick() { if (stop > 0 && Time.unscaledTime > stop) { stop = 0; Gamepad.current?.ResetHaptics(); } }
        static readonly Dictionary<string, (string pad, string key)> Labels = new Dictionary<string, (string, string)> {{"interact", ("A", "E")}, {"back", ("B", "Esc")}, {"compare", ("X", "Space")}, {"notebook", ("Y", "Tab")}, {"tabPrev", ("LB", "Q")}, {"tabNext", ("RB", "R")}, {"tabs", ("LB RB", "Q R")}, {"zoom", ("LT RT", "- =")}, {"dpad", ("十字", "矢印")}, {"menu", ("メニュー", "M")}, {"stick", ("右スティック", "マウスホイール")}};
        public string Label(string n) => Labels.TryGetValue(n, out var l) ? Pad ? l.pad : l.key : n;
    }
}
