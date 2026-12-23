using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Atelier.Core;
using static Atelier.Core.Json;

sealed class MemoryStorage : ISaveStorage
{
    public Json Slots = O();
    public bool Fault;
    public string GetItem(string key) => Slots[key].S;
    public void SetItem(string key,string text) { if (!Fault) Slots[key]=text; }
    public void RemoveItem(string key) => Slots.Delete(key);
}

static class Program
{
    static string label;
    static void Compare(Json expected,Json actual,string part)
    {
        var path=expected.Difference(actual);
        if (path!=null) throw new Exception(part+" first difference at "+path);
    }
    static Json Envelope(Result r,bool dispatch=false)
    {
        if (r==null) return Null;
        var obj=O("ok",r.Ok);
        if (r.State!=null) obj["state"]=r.State;
        if (dispatch) obj["events"]=r.Events;
        if (!r.Ok) obj["error"]=O("code",r.ErrorCode,"message",r.ErrorMessage);
        return obj;
    }
    static Json Views(Json state,Json clock,Json data) => O(
        "story",Game.StoryView(state,data),
        "shops",ArrayOf(data["story"]["shops"].Rows.Select(sh=>Game.ShopView(state,data,sh["id"].S))),
        "offers",Game.PublicOffers(state,data),
        "hints",ArrayOf(state["offers"].Rows.Select(o=>Game.HintsFor(state,data,o["id"].S))),
        "visits",Game.VisitsDue(state,clock,data),"visit",Game.VisitDue(state,clock,data),"fame",data["tastes"].Truthy?Game.Reputation(state,data):Null,
        "fond",data["tastes"].Truthy?ArrayOf(state["exhibitions"].Rows.Where(e=>e["state"].S=="open").Select(e=>ArrayOf(data["tastes"]["residents"].Keys.Select(id=>Game.Fondness(state,e,data,id))))):A(),
        "known",Game.KnownWorks(state,data),"valid",Game.ValidateSave(state));

    static Json News(Json state,Json clock,Json data,Json probe)
    {
        if (!data["news"].Truthy || !data["tastes"].Truthy) return Null;
        var at=clock.Clone(); at["hour"]=probe["hour"]; var heard=state;
        if (probe["news"].Truthy) { heard=state.Clone(); heard["settings"]["news"]=probe["news"]; }
        return O("due",Game.NewsDue(heard,at),"view",Game.NewsView(heard,data,at,probe["skies"].Rows.Select(x=>x.S).ToArray()),"hour",Game.NewsHour(heard,data,at),"heard",Game.NewsHeard(at));
    }

