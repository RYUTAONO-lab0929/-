using System;

namespace Atelier.Core
{
    public sealed class Result
    {
        public bool Ok => ErrorCode == null;
        public Json State { get; }
        public Json Events { get; }
        public string ErrorCode { get; }
        public string ErrorMessage { get; }
        internal Result(Json state=null, Json events=null, string code=null, string message=null)
        {
            State=state;
            Events=events ?? Json.A();
            ErrorCode=code;
            ErrorMessage=message;
        }
    }

    public interface ISaveStorage
    {
        // Return null for an absent key.
        string GetItem(string key);
        void SetItem(string key,string text);
        void RemoveItem(string key);
    }

    public sealed class SaveStore
    {
        const string Main="atelier.save", Backup=Main+".backup", Temp=Main+".tmp";
        readonly ISaveStorage storage;
        bool observed;
        string known;
        public SaveStore(ISaveStorage storage) { this.storage=storage; }

        void Remember(string text) { known=text; observed=true; }
        void Write(string key,string text)
        {
            storage.SetItem(key,text);
            if (storage.GetItem(key)!=text) throw new InvalidOperationException("WRITE_FAILED");
        }
        void Stage(string text)
        {
            Write(Temp,text);
            Game.ParseSave(storage.GetItem(Temp));
        }
        void Commit(string text)
        {
            Write(Main,text);
            Remember(text);
            storage.RemoveItem(Temp);
        }
        static Result Error(string code,string message) => new Result(code:code,message:message);
        static Result Failed() => Error("WRITE_FAILED","記録を書き込めませんでした。");
        Result Read(string key,bool remember=false)
        {
            try
            {
                var text=storage.GetItem(key);
                if (remember) Remember(text);
                return text==null ? Error("EMPTY","記録がありません。") : new Result(Game.ParseSave(text));
            }
            catch { return Error("INVALID_SAVE","記録を読み取れません。"); }
        }
        public Result PeekBackup() => Read(Backup);
        public Result Load() => Read(Main,true);
        public Result StartOver(string stamp)
        {
            try
            {
                var old=storage.GetItem(Main);
                if (old!=null)
                {
                    Write(Main+(Read(Main).Ok?".previous":".broken-"+stamp),old);
                    storage.RemoveItem(Main);
                }
                Remember(null);
                return new Result();
            }
            catch { return Failed(); }
        }
        public Result Save(Json state)
        {
            try
            {
                if (observed && storage.GetItem(Main)!=known) return Error("STALE","別の窓で、島の続きが進んでいます。");
                var current=Read(Main);
                if (!current.Ok && current.ErrorCode!="EMPTY") return current;
                if (!Game.ValidateSave(state)) return Error("INVALID_SAVE","記録の内容を確認してください。");
                string text=Game.Serialize(state), old=current.Ok ? Game.Serialize(current.State) : null;
                if (old!=text)
                {
                    Stage(text);
                    if (old!=null) Write(Backup,old);
                    Commit(text);
                }
                return new Result();
            }
            catch { return Failed(); }
        }
        public Result RestoreBackup()
        {
            var previous=Read(Backup);
            if (!previous.Ok) return previous;
            try
            {
                var text=Game.Serialize(previous.State);
                Stage(text);
                Commit(text);
                return previous;
            }
            catch { return Failed(); }
        }
    }
}
