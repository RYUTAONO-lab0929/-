using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;

namespace Atelier.Core
{
    // Missing distinguishes an absent property from an explicit JSON null.
    public sealed class Json
    {
        static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
        public static readonly Json Null = new Json(null);
        public static readonly Json Missing = new Json(new object());
        readonly object value;
        readonly Dictionary<string, Json> map;
        readonly List<string> order;
        readonly List<Json> list;

        Json(object v)
        {
            value = v;
            map = v as Dictionary<string, Json>;
            if (map != null) order = new List<string>();
            list = v as List<Json>;
        }

        public static implicit operator Json(string v) => v == null ? Null : new Json(v);
        public static implicit operator Json(double v) => new Json(v);
        public static implicit operator Json(bool v) => new Json(v);
        public bool IsObject => map != null;
        public bool IsArray => list != null;
        public bool IsNumber => value is double;
        public bool IsBool => value is bool;
        public bool Empty => this == Null || this == Missing;
        public string S => value as string;
        public double N => value is double n ? n : double.NaN;
        public bool B => value is bool b && b;
        public bool Truthy => !Empty && (IsObject || IsArray || B || S?.Length > 0 || IsNumber && N != 0 && !double.IsNaN(N));
        public Json Or(Json fallback) => Empty ? fallback ?? Null : this;
        public int Length => list?.Count ?? 0;
        public IEnumerable<Json> Rows => list ?? Enumerable.Empty<Json>();
        public IEnumerable<string> Keys
        {
            get
            {
                if (map == null) yield break;
                // ECMAScript enumerates array indices first, then other keys in insertion order.
                foreach (var k in order.Where(IsIndex).OrderBy(k => uint.Parse(k, Inv))) yield return k;
                foreach (var k in order) if (!IsIndex(k)) yield return k;
            }
        }
        static bool IsIndex(string k) => uint.TryParse(k, NumberStyles.None, Inv, out var n) && n < uint.MaxValue && k == n.ToString(Inv);

        public Json this[string key]
        {
            get => key != null && map != null && map.TryGetValue(key, out var v) ? v : Missing;
            set
            {
                if (value == Missing) { Delete(key); return; }
                if (!map.ContainsKey(key)) order.Add(key);
                map[key] = value ?? Null;
            }
        }
        public Json this[int i]
        {
            get => i >= 0 && i < Length ? list[i] : Missing;
            set => list[i] = value ?? Null;
        }
        public static Json O(params Json[] pairs)
        {
            var result = new Json(new Dictionary<string, Json>(StringComparer.Ordinal));
            for (int i = 0; i < pairs.Length; i += 2) result[pairs[i].S] = pairs[i+1];
            return result;
        }
        public static Json A(params Json[] values) => ArrayOf(values);
        public static Json ArrayOf(IEnumerable<Json> values) => new Json(values.Select(v => v == Missing ? Null : v ?? Null).ToList());
        public void Add(Json v) => list.Add(v ?? Null);
        public void Remove(Json v) => list.Remove(v);
        public void Delete(string key)
        {
            if (map.Remove(key)) order.Remove(key);
        }
        public void Merge(Json source)
        {
            foreach (var k in source.Keys) this[k] = source[k];
            for (int i = 0; i < source.Length; i++) this[i.ToString(Inv)] = source[i];
            if (source.S != null)
                for (int i = 0; i < source.S.Length; i++) this[i.ToString(Inv)] = source.S[i].ToString();
        }
        public Json Fields(params string[] keys)
        {
            var result = O();
            foreach (var k in keys) result[k] = this[k];
            return result;
        }
        public Json Find(string id) => id == null ? Missing : First(v => v["id"].S == id);
        public Json First(Func<Json,bool> predicate) => Rows.FirstOrDefault(predicate) ?? Missing;
        public bool Has(Json v) => Rows.Any(x => x.Same(v));
        public bool Same(Json other) => other != null && (this == other || Equals(value, other.value));
        public Json Clone()
        {
            if (IsArray) return ArrayOf(list.Select(v => v.Clone()));
            if (!IsObject) return this;
            var result = O();
            foreach (var k in order) result[k] = map[k].Clone();
            return result;
        }

        public bool DeepEquals(Json other) => Difference(other) == null;
        public string Difference(Json other, string path = "$")
        {
            if (Same(other)) return null;
            if (other == null) return path;
            if (IsArray && other.IsArray)
            {
                for (int i = 0; i < Math.Min(Length, other.Length); i++)
                {
                    var d = this[i].Difference(other[i], path + "[" + i + "]");
                    if (d != null) return d;
                }
                return Length == other.Length ? null : path + ".length";
            }
            if (IsObject && other.IsObject)
            {
                foreach (var pair in map)
                {
                    var d = pair.Value.Difference(other[pair.Key], path + "." + pair.Key);
                    if (d != null) return d;
                }
                foreach (var k in other.map.Keys) if (!map.ContainsKey(k)) return path + "." + k;
                return null;
            }
            return path;
        }