    static int Main(string[] args)
    {
        try { Replay(args.Single()); return 0; }
        catch (Exception ex) { Console.Error.WriteLine(label+" "+ex.Message); return 1; }
    }
    static void Replay(string dir)
    {
        Json s=null,data=null;
        string name=null;
        int steps=0,local=0,failed=0,picks=0,roundTrips=0;
        bool complete=false;
        var errors=new HashSet<string>();
        var actions=new HashSet<string>();
        var kinds=new Dictionary<string,int>();
        var storage=new MemoryStorage();
        var stores=new[]{new SaveStore(storage),new SaveStore(storage)};
        foreach (var line in File.ReadLines(Path.Combine(dir,"trace.jsonl")))
        {
            var row=Json.Parse(line);
            if (complete) throw new Exception("unexpected data after end");
            var clock=row["clock"];
            string kind=row["kind"].S;
            kinds[kind]=kinds.GetValueOrDefault(kind)+1;
            label=kind+" #"+kinds[kind];
            switch (kind)
            {
                case "start":
                    if (name!=null) Console.WriteLine(name+" "+local);
                    local=0;
                    label=name=row["name"].S;
                    data=row["data"];
                    s=Game.CreateGame((long)row["seed"].N,clock,data);
                    Compare(row["state"],s,"create");
                    Compare(row["likes"],ArrayOf("ryumi perne sepio mimosa grano nocta polka fuki loupe marino coco oribe".Split(' ').Select(k=>Game.GiftLikes(data,k))),"likes");
                    break;
                case "step":
                    var a=row["action"];
                    actions.Add(a["type"].S);
                    label=name+" #"+(++local)+" "+a["type"].S;
                    steps++;
                    Compare(clock,Game.MakeClock((long)clock["epochMs"].N,"Asia/Tokyo"),"clock");
                    var before=s.Clone();
                    var result=Game.Dispatch(s,a,clock,data);
                    Compare(before,s,"input mutated");
                    Compare(row["result"],Envelope(result,true),"dispatch");
                    if (!result.Ok)
                    {
                        failed++;
                        errors.Add(result.ErrorCode);
                        if (result.State!=s) throw new Exception("failure replaced state");
                    }
                    s=result.State;
                    var views=Views(s,clock,data); views["news"]=News(s,clock,data,row["probe"]); Compare(row["views"],views,"views");
                    if (row["views"]["valid"].B)
                    {
                        var text=Game.Serialize(s);
                        Compare(row["result"]["state"],Game.ParseSave(text),"round trip");
                        if (row["serialized"].S!=text)
                        {
                            string expected=row["serialized"].S;
                            int offset=0;
                            while (offset<Math.Min(expected.Length,text.Length) && expected[offset]==text[offset]) offset++;
                            throw new Exception("save text differs at character "+offset);
                        }
                        roundTrips++;
                    }
                    break;
                case "migration":
                    Compare(row["expected"],Game.ParseSave(row["old"].ToString()),"v1");
                    break;
                case "validate":
                    Compare(row["valid"],Game.ValidateSave(row["state"]),"validate");
                    Compare(row["known"],Game.KnownWorks(row["state"],row["data"]),"works");
                    break;
                case "store":
                    var store=stores[(int)row["index"].N];
                    var arg=row["arg"];
                    string op=row["op"].S;
                    Result r=null;
                    switch (op)
                    {
                        case "break": storage.SetItem("atelier.save","{"); break;
                        case "fault": storage.Fault=arg.B; break;
                        case "load": r=store.Load(); break;
                        case "save": r=store.Save(arg); break;
                        case "peekBackup": r=store.PeekBackup(); break;
                        case "restoreBackup": r=store.RestoreBackup(); break;
                        case "startOver": r=store.StartOver(arg.S); break;
                        default: throw new Exception(op);
                    }
                    Compare(row["result"],Envelope(r),op);
                    Compare(row["slots"],storage.Slots,"storage");
                    if (r!=null && !r.Ok) errors.Add(r.ErrorCode);
                    break;
                case "lines":
                    Compare(row["paths"],Lines.ShardPaths(row["index"],row["query"]),"paths");
                    foreach (var p in row["picks"].Rows)
                        Compare(p["line"],Lines.PickLine(row["shards"],p["q"]),"pick "+(++picks));
                    break;
                case "clock":
                    Compare(clock,Game.MakeClock(clock["epochMs"].N,row["zone"].S),"clock");
                    break;
                case "invalidClock":
                    try { Game.MakeClock(row["epochMs"].N,row["zone"].S); throw new Exception("accepted invalid clock"); }
                    catch (ArgumentOutOfRangeException ex)
                    {
                        Compare(row["code"],ex.ParamName,"clock error");
                        errors.Add(ex.ParamName);
                    }
                    break;
                case "json":
                    Compare(row["text"],row["json"].ToString(),"JSON number and string formatting");
                    Compare(row["json"],Json.Parse(row["text"].S),"JSON parsing");
                    break;
                case "end":
                    Compare(row["steps"],steps,"step count");
                    Compare(row["codes"],ArrayOf(errors.OrderBy(x=>x,StringComparer.Ordinal).Select(x=>(Json)x)),"error coverage");
                    complete=true;
                    break;
                default: throw new Exception("unknown record");
            }
        }
        if (steps==0 || !complete) throw new Exception("incomplete trace");
        Console.WriteLine(name+" "+local);
        Console.WriteLine(string.Join(", ",kinds.Select(k=>k.Key+"="+k.Value)));
        Console.WriteLine($"Matched {steps} steps, {failed} failures, {actions.Count} action types, {errors.Count} error codes, {roundTrips} round trips, {picks} line picks");
    }
}
