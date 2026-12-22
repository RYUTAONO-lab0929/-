using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using static Atelier.Core.Json;

namespace Atelier.Core
{
    public static class Lines
    {
        public static string SeasonOf(int month,string hemisphere="north")
        {
            if (month==0) return null;
            int m=hemisphere=="south" ? (month+5)%12+1 : month;
            return m switch { 3 or 4 or 5=>"春",6 or 7 or 8=>"夏",9 or 10 or 11=>"秋",12 or 1 or 2=>"冬",_=>null };
        }
        public static Json DecodeShard(Json shard)
        {
            if (shard==null) return A();
            return ArrayOf(shard["entries"].Rows.Select(e=>O("id",e[0],"kind",e[1].Truthy?"composed":"written",
                "resident",shard["resident"],"topic",shard["topic"],
                "lines",ArrayOf(e[2].Rows.Select(i=>shard["strings"][(int)i.N])),"when",shard["whens"][(int)e[3].N])));
        }
        public static bool Matches(Json when,Json context=null)
        {
            var c=context ?? Null;
            foreach (var k in (when??Null).Keys)
            {
                var v=when[k];
                var field=c[k];
                switch (k)
                {
                    case "weather": case "artId": case "item": case "area": case "months":
                        if (k=="months") field=c["month"];
                        if (field.Empty || !v.Has(field)) return false;
                        break;
                    case "season":
                        if (field.Empty && c["month"].IsNumber && c["month"].N%1==0)
                            field=SeasonOf((int)c["month"].N,c["hemisphere"].S);
                        if (field.Empty || !v.Has(field)) return false;
                        break;
                    case "hours":
                        double h=c["hour"].N,from=v[0].N,to=v[1].N;
                        if (h%1!=0 || !(from==to || (from<to ? h>=from && h<to : h>=from || h<to))) return false;
                        break;
                    case "friendship": case "chapter":
                        if (!(field.N>=v[0].N && field.N<=v[1].N)) return false;
                        break;
                    case "unlocks":
                        if (!v.Rows.All(c["unlocks"].Has)) return false;
                        break;
                    case "notUnlocks":
                        if (!c["unlocks"].Truthy || v.Rows.Any(c["unlocks"].Has)) return false;
                        break;
                    default: return false;
                }
            }
            return true;
        }
        static readonly Regex Frame=new Regex(@"^(\w+\.\w+)\.(\w+)-(\w+)\.\w+\z",RegexOptions.ECMAScript);
        public static string[] FramesOf(string id)
        {
            var m=Frame.Match(id);
            if (!m.Success) return Array.Empty<string>();
            var g=m.Groups;
            return new[]{g[1].Value+".A"+g[2].Value,g[1].Value+".B"+g[3].Value};
        }
        static double Weight(Json entry)
        {
            var w=entry["when"];
            double n=entry["kind"].S=="written"?4:1;
            if (w["artId"].Truthy || w["item"].Truthy) n*=6;
            if (w["area"].Truthy) n*=3;
            if (w["weather"].Truthy || w["hours"].Truthy || w["months"].Truthy) n*=2;
            if (w["season"].Truthy || w["friendship"].Truthy) n*=1.5;
            return n;
        }
        static bool Relevant(Json shard,Json q) => shard["resident"].Same(q["resident"]) &&
            (q["topic"].Truthy ? shard["topic"].Same(q["topic"]) : !(shard["topic"].S is "gift" or "festival"));
        static string Text(Json v) => v==Missing?"undefined":v.S??v.ToString();
        public static Json PickLine(Json shards,Json query=null)
        {
            var q=query??Null;
            var all=(shards??Null).Rows.Where(s=>Relevant(s,q)).SelectMany(s=>DecodeShard(s).Rows)
                .Where(e=>Matches(e["when"],q["context"])).ToArray();
            if (all.Length==0) return Null;
            var recent=q["recent"];
            var used=new Dictionary<string,int>();
            var frames=new HashSet<string>();
            for (int i=0;i<recent.Length;i++)
            {
                used[recent[i].S]=i;
                if (i>=recent.Length-30) frames.UnionWith(FramesOf(recent[i].S));
            }
            var pool=all.Where(e=>!used.ContainsKey(e["id"].S)).ToArray();
            var fresh=pool.Where(e=>!FramesOf(e["id"].S).Any(frames.Contains)).ToArray();
            if (fresh.Length>0) pool=fresh;
            Json selected;
            if (pool.Length==0) selected=all.OrderBy(e=>used[e["id"].S]).First();
            else
            {
                pool=pool.OrderBy(e=>e["id"].S,StringComparer.Ordinal).ToArray();
                uint hash=Game.Roll(Text(q["seed"])+":"+Text(q["resident"])+":"+Text(q["topic"].Or("")));
                double n=hash/4294967296.0*pool.Sum(Weight);
                selected=pool.FirstOrDefault(e=>(n-=Weight(e))<0) ?? pool.Last();
            }
            return selected.Fields("id","lines").Clone();
        }
        public static Json ShardPaths(Json index,Json query=null)
        {
            var q=query??Null;
            return ArrayOf(index["shards"].Rows.Where(s=>Relevant(s,q) && (!s["bucket"].Truthy ||
                q["artId"].Truthy && Game.Roll(Text(q["artId"]))%s["bucket"][1].N==s["bucket"][0].N)).Select(s=>s["path"]));
        }
    }
}
