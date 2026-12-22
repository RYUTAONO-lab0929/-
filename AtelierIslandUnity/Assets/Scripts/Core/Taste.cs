// 住民の好みと、展示のお気に入り度。ブラウザ版 src/core/taste.js と同じ計算。
using System;
using System.Collections.Generic;
using System.Linq;
using static Atelier.Core.Json;

namespace Atelier.Core
{
    public static partial class Game
    {
        static bool Near(Json range,double v) => v>=range[0].N && v<=range[1].N;
        static double Clamp(double v,double low,double high) => Math.Max(low,Math.Min(high,v));
        static bool Lit(Json spec,Json light) => (!spec["intensity"].Truthy || Near(spec["intensity"],light["intensity"].N)) &&
            (!spec["temperature"].Truthy || Near(spec["temperature"],light["temperature"].N));
        static string Artist(Json art) => art["artist"].S ?? art["artist"]["ja"].S;
        static bool Themed(Json[] arts,Json tastes)
        {
            if (arts.Length<2) return false;
            bool Same(Func<Json,string> f) => !string.IsNullOrEmpty(f(arts[0])) && arts.All(a=>f(a)==f(arts[0]));
            return Same(a=>a["hue"].S) || Same(Artist) ||
                tastes["works"][arts[0]["id"].S].Rows.Any(m=>arts.All(a=>tastes["works"][a["id"].S].Has(m)));
        }
        public static Json Fondness(Json s,Json ex,Json data,string resident)
        {
            Json T=data["tastes"],t=T["residents"][resident],p=T["points"];
            var arts=ex["placements"].Rows.Select(x=>data["artworks"].Find(s["instances"].Find(x["instanceId"].S)["artId"].S)).Where(a=>!a.Empty).ToArray();
            int n=Math.Max(1,arts.Length);
            double Share(string key,Func<Json,bool> test) => Math.Floor(p[key].N*arts.Count(test)/n);
            var got=new (string key,double v)[] {
                ("hue",Share("hue",a=>t["hues"].Has(a["hue"]))),
                ("motif",Share("motif",a=>T["works"][a["id"].S].Rows.Any(m=>t["motifs"].Has(m)))),
                ("wall",t["walls"].Has(ex["wallColor"])?p["wall"].N:0),
                ("light",Lit(T["lights"][t["light"].S],ex["light"])?p["light"].N:0),
                ("floor",ex["floor"].Same(t["floor"])?p["floor"].N:0),
                ("music",ex["music"].Same(t["music"])?p["music"].N:0),
                ("theme",Themed(arts,T)?p["theme"].N:0)
            };
            double over=Math.Max(0,ex["fee"].N-t["fee"].N),fee=Math.Min(p["feeMax"].N,Math.Floor(over/p["feeStep"].N));
            double score=Clamp(p["base"].N+got.Sum(g=>g.v)+(t["kind"].Same(ex["kind"])?p["kind"].N:0)-fee,0,100);
            var gains=got.Where(g=>g.v*2<p[g.key].N && (g.key!="theme" || n>1))
                .Select(g=>O("key",g.key,"gain",p[g.key].N-g.v)).OrderByDescending(g=>g["gain"].N).ToList();
            if (fee>0) gains.Insert(0,O("key","fee","gain",fee));
            return O("score",score,"band",Band(score,T),"themed",got[6].v>0,"over",over,"gains",ArrayOf(gains));
        }
        static string Band(double score,Json T) => score>=T["bands"]["love"].N?"love":score>=T["bands"]["like"].N?"like":"calm";
        static double Chance(Json s,Json ex,Json data,string resident)
        {
            Json f=Fondness(s,ex,data,resident),v=data["tastes"]["visits"];
            return Clamp(v["base"].N+Math.Floor(f["score"].N*v["rate"].N/100)-Math.Floor(f["over"].N/v["feeStep"].N),v["least"].N,v["most"].N);
        }
        static Json PickOne(Json list,uint n) => list[(int)(n%list.Length)];
        static Json Reaction(Json s,Json ex,Json data,string resident,string day)
        {
            Json T=data["tastes"],t=T["residents"][resident],words=data["reactions"][resident],f=Fondness(s,ex,data,resident);
            uint n=Roll(s["seed"]+":say:"+resident+":"+day),m=n>>4;
            var lines=f["themed"].B && m%2==0 ? words["theme"] : ex["kind"].S=="study" && m%3==0 ? words["study"] : words[f["band"].S];
            Json hint=Null;
            var gains=f["gains"];
            if (f["band"].S!="love" && gains.Length>0)
            {
                string key=gains[0]["key"].S=="fee" ? "fee" : gains[(int)((n>>8)%Math.Min(3,gains.Length))]["key"].S;
                string name=key switch {
                    "hue" => PickOne(t["hues"],n>>12).S+"色", "motif" => T["motifs"][PickOne(t["motifs"],n>>12).S].S,
                    "wall" => T["walls"][PickOne(t["walls"],n>>12).S].S, "light" => T["lights"][t["light"].S]["name"].S,
                    "floor" => T["floors"][t["floor"].S].S, "music" => T["songs"][t["music"].S].S, _ => null
                };
                string text=PickOne(words["hints"][key],n>>16).S;
                hint=name==null ? text : text.Replace("{"+key+"}",name);
            }
            return O("liking",f["score"],"reaction",PickOne(lines,n>>20),"hint",hint);
        }
        /// 島の評判。最近20回の来訪を、新しいほど重く平均する。来訪がなければ null
        public static Json Reputation(Json s,Json data)
        {
            var all=s["exhibitions"].Rows.SelectMany(e=>e["visits"].Rows).Where(v=>v["liking"].IsNumber)
                .OrderBy(v=>v["day"].S,StringComparer.Ordinal).ToList();
            all=all.Skip(Math.Max(0,all.Count-20)).ToList();
            if (all.Count==0) return Null;
            double score=Math.Floor(all.Select((v,i)=>v["liking"].N*(i+1)).Sum()/(all.Count*(all.Count+1)/2));
            return O("score",score,"visits",(double)all.Count,"band",Band(score,data["tastes"]));
        }
    }
}
