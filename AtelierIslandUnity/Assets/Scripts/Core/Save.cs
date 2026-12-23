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
        static readonly string[] ChapterIds="move-in first-atelier old-museum market settlers lost-picture into-picture voyage landscape festival-prep festival".Split(' ');
        static void Migrate(Json s)
        {
            var previous=s["residents"];
            if (s["offers"].Length!=3 || s["instances"].Length!=3 || !previous["ryumi"]["firstVisitDone"].IsBool)
                throw new FormatException("INVALID_SAVE");
            s.Merge(InitialProgress(s["clock"]["lastDayKey"]));
            s["schemaVersion"]=2;
            foreach (var id in People) s["residents"][id].Merge(previous[id]);
            foreach (var k in s["transactions"].Keys)
            {
                var trade=Trade(s["transactions"][k]["type"].S) ?? throw new FormatException("INVALID_SAVE");
                Count(s,trade);
                if (trade=="return") Count(s,"appraise");
            }
            foreach (var k in s["appraisals"].Keys)
            {
                Count(s,"appraise");
                if (s["appraisals"][k]["correct"].Truthy) Count(s,"appraise.right");
            }
            foreach (var e in s["exhibitions"].Rows)
            {
                e["room"]="gallery";
                if (e["state"].S is "open" or "closed" or "settled")
                {
                    Count(s,"exhibit.open");
                    s["story"]["counts"]["exhibit.works"]=1;
                }
                if (e["settled"].Truthy) Count(s,"exhibit.close");
                foreach (var v in e["visits"].Rows)
                {
                    string id=v["resident"].S;
                    Count(s,"visit:"+id);
                    if (People.Contains(id)) s["residents"][id]["firstVisitDone"]=true;
                }
            }
            foreach (var m in s["mail"].Rows) if (m["read"].Truthy) Count(s,"mail.read");
        }
        static bool Distinct(Json list,bool ids=false)
        {
            var seen=new HashSet<string>();
            return list.IsArray && list.Rows.All(v=>{
                string k=ids?v["id"].S:v.S;
                return Key(k) && seen.Add(k);
            });
        }
        static bool Inventory(Json s,Json items,Func<Json,bool> day)
        {
            var ship=s["shipment"];
            var offers=s["offers"];
            var tx=s["transactions"];
            var app=s["appraisals"];
            double offset=(ship["n"].N-1)*3;
            if (!Positive(ship["n"]) || !day(ship["day"]) || !Positive(ship["today"]) || ship["today"].N>3 ||
                ship["today"].N>ship["n"].N || offers.Length<3 || offers.Rows.Take(3).Select(o=>o["artId"].S).Distinct().Count()!=3 ||
                !Safe(offset+3) || offers.Rows.Skip(3).Any(o=>o["status"].S!="sold")) return false;
            for (int j=0;j<3;j++) if (offers[j]["id"].S!="o"+Number(offset+j+1)) return false;
            var offered=new HashSet<string>();
            foreach (var o in offers.Rows)
            {
                string oid=o["id"].S;
                var i=items[o["instanceId"].S];
                string id=i["id"].S,owner=i["owner"].S;
                bool sold=o["status"].S=="sold";
                if (i.Empty || id!="i"+oid.Substring(1) || !offered.Add(id) || !i["artId"].Same(o["artId"]) || o["price"].N!=500 ||
                    owner=="loan" || (!sold && o["status"].S!="forSale") || !sold!=(i["location"].S=="shop")) return false;
                var g=s["guesses"][oid];
                if ((sold || g!=Missing) && (!Truth(g["verdict"]) || !Safe(g["at"].N) || g["reason"].S==null || !Points(g["points"]))) return false;
                string type=tx[i["transactionId"].S]["type"].S;
                if (sold)
                {
                    if (type!=(owner=="museum"?"instance.donate":owner=="sepio"?"instance.sell":"offer.buy")) return false;
                }
                else if (i["transactionId"]!=Null && type!="instance.return") return false;
                var v=app[id];
                if (v.Truthy && (!sold || !g.Truthy || !v["correct"].Same(v["truth"].Same(g["verdict"])))) return false;
                if (sold && owner!="player" && v["truth"].S!="original") return false;
            }
            var hints=s["hintsUsed"];
            if (s["guesses"].Keys.Any(k=>offers.Find(k).Empty) ||
                !hints.Keys.All(k=>!offers.Find(k).Empty && Money(hints[k]) && hints[k].N<=3)) return false;
            var loans=new HashSet<string>();
            foreach (var i in s["instances"].Rows)
            {
                string id=i["id"].S,loc=i["location"].S,owner=i["owner"].S;
                var t=tx[i["transactionId"].S];
                var loan=i["loan"];
                if (!Key(i["variantId"].S) || !Key(i["artId"].S) || !(loc is "bag" or "shop" or "returned" or "wall") ||
                    !(owner is "loan" or "player" or "museum" or "sepio") || i["transactionId"]!=Null && t["instanceId"].S!=id) return false;
                if (owner=="loan")
                {
                    if (t["type"].S!="loan.borrow") return false;
                    if (loc=="returned" && loan==Null) continue;
                    if (!(loc is "bag" or "wall") || !Key(loan["from"].S) || !loans.Add(i["artId"].S) ||
                        loan["exhibitionId"]!=Null && s["exhibitions"].Find(loan["exhibitionId"].S).Empty) return false;
                }
                else if (loan!=Null || loc=="shop" && owner!="sepio" || (owner=="player")!=(loc is "bag" or "wall") ||
                    !offered.Contains(id) && (owner!="sepio" || loc!="returned" || t["type"].S!="instance.return") ||
                    owner=="museum" && app[id]["truth"].S!="original") return false;
            }
            foreach (string id in tx.Keys)
            {
                var t=tx[id];
                string type=t["type"].S;
                bool trade=Trade(type)!=null;
                if (!Key(id) || !Key(type) || (trade || type=="loan.borrow" ? items[t["instanceId"].S].Empty : t["instanceId"]!=Null) ||
                    trade && t["amount"].N!=(type=="offer.buy"?-500:type=="instance.donate"?0:500) ||
                    !Safe(t["amount"].N) || !day(t["day"])) return false;
            }
            return loans.Count<=2 && app.Keys.All(k=>offered.Contains(k) && Truth(app[k]["truth"]) && day(app[k]["day"]) &&
                app[k]["correct"].IsBool && app[k]["regionHit"].IsBool);
        }

        static bool Exhibitions(Json s,Json items,Func<Json,bool> day)
        {
            var rooms=new HashSet<string>();
            var walls=new HashSet<string>();
            var visits=new HashSet<string>();
            var visitors=O();
            int opened=0,museums=0,max=0,closed=0;
            foreach (var e in s["exhibitions"].Rows)
            {
                string state=e["state"].S;
                if (!Regex.IsMatch(e["id"].S,@"^e[1-9][0-9]*\z") || !ValidPlan(e) || !(state is "draft" or "preview" or "open" or "settled" or "closed") ||
                    !e["visits"].IsArray || !Money(e["earnings"]) || e["earnings"].N!=e["fee"].N*e["visits"].Length ||
                    !e["settled"].Same(state=="settled") || (state is "draft" or "preview") && e["visits"].Length!=0) return false;
                if (state=="open" && !rooms.Add(e["room"].S)) return false;
                if (state is "open" or "settled" or "closed")
                {
                    opened++;
                    if (e["room"].S=="museum") museums++;
                    if (e["settled"].B) closed++;
                    max=Math.Max(max,e["placements"].Length);
                }
                var art=new HashSet<string>();
                bool study=false,archived=state is "settled" or "closed";
                foreach (var p in e["placements"].Rows)
                {
                    string id=p["instanceId"].S;
                    var i=items[id];
                    if (i.Empty || !art.Add(i["artId"].S)) return false;
                    if (archived) continue;
                    if (!i["loan"].Truthy && (i["owner"].S!="player" || !s["appraisals"][id].Truthy)) return false;
                    if (Altered(s,id)) study=true;
                    if (state=="draft") continue;
                    if (!walls.Add(id) || i["location"].S!="wall" || i["loan"].Truthy && !i["loan"]["exhibitionId"].Same(e["id"])) return false;
                }
                if (!archived && study!=(e["kind"].S=="study")) return false;
                foreach (var v in e["visits"].Rows)
                {
                    string id=v["resident"].S;
                    if (!day(v["day"]) || !Key(id) || !Key(v["comment"].S) || !visits.Add(v["day"].S+":"+id)) return false;
                    if (v["liking"]!=Missing && (!Money(v["liking"]) || v["liking"].N>100 || !Key(v["reaction"].S) || v["hint"]!=Null && !Key(v["hint"].S))) return false;
                    Inc(visitors,id);
                }
            }
            var c=s["story"]["counts"];
            return People.All(id=>s["residents"][id]["firstVisitDone"].B==visitors[id].Truthy && Get(c,"visit:"+id)==Get(visitors,id)) &&
                Get(c,"exhibit.open")==opened && Get(c,"exhibit.open:museum")==museums && Get(c,"exhibit.works")==max &&
                Get(c,"exhibit.close")==closed && s["instances"].Rows.All(i=>(i["location"].S=="wall")==walls.Contains(i["id"].S));
        }

        static bool SaveProgress(Json s,Func<Json,bool> day)
        {
            var story=s["story"];
            var c=story["counts"];
            var seen=story["seen"];
            var done=story["done"];
            int completed=done.Keys.Count();
            if (!Positive(story["chapter"]) || story["chapter"].N>11 || !story["finished"].IsBool || !c.IsObject ||
                !seen.IsObject || !done.IsObject || completed!=story["chapter"].N-(story["finished"].B?0:1) ||
                !done.Keys.All(k=>day(done[k])) || !c.Keys.All(k=>Key(k) && Money(c[k])) ||
                !seen.Keys.All(k=>day(seen[k]) && c["seen:"+k].N==1) || !ChapterIds.Take(completed).All(k=>done[k]!=Missing)) return false;
            var painting=s["painting"];
            var found=painting["found"];
            if (!Distinct(found) || !found.Rows.All(v=>Discoveries.Contains(v.S) && c["painting.find:"+v.S].N==1) ||
                !Money(painting["visits"]) || painting["visits"].N!=Get(c,"painting.enter") || found.Length!=Get(c,"painting.find") ||
                painting["home"]!=Missing && !Inside(painting["home"])) return false;
            if (Get(c,"gather")!=s["gathered"].Keys.Count() || Get(c,"creation")!=s["creations"].Length ||
                Get(c,"creation.gift")!=s["creations"].Rows.Count(x=>x["location"].S=="given") ||
                Get(c,"borrow")!=s["instances"].Rows.Count(i=>i["owner"].S=="loan") || Get(c,"mail.read")!=s["mail"].Rows.Count(m=>m["read"].B) ||
                s["decor"].Length>Get(c,"decor") || c.Keys.Any(k=>k.StartsWith("seen:",StringComparison.Ordinal) && seen[k.Substring(5)].Empty ||
                    k.StartsWith("fund:",StringComparison.Ordinal) && s["projects"][k.Substring(5)].Empty)) return false;
            bool Flags(Json obj) => obj.Keys.All(k=>obj[k].B && k.Length>11 && day(k.Substring(0,10)) && k[10]==':' && Key(k.Substring(11)));
            return Distinct(s["tools"]) && Distinct(s["unlocks"]) && Flags(s["gathered"]) && Flags(s["processedDays"]) &&
                s["items"].Keys.All(k=>Key(k) && Positive(s["items"][k])) &&
                s["projects"].Keys.All(k=>day(s["projects"][k]["day"]) && s["unlocks"].Has(k) && c["fund:"+k].N==1) &&
                s["requests"].Length<=2 && s["requests"].Rows.All(r=>day(r["day"]) && r["day"].Same(s["requests"][0]["day"]) && (r["state"].S is "open" or "done")) &&
                s["creations"].Rows.All(x=>day(x["day"]) && x["size"].N==16 && ValidPixels(x) && (x["location"].S is "bag" or "sold" or "wall" or "given") &&
                    (x["location"].S=="given" ? People.Contains(x["to"].S) : x["to"]==Null)) &&
                s["decor"].Rows.All(d=>Key(d["kind"].S) && Inside(O("area","outdoor","x",d["x"],"z",d["z"],"heading",d["rot"]))) &&
                People.All(id=>{
                    var r=s["residents"][id];
                    return r["met"].IsBool && Money(r["friendship"]) && r["firstVisitDone"].IsBool &&
                        (r["lastTalk"]==Null || day(r["lastTalk"])) && (r["lastGift"]==Null || day(r["lastGift"]));
                });
        }
        public static bool ValidateSave(Json s)
        {
            if (s==null || s["schemaVersion"].N!=2 || !Safe(s["seed"].N) || !Money(s["wallet"]) ||
                !Safe(s["clock"]["lastEpochMs"].N) || !Date(Today(s))) return false;
            if (!"guesses hintsUsed appraisals transactions processedDays settings player residents items shipment projects story painting gathered".Split(' ').All(k=>s[k].IsObject) ||
                !"records terrainDiff memories".Split(' ').All(k=>s[k].IsArray) ||
                !"offers instances exhibitions furniture mail decor creations requests".Split(' ').All(k=>Distinct(s[k],true))) return false;
            var p=s["player"];
            if (!Inside(p) || p["name"].S==null || p["islandName"].S==null) return false;
            var dates=new HashSet<string>();
            bool ValidDay(Json d) => dates.Contains(d.S) || Date(d.S) && string.CompareOrdinal(d.S,Today(s))<=0 && dates.Add(d.S);
            var items=O();
            foreach (var i in s["instances"].Rows) items[i["id"].S]=i;
            if (s["trust"]!=Missing && !(s["trust"].IsObject && Safe(s["trust"]["dent"].N) && s["trust"]["dent"].N>=0 && s["trust"]["dent"].N<=100 && ValidDay(s["trust"]["day"]))) return false;
            return Inventory(s,items,ValidDay) && SaveProgress(s,ValidDay) && Exhibitions(s,items,ValidDay) &&
                s["memories"].Rows.All(m=>ValidDay(m["day"]) && Key(m["resident"].S) && Key(m["event"].S) && Key(m["target"].S)) &&
                s["mail"].Rows.All(m=>ValidDay(m["day"]) && m["kind"].S=="postcard" && Key(m["from"].S) && Key(m["artId"].S) && Key(m["text"].S) && m["read"].IsBool) &&
                s["furniture"].Rows.All(ValidFurniture) && (s["furniture"].Length==0 || Accessible(s["furniture"]));
        }
        public static bool KnownWorks(Json state,Json data) => state["instances"].Rows.All(i=>
            !data["artworks"].Find(i["artId"].S).Empty && data["variants"].Rows.Any(v=>v["id"].Same(i["variantId"]) && v["artId"].Same(i["artId"])));
        static Json Checked(Json s) => ValidateSave(s) ? s : throw new FormatException("INVALID_SAVE");
        public static string Serialize(Json state) => Checked(state).ToString();
        public static Json ParseSave(string text)
        {
            var s=Json.Parse(text);
            if (s["schemaVersion"].N==1) Migrate(s);
            else if (s["residents"].IsObject && Founders.All(id=>s["residents"][id].IsObject)) // 住民が6人だったころの記録
                foreach (var id in People) if (s["residents"][id]==Missing) s["residents"][id]=Newcomer();
            return Checked(s);
        }
    }
}
