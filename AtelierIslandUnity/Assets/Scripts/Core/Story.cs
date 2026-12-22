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
        static Json InitialProgress(Json day)
        {
            var residents=O();
            foreach (var id in People) residents[id]=Newcomer();
            return O("shipment",O("n",1,"day",day,"today",1),"items",O(),"tools",A(),"gathered",O(),"creations",A(),
                "residents",residents,"story",O("chapter",1,"done",O(),"seen",O(),"counts",O(),"finished",false),
                "projects",O(),"decor",A(),"painting",O("found",A(),"visits",0),"requests",A());
        }
        static (double now,double need) Progress(Json s,Json step)
        {
            double now=0,need=0;
            var reqs=step["need"].Rows;
            string seen="seen:"+step["id"].S;
            if (step["scene"].Truthy && !reqs.Any(r=>r["count"].S==seen)) reqs=reqs.Append(O("count",seen,"gte",1));
            foreach (var r in reqs)
            {
                need+=r["gte"].N;
                now+=Math.Min(Get(s["story"]["counts"],r["count"].S),r["gte"].N);
            }
            return (now,need);
        }
        static Json Chapter(Json s,Json data) => data["story"]["chapters"].First(c=>c["n"].Same(s["story"]["chapter"]));
        public static Json StoryView(Json s,Json data)
        {
            var c=Chapter(s,data);
            var steps=A();
            foreach (var step in c["steps"].Rows)
            {
                var (now,need)=Progress(s,step);
                var row=step.Fields("id","text","hint");
                row["spot"]=step["spot"].Or(Null).Clone();
                row["done"]=now>=need;
                row["progress"]=A(now,need);
                steps.Add(row);
            }
            return O("chapter",c.Empty ? Null : c.Fields("n","id","title"),"steps",steps,
                "next",steps.First(x=>!x["done"].B).Or(Null),"finished",s["story"]["finished"]);
        }
        static Json Completed(Json s,Json data)
        {
            if (s["story"]["finished"].B) return Null;
            var c=Chapter(s,data);
            if (c.Empty || s["story"]["done"][c["id"].S].Truthy) return Null;
            foreach (var step in c["steps"].Rows)
            {
                var (now,need)=Progress(s,step);
                if (now<need) return Null;
            }
            return c;
        }
        static void Advance(Json s,Json data,Json events)
        {
            for (var c=Completed(s,data); !c.Empty; c=Completed(s,data))
            {
                s["story"]["done"][c["id"].S]=Today(s);
                Grant(s,c["reward"]);
                events.Add(O("type","chapter.done","chapter",c["n"],"reward",c["reward"].Clone().Or(O())));
                if (c["n"].N==data["story"]["chapters"].Length) s["story"]["finished"]=true;
                else Inc(s["story"],"chapter");
            }
        }
        static void DailyRequests(Json s,Json data)
        {
            string day=Today(s);
            var requests=data["story"]["requests"];
            if (requests.Length==0 || s["requests"][0]["day"].S==day) return;
            s["requests"]=ArrayOf(requests.Rows.Where(r=>Unlocked(s,r["unlock"].S))
                .OrderBy(r=>Roll(s["seed"]+":"+day+":"+r["id"].S)).Take(2)
                .Select(r=>O("id",r["id"],"day",day,"state","open")));
        }
        static void Move(Json s,string area,Json spot,int x,int z) =>
            s["player"].Merge(O("area",area,"x",spot["x"].Or(x),"z",spot["z"].Or(z),"heading",spot["heading"].Or(0)));

        static string StoryAction(Json s,Json a,Json data,Json events)
        {
            var story=data["story"];
            var counts=s["story"]["counts"];
            string day=Today(s),area=s["player"]["area"].S,spot=a["spotId"].S;
            switch (a["type"].S)
            {
                case "story.seen":
                    string step=a["stepId"].S;
                    if (!story["chapters"].Rows.Any(c=>!c["steps"].Find(step).Empty)) return "NOT_FOUND";
                    if (s["story"]["seen"][step].Empty) { s["story"]["seen"][step]=day; Count(s,"seen:"+step); }
                    break;
                case "request.done":
                    var req=s["requests"].Find(a["id"].S);
                    var spec=story["requests"].Find(a["id"].S);
                    if (req.Empty || spec.Empty || req["day"].S!=day) return "NOT_FOUND";
                    if (req["state"].S=="done") return "DONE";
                    if (!Spend(s,O(spec["itemId"],spec["n"]))) return "NO_ITEMS";
                    req["state"]="done";
                    Grant(s,spec["reward"]);
                    Count(s,"request");
                    break;
                case "project.fund":
                    var p=story["projects"].Find(a["projectId"].S);
                    if (p.Empty) return "NOT_FOUND";
                    string id=p["id"].S;
                    if (s["projects"][id].Truthy) return "DONE";
                    if (p["chapter"].N>s["story"]["chapter"].N) return "NOT_UNLOCKED";
                    if (p["cost"].N>s["wallet"].N) return "NO_FUNDS";
                    if (!Spend(s,p["items"])) return "NO_ITEMS";
                    Inc(s,"wallet",-p["cost"].N);
                    s["projects"][id]=O("day",day);
                    Grant(s,O("unlocks",A(p["unlock"].Or(id))));
                    Count(s,"fund:"+id);
                    break;
                case "travel.go":
                    if (!s["projects"]["ferry"].Truthy) return "NOT_UNLOCKED";
                    if (a["to"].S=="abroad" && area=="outdoor") { Move(s,"abroad",Null,6,8); Count(s,"travel"); }
                    else if (a["to"].S=="home" && area=="abroad") Move(s,"outdoor",data["island"]["places"]["ferry"],56,88);
                    else return "INVALID";
                    break;
                case "painting.enter":
                    if (!Unlocked(s,"portal")) return "NOT_UNLOCKED";
                    if (area is "painting" or "abroad") return "INVALID";
                    s["painting"]["home"]=Position(s["player"]);
                    Move(s,"painting",Null,24,38);
                    Inc(s["painting"],"visits");
                    Count(s,"painting.enter");
                    break;
                case "painting.leave":
                    if (area!="painting") return "INVALID";
                    var home=s["painting"]["home"];
                    Move(s,home["area"].S??"outdoor",home,56,88);
                    s["painting"].Delete("home");
                    break;
                case "painting.find":
                    if (area!="painting" || !Discoveries.Contains(spot)) return "NOT_FOUND";
                    if (s["painting"]["found"].Has(spot)) return "DONE";
                    s["painting"]["found"].Add(spot);
                    Count(s,"painting.find");
                    Count(s,"painting.find:"+spot);
                    var reward=O("wallet",100);
                    Grant(s,reward);
                    events.Add(O("type","painting.found","spotId",spot,"reward",reward));
                    break;
                case "rehearsal":
                    if (s["story"]["chapter"].N<10) return "NOT_UNLOCKED";
                    Count(s,"rehearsal");
                    break;
                case "festival.open":
                    if (counts["festival"].Truthy) return "DONE";
                    if (s["story"]["chapter"].N<11 || !counts["rehearsal"].Truthy || !Founders.All(k=>s["residents"][k]["met"].B) ||
                        !s["exhibitions"].Rows.Any(e=>e["room"].S=="museum" && e["state"].S=="open")) return "NOT_UNLOCKED";
                    Count(s,"festival");
                    break;
                default: return "UNKNOWN_ACTION";
            }
            return null;
        }

        static readonly Json Favorites=O("perne",A("gift-tea","gift-frame"),"sepio",A("shell-whelk","shell-scallop"),
            "ryumi",A("gift-postcard","pigment-blue"),"mimosa",A("flower-sunflower","flower-rose"),
            "grano",A("stone-marble","stone-ochre"),"nocta",A("pigment-indigo","flower-iris"));
        public static Json GiftLikes(Json data,string id)
        {
            if (!People.Contains(id)) return A();
            var r=data["talk"]["residents"][id];
            var likes=r["likes"].Or(r["gift"]["likes"]).Or(Favorites[id]);
            return ArrayOf(likes.Rows.Where(k=>data["items"].Empty || !data["items"]["items"].Find(k.S).Empty));
        }
        static string Social(Json s,Json a,Json data)
        {
            bool creation=a["type"].S=="creation.gift";
            string id=a[creation?"to":"resident"].S,day=Today(s);
            if (!Present(s,id)) return "NOT_UNLOCKED";
            var r=s["residents"][id];
            r["met"]=true;
            if (a["type"].S=="resident.talk")
            {
                if (r["lastTalk"].S!=day) { r["lastTalk"]=day; Inc(r,"friendship"); }
                Count(s,"talk");
                Count(s,"talk:"+id);
                return null;
            }
            if (r["lastGift"].S==day) return "GIFTED";
            if (creation)
            {
                var pic=s["creations"].Find(a["id"].S);
                if (pic["location"].S!="bag") return "NOT_OWNED";
                pic["location"]="given";
                pic["to"]=id;
                Count(s,"creation.gift");
                Count(s,"creation.gift:"+id);
                Inc(r,"friendship",4);
            }
            else
            {
                if (data["items"]["items"].Find(a["itemId"].S).Empty || !Spend(s,O(a["itemId"],1))) return "NO_ITEMS";
                s["memories"].Add(O("resident",id,"event","gift","target",a["itemId"],"day",day));
                Inc(r,"friendship",GiftLikes(data,id).Has(a["itemId"]) ? 4 : 2);
            }
            r["lastGift"]=day;
            Count(s,"gift");
            Count(s,"gift:"+id);
            return null;
        }
        static bool VisitedSince(Json s,string resident,string day) => s["exhibitions"].Rows.Any(e=>
            e["visits"].Rows.Any(v=>v["resident"].S==resident && string.CompareOrdinal(v["day"].S,day)>=0));
        static Json Newcomer() => O("met",false,"friendship",0,"lastTalk",Null,"lastGift",Null,"firstVisitDone",false);
        public static Json VisitsDue(Json s,Json clock,Json data=null)
        {
            var open=s["exhibitions"].Rows.Where(e=>e["state"].S=="open").ToArray();
            var due=new List<Json>();
            if (open.Length==0) return A();
            string day=clock["dayKey"].S;
            var tastes=data?["tastes"] ?? Missing;
            int came=People.Count(id=>VisitedSince(s,id,day));
            foreach (var id in People)
            {
                if (!Present(s,id) || VisitedSince(s,id,day)) continue;
                bool first=!s["residents"][id]["firstVisitDone"].B;
                uint hash=Roll(s["seed"]+":"+day+":"+id);
                var ex=id=="ryumi" ? open[0] : open[hash%open.Length];
                double odds=tastes.Truthy ? Chance(s,ex,data,id) : id=="ryumi" ? 60 : 45;
                if (id=="ryumi" ? first || Roll(s["seed"]+":"+ex["id"].S+":"+day)%100<odds : hash%100<odds)
                    due.Add(O("exhibitionId",ex["id"],"resident",id,"first",first));
            }
            double Turn(Json v) => v["resident"].S=="ryumi" && v["first"].B ? -1 : Roll(s["seed"]+":turn:"+day+":"+v["resident"].S);
            int room=Math.Max(0,(tastes.Truthy ? (int)tastes["visits"]["perDay"].N : 3)-came);
            return ArrayOf(due.OrderBy(Turn).Take(room));
        }
        public static Json VisitDue(Json s,Json clock,Json data=null) => VisitsDue(s,clock,data).First(v=>v["resident"].S=="ryumi").Or(Null);
    }
}
