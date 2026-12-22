using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;
using static Atelier.Core.Json;

namespace Atelier.Core
{
    public static partial class Game
    {
        static bool ValidFurniture(Json f) => f["kind"].S!=null && new[]{"x","z","w","d","rot"}.All(k=>Finite(f[k])) && f["w"].N>0 && f["d"].N>0;
        static bool Accessible(Json list)
        {
            var boxes=list.Rows.Select(f=>Bounds(f,f["w"].N,f["d"].N,f["rot"].N)).ToArray();
            if (boxes.Any(b=>b.Left<0 || b.Right>10 || b.Top<0 || b.Bottom>8 || b.Right>4 && b.Left<6 && b.Bottom>6.5)) return false;
            // Flood fill at 20 cm intervals from the exit to the display wall.
            var queue=new Queue<(int,int)>();
            var seen=new HashSet<int>();
            queue.Enqueue((25,37));
            while (queue.Count!=0)
            {
                var (x,z)=queue.Dequeue();
                if (x<2 || x>48 || z<2 || z>38 || !seen.Add(z*51+x)) continue;
                if (boxes.Any(b=>x/5.0>b.Left-.32 && x/5.0<b.Right+.32 && z/5.0>b.Top-.32 && z/5.0<b.Bottom+.32)) continue;
                if (x==25 && z==6) return true;
                queue.Enqueue((x+1,z)); queue.Enqueue((x-1,z)); queue.Enqueue((x,z+1)); queue.Enqueue((x,z-1));
            }
            return false;
        }
        static string Features(Json art)
        {
            var parts=new[]{art["hue"].S,art["tags"][0].S,art["highlights"][0]["title"].S};
            var text=string.Join("、",parts.Where(v=>!string.IsNullOrEmpty(v) && v!="不明").Select(v=>"「"+v+"」"));
            return text=="" ? "この絵" : text;
        }
        static void Deliver(Json s,Json data,string day,Json events)
        {
            var first=s["memories"].First(m=>m["resident"].S=="ryumi" && m["event"].S=="firstVisit");
            const string id="ryumi-postcard";
            if (first.Empty || string.CompareOrdinal(day,first["day"].S)<=0 || !s["mail"].Find(id).Empty) return;
            var art=data["artworks"].Find(first["target"].S);
            if (art.Empty) return;
            string sent=Day(first["day"].S).AddDays(1).ToString("yyyy-MM-dd",Inv), key=sent+":"+id;
            if (s["processedDays"][key].Truthy) return;
            s["processedDays"][key]=true;
            string text=data["voices"]["ryumi"][art["id"].S]["postcard"].S ??
                "きらりん。"+Features(art)+"。あの一枚を思い出しながら、絵葉書を描いたよ。見せてくれてありがとう。";
            s["mail"].Add(O("id",id,"kind","postcard","from","ryumi","artId",art["id"],"hue",art["hue"],"day",sent,"read",false,"text",text));
            events.Add(O("type","mail.arrived","id",id));
        }
        static bool Altered(Json s,string id) => s["appraisals"][id]["truth"].S=="altered";
        static bool Labels(Json labels) => labels.IsArray && labels.Rows.All(l=>l.S!=null);
        static bool ValidPlan(Json e)
        {
            bool museum=e["room"].S=="museum";
            var ps=e["placements"];
            return (museum || e["room"].S=="gallery") && (museum ? ps.Length>=2 && ps.Length<=5 : ps.Length==1) &&
                ps.Rows.All(p=>p["wall"].S=="north" && p["x"].N>=0 && p["x"].N<=(museum?20:10) &&
                    p["y"].N>=0 && p["y"].N<=3.6 && p["frame"].S!=null) &&
                (e["kind"].S is "study" or "authentic") && new[]{"theme","title","wallColor","floor"}.All(k=>e[k].S!=null) &&
                Positive(e["period"]) && (e["music"]==Null || e["music"].S!=null) && Money(e["fee"]) && Labels(e["labels"]) &&
                (e["kind"].S!="study" || e["labels"].Rows.Any(l=>l.S.Contains("模写研究"))) &&
                new[]{"angle","temperature","intensity"}.All(k=>Finite(e["light"][k])) && e["light"]["angle"].N>=12 && e["light"]["angle"].N<=60;
        }
        static bool Available(Json s,Json ids)
        {
            var works=new HashSet<string>();
            return ids.IsArray && ids.Rows.All(id=>{
                var i=s["instances"].Find(id.S);
                return i["location"].S=="bag" && (i["owner"].S=="loan" || i["owner"].S=="player" &&
                    !i["loan"].Truthy && s["appraisals"][id.S].Truthy) && works.Add(i["artId"].S);
            });
        }
        static Json Plan(Json s,Json ids,string room)
        {
            bool study=ids.Rows.Any(id=>Altered(s,id.S)),museum=room=="museum";
            double max=s["exhibitions"].Rows.Select(e=>double.Parse(e["id"].S.Substring(1),Inv)).DefaultIfEmpty(0).Max();
            return O("id","e"+Number(1+max),"room",room,"kind",study?"study":"authentic","theme","",
                "title",study?"模写研究展":museum?"企画展":"小さな一枚展","period",1,
                "placements",ArrayOf(ids.Rows.Select((id,i)=>O("instanceId",id,"wall","north","x",(museum?20.0:10)*(i+1)/(ids.Length+1),"y",1.6,"frame","gold"))),
                "labels",ArrayOf(ids.Rows.Select(id=>(Json)(Altered(s,id.S)?"模写研究":"真作"))),"wallColor","#eee6d6","floor","wood",
                "light",O("angle",30,"temperature",4000,"intensity",1),"music",Null,"fee",0,"state","draft","settled",false,"visits",A(),"earnings",0);
        }
        static bool Revise(Json s,Json ex,Json patch)
        {
            if (!patch.IsObject) return false;
            var ids=new HashSet<string>(ex["placements"].Rows.Select(p=>p["instanceId"].S));
            ex.Merge(patch.Fields("theme","title","period","wallColor","floor","music","fee","labels","placements").Clone());
            if (patch["light"].Truthy) ex["light"].Merge(patch["light"].Clone());
            var labels=ex["labels"];
            if (!ex["placements"].IsArray || !Labels(labels)) return false;
            for (int i=0;i<ex["placements"].Length;i++)
            {
                string id=ex["placements"][i]["instanceId"].S;
                if (!ids.Remove(id)) return false;
                if (i>=labels.Length) labels.Add("");
                string label=labels[i].S;
                if (Altered(s,id))
                {
                    if (!label.Contains("模写研究")) labels[i]=("模写研究 "+Regex.Replace(label,"^真作","")).Trim();
                }
                else if (label is "" or "模写研究") labels[i]="真作";
            }
            return ids.Count==0 && ValidPlan(ex);
        }
        static void Visit(Json s,Json ex,Json data,string resident,string day,Json events)
        {
            uint hash=Roll(s["seed"]+":"+resident+":"+day);
            var p=ex["placements"][(int)(hash%ex["placements"].Length)];
            var item=s["instances"].Find(p["instanceId"].S);
            var art=data["artworks"].Find(item["artId"].S);
            var text=data["talk"]["residents"][resident]["art"];
            var lines=text["byHue"][art["hue"].S].Or(text["default"]);
            string line=lines.Length>0 ? lines[(int)(hash%lines.Length)].S : lines.S;
            string comment=data["voices"][resident][art["id"].S]["comment"].S ?? (!string.IsNullOrEmpty(line)
                ? line+(string.IsNullOrEmpty(art["highlights"][0]["title"].S) ? "" : "　目がとまったのは、「"+art["highlights"][0]["title"].S+"」。") : (resident=="ryumi"?"きらりん。":"")+Features(art)+"。もう少し、ここで眺めていたいな。");
            var more=data["tastes"].Truthy && data["reactions"].Truthy ? Reaction(s,ex,data,resident,day) : O();
            var seen=O("resident",resident,"day",day,"comment",comment);
            seen.Merge(more);
            ex["visits"].Add(seen);
            Inc(ex,"earnings",ex["fee"].N);
            var r=s["residents"][resident];
            if (!r["firstVisitDone"].B)
            {
                r["firstVisitDone"]=true;
                s["memories"].Add(O("resident",resident,"event","firstVisit","target",art["id"],"day",day));
            }
            Count(s,"visit:"+resident);
            var told=O("type","visited","resident",resident,"exhibitionId",ex["id"],"comment",comment);
            told.Merge(more);
            events.Add(told);
        }
        static void DiscardDrafts(Json s,string id)
        {
            s["exhibitions"]=ArrayOf(s["exhibitions"].Rows.Where(e=>e["state"].S!="draft" || !e["placements"].Rows.Any(p=>p["instanceId"].S==id)));
            foreach (var i in s["instances"].Rows)
            {
                var ex=i["loan"]["exhibitionId"];
                if (ex.Truthy && s["exhibitions"].Find(ex.S).Empty) i["loan"]["exhibitionId"]=Null;
            }
        }
        static void Unlink(Json s,string id)
        {
            foreach (var i in s["instances"].Rows) if (i["loan"]["exhibitionId"].S==id) i["loan"]["exhibitionId"]=Null;
        }
        static string Gallery(Json s,Json a,Json data,Json events,Json clock)
        {
            string type=a["type"].S,id=a["id"].S,resident=a["resident"].S,day=clock["dayKey"].S;
            var ex=s["exhibitions"].Find(type=="visit.complete"?a["exhibitionId"].S:id);
            var ids=ArrayOf(ex["placements"].Rows.Select(p=>p["instanceId"]));
            var works=ids.Rows.Select(x=>s["instances"].Find(x.S)).ToArray();
            string state=ex["state"].S;
            switch (type)
            {
                case "exhibit.create":
                    var selected=a["instanceIds"].Or(A(a["instanceId"]));
                    string room=a["room"].Or("gallery").S;
                    if (!Available(s,selected)) return "UNAVAILABLE";
                    if (room=="museum" && !Unlocked(s,"museum")) return "NOT_UNLOCKED";
                    var draft=Plan(s,selected,room);
                    if (!ValidPlan(draft)) return "INVALID";
                    s["exhibitions"].Add(draft);
                    events.Add(O("type","exhibit.created","id",draft["id"]));
                    break;
                case "exhibit.discard":
                    if (state!="draft") return "INVALID";
                    s["exhibitions"].Remove(ex);
                    Unlink(s,id);
                    break;
                case "exhibit.update":
                    if (state!="draft" || !Revise(s,ex,a["patch"])) return "INVALID";
                    break;
                case "exhibit.preview":
                case "exhibit.back":
                    bool preview=type=="exhibit.preview";
                    if (preview && (state!="draft" || !Available(s,ids))) return "UNAVAILABLE";
                    if (!preview && state!="preview") return "INVALID";
                    ex["state"]=preview?"preview":"draft";
                    foreach (var i in works)
                    {
                        i["location"]=preview?"wall":"bag";
                        if (i["loan"].Truthy) i["loan"]["exhibitionId"]=preview?(Json)id:Null;
                    }
                    break;
                case "exhibit.open":
                    if (state!="preview" || s["exhibitions"].Rows.Any(e=>e["room"].Same(ex["room"]) && e["state"].S=="open")) return "INVALID";
                    ex["state"]="open";
                    Count(s,"exhibit.open");
                    if (ex["room"].S=="museum") Count(s,"exhibit.open:museum");
                    var counts=s["story"]["counts"];
                    counts["exhibit.works"]=Math.Max(Get(counts,"exhibit.works"),ids.Length);
                    events.Add(O("type","exhibit.opened","id",id));
                    if (!s["residents"]["ryumi"]["firstVisitDone"].B && VisitsDue(s,clock,data)[0]["exhibitionId"].S==id)
                        events.Add(O("type","visit.scheduled","resident","ryumi","exhibitionId",id));
                    break;
                case "visit.complete":
                    if (state!="open") return "NOT_OPEN";
                    if (VisitedSince(s,resident,day)) return "VISITED";
                    if (!VisitsDue(s,clock,data).Rows.Any(v=>v["resident"].S==resident && v["exhibitionId"].Same(ex["id"]))) return "NOT_DUE";
                    Visit(s,ex,data,resident,day,events);
                    break;
                case "exhibit.close":
                    if (state!="open" || ex["settled"].B) return "NOT_OPEN";
                    foreach (var i in works)
                    {
                        i["location"]=i["loan"].Truthy?"returned":"bag";
                        if (i["loan"].Truthy) DiscardDrafts(s,i["id"].S);
                        i["loan"]=Null;
                    }
                    Unlink(s,id);
                    ex["state"]="settled";
                    ex["settled"]=true;
                    Inc(s,"wallet",ex["earnings"].N);
                    Count(s,"exhibit.close");
                    events.Add(O("type","exhibit.settled","id",id,"earnings",ex["earnings"]));
                    break;
                default: return "UNKNOWN_ACTION";
            }
            return null;
        }
    }
}
