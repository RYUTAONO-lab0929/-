// 道しるべの中身。ブラウザ版 src/core/signs.js と同じ計算。
using System;
using static Atelier.Core.Json;

namespace Atelier.Core
{
    public static partial class Game
    {
        static readonly string[] Ways={"右","右てまえ","手前","左てまえ","左","左おく","おく","右おく"};
        public static Json SignView(Json signs,string id,Func<string,bool> has)
        {
            var p=signs["posts"][id]; if (p.Empty) return Null; var rows=A();
            foreach (var k in p["to"].Rows)
            {
                var t=signs["places"][k.S]; double dx=t["x"].N-p["x"].N,dz=t["z"].N-p["z"].N; int step=(((int)Math.Floor(Math.Atan2(dz,dx)*180/Math.PI/45+.5)%8)+8)%8;
                bool shut=t["unlock"].S!=null && !has(t["unlock"].S);
                rows.Add(O("id",k,"name",t["name"],"text",t["text"],"angle",(double)step*45,"way",Ways[step],"seconds",Math.Max(5,Math.Floor(Math.Sqrt(dx*dx+dz*dz)*1.25/3.6/5+.5)*5),"closed",shut?t["closed"]:Null));
            }
            return O("kind",p["kind"].S ?? "道しるべ","title",p["title"],"note",p["note"].S ?? "","rows",rows);
        }
    }
}
