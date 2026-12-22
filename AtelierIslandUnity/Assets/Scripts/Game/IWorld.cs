// 見た目の世界に頼むこと。座標はすべてブラウザ版と同じ（x は右、z は手前、y は上）。
using System; using System.Collections.Generic; using System.Threading.Tasks; using UnityEngine; using Atelier.Core;
namespace Atelier.Play
{
    public sealed class Point { public string Id, Kind, Label, ShopId, InstanceId, Actor; public double X, Z, R = 1.6, Heading = double.NaN, Seat = double.NaN; public bool First; public Json Raw; }
    public sealed class Hung { public string InstanceId; public float X, Y, Z, W, H; }
    public sealed class Art { public string File, Title, Artist; public float W, H; }
    public interface IActor { void Set(string area, double x, double z, double heading, bool visible); void Motion(string name); void Mood(string name); void Speed(double v); void Look(double x, double y, double z, bool on); void Seat(double h); }
    public interface IWorld
    {
        Task<bool> Prepare(string area); void SetArea(string area); void SetUnlocks(IEnumerable<string> ids); void SetMuseumLevel(int n); void SetFestival(bool on); void SetDecor(Json list); void SetGathered(IEnumerable<string> ids); void SetFound(IEnumerable<string> ids);
        void SetTime(double hour); void SetWeather(string w); void SetExhibit(string room, Json ex, Func<string, Art> resolve); void SetFurniture(Json list);
        (double x, double z) Collide(string area, double x, double z, double r); double HeightAt(string area, double x, double z); IEnumerable<Point> Interactables(string area);
        IReadOnlyList<Hung> Artworks(string room); IActor Actor(string id); (Vector3 at, Vector3 look, float fov) Camera(string area, double x, double y, double z); (Vector3 at, Vector3 look, float fov) Scenic(); (double x, double z, double heading) Entry(string area); (double x, double z)? ViewSpot(string room);
        string Surface(string area, double x, double z); void Tick(float dt, Vector3 focus, Camera cam, bool still); Vector3 ToUnity(double x, double y, double z);
    }
}