        // Use the shortest round-trip digits with JavaScript's fixed/exponential cutoffs.
        internal static string Number(double n)
        {
            if (double.IsNaN(n) || double.IsInfinity(n)) return "null";
            if (n == 0) return "0";
            if (n < 0) return "-" + Number(-n);
            string raw = n.ToString("R", Inv);
            int e = raw.IndexOf('E');
            if (e < 0) return raw;
            int exp = int.Parse(raw.Substring(e+1), Inv);
            string mantissa = raw.Substring(0,e);
            if (exp < -6 || exp >= 21) return mantissa + "e" + (exp >= 0 ? "+" : "") + exp.ToString(Inv);
            string digits = mantissa.Replace(".", "");
            if (exp < 0) return "0." + new string('0', -1-exp) + digits;
            return exp+1 >= digits.Length ? digits.PadRight(exp+1,'0') : digits.Insert(exp+1,".");
        }

        static void Quote(StringBuilder b, string text)
        {
            b.Append('"');
            for (int i = 0; i < text.Length; i++)
            {
                char c = text[i];
                switch (c)
                {
                    case '"': b.Append("\\\""); break;
                    case '\\': b.Append("\\\\"); break;
                    case '\n': b.Append("\\n"); break;
                    case '\r': b.Append("\\r"); break;
                    case '\t': b.Append("\\t"); break;
                    case '\f': b.Append("\\f"); break;
                    case '\b': b.Append("\\b"); break;
                    default:
                        if (char.IsSurrogatePair(text,i)) b.Append(c).Append(text[++i]);
                        else if (c < 32 || char.IsSurrogate(c)) b.Append("\\u").Append(((int)c).ToString("x4",Inv));
                        else b.Append(c);
                        break;
                }
            }
            b.Append('"');
        }
        void Write(StringBuilder b)
        {
            if (IsObject)
            {
                b.Append('{');
                bool comma = false;
                foreach (var k in Keys)
                {
                    if (comma) b.Append(',');
                    Quote(b,k);
                    b.Append(':');
                    this[k].Write(b);
                    comma = true;
                }
                b.Append('}');
            }
            else if (IsArray)
            {
                b.Append('[');
                for (int i = 0; i < Length; i++)
                {
                    if (i > 0) b.Append(',');
                    this[i].Write(b);
                }
                b.Append(']');
            }
            else if (S != null) Quote(b,S);
            else b.Append(IsNumber ? Number(N) : IsBool ? B ? "true" : "false" : "null");
        }
        public override string ToString()
        {
            var b = new StringBuilder();
            Write(b);
            return b.ToString();
        }

        public static Json Parse(string text) => new Reader(text).Read();
        sealed class Reader
        {
            readonly string text;
            int pos;
            public Reader(string input) { text = input ?? ""; }
            char Peek => pos < text.Length ? text[pos] : '\0';
            FormatException Bad() => new FormatException("Invalid JSON at " + pos);
            void Space() { while (Peek is ' ' or '\t' or '\r' or '\n') pos++; }
            bool Take(char c) { if (Peek != c) return false; pos++; return true; }
            void Expect(char c) { if (!Take(c)) throw Bad(); }
            public Json Read()
            {
                var v = Value(0);
                Space();
                if (pos != text.Length) throw Bad();
                return v;
            }
            Json Value(int depth)
            {
                if (depth > 512) throw Bad();
                Space();
                if (Take('{'))
                {
                    var obj = O();
                    Space();
                    if (Take('}')) return obj;
                    do
                    {
                        Space();
                        string key = Str();
                        Space();
                        Expect(':');
                        obj[key] = Value(depth+1);
                        Space();
                    } while (Take(','));
                    Expect('}');
                    return obj;
                }
                if (Take('['))
                {
                    var a = A();
                    Space();
                    if (Take(']')) return a;
                    do { a.Add(Value(depth+1)); Space(); } while (Take(','));
                    Expect(']');
                    return a;
                }
                if (Peek == '"') return Str();
                foreach (string word in new[]{"true","false","null"})
                {
                    if (Peek != word[0]) continue;
                    foreach (char c in word) Expect(c);
                    return word == "null" ? Null : (Json)(word == "true");
                }
                int start = pos;
                Take('-');
                if (!Take('0')) Digits();
                if (Take('.')) Digits();
                if (Take('e') || Take('E')) { if (!Take('+')) Take('-'); Digits(); }
                return double.Parse(text.Substring(start,pos-start), NumberStyles.Float, Inv);
            }
            void Digits()
            {
                int begin = pos;
                while (Peek >= '0' && Peek <= '9') pos++;
                if (begin == pos) throw Bad();
            }
            string Str()
            {
                Expect('"');
                var b = new StringBuilder();
                while (!Take('"'))
                {
                    if (Peek < 32) throw Bad();
                    if (!Take('\\')) { b.Append(text[pos++]); continue; }
                    if (Take('u'))
                    {
                        if (text.Length-pos < 4 || !ushort.TryParse(text.Substring(pos,4), NumberStyles.AllowHexSpecifier, Inv, out var u)) throw Bad();
                        b.Append((char)u);
                        pos += 4;
                    }
                    else
                    {
                        int i = "\"\\/bfnrt".IndexOf(Peek);
                        if (i < 0) throw Bad();
                        b.Append("\"\\/\b\f\n\r\t"[i]);
                        pos++;
                    }
                }
                return b.ToString();
            }
        }
    }
}
