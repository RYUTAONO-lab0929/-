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
        static readonly string[] People = "ryumi perne sepio mimosa grano nocta polka fuki loupe marino coco oribe".Split(' ');
        // 物語に出てくる最初の6人と、島に来るきっかけ（書いていない3人は初めからいる）
        static readonly string[] Founders = People.Take(6).ToArray();
        public static readonly Dictionary<string,string> Arrivals = new Dictionary<string,string> {
            {"mimosa","mimosa"},{"grano","grano"},{"nocta","nocta"},{"polka","market"},{"fuki","bridge"},
            {"loupe","archive"},{"marino","ferry"},{"coco","flowerfield"},{"oribe","garden"}
        };
        static readonly string[] Discoveries = "viewpoint boat foam fuji shell-cave".Split(' ');
        static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
        static bool Safe(double n) => Math.Abs(n) <= 9007199254740991 && n == Math.Truncate(n);
        static bool Money(Json v) => Safe(v.N) && v.N >= 0;
        static bool Positive(Json v) => Safe(v.N) && v.N > 0;
        static bool Finite(Json v) => !double.IsInfinity(v.N) && !double.IsNaN(v.N);
        static bool Unit(Json v) => v.N >= 0 && v.N <= 1;
        static bool Key(string s) => s != null && s.Any(c => c == '\u0085' || !(char.IsWhiteSpace(c) || c == '\ufeff'));
        static bool Date(string day) => DateTime.TryParseExact(day,"yyyy-MM-dd",Inv,DateTimeStyles.None,out _);
        static DateTime Day(string day) => DateTime.ParseExact(day,"yyyy-MM-dd",Inv);
        static bool Inside(Json a)
        {
            var (w,h) = a["area"].S switch {
                "outdoor" => (112,96), "gallery" => (10,8), "museum" => (20,12),
                "painting" => (48,40), "abroad" => (12,9), _ => (-1,-1)
            };
            return Finite(a["heading"]) && a["x"].N >= 0 && a["z"].N >= 0 && a["x"].N <= w && a["z"].N <= h;
        }
        static bool Unlocked(Json s,string id) => string.IsNullOrEmpty(id) || s["unlocks"].Has(id);
        static bool Present(Json s,string id) => People.Contains(id) && Unlocked(s,Arrivals.TryGetValue(id,out var by) ? by : null);
        static string Today(Json s) => s["clock"]["lastDayKey"].S;

        // for..of yields code points, charCodeAt(0) uses only the leading UTF-16 code unit.
        internal static uint Roll(string text)
        {
            unchecked
            {
                uint h = 2166136261;
                for (int i=0; i<text.Length; i++)
                {
                    h = (h ^ text[i]) * 16777619;
                    if (char.IsSurrogatePair(text,i)) i++;
                }
                h = (h ^ (h >> 15)) * 2246822507;
                return h ^ (h >> 13);
            }
        }
        static double Get(Json obj,string k) => obj[k].Or(0).N;
        static void Inc(Json obj,string k,double n=1) => obj[k] = Get(obj,k)+n;
        static void Count(Json s,string k,double n=1) => Inc(s["story"]["counts"],k,n);
        static void AddItem(Json s,string k,double n)
        {
            Inc(s["items"],k,n);
            if (s["items"][k].N == 0) s["items"].Delete(k);
        }
        static bool Spend(Json s,Json items,double n=1)
        {
            if (!items.Keys.All(k => Positive(items[k]) && s["items"][k].N >= items[k].N*n)) return false;
            foreach (var k in items.Keys) AddItem(s,k,-items[k].N*n);
            return true;
        }
        static void Grant(Json s,Json reward)
        {
            Inc(s,"wallet",reward.IsNumber ? reward.N : Get(reward,"wallet"));
            foreach (var k in reward["items"].Keys) AddItem(s,k,reward["items"][k].N);
            foreach (var k in new[]{"tools","unlocks"})
                foreach (var id in reward[k].Rows) if (!s[k].Has(id)) s[k].Add(id);
        }
        static int Hex(char c) => "0123456789abcdef".IndexOf(char.ToLowerInvariant(c));
        static bool ValidPixels(Json a)
        {
            var p=a["palette"];
            return a["title"].S != null && p.Length >= 1 && p.Length <= 16 &&
                p.Rows.All(c => c.S != null && Regex.IsMatch(c.S,@"^#[a-fA-F0-9]{6}\z")) &&
                a["cells"].S?.Length == 256 && a["cells"].S.All(c => Hex(c)>=0 && Hex(c)<p.Length);
        }

        static void Cargo(Json s,Json data,IEnumerable<Json> works,uint seed,double shipment)
        {
            uint n=unchecked(seed*2654435761u);
            int Pick(int size)
            {
                n=unchecked(n*1664525u+1013904223u);
                return (int)(n/4294967296.0*size);
            }
            // 船荷が進むほど、ちがいの小さい模写が来る。本物が来る割合は、模写の数が増えても変わらない（三つに一つ、かつ三点に一点は必ず）
            var (from,to)=shipment<=2 ? (1,2) : shipment<=5 ? (1,3) : shipment<=9 ? (2,4) : (3,5);
            var all=works.Select(a=>data["variants"].Rows.Where(v=>v["artId"].Same(a["id"])).ToArray()).ToArray();
            var selected=all.Select(pool=>
            {
                var copies=pool.Where(v=>v["truth"].S=="altered").ToArray(); var fit=copies.Where(v=>v["difficulty"].N>=from && v["difficulty"].N<=to).ToArray();
                bool real=Pick(3)==0; if (fit.Length==0) fit=copies; var copy=fit[Pick(fit.Length)];
                return real ? pool.First(v=>v["truth"].S=="original") : copy;
            }).ToArray();
            if (!selected.Any(v=>v["truth"].S=="original"))
            {
                int i=Pick(3);
                selected[i]=all[i].First(v=>v["truth"].S=="original");
            }
            var offers=A();
            for (int i=0;i<selected.Length;i++)
            {
                string suffix=Number((shipment-1)*3+i+1);
                var v=selected[i];
                s["instances"].Add(O("id","i"+suffix,"variantId",v["id"],"artId",v["artId"],"owner","sepio",
                    "location","shop","loan",Null,"transactionId",Null));
                offers.Add(O("id","o"+suffix,"instanceId","i"+suffix,"artId",v["artId"],"price",500,"status","forSale"));
            }
            foreach (var o in s["offers"].Rows.Where(o=>o["status"].S=="sold")) offers.Add(o);
            s["offers"]=offers;
        }
        static string NextShipment(Json s,Json data)
        {
            var ship=s["shipment"];
            string day=Today(s);
            bool same=ship["day"].S==day;
            if (same && ship["today"].N>=3) return "COME_TOMORROW";
            var left=s["offers"].Rows.Where(o=>o["status"].S=="forSale");
            if (left.Any() && (Day(day)-Day(ship["day"].S)).Days<3) return "STILL_FOR_SALE";
            ship["today"]=same ? ship["today"].N+1 : 1;
            ship["day"]=day;
            Inc(ship,"n");
            uint seed=Roll(s["seed"]+":ship:"+ship["n"]);
            var owned=new HashSet<string>(s["instances"].Rows.Where(i=>i["owner"].S is "player" or "museum" || i["loan"].Truthy)
                .Select(i=>i["artId"].S));
            var works=data["artworks"].Rows.OrderBy(a=>owned.Contains(a["id"].S)).ThenBy(a=>Roll(seed+":"+a["id"].S)).Take(3);
            foreach (var o in left)
            {
                s["instances"].Find(o["instanceId"].S)["location"]="returned";
                s["guesses"].Delete(o["id"].S);
                s["hintsUsed"].Delete(o["id"].S);
            }
            s["instances"]=ArrayOf(s["instances"].Rows.Where(i=>i["location"].S!="returned" || i["transactionId"].Truthy || i["owner"].S!="sepio"));
            Cargo(s,data,works,seed,ship["n"].N);
            return null;
        }
        static string Borrow(Json s,Json a,Json data)
        {
            if (s["player"]["area"].S!="abroad" || !s["projects"]["ferry"].Truthy) return "NOT_UNLOCKED";
            var v=data["variants"].First(x=>x["artId"].Same(a["artId"]) && x["truth"].S=="original");
            if (v.Empty) return "NOT_FOUND";
            var items=s["instances"].Rows;
            if (items.Count(i=>i["loan"].Truthy)>=2 || items.Any(i=>i["artId"].Same(a["artId"]) &&
                (i["owner"].S=="player" || i["loan"].Truthy))) return "UNAVAILABLE";
            if (!a["exhibitionId"].Empty && s["exhibitions"].Find(a["exhibitionId"].S)["state"].S!="draft") return "INVALID";
            Count(s,"borrow");
            s["instances"].Add(O("id","l"+s["story"]["counts"]["borrow"],"variantId",v["id"],"artId",a["artId"],
                "owner","loan","location","bag","loan",O("from","abroad","exhibitionId",a["exhibitionId"].Or(Null)),"transactionId",a["txId"]));
            return null;
        }
    }
}
