// 「アトリエじま だより」。ブラウザ版 src/core/news.js と同じ決まり。
using System;
using System.Collections.Generic;
using System.Linq;
using static Atelier.Core.Json;

namespace Atelier.Core
{
    public static partial class Game
    {
        static string DayBack(string day,int n) => Day(day).AddDays(-n).ToString("yyyy-MM-dd",System.Globalization.CultureInfo.InvariantCulture);
        static string Fill(string text,string key,object value) => text.Replace("{"+key+"}",value.ToString());
        static string HourBand(double hour) => hour<5?null:hour<12?"morning":hour<17?"noon":hour<20?"evening":"night";

        /// きょうの放送がまだなら true。夜ふかしの間は待って、朝5時から
        public static bool NewsDue(Json s,Json clock) => clock["hour"].N>=5 && s["clock"]["lastDayKey"].S==clock["dayKey"].S && string.CompareOrdinal(s["settings"]["news"].S ?? "",clock["dayKey"].S)<0;
        /// 放送を聞いた印。同じ時間帯のひとことも、済みにする
        public static Json NewsHeard(Json clock) => O("news",clock["dayKey"],"newsHour",clock["dayKey"].S+":"+(HourBand(clock["hour"].N) ?? "null"));

        /// skies は、きょうの天気を6時間ごとに4つ
        public static Json NewsView(Json s,Json data,Json clock,string[] skies)
        {
            Json N=data["news"],L=N["lines"]; string day=clock["dayKey"].S; var rows=new List<Json>();
            string Who(string id) => data["talk"]["residents"][id]["name"].S;
            void Add(string id,string text) => rows.Add(O("id",id,"head",N["heads"][id],"text",text));
            int now=(int)clock["hour"].N/6,turn=-1; string sky=skies[now];
            for (int i=now+1;i<skies.Length && turn<0;i++) if (skies[i]!=sky) turn=i;
            string change=turn<0?null:sky=="clear"?(skies[turn]=="snow"?"toSnow":"toRain"):skies[turn]=="clear"?(sky=="snow"?"snowStops":"rainStops"):null;
            if (N["days"][day.Substring(5)].S!=null) Add("day",N["days"][day.Substring(5)].S);
            if (s["mail"].Rows.Any(m=>!m["read"].B)) Add("mail",L["mail"].S);

            string from=s["settings"]["news"].S ?? DayBack(day,1);
            var came=s["exhibitions"].Rows.SelectMany(e=>e["visits"].Rows.Select(v=>(v,fee:e["fee"].N)))
                .Where(x=>string.CompareOrdinal(x.v["day"].S,from)>=0 && string.CompareOrdinal(x.v["day"].S,day)<0).ToList();
            double Liking(Json v) => v["liking"].IsNumber?v["liking"].N:0;
            if (came.Count>0)
            {
                var best=came[0].v; foreach (var x in came) if (Liking(x.v)>Liking(best)) best=x.v;
                double earned=came.Sum(x=>x.fee);
                bool one=came.Count==1; string who=Who(best["resident"].S);
                Add("visits",Fill(Fill(Fill(L[one?"one":"visits"].S,"when",from==DayBack(day,1)?L["yesterday"].S:L["lately"].S),"n",came.Count),"name",who)+
                    (Liking(best)>=data["tastes"]["bands"]["like"].N?one?L["oneLiked"].S:Fill(L["liked"].S,"name",who):"")+(earned>0?Fill(L["earned"].S,"n",(long)earned):""));
            }
            var due=VisitsDue(s,clock,data);
            if (due.Length>0) Add("guests",Fill(L["guests"].S,"names",string.Join("と",due.Rows.Select(v=>Who(v["resident"].S)))));
            double hurt=Dent(s,data);
            if (hurt>0) Add("trust",Fill(L["trust"].S,"n",(long)Math.Ceiling(hurt/data["tastes"]["trust"]["perDay"].N)));

            int left=s["offers"].Rows.Count(o=>o["status"].S=="forSale"); var ship=s["shipment"];
            bool ready=(left==0 || (Day(day)-Day(ship["day"].S)).TotalDays>=3) && !(ship["day"].S==day && ship["today"].N>=3);
            if (ready) Add("ship",L["ship"].S+(ship["n"].N>=5?L["hard"].S:""));
            var stranger=People.FirstOrDefault(id=>Arrivals.ContainsKey(id) && Present(s,id) && !s["residents"][id]["met"].B && !s["residents"][id]["firstVisitDone"].B);
            if (stranger!=null) Add("new",Fill(L["new"].S,"name",Who(stranger)));
            int asks=s["requests"].Rows.Count(r=>r["day"].S==day && r["state"].S=="open");
            if (asks>0) Add("ask",Fill(L["ask"].S,"n",asks));
            if (!s["exhibitions"].Rows.Any(e=>e["state"].S=="open" && (e["room"].S ?? "gallery")=="gallery") &&
                s["instances"].Rows.Any(i=>i["owner"].S=="player" && i["location"].S=="bag" && s["appraisals"][i["id"].S].Truthy)) Add("wall",L["wall"].S);
            var fame=hurt>0?Null:Reputation(s,data);
            if (!fame.Empty && fame["band"].S!="calm") Add("fame",L[fame["band"].S].S);
            if (!ready && left>0) Add("left",Fill(L["left"].S,"n",left));

            string b=HourBand(clock["hour"].N); var d=Day(day);
            var all=new List<Json> {O("id","sky","head",N["heads"]["sky"],"text",Fill(N["sky"][change ?? sky].S,"when",N["sky"]["when"][Math.Max(0,turn)].S))};
            all.AddRange(rows.Take((int)N["max"].N));
            return O("title",N["title"],"date",$"{d.Month}月{d.Day}日　{"日月火水木金土"[(int)d.DayOfWeek]}曜日","hello",N["hello"][b=="night"?"evening":b ?? "evening"],
                "rows",ArrayOf(all),"bye",PickOne(N["byes"],Roll(s["seed"]+":news:"+day)));
        }

        /// 昼・夕方・夜になった時のひとこと。一日に一度ずつ。放送を聞く前や、もう言った時は Null
        public static Json NewsHour(Json s,Json data,Json clock)
        {
            string b=HourBand(clock["hour"].N),key=clock["dayKey"].S+":"+b; var list=b==null?Null:data["news"]["hours"][b];
            if (list.Empty || s["settings"]["news"].S!=clock["dayKey"].S || s["settings"]["newsHour"].S==key) return Null;
            return O("text",data["news"]["onAir"].S+"　"+PickOne(list,Roll(s["seed"]+":hour:"+key)).S,"patch",O("newsHour",key));
        }
    }
}
