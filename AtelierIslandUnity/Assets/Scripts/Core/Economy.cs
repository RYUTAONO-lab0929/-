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
        public static Json ShopView(Json s,Json data,string shopId)
        {
            return ArrayOf(data["story"]["shops"].Find(shopId)["wares"].Rows.Select(w=>{
                var item=w["itemId"];
                var name=data["items"]["items"].Find(item.S)["name"].Or(item);
                string reason=!Unlocked(s,w["unlock"].S) ? "NOT_UNLOCKED" : s["wallet"].N<w["price"].N ? "NO_FUNDS" : null;
                return O("wareId",w["id"],"itemId",item,"name",name,"price",w["price"],"available",reason==null,"reason",reason);
            }));
        }
        static bool InSeason(Json f,Json clock)
        {
            if (f["months"].Truthy && !f["months"].Has(clock["month"])) return false;
            var hours=f["hours"];
            if (!hours.Truthy) return true;
            if (hours.Length!=2) return hours.Has(clock["hour"]);
            double from=hours[0].N,to=hours[1].N,h=clock["hour"].N;
            return from<to ? h>=from && h<to : h>=from || h<to;
        }
        static string Pick(Json table,uint hash)
        {
            var entries=table.IsArray ? table.Rows.Select(v=>v.S!=null ? O("itemId",v) : v) :
                table.Keys.Select(k=>O("itemId",k,"weight",table[k]));
            var pool=entries.ToArray();
            double n=hash/4294967296.0*pool.Sum(v=>v["weight"].Or(1).N);
            return pool.FirstOrDefault(v=>(n-=v["weight"].Or(1).N)<0)?["itemId"].S;
        }

        readonly struct Box
        {
            public readonly double Left,Top,Right,Bottom;
            public Box(double left,double top,double right,double bottom)
            {
                Left=left; Top=top; Right=right; Bottom=bottom;
            }
            public bool Overlaps(Box r) => Left<r.Right && Right>r.Left && Top<r.Bottom && Bottom>r.Top;
        }
        static Box Bounds(Json pos,double w,double d,double rot)
        {
            double x=pos["x"].N,z=pos["z"].N,c=Math.Abs(Math.Cos(rot)),sn=Math.Abs(Math.Sin(rot));
            double dx=(w*c+d*sn)/2,dz=(w*sn+d*c)/2;
            return new Box(x-dx,z-dz,x+dx,z+dz);
        }
        static Box Obstacle(Json b)
        {
            if (b.IsArray) return new Box(b[0].N,b[1].N,b[0].N+b[2].N,b[1].N+b[3].N);
            if (b["r"]!=Missing) return Bounds(b,b["r"].N*2,b["r"].N*2,0);
            if (b["x2"]!=Missing) return new Box(b["x1"].N,b["z1"].N,b["x2"].N,b["z2"].N);
            if (b["w"]!=Missing) return Bounds(b,b["w"].N,b["d"].Or(b["h"]).N,0);
            return new Box(b["left"].Or(b["x0"]).Or(b["minX"]).N,b["top"].Or(b["z0"]).Or(b["minZ"]).N,
                b["right"].Or(b["x1"]).Or(b["maxX"]).N,b["bottom"].Or(b["z1"]).Or(b["maxZ"]).N);
        }
        static string Place(Json s,Json a,Json data)
        {
            Json Size(Json d) => data["items"]["items"].Find(d["kind"].S)["decor"];
            Box Footprint(Json d) => Bounds(d,Size(d)["w"].N,Size(d)["d"].N,d["rot"].N);
            var pos=a.Fields("kind","x","z","rot");
            if (pos["rot"]==Missing) pos["rot"]=0;
            if (Size(pos).Empty || !Finite(pos["x"]) || !Finite(pos["z"]) || !Finite(pos["rot"])) return "INVALID";
            var b=Footprint(pos);
            var island=data["island"];
            if (b.Left<0 || b.Top<0 || b.Right>island["size"]["width"].Or(112).N || b.Bottom>island["size"]["height"].Or(96).N ||
                island["keepClear"].Rows.Any(r=>b.Overlaps(Obstacle(r))) || s["decor"].Rows.Any(d=>b.Overlaps(Footprint(d)))) return "BLOCKED";
            if (!Spend(s,O(a["kind"],1))) return "NO_ITEMS";
            Count(s,"decor");
            var entry=O("id","d"+s["story"]["counts"]["decor"]);
            entry.Merge(pos);
            s["decor"].Add(entry);
            return null;
        }

        static string Economy(Json s,Json a,Json data,Json events,Json clock)
        {
            var items=data["items"];
            var island=data["island"];
            string day=Today(s),spotId=a["spotId"].S;
            var n=a["n"]==Missing ? (Json)1 : a["n"];
            switch (a["type"].S)
            {
                case "gather":
                    var spot=island["gather"].Find(spotId);
                    if (spot.Empty) return "NOT_FOUND";
                    if (!Unlocked(s,spot["unlock"].S)) return "NOT_UNLOCKED";
                    string key=day+":"+spotId;
                    if (s["gathered"][key].Truthy) return "GATHERED";
                    if (!InSeason(spot,clock)) return "WRONG_TIME";
                    string id=spot["itemId"].S ?? Pick(spot["table"],Roll(s["seed"]+":"+key));
                    if (items["items"].Find(id).Empty) return "NOT_FOUND";
                    AddItem(s,id,1);
                    s["gathered"][key]=true;
                    Count(s,"gather");
                    Count(s,"gather:"+id);
                    events.Add(O("type","gathered","itemId",id));
                    break;
                case "fish.land":
                    var water=island["fishing"].Find(spotId);
                    if (water.Empty || !a["hit"].IsBool) return "INVALID";
                    if (!Unlocked(s,water["unlock"].S)) return "NOT_UNLOCKED";
                    if (!a["hit"].B) break;
                    var fish=Pick(ArrayOf(items["fish"].Rows.Where(f=>InSeason(f,clock))),
                        Roll(s["seed"]+":"+day+":"+s["story"]["counts"]["fish"].Or(0)));
                    if (string.IsNullOrEmpty(fish)) return "WRONG_TIME";
                    AddItem(s,fish,1);
                    Count(s,"fish");
                    events.Add(O("type","fish.landed","itemId",fish));
                    break;
                case "craft":
                    var recipe=items["recipes"].Find(a["recipeId"].S);
                    if (recipe.Empty || !Positive(n)) return "INVALID";
                    if (recipe["tool"].Truthy && !s["tools"].Has(recipe["tool"])) return "NOT_UNLOCKED";
                    if (!Spend(s,recipe["needs"],n.N)) return "NO_ITEMS";
                    AddItem(s,recipe["out"].S,recipe["n"].N*n.N);
                    Count(s,"craft",n.N);
                    Count(s,"craft:"+recipe["id"].S,n.N);
                    break;
                case "item.sell":
                    var item=items["items"].Find(a["itemId"].S);
                    if (item.Empty || !Positive(a["n"])) return "INVALID";
                    if (!Spend(s,O(item["id"],n))) return "NO_ITEMS";
                    Inc(s,"wallet",item["sell"].N*n.N);
                    Count(s,"sell.item",n.N);
                    break;
                case "shop.buy":
                    string wid=a["wareId"].S;
                    var shop=data["story"]["shops"].First(sh=>!sh["wares"].Find(wid).Empty);
                    var ware=ShopView(s,data,shop["id"].S).First(w=>w["wareId"].S==wid);
                    if (ware.Empty) return "NOT_FOUND";
                    if (!ware["available"].B) return ware["reason"].S;
                    Inc(s,"wallet",-ware["price"].N);
                    AddItem(s,ware["itemId"].S,1);
                    Count(s,"shop.buy");
                    Count(s,"shop.buy:"+wid);
                    break;
                case "creation.save": return SavePicture(s,a,items,events);
                case "creation.sell":
                    var pic=s["creations"].Find(a["id"].S);
                    if (pic["location"].S!="bag") return "NOT_OWNED";
                    var tx=s["transactions"];
                    if (tx.Keys.Any(k=>tx[k]["type"].S=="creation.sell" && tx[k]["day"].S==day)) return "SOLD_TODAY";
                    pic["location"]="sold";
                    Inc(s,"wallet",1000);
                    break;
                case "decor.place": return Place(s,a,data);
                case "decor.remove":
                    var d=s["decor"].Find(a["id"].S);
                    if (d.Empty) return "NOT_FOUND";
                    AddItem(s,d["kind"].S,1);
                    s["decor"].Remove(d);
                    break;
                default: return "UNKNOWN_ACTION";
            }
            return null;
        }
        static string SavePicture(Json s,Json a,Json items,Json events)
        {
            var old=s["creations"].Find(a["id"].S);
            if (!a["id"].Empty && old["location"].S!="bag") return "NOT_OWNED";
            if (!ValidPixels(a)) return "INVALID";
            var colors=new HashSet<string>(StringComparer.OrdinalIgnoreCase){"#fbf6ea","#2b2433"};
            foreach (var item in items["items"].Rows)
                if (item["kind"].S=="pigment" && s["items"][item["id"].S].Truthy) colors.Add(item["color"].S);
            string Color(Json pic,int i) => pic["palette"][Hex(pic["cells"].S[i])].S;
            for (int i=0;i<256;i++)
            {
                string color=Color(a,i);
                if (!colors.Contains(color) && (old.Empty || !string.Equals(Color(old,i),color,StringComparison.OrdinalIgnoreCase))) return "NO_ITEMS";
            }
            string id=old["id"].S ?? "c"+(s["creations"].Length+1);
            var picture=O("id",id,"title",a["title"],"size",16,"palette",a["palette"].Clone(),"cells",a["cells"],
                "day",Today(s),"location","bag","to",Null);
            if (!old.Empty) old.Merge(picture);
            else { s["creations"].Add(picture); Count(s,"creation"); }
            events.Add(O("type","creation.saved","id",id));
            return null;
        }
    }
}
