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
        public static Json MakeClock(double epochMs,string timeZoneId)
        {
            if (!Safe(epochMs) || timeZoneId==null) throw new ArgumentOutOfRangeException("INVALID_CLOCK");
            var local=TimeZoneInfo.ConvertTime(DateTimeOffset.FromUnixTimeMilliseconds((long)epochMs),TimeZoneInfo.FindSystemTimeZoneById(timeZoneId));
            return O("epochMs",epochMs,"dayKey",local.ToString("yyyy-MM-dd",Inv),"hour",local.Hour,"minute",local.Minute,"month",local.Month);
        }
        public static Json CreateGame(long seed,Json clock,Json data)
        {
            var s=O("schemaVersion",2,"seed",seed,"clock",O("lastEpochMs",clock["epochMs"],"lastDayKey",clock["dayKey"]),"wallet",1500);
            s.Merge(InitialProgress(clock["dayKey"]));
            s["instances"]=A();
            Cargo(s,data,data["artworks"].Rows.Take(3),unchecked((uint)seed),1);
            s.Merge(O("player",O("area","outdoor","x",56,"z",88,"heading",0,"name","","islandName",""),
                "guesses",O(),"hintsUsed",O(),"appraisals",O(),"transactions",O(),"exhibitions",A(),"furniture",A(),
                "memories",A(),"mail",A(),"processedDays",O(),"unlocks",A(),"records",A(),"terrainDiff",A(),"settings",O()));
            return s;
        }
        static Json Variant(Json s,Json data,Json o) => data["variants"].Find(s["instances"].Find(o["instanceId"].S)["variantId"].S);
        public static Json PublicOffers(Json s,Json data) => ArrayOf(s["offers"].Rows.Select(o=>{
            var g=s["guesses"][o["id"].S];
            var guess=g.Empty ? Null : O("verdict",g["verdict"].S=="original"?"真作":"模写","points",g["points"].Clone(),"at",g["at"]);
            return O("offerId",o["id"],"artId",o["artId"],"asset",Variant(s,data,o)["asset"],
                "referenceAsset",data["artworks"].Find(o["artId"].S)["image"]["path"],"price",o["price"],"status",o["status"],"guess",guess);
        }));
        public static Json HintsFor(Json s,Json data,string id)
        {
            var o=s["offers"].Find(id);
            if (o.Empty) return A();
            var v=Variant(s,data,o);
            if (v["truth"].S=="original")
            {
                var pool=data["variants"].Rows.Where(x=>x["artId"].Same(o["artId"]) && x["truth"].S=="altered").ToArray();
                if (pool.Length>0) v=pool[Roll(s["seed"]+":hint:"+id)%pool.Length];
            }
            return ArrayOf(v["hints"].Rows.Take((int)Get(s["hintsUsed"],id)));
        }

        static string Message(string code) => code switch {
            "NO_FUNDS"=>"パレットが足りません。","NO_ITEMS"=>"持ちものが足りません。","NOT_UNLOCKED"=>"まだ利用できません。",
            "BLOCKED_EXIT"=>"出口と展示壁までの通り道を空けてください。","BLOCKED"=>"そこには置けません。通り道を空けてください。",
            "GATHERED"=>"きょうはもう採りました。","GIFTED"=>"きょうはもう贈りました。","WRONG_TIME"=>"時間や季節を変えてみましょう。",
            "VISITED"=>"きょうはもう来てくれました。","STILL_FOR_SALE"=>"売り切れるか、船が来てから三日たつと、次の船を呼べます。",
            "COME_TOMORROW"=>"次の船は明日です。","SOLD_TODAY"=>"きょうの買い手は、もう帰りました。また、あした。","DONE"=>"もう済んでいます。",
            "SOLD"=>"この作品は売り切れです。","NOT_OWNED"=>"持ち物にない作品です。","IN_USE"=>"展示中または貸出中です。",
            "NO_GUESS"=>"先に予想を記録しましょう。","LAST_PIECE"=>"最初の一枚展をひらくまで、この一枚は手もとに残しておきましょう。",
            _=>"この操作はできません。"
        };
        static string Trade(string type) => type switch {
            "offer.buy"=>"buy","instance.return"=>"return","instance.sell"=>"sell.art","instance.donate"=>"donate",_=>null
        };
        static bool RequiresTx(string t) => Trade(t)!=null || t is "item.sell" or "shop.buy" or "request.done" or "project.fund"
            or "creation.sell" or "gather" or "craft" or "creation.save" or "creation.gift" or "resident.gift"
            or "decor.place" or "decor.remove" or "loan.borrow" or "painting.find";

        public static Result Dispatch(Json state,Json action,Json clock,Json data)
        {
            Result Fail(string code="INVALID",bool specific=false) => new Result(state,A(),code,Message(!specific && code=="NOT_OWNED" ? "" : code));
            var a=action ?? Null;
            string type=a["type"].S, tx=a["txId"].S;
            if (type==null || clock==null || !Safe(clock["epochMs"].N) || !Date(clock["dayKey"].S)) return Fail();
            if (a["txId"]!=Missing || RequiresTx(type) || type=="fish.land" && a["hit"].Truthy)
            {
                if (!Key(tx)) return Fail("INVALID_TX");
                if (state["transactions"][tx]!=Missing) return new Result(state,A());
            }
            string day=string.CompareOrdinal(clock["dayKey"].S,Today(state))>0 ? clock["dayKey"].S : Today(state);
            var time=O("lastDayKey",day,"lastEpochMs",Math.Max(clock["epochMs"].N,state["clock"]["lastEpochMs"].N));
            var events=A();
            if (type=="player.move")
            {
                string area=a["area"].S;
                if (!Inside(a) || area=="abroad" && state["projects"]["ferry"].Empty || area=="painting" && !Unlocked(state,"portal")) return Fail();
                if (tx==null && Completed(state,data).Empty)
                {
                    var moved=O();
                    moved.Merge(state);
                    moved["clock"]=time;
                    moved["player"]=state["player"].Clone();
                    moved["player"].Merge(Position(a));
                    return new Result(moved,events);
                }
            }
            var s=state.Clone();
            s["clock"]=time;
            bool offer=type is "offer.buy" or "guess.record" or "hint.reveal";
            string trade=Trade(type);
            var o=s["offers"].First(x=>offer ? x["id"].Same(a["offerId"]) : x["instanceId"].Same(a["instanceId"]));
            var item=s["instances"].Find(o["instanceId"].S);
            if (offer || trade!=null || type=="appraise")
            {
                if (item.Empty) return Fail("NOT_FOUND");
                if (offer && o["status"].S=="sold") return Fail("SOLD");
                if (!offer && item["owner"].S!="player") return Fail("NOT_OWNED",true);
                if (!offer && (item["location"].S!="bag" || item["loan"].Truthy)) return Fail("IN_USE");
            }
            string oid=o["id"].S, iid=item["id"].S;
            double amount=0;
            switch (type)
            {
                case "guess.record":
                    var points=a["points"]==Missing ? A() : a["points"];
                    var reason=a["reason"]==Missing ? (Json)"" : a["reason"];
                    if (!Truth(a["verdict"]) || !Points(points) || reason.S==null) return Fail();
                    s["guesses"][oid]=O("verdict",a["verdict"],"points",ArrayOf(points.Rows.Select(p=>p.Fields("x","y"))),"reason",reason,"at",clock["epochMs"]);
                    break;
                case "hint.reveal":
                    s["hintsUsed"][oid]=Math.Min(3,Get(s["hintsUsed"],oid)+1);
                    break;
                case "offer.buy":
                    if (s["guesses"][oid].Empty) return Fail("NO_GUESS");
                    if (s["wallet"].N<o["price"].N) return Fail("NO_FUNDS");
                    amount=-o["price"].N;
                    o["status"]="sold";
                    item["owner"]="player";
                    item["location"]="bag";
                    break;
                case "appraise":
                    if (!s["appraisals"][iid].Empty) return Fail("APPRAISED");
                    var v=Variant(s,data,o);
                    var g=s["guesses"][oid];
                    bool hit=g["points"].Rows.Any(p=>v["regions"].Rows.Any(r=>p["x"].N>=r["x"].N-.02 &&
                        p["x"].N<=r["x"].N+r["w"].N+.02 && p["y"].N>=r["y"].N-.02 && p["y"].N<=r["y"].N+r["h"].N+.02));
                    bool correct=g["verdict"].Same(v["truth"]);
                    var result=O("truth",v["truth"],"correct",correct,"regionHit",hit);
                    s["appraisals"][iid]=result;
                    result["day"]=day;
                    Judge(s,data,result,day);
                    Count(s,"appraise");
                    if (correct) Count(s,"appraise.right");
                    var ev=O("type","appraised","instanceId",iid);
                    ev.Merge(result.Fields("truth","correct","regionHit"));
                    events.Add(ev);
                    break;
                case "instance.return":
                    if (!Altered(s,iid)) return Fail("NOT_RETURNABLE");
                    amount=o["price"].N;
                    item["owner"]="sepio";
                    if (s["offers"].Rows.Take(3).Contains(o)) { item["location"]="shop"; o["status"]="forSale"; }
                    else { item["location"]="returned"; s["offers"].Remove(o); s["hintsUsed"].Delete(oid); }
                    s["guesses"].Delete(oid);
                    s["appraisals"].Delete(iid);
                    break;
                case "instance.sell":
                case "instance.donate":
                    if (s["appraisals"][iid]["truth"].S!="original") return Fail("NOT_AUTHENTIC");
                    if (!s["residents"]["ryumi"]["firstVisitDone"].B && !s["instances"].Rows.Any(i=>i!=item && i["owner"].S=="player") &&
                        !s["offers"].Rows.Any(x=>x["status"].S=="forSale" && s["wallet"].N>=x["price"].N)) return Fail("LAST_PIECE");
                    if (type=="instance.sell") amount=o["price"].N;
                    item["owner"]=amount!=0 ? "sepio" : "museum";
                    item["location"]="returned";
                    break;
                default:
                    var error=Other(s,a,data,events,clock);
                    if (error!=null) return Fail(error);
                    break;
            }
            if (trade!=null)
            {
                item["transactionId"]=tx;
                if (type!="offer.buy") DiscardDrafts(s,iid);
                Inc(s,"wallet",amount);
                Count(s,trade);
            }
            if (tx!=null)
            {
                var instance=trade!=null ? item["id"] : type=="loan.borrow" ? s["instances"].Rows.Last()["id"] : Null;
                s["transactions"][tx]=O("type",type,"instanceId",instance,"amount",s["wallet"].N-state["wallet"].N,"day",day);
            }
            Advance(s,data,events);
            double balance=s["wallet"].N;
            foreach (var e in s["exhibitions"].Rows) if (e["state"].S=="open") balance+=e["earnings"].N;
            if (!Safe(balance) || s["wallet"].N<0 || !s["items"].Keys.All(k=>Safe(s["items"][k].N)) ||
                !s["story"]["counts"].Keys.All(k=>Safe(s["story"]["counts"][k].N))) return Fail();
            return new Result(s,events);
        }
        static bool Truth(Json v) => v.S is "original" or "altered";
        static bool Points(Json p) => p.IsArray && p.Rows.All(t=>Unit(t["x"]) && Unit(t["y"]));
        static Json Position(Json a) => a.Fields("area","x","z","heading");
        static string Other(Json s,Json a,Json data,Json events,Json clock)
        {
            string id=a["id"].S;
            switch (a["type"].S)
            {
                case "player.move": s["player"].Merge(Position(a)); break;
                case "shipment.next": return NextShipment(s,data);
                case "loan.borrow": return Borrow(s,a,data);
                case "resident.talk": case "resident.gift": case "creation.gift": return Social(s,a,data);
                case "gather": case "fish.land": case "craft": case "item.sell": case "shop.buy":
                case "creation.save": case "creation.sell": case "decor.place": case "decor.remove":
                    return Economy(s,a,data,events,clock);
                case "furniture.place":
                    int n=1;
                    while (!s["furniture"].Find("f"+n).Empty) n++;
                    var f=O("id","f"+n);
                    f.Merge(a.Fields("kind","x","z","w","d","rot"));
                    if (f["rot"]==Missing) f["rot"]=0;
                    if (!ValidFurniture(f)) return "INVALID";
                    s["furniture"].Add(f);
                    if (!Accessible(s["furniture"])) return "BLOCKED_EXIT";
                    break;
                case "furniture.remove":
                    var old=s["furniture"].Find(id);
                    if (old.Empty) return "INVALID";
                    s["furniture"].Remove(old);
                    break;
                case "tick": Deliver(s,data,clock["dayKey"].S,events); DailyRequests(s,data); break;
                case "mail.read":
                    var mail=s["mail"].Find(id);
                    if (mail.Empty) return "INVALID";
                    if (!mail["read"].B) Count(s,"mail.read");
                    mail["read"]=true;
                    break;
                case "settings.set": s["settings"].Merge(a["patch"].Clone()); break;
                case "profile.set":
                    foreach (var k in new[]{"name","islandName"}) if (a[k].S!=null) s["player"][k]=a[k];
                    break;
                default: return a["type"].S.StartsWith("exhibit.",StringComparison.Ordinal) || a["type"].S=="visit.complete"
                    ? Gallery(s,a,data,events,clock) : StoryAction(s,a,data,events);
            }
            return null;
        }
    }
}
